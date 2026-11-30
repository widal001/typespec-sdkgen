// Type expressions: a schema at the place it's used, either a reference to a named
// schema or one written out with no name (a list, a union, an inline model, …).
// Exports: generateTypeExpression() for any place a type is used; generateModelShape()
// for a model's properties (named models in kinds/model.ts and inline ones).
// These call each other: an inline model is a type expression with a shape, a shape
// has properties, and each property's type is a type expression.
import type { ModelShape, PropertyDefinition, TypeExpression } from "typespec-sdkgen";
import { attributeName, classPart, enumMemberName, pyLiteral, pyString } from "../utils/python-names.js";
import { docstring, type PyModule } from "../utils/python-module.js";
import { extractAnonymousModel, type ExtractedModel } from "./extract-anonymous-models.js";
import { generateConstraints } from "./generate-constraints.js";
import type { ModuleState } from "./generate-schemas-module.js";

/** Where a type expression is written. Read-only: a nested expression gets a copy with a longer `path`. */
export interface TypeExpressionPlace {
  /** The name a class extracted from an anonymous model here gets (`<Owner><Property>…`). */
  readonly path: string;
  /** Inside a template: template parameter name → TypeVar name. */
  readonly typeVars?: ReadonlyMap<string, string>;
  /**
   * Evaluated when the module is imported (a type alias, a base class, a TypeVar default)
   * rather than as an annotation: a reference to a schema not declared yet is quoted, and
   * `T | None` is written `Optional[T]`.
   */
  readonly eager?: boolean;
  /**
   * Inside a route's path parameters or query (D20): integers, numbers and booleans are
   * parsed from their string form. Inline models here stay strict.
   */
  readonly parameter?: boolean;
}

/** A class to generate from a model shape: a named model, an extracted anonymous model, or a route's parameters. */
export interface ClassSpec {
  name: string;
  bases: string[];
  doc?: string;
  shape: ModelShape;
  /** Attribute names declared further up the inheritance chain. */
  inherited: Set<string>;
  /** Attribute names whose wire value may be null, including inherited ones. The class's own are added. */
  nullable: Set<string>;
  nullAsOmitted: Set<string>;
  cf?: string;
  /** The model's own `@example` values, for its JSON schema. */
  examples?: readonly unknown[];
  /** A parent class has examples and this class doesn't: stop it inheriting them through `model_config`. */
  clearInheritedExamples?: boolean;
}

const TYPING = "typing";

/**
 * The Python type for one use of a type. Adds the imports it needs to `state`, and records
 * each anonymous model it meets in `extracted`, to be written as a class before it.
 */
export function generateTypeExpression(ref: TypeExpression, place: TypeExpressionPlace, state: ModuleState, extracted: ExtractedModel[]): string {
  const { module } = state;
  switch (ref.kind) {
    case "schema": {
      const fromString = place.parameter ? parameterScalar(ref.fullName, state) : undefined;
      return fromString ?? declRef(ref.fullName, place, state);
    }
    case "builtInType": {
      const name = ref.fullName.replace(/^TypeSpec\./, "");
      return (place.parameter ? parameterBuiltin(name, module) : undefined) ?? builtin(name, module);
    }
    case "templateInstance": {
      const args = ref.args.map((a) => generateTypeExpression(a, { ...place, path: place.path }, state, extracted));
      return args.length ? `${declRef(ref.template, place, state)}[${args.join(", ")}]` : declRef(ref.template, place, state);
    }
    case "templateParameter":
      return place.typeVars?.get(ref.name) ?? module.from(TYPING, "Any");
    case "array":
      return `list[${generateTypeExpression(ref.items, { ...place, path: `${place.path}Item` }, state, extracted)}]`;
    case "record":
      return `dict[str, ${generateTypeExpression(ref.values, { ...place, path: `${place.path}Value` }, state, extracted)}]`;
    case "tuple":
      return `tuple[${ref.items.map((i, n) => generateTypeExpression(i, { ...place, path: `${place.path}${n}` }, state, extracted)).join(", ")}]`;
    case "literal":
      return `${module.from(TYPING, "Literal")}[${literalOf(ref.value)}]`;
    case "enumMember": {
      const decl = state.version.schemas.get(ref.enumFullName);
      const member = decl?.kind === "enum" ? decl.members.find((m) => m.name === ref.member) : undefined;
      return `${module.from(TYPING, "Literal")}[${declRef(ref.enumFullName, place, state)}.${enumMemberName(member?.name ?? ref.member)}]`;
    }
    case "union":
      return unionType(ref.variants, ref.discriminator, place, state, extracted);
    case "nullable": {
      const inner = generateTypeExpression(ref.type, place, state, extracted);
      return place.eager ? `${module.from(TYPING, "Optional")}[${inner}]` : `${inner} | None`;
    }
    case "anonymousModel":
      return extractAnonymousModel(ref.shape, { ...place, parameter: false }, extracted);
    case "never":
      return module.from("typing_extensions", "Never");
    case "null":
      return "None";
    case "unknown":
      return module.from(TYPING, "Any");
  }
}

