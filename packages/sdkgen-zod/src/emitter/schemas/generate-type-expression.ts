// Type expressions: a schema at the place it's used, either a reference to a named
// schema or one written out with no name (an array, a union, an inline model, …).
// Exports: generateTypeExpression() for any place a type is used; generateModelShape()
// for a model's properties (named models in kinds/model.ts and inline ones).
// These call each other: an inline model is a type expression with a shape, a shape
// has properties, and each property's type is a type expression.
import type { Children } from "@alloy-js/core";
import type { ModelShape, PropertyDefinition, TypeExpression, VersionDefinition } from "typespec-sdkgen";
import { zod } from "../../zod.js";
import { join } from "../utils/alloy-children.js";
import { generateConstraints } from "./generate-constraints.js";
import { schemaKey } from "./generate-schema.js";
import { generateUuid } from "./kinds/scalar.js";

/** Inside a template: each template parameter's name, and the factory argument that holds its schema. */
export type TemplateParameters = ReadonlyMap<string, string>;

/**
 * Passed inside a property, which can become a getter. A reference into a cycle is then
 * written as is and recorded here, and the property becomes a getter that defers it.
 * Without it, the reference is wrapped in `z.lazy`.
 */
export interface CycleReferences {
  found: boolean;
}

/** Zod for one use of a type in `version`. Records references into a cycle in `cycle`, when given. */
export function generateTypeExpression(
  ref: TypeExpression,
  version: VersionDefinition,
  templateParameters?: TemplateParameters,
  cycle?: CycleReferences,
): Children {
  switch (ref.kind) {
    case "schema":
      return declarationRef(ref.fullName, schemaKey(version, ref.fullName), version, cycle);
    case "builtInType":
      return builtinExpr(ref.fullName.replace(/^TypeSpec\./, ""));
    case "templateInstance":
      return declarationRef(ref.template, [schemaKey(version, ref.template), "(", join(ref.args.map((a) => generateTypeExpression(a, version, templateParameters, cycle))), ")"], version, cycle);
    case "templateParameter":
      return templateParameters?.get(ref.name) ?? [z(), ".unknown()"];
    case "array":
      return [z(), ".array(", generateTypeExpression(ref.items, version, templateParameters, cycle), ")"];
    case "record":
      return [z(), ".record(", z(), ".string(), ", generateTypeExpression(ref.values, version, templateParameters, cycle), ")"];
    case "tuple":
      return [z(), ".tuple([", join(ref.items.map((i) => generateTypeExpression(i, version, templateParameters, cycle))), "])"];
    case "literal":
      return [z(), ".literal(", literal(ref.value), ")"];
    case "enumMember":
      return [z(), ".literal(", literal(ref.value), ")"];
    case "union":
      return unionExpr(ref.variants, ref.discriminator, version, templateParameters, cycle);
    case "nullable":
      return [generateTypeExpression(ref.type, version, templateParameters, cycle), ".nullable()"];
    case "anonymousModel":
      return generateModelShape(ref.shape, version, templateParameters, undefined, cycle);
    case "never":
      return [z(), ".never()"];
    case "null":
      return [z(), ".null()"];
    case "unknown":
      return [z(), ".unknown()"];
  }
}

/**
 * `z.object({...})`, or `base.extend({...})`, plus the object policy. With `parameters`
 * (a route's path parameters or query, D20), integer, number and boolean properties are
 * parsed from their string form.
 */
export function generateModelShape(
  shape: ModelShape,
  version: VersionDefinition,
  templateParameters?: TemplateParameters,
  base?: Children,
  cycle?: CycleReferences,
  options: { parameters?: boolean } = {},
): Children {
  const entries = shape.properties.map((p) => generateProperty(p, version, templateParameters, options.parameters));
  const body: Children = entries.length ? ["{", join(entries, ", "), "}"] : "{}";
  const start: Children = base ? [base, ".extend(", body, ")"] : [z(), ".object(", body, ")"];
  return [start, ...policyCalls(shape, version, templateParameters, cycle)];
}

