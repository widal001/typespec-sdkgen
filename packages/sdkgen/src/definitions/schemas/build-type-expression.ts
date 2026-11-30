/**
 * Type expressions, model shapes and properties, which call each other: an inline model is
 * a type expression with a shape, a shape has properties, and a property's type is a type
 * expression. A type expression is a schema at the place it's used: either a reference to
 * a named schema or one written out with no name.
 *
 * Exports `buildTypeExpression()` (any place a type is used) and `buildModelShape()` (named
 * models in `kinds/model.ts`, and inline ones). Properties are private to this file, except
 * that routes build their path and query parameters with `buildPropertyDefinition()`.
 */
import {
  getDoc,
  getFriendlyName,
  isTemplateDeclaration,
  resolveEncodedName,
  serializeValueAsJson,
  type Model,
  type ModelProperty,
  type Type,
  type Union,
} from "@typespec/compiler";
import { isHeader, isStatusCode } from "@typespec/http";
import { isExcludedProperty } from "../../decorators/selection.js";
import { resolveNullOnOptionalProps, resolveUnknownProps, resolveUuidFormat, type UnknownProps } from "../../settings/resolve.js";
import type { ModelShape, PropertyDefinition, TypeExpression } from "../types.js";
import { buildConstraints } from "./build-constraints.js";
import { buildExamples } from "./build-examples.js";
import { findDiscriminator } from "./discriminator.js";
import type { SchemaContext } from "./schema-context.js";
import { fullNameOf, isStd, uuidScalarOf } from "./typespec-helpers.js";

/** A template argument can be a value or indeterminate, not only a type. */
type Entity = Type | { entityKind: string; type?: Type; value?: unknown; valueKind?: string };

/** How `entity` is used at one spot. Every schema it references is recorded with `ctx.use`. */
export function buildTypeExpression(entity: Entity, ctx: SchemaContext): TypeExpression {
  const e = entity as { entityKind?: string; type?: Type; value?: unknown; valueKind?: string };
  if (e.entityKind === "Indeterminate" && e.type) return buildTypeExpression(e.type, ctx);
  if (e.entityKind === "Value") {
    const value = e.value as unknown;
    if (typeof value === "string" || typeof value === "boolean") return { kind: "literal", value };
    if (value && typeof (value as { asNumber?: () => number }).asNumber === "function") {
      return { kind: "literal", value: (value as { asNumber: () => number }).asNumber() };
    }
    return { kind: "unknown" };
  }
  const type = entity as Type;
  switch (type.kind) {
    case "Scalar": {
      if (isStd(type)) return { kind: "builtInType", fullName: `TypeSpec.${type.name}` };
      const scalar = ctx.projected(type);
      ctx.use(scalar);
      return { kind: "schema", fullName: fullNameOf(scalar) };
    }
    case "Enum": {
      const e = ctx.projected(type);
      ctx.use(e);
      return { kind: "schema", fullName: fullNameOf(e) };
    }
    case "EnumMember": {
      const e = ctx.projected(type.enum);
      ctx.use(e);
      return { kind: "enumMember", enumFullName: fullNameOf(e), member: type.name, value: type.value ?? type.name };
    }
    case "String":
    case "Number":
    case "Boolean":
      return { kind: "literal", value: type.value };
    case "StringTemplate":
      return type.stringValue !== undefined ? { kind: "literal", value: type.stringValue } : { kind: "builtInType", fullName: "TypeSpec.string" };
    case "Intrinsic":
      if (type.name === "null") return { kind: "null" };
      if (type.name === "never") return { kind: "never" };
      return { kind: "unknown" };
    case "TemplateParameter":
      return { kind: "templateParameter", name: (type.node as unknown as { id: { sv: string } }).id.sv };
    case "Tuple":
      return { kind: "tuple", items: type.values.map((v) => buildTypeExpression(v, ctx)) };
    case "Union":
      // A union template isn't generated as a generic, so an instance of one is written
      // out where it's used; a named union is a schema of its own.
      if (type.name && !(type.templateMapper && !isTemplateDeclaration(type))) {
        const union = ctx.projected(type);
        ctx.use(union);
        return { kind: "schema", fullName: fullNameOf(union) };
      }
      return buildUnionExpression(type, ctx);
    case "Model":
      return buildModelExpression(type, ctx);
    case "ModelProperty":
      return buildTypeExpression(type.type, ctx);
    default:
      return { kind: "unknown" };
  }
}

function buildModelExpression(type: Model, ctx: SchemaContext): TypeExpression {
  // Inside a template declaration, `T[]` is an `Array` whose argument is still a template
  // parameter and that has no indexer yet, so read the element type from the argument.
  const element = (): Type | undefined => type.indexer?.value ?? (type.templateMapper?.args[0] as Type | undefined);
  if (isStd(type, "Array") && element()) return { kind: "array", items: buildTypeExpression(element()!, ctx) };
  if (isStd(type, "Record") && element()) return { kind: "record", values: buildTypeExpression(element()!, ctx) };
  if (!type.name) return { kind: "anonymousModel", shape: buildModelShape(type, ctx) };
  if (type.templateMapper && !isTemplateDeclaration(type)) {
    // A named instance (`@friendlyName`) is declared; others are applied inline.
    if (getFriendlyName(ctx.program, type)) {
      ctx.use(type);
      return { kind: "schema", fullName: fullNameOf(type) };
    }
    const template = ctx.templateOf(type);
    if (template) {
      ctx.use(template);
      return { kind: "templateInstance", template: fullNameOf(template), args: buildTemplateArgs(type, ctx) };
    }
    // An instance of a template we don't generate (e.g. from another library): inline it.
    return { kind: "anonymousModel", shape: buildModelShape(type, ctx) };
  }
  const model = ctx.projected(type);
  ctx.use(model);
  return { kind: "schema", fullName: fullNameOf(model) };
}