/**
 * The class for `spec`: its config, null handling and one field per property. Adds the
 * class's own nullable attributes to `spec.nullable` and `spec.nullAsOmitted`. `place.path`
 * isn't used: classes extracted from its properties are named after `spec.name`.
 */
export function generateModelShape(spec: ClassSpec, place: TypeExpressionPlace, state: ModuleState, extracted: ExtractedModel[]): string[] {
  const fields = spec.shape.properties.map((p) => generateProperty(p, { ...place, path: spec.name }, state, extracted, { cf: spec.cf, inherited: spec.inherited }));
  const body: string[] = [...docstring(spec.doc, "    ")];
  const config = classConfig(spec.shape, state.module, spec);
  if (config) body.push(`    model_config = ${config}`);
  for (const f of fields) {
    if (f.nullable) spec.nullable.add(f.attr);
    if (f.nullAsOmitted) spec.nullAsOmitted.add(f.attr);
  }
  if (spec.nullable.size) body.push(`    __cg_nullable__ = frozenset({${[...spec.nullable].sort().map(pyString).join(", ")}})`);
  if (spec.nullAsOmitted.size) {
    body.push(`    __cg_null_as_omitted__ = frozenset({${[...spec.nullAsOmitted].sort().map(pyString).join(", ")}})`);
  }
  if (spec.shape.additionalProperties) {
    const extra = generateTypeExpression(spec.shape.additionalProperties, { ...place, path: `${spec.name}Extra` }, state, extracted);
    body.push(`    __pydantic_extra__: dict[str, ${extra}] = ${state.module.from("pydantic", "Field")}(init=False)  # pyright: ignore[reportIncompatibleVariableOverride]`);
  }
  if (body.length && fields.length) body.push("");
  for (const f of fields) body.push(f.line, ...docstring(f.doc, "    "));
  if (!body.length) body.push("    pass");
  return [`class ${spec.name}(${spec.bases.join(", ")}):`, ...body];
}

// --- helpers -------------------------------------------------------------------------

/**
 * The Python type for a standard-library scalar. Each one accepts what the Zod emitter's
 * schema for it accepts (D16.1): pydantic's strict types, or a type from `_scalars.py`.
 */
function builtin(name: string, module: PyModule): string {
  const scalar = (n: string) => module.from(".._scalars", n);
  switch (name) {
    case "string":
      return module.from("pydantic", "StrictStr");
    case "boolean":
      return module.from("pydantic", "StrictBool");
    case "bytes":
      return "bytes";
    case "int32":
      return scalar("Int32");
    case "int8":
    case "int16":
    case "int64":
    case "integer":
    case "safeint":
    case "uint8":
    case "uint16":
    case "uint32":
    case "uint64":
      return scalar("Integer");
    case "float":
    case "float32":
    case "float64":
    case "numeric":
    case "decimal":
    case "decimal128":
      return scalar("Number");
    case "utcDateTime":
    case "offsetDateTime":
      return scalar("OffsetDateTime");
    case "plainDate":
      return scalar("PlainDate");
    case "plainTime":
      return scalar("PlainTime");
    case "duration":
      return `${module.import("datetime", "_dt")}.timedelta`;
    case "url":
      return module.from("pydantic", "AnyUrl");
    default:
      return module.from(TYPING, "Any");
  }
}

/** The string-parsing variant of an integer, number or boolean built-in, for a route parameter (D20). */
function parameterBuiltin(name: string, module: PyModule): string | undefined {
  const scalar = (n: string) => module.from(".._scalars", n);
  if (name === "int32") return scalar("ParameterInt32");
  if (["integer", "int8", "int16", "int64", "safeint", "uint8", "uint16", "uint32", "uint64"].includes(name)) return scalar("ParameterInteger");
  if (["float", "float32", "float64", "numeric", "decimal", "decimal128"].includes(name)) return scalar("ParameterNumber");
  if (name === "boolean") return scalar("ParameterBoolean");
  return undefined;
}

/** A declared scalar over an integer, number or boolean, as a route parameter: its built-in's string-parsing variant, with its constraints. */
function parameterScalar(fullName: string, state: ModuleState): string | undefined {
  const decl = state.version.schemas.get(fullName);
  if (decl?.kind !== "scalar" || decl.settings.uuidFormat) return undefined;
  const base = parameterBuiltin(decl.builtInType.replace(/^TypeSpec\./, ""), state.module);
  if (!base) return undefined;
  const { format: _format, ...constraints } = decl.constraints;
  const args = generateConstraints(constraints);
  return args.length ? `${state.module.from(TYPING, "Annotated")}[${base}, ${state.module.from("pydantic", "Field")}(${args.join(", ")})]` : base;
}

/** A reference to a declared name, quoted when an eager expression needs it before it exists. */
function declRef(fullName: string, place: TypeExpressionPlace, state: ModuleState): string {
  const decl = state.version.schemas.get(fullName);
  const name = state.localName(decl?.name ?? fullName.slice(fullName.lastIndexOf(".") + 1));
  return place.eager && !state.declared.has(fullName) ? pyString(name) : name;
}

function literalOf(value: string | number | boolean): string {
  return typeof value === "string" ? pyString(value) : typeof value === "boolean" ? (value ? "True" : "False") : String(value);
}