// --- helpers -------------------------------------------------------------------------

type ParameterKind = "integer" | "number" | "boolean";

const INTEGERS = new Set(["integer", "int8", "int16", "int32", "int64", "safeint", "uint8", "uint16", "uint32", "uint64"]);
const NUMBERS = new Set(["float", "float32", "float64", "numeric", "decimal", "decimal128"]);

/** Which string parsing a route parameter of this type needs: integers, numbers and booleans do; strings, dates and times parse as they are. */
function parameterKind(ref: TypeExpression, version: VersionDefinition): ParameterKind | undefined {
  let builtIn: string | undefined;
  if (ref.kind === "builtInType") builtIn = ref.fullName;
  else if (ref.kind === "schema") {
    const decl = version.schemas.get(ref.fullName);
    if (decl?.kind === "scalar" && !decl.settings.uuidFormat && !decl.settings.runtimeSchema) builtIn = decl.builtInType;
  }
  const name = builtIn?.replace(/^TypeSpec\./, "");
  if (!name) return undefined;
  if (INTEGERS.has(name)) return "integer";
  if (NUMBERS.has(name)) return "number";
  if (name === "boolean") return "boolean";
  return undefined;
}

/** A route parameter's string, checked against an exact format, then validated as `value` (with its constraints). */
function parseFromString(kind: ParameterKind, value: Children[]): Children[] {
  switch (kind) {
    case "integer":
      return [z(), ".string().regex(/^-?[0-9]+$/).transform(Number).pipe(", value, ")"];
    case "number":
      return [z(), ".string().regex(/^-?[0-9]+(\\.[0-9]+)?$/).transform(Number).pipe(", value, ")"];
    case "boolean":
      return [z(), '.stringbool({ truthy: ["true"], falsy: ["false"], case: "sensitive" })'];
  }
}

const z = (): Children => zod.z;

const literal = (value: string | number | boolean) => JSON.stringify(value);

/** A reference to the schema declared for `fullName`, deferred if it is part of a cycle. */
function declarationRef(fullName: string, target: Children, version: VersionDefinition, cycle: CycleReferences | undefined): Children {
  const decl = version.schemas.get(fullName);
  if (!decl || !decl.inCycle) return target;
  if (cycle) {
    cycle.found = true;
    return target;
  }
  // The `z.ZodType` annotation cuts TypeScript's inference cycle; the deferred branch is
  // typed `unknown`.
  return [z(), ".lazy((): ", z(), ".ZodType => ", target, ")"];
}

/** Zod for a standard-library scalar. */
function builtinExpr(name: string): Children {
  switch (name) {
    case "string":
    case "bytes":
      return [z(), ".string()"];
    case "boolean":
      return [z(), ".boolean()"];
    case "int32":
      return [z(), ".int32()"];
    case "int8":
    case "int16":
    case "int64":
    case "integer":
    case "safeint":
    case "uint8":
    case "uint16":
    case "uint32":
    case "uint64":
      return [z(), ".int()"];
    case "float":
    case "float32":
    case "float64":
    case "numeric":
    case "decimal":
    case "decimal128":
      return [z(), ".number()"];
    case "utcDateTime":
    case "offsetDateTime":
      return [z(), ".iso.datetime({ offset: true })"];
    case "plainDate":
      return [z(), ".iso.date()"];
    case "plainTime":
      // HH:mm[:ss[.fff]], with an optional Z or ±hh:mm offset. z.iso.time() takes no
      // offset, so this is Zod's own time pattern with the offset its datetimes accept.
      return [z(), '.stringFormat("time", /^(?:[01]\\d|2[0-3]):[0-5]\\d(?::[0-5]\\d(?:\\.\\d+)?)?(?:Z|[+-](?:[01]\\d|2[0-3]):[0-5]\\d)?$/)'];
    case "duration":
      return [z(), ".iso.duration()"];
    case "url":
      return [z(), ".url()"];
    default:
      return [z(), ".unknown()"];
  }
}

