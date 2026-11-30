/** The shared settings' values, their defaults, and resolving each one for a target. */
import { getFormat, getTypeName, type Model, type ModelProperty, type Program, type Scalar, type Type } from "@typespec/compiler";
import type { ResolvedSetting, SettingSource } from "../definitions/types.js";
import { elementChain, namespaceChain, scalarChain } from "./lookup-order.js";
import { findSetting, type SettingScope } from "./store.js";

/** What happens to properties a model doesn't declare. */
export type UnknownProps = "drop" | "reject" | "keep";
/** What happens to an explicit `null` on an optional property. */
export type NullOnOptionalProps = "drop" | "reject" | "keep";
export type UuidFormat = "strict" | "loose";

/** Program-wide values from the emitter's options (`unknown-props`, …), keyed by setting name. */
export interface SettingsConfig {
  unknownProps?: UnknownProps;
  nullOnOptionalProps?: NullOnOptionalProps;
  uuidFormat?: UuidFormat;
}

/** Built-in defaults, from the generated output contract. */
export const DEFAULTS = {
  unknownProps: "drop",
  nullOnOptionalProps: "reject",
  uuidFormat: "strict",
} as const satisfies { unknownProps: UnknownProps; nullOnOptionalProps: NullOnOptionalProps; uuidFormat: UuidFormat };

/**
 * The `unknownProps` for `model`: a decorator on the model itself, then the spec's own
 * `...Record<never>` / `...Record<T>` (`fromSpec`), then decorators on the namespaces
 * around it, then config, then the built-in default.
 */
export function resolveUnknownProps(
  program: Program,
  model: Model,
  options: { scopes?: readonly SettingScope[]; fromSpec?: UnknownProps; config?: SettingsConfig } = {},
): ResolvedSetting<UnknownProps> {
  const { scopes = [], fromSpec, config = {} } = options;
  const [own, ...outer] = elementChain(model);
  return (
    found<UnknownProps>(program, "unknownProps", [own!], scopes) ??
    (fromSpec ? { value: fromSpec, source: { kind: "spec", target: getTypeName(model) } } : undefined) ??
    found<UnknownProps>(program, "unknownProps", outer, scopes) ??
    byConfig(config.unknownProps) ??
    byDefault(DEFAULTS.unknownProps)
  );
}

/** The `nullOnOptionalProps` for `property`, falling back to config, then the built-in default. */
export function resolveNullOnOptionalProps(
  program: Program,
  property: ModelProperty,
  options: { scopes?: readonly SettingScope[]; config?: SettingsConfig } = {},
): ResolvedSetting<NullOnOptionalProps> {
  const { scopes = [], config = {} } = options;
  return (
    found<NullOnOptionalProps>(program, "nullOnOptionalProps", elementChain(property), scopes) ??
    byConfig(config.nullOnOptionalProps) ??
    byDefault(DEFAULTS.nullOnOptionalProps)
  );
}

/**
 * The UUID format for `scalar`, falling back to config, then the built-in default. When the scalar is
 * the type of `property`, the property comes first, and the namespaces around the
 * property's model come last (after the scalar's own namespaces).
 */
export function resolveUuidFormat(
  program: Program,
  scalar: Scalar,
  options: { property?: ModelProperty; scopes?: readonly SettingScope[]; config?: SettingsConfig } = {},
): ResolvedSetting<UuidFormat> {
  const { property, scopes = [], config = {} } = options;
  const chain: Type[] = [
    ...(property ? [property] : []),
    ...scalarChain(scalar),
    ...(property?.model ? namespaceChain(property.model.namespace) : []),
  ];
  return found<UuidFormat>(program, "uuidFormat", chain, scopes) ?? byConfig(config.uuidFormat) ?? byDefault(DEFAULTS.uuidFormat);
}

/** A value set by a decorator along `chain`, with where it was found. */
export function found<V>(
  program: Program,
  setting: string,
  chain: readonly Type[],
  scopes: readonly SettingScope[],
): ResolvedSetting<V> | undefined {
  const hit = findSetting<V>(program, setting, chain, scopes);
  if (!hit) return undefined;
  const source: SettingSource = {
    kind: "decorator",
    scope: hit.scope,
    target: getTypeName(hit.target),
    targetKind: targetKindOf(hit.target),
  };
  return { value: hit.value, source };
}

const byDefault = <V>(value: V): ResolvedSetting<V> => ({ value, source: { kind: "default" } });

const byConfig = <V>(value: V | undefined): ResolvedSetting<V> | undefined =>
  value === undefined ? undefined : { value, source: { kind: "config" } };

function targetKindOf(type: Type): Extract<SettingSource, { kind: "decorator" }>["targetKind"] {
  switch (type.kind) {
    case "Namespace": return "namespace";
    case "ModelProperty": return "property";
    case "Scalar": return "scalar";
    case "Enum": return "enum";
    case "Union": return "union";
    default: return "model";
  }
}

/** True when `scalar` or a scalar it extends has `@format("uuid")`. */
export function isUuidScalar(program: Program, scalar: Scalar): boolean {
  for (let s: Scalar | undefined = scalar; s; s = s.baseScalar) {
    if (getFormat(program, s) === "uuid") return true;
  }
  return false;
}