function unionType(
  variants: readonly TypeExpression[],
  discriminator: string | undefined,
  place: TypeExpressionPlace,
  state: ModuleState,
  extracted: ExtractedModel[],
): string {
  const { module } = state;
  if (variants.length && variants.every((v) => v.kind === "literal")) {
    return `${module.from(TYPING, "Literal")}[${variants.map((v) => literalOf((v as { value: string }).value)).join(", ")}]`;
  }
  // Variants that map to the same Python type (`utcDateTime | offsetDateTime`) are written once.
  const items = [...new Set(variants.map((v, i) => generateTypeExpression(v, { ...place, path: `${place.path}Variant${i}` }, state, extracted)))];
  if (items.length === 1 && !discriminator) return items[0]!;
  const union = `${module.from(TYPING, "Union")}[${items.join(", ")}]`;
  if (!discriminator) return union;
  const attr = attributeName(discriminator).attr;
  return `${module.from(TYPING, "Annotated")}[${union}, ${module.from("pydantic", "Field")}(discriminator=${pyString(attr)})]`;
}

/** A default value, as a Python expression of the property's type. */
function defaultValue(p: PropertyDefinition, state: ModuleState): string {
  if (p.type.kind === "schema" && (typeof p.default === "string" || typeof p.default === "number")) {
    const decl = state.version.schemas.get(p.type.fullName);
    const member = decl?.kind === "enum" ? decl.members.find((m) => m.value === p.default) : undefined;
    if (decl && member) return `${state.localName(decl.name)}.${enumMemberName(member.name)}`;
  }
  return pyLiteral(p.default);
}

interface FieldInfo {
  attr: string;
  line: string;
  doc?: string;
  nullable: boolean;
  nullAsOmitted: boolean;
}

function generateProperty(
  p: PropertyDefinition,
  place: TypeExpressionPlace,
  state: ModuleState,
  extracted: ExtractedModel[],
  options: { cf?: string; inherited: Set<string> },
): FieldInfo {
  const { attr, alias } = attributeName(p.jsonName);
  const inner: TypeExpressionPlace = { ...place, path: `${place.path}${classPart(p.name)}` };
  let type = options.cf && p.name === "customFields" ? options.cf : generateTypeExpression(p.type, inner, state, extracted);
  const nullableType = p.type.kind === "nullable";
  const optional = p.optional && p.default === undefined;
  if (optional && !nullableType && !(options.cf && p.name === "customFields")) type = `${type} | None`;
  if (options.cf && p.name === "customFields" && optional) type = `${type} | None`;

  const nullable = nullableType || p.type.kind === "unknown" || (p.optional && p.settings.nullOnOptionalProps?.value === "keep");
  // An optional property that may not be null on the wire (`drop` or `reject`) is left
  // out of the output when it's None, even if the caller passes `exclude_unset=False`.
  const omitNone = optional && !nullable;
  const args = [
    ...(omitNone ? [`exclude_if=${state.module.from(".._helpers", "is_none")}`] : []),
    ...(alias ? [`alias=${pyString(alias)}`] : []),
    ...generateConstraints(p.constraints),
    ...(p.examples ? [`examples=${pyLiteral(p.examples)}`] : []),
  ];
  const def = p.default !== undefined ? defaultValue(p, state) : optional ? "None" : undefined;
  let value = "";
  if (args.length) {
    const Field = state.module.from("pydantic", "Field");
    value = ` = ${Field}(${[...(def !== undefined ? [`default=${def}`] : []), ...args].join(", ")})`;
  } else if (def !== undefined) {
    value = ` = ${def}`;
  }
  const ignore = options.inherited.has(attr) ? "  # pyright: ignore[reportIncompatibleVariableOverride]" : "";
  return {
    attr,
    line: `    ${attr}: ${type}${value}${ignore}`,
    doc: p.doc,
    nullable,
    nullAsOmitted: p.optional && p.settings.nullOnOptionalProps?.value === "drop",
  };
}

function classConfig(
  shape: ModelShape,
  module: PyModule,
  examples: { examples?: readonly unknown[]; clearInheritedExamples?: boolean },
): string | undefined {
  const extra = shape.additionalProperties ? "allow" : shape.settings.unknownProps?.value === "reject" ? "forbid" : shape.settings.unknownProps?.value === "keep" ? "allow" : undefined;
  const args: string[] = [];
  if (extra) args.push(`extra=${pyString(extra)}`);
  // Pydantic merges a subclass's `model_config` into its parent's, so a subclass without
  // examples of its own sets `json_schema_extra=None` rather than inherit its parent's.
  if (examples.examples) args.push(`json_schema_extra={"examples": ${pyLiteral(examples.examples)}}`);
  else if (examples.clearInheritedExamples) args.push("json_schema_extra=None");
  if (!args.length) return undefined;
  const ConfigDict = module.from("pydantic", "ConfigDict");
  // Keep the base class's settings (aliases, etc.): Pydantic merges a subclass's
  // `model_config` into its parent's.
  return `${ConfigDict}(${args.join(", ")})`;
}