function unionExpr(
  variants: readonly TypeExpression[],
  discriminator: string | undefined,
  version: VersionDefinition,
  templateParameters: TemplateParameters | undefined,
  cycle: CycleReferences | undefined,
): Children {
  if (variants.length && variants.every((v) => (v.kind === "literal" || v.kind === "enumMember") && typeof v.value === "string")) {
    const values = variants.map((v) => literal((v as { value: string }).value));
    return [z(), ".enum([", join(values), "])"];
  }
  // A union with one variant (versioning can leave one) is that variant, as in Pydantic.
  if (variants.length === 1 && !discriminator) return generateTypeExpression(variants[0]!, version, templateParameters, cycle);
  const items = join(variants.map((v) => generateTypeExpression(v, version, templateParameters, cycle)));
  return discriminator
    ? [z(), ".discriminatedUnion(", literal(discriminator), ", [", items, "])"]
    : [z(), ".union([", items, "])"];
}

/** A property's key and value in a `z.object({...})`. */
function generateProperty(p: PropertyDefinition, version: VersionDefinition, templateParameters: TemplateParameters | undefined, parameter = false): Children {
  const cycle: CycleReferences = { found: false };
  let value: Children[] = [p.settings.uuidFormat ? generateUuid(p.settings.uuidFormat.value) : generateTypeExpression(p.type, version, templateParameters, cycle), ...generateConstraints(p.constraints)];
  const fromString = parameter && !p.settings.uuidFormat ? parameterKind(p.type, version) : undefined;
  if (fromString) value = parseFromString(fromString, value);
  const nullable = p.type.kind === "nullable";
  if (p.default !== undefined) {
    value.push(`.default(${JSON.stringify(p.default)})`);
  } else if (p.optional) {
    if (p.settings.nullOnOptionalProps?.value === "keep" && !nullable) value.push(".nullish()");
    else if (p.settings.nullOnOptionalProps?.value === "drop" && !nullable && !parameter) {
      // `null` reads as unset. A codec, so `z.input` is `T | null` and `z.output` is `T`, a
      // bad nested value keeps its own error path, and `z.toJSONSchema` documents the input
      // as `T | null` and the output as `T` (a transform can't be represented in output mode).
      // Zod types `decode` as returning B's input and `encode` as returning A's output, which
      // differ from what these return when T has a default or a nested codec; the values are
      // right at runtime, since the second parse accepts what the first produced.
      value = [z(), ".codec(", value, ".nullable().optional(), ", value, ".optional(), { decode: (v) => (v ?? undefined) as never, encode: (v) => v as never })"];
    } else value.push(".optional()"); // A URL parameter can't be null, so `drop` changes nothing.
  }
  if (p.examples) value.push(generateExamples(p.examples));
  const key = /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(p.jsonName) ? p.jsonName : JSON.stringify(p.jsonName);
  // A reference into a cycle is deferred with a getter, so the schema it names is
  // declared by the time it is read.
  return cycle.found ? ["get ", key, "() { return ", value, "; }"] : [key, ": ", value];
}

function policyCalls(
  shape: ModelShape,
  version: VersionDefinition,
  templateParameters: TemplateParameters | undefined,
  cycle: CycleReferences | undefined,
): Children[] {
  if (shape.additionalProperties) return [[".catchall(", generateTypeExpression(shape.additionalProperties, version, templateParameters, cycle), ")"]];
  if (shape.settings.unknownProps?.value === "reject") return [".strict()"];
  if (shape.settings.unknownProps?.value === "keep") return [".loose()"];
  return [];
}

/** `.meta({ examples: [...] })`: the spec's `@example` values, which `z.toJSONSchema` and OpenAPI generators read. */
export function generateExamples(examples: readonly unknown[]): string {
  return `.meta({ examples: ${JSON.stringify(examples)} })`;
}