/** A union's variants in this version, with `null` pulled out into `nullable`. */
export function buildUnionExpression(type: Union, ctx: SchemaContext): TypeExpression {
  const members = [...type.variants.values()].filter((v) => ctx.isInVersion(v)).map((v) => v.type);
  const variants = members.map((t) => buildTypeExpression(t, ctx));
  const nonNull = variants.filter((v) => v.kind !== "null");
  const discriminator = () => findDiscriminator(ctx.program, type, members, (p) => isEmittedProperty(p, ctx));
  const inner: TypeExpression =
    nonNull.length === 1 ? nonNull[0]! : { kind: "union", variants: nonNull, discriminator: discriminator() };
  return nonNull.length < variants.length ? { kind: "nullable", type: inner } : inner;
}

/** The arguments an instance applies to its template. */
export function buildTemplateArgs(instance: Model, ctx: SchemaContext): TypeExpression[] {
  return (instance.templateMapper?.args ?? []).map((a) => buildTypeExpression(a as Type, ctx));
}

// --- model shapes ----------------------------------------------------------------

/** The properties of a named or anonymous model, and what happens to properties it doesn't declare. */
export function buildModelShape(
  type: Model,
  ctx: SchemaContext,
  options: { skip?: Set<string>; additional?: TypeExpression } = {},
): ModelShape {
  const properties: PropertyDefinition[] = [];
  for (const property of type.properties.values()) {
    if (options.skip?.has(property.name)) continue;
    if (!isEmittedProperty(property, ctx)) continue;
    properties.push(buildPropertyDefinition(property, ctx));
  }
  let additional = options.additional;
  if (!additional && type.indexer && !isStd(type)) additional = buildTypeExpression(type.indexer.value, ctx);

  // The value decorated on the model itself wins, then the spec's own `...Record<never>`
  // or `...Record<T>`, then decorators further out, then the built-in default.
  const fromSpec: UnknownProps | undefined =
    additional === undefined ? undefined : additional.kind === "never" ? "reject" : "keep";
  const unknownProps = resolveUnknownProps(ctx.program, type, { scopes: ctx.scopes, fromSpec, config: ctx.config });
  return {
    properties,
    additionalProperties: additional && additional.kind !== "never" ? additional : undefined,
    settings: { unknownProps },
  };
}

// --- properties --------------------------------------------------------------------

/** One property of a model, with its JSON name, type, constraints and settings. */
export function buildPropertyDefinition(property: ModelProperty, ctx: SchemaContext): PropertyDefinition {
  const { program, scopes, config } = ctx;
  const type = buildTypeExpression(property.type, ctx);
  const meta = metadataSource(property, ctx);
  const info: PropertyDefinition = {
    name: property.name,
    jsonName: resolveEncodedName(program, meta, "application/json"),
    optional: property.optional,
    type,
    settings: { nullOnOptionalProps: resolveNullOnOptionalProps(program, meta, { scopes, config }) },
    doc: getDoc(program, meta),
    constraints: buildConstraints(program, meta),
  };
  const examples = buildExamples(program, meta);
  if (examples) info.examples = examples;
  const defaultValue = property.defaultValue ?? meta.defaultValue;
  if (defaultValue) {
    info.default = serializeValueAsJson(program, defaultValue, meta.type);
  }
  const scalar = uuidScalarOf(program, property.type);
  if (scalar && !isStd(scalar)) {
    const own = resolveUuidFormat(program, scalar, { scopes, config });
    const here = resolveUuidFormat(program, scalar, { property, scopes, config });
    if (here.value !== own.value) info.settings.uuidFormat = here;
  }
  return info;
}

/**
 * Whether a property is in the model's generated shape: in this version, not HTTP
 * metadata (a status code or header, which isn't part of the body), and not excluded.
 */
export function isEmittedProperty(property: ModelProperty, ctx: SchemaContext): boolean {
  if (!ctx.isInVersion(property)) return false;
  const meta = metadataSource(property, ctx);
  if (isStatusCode(ctx.program, meta) || isHeader(ctx.program, meta)) return false;
  return !isExcludedProperty(ctx.program, meta);
}

/**
 * The property to read decorator metadata from. TypeSpec doesn't run decorators on a
 * template declaration, so for a property of one, read the same property on an instance
 * of the template: its docs, wire name, constraints and settings are the same in every
 * instance (unless they depend on the template's arguments, which a generic can't express
 * anyway).
 */
function metadataSource(property: ModelProperty, ctx: SchemaContext): ModelProperty {
  const model = property.model;
  if (!model || !isTemplateDeclaration(model) || !model.node) return property;
  return ctx.instanceOf(model.node)?.properties.get(property.name) ?? property;
}
