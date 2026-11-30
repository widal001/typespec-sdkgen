/**
 * Where settings are recorded and read: one state map per setting, keyed by scope, shared
 * by every package's decorators.
 */
import type { DecoratorContext, Program, Type } from "@typespec/compiler";
import { reportDiagnostic } from "../lib.js";

/**
 * A setting can be recorded by the shared `SdkGen.*` decorator or by a language one
 * (`SdkGen.Zod.*`, `SdkGen.Pydantic.*`). The scope says which: `"shared"`, or the key a
 * language emitter registers its decorators under (e.g. `"zod"`).
 */
export const SHARED_SCOPE = "shared";
export type SettingScope = typeof SHARED_SCOPE | (string & {});

interface SettingEntry {
  value: unknown;
  decorator: string;
}

/**
 * Every setting is stored in one state map, keyed by the setting's name, whichever
 * package's decorator recorded it. `Symbol.for` makes the key the same in every copy of
 * this module, so a language package's decorators and this package's resolver share it.
 */
const settingKey = (setting: string) => Symbol.for(`typespec-sdkgen.setting.${setting}`);

function entries(program: Program, setting: string, target: Type) {
  return program.stateMap(settingKey(setting)).get(target) as
    | Map<SettingScope, SettingEntry>
    | undefined;
}

/**
 * Record `value` for `setting` on `target`, in `scope`. A second decorator for the same
 * setting, scope and element with a different value is a `conflicting-setting` error:
 * never "last one wins".
 */
export function recordSetting(
  ctx: DecoratorContext,
  setting: string,
  scope: SettingScope,
  decorator: string,
  target: Type,
  value: unknown,
): void {
  const map = ctx.program.stateMap(settingKey(setting));
  let byScope = map.get(target) as Map<SettingScope, SettingEntry> | undefined;
  if (!byScope) {
    byScope = new Map();
    map.set(target, byScope);
  }
  const existing = byScope.get(scope);
  if (existing && !sameValue(existing.value, value)) {
    reportDiagnostic(ctx.program, {
      code: "conflicting-setting",
      format: {
        decorator: `@${decorator}`,
        target: describe(target),
        first: show(existing.value),
        second: show(value),
      },
      target: ctx.decoratorTarget,
    });
    return;
  }
  byScope.set(scope, { value, decorator });
  const names = ctx.program.stateMap(SETTING_NAMES);
  if (!names.has(target)) names.set(target, new Set<string>());
  (names.get(target) as Set<string>).add(setting);
}

/** Which settings were recorded on each element, so language-only ones can be found by name. */
const SETTING_NAMES = Symbol.for("typespec-sdkgen.setting-names");

/** The names of every setting recorded on any element of `chain`, in the order first seen. */
export function settingNamesOn(program: Program, chain: readonly Type[]): string[] {
  const names = new Set<string>();
  for (const element of chain) {
    for (const name of (program.stateMap(SETTING_NAMES).get(element) as Set<string> | undefined) ?? []) names.add(name);
  }
  return [...names];
}

/**
 * A decorator implementation that records its single argument as `setting` in `scope`.
 * Language packages build their `SdkGen.<Lib>.*` overrides of the shared settings with
 * it, e.g. `settingDecorator("unknownProps", "pydantic", "SdkGen.Pydantic.unknownProps")`.
 */
export function settingDecorator<V>(setting: string, scope: SettingScope, decorator: string) {
  return (ctx: DecoratorContext, target: Type, value: V) =>
    recordSetting(ctx, setting, scope, decorator, target, value);
}

/** The value recorded for `setting` directly on `target` in `scope`, if any. */
export function getSetting<V>(
  program: Program,
  setting: string,
  target: Type,
  scope: SettingScope = SHARED_SCOPE,
): V | undefined {
  return entries(program, setting, target)?.get(scope)?.value as V | undefined;
}

/** Every element `setting` was recorded on, in any scope. */
export function settingTargets(program: Program, setting: string): Type[] {
  return [...program.stateMap(settingKey(setting)).keys()];
}

/**
 * Resolve `setting` along `chain` (nearest element first). At each element the language
 * scopes are tried in order before the shared one, so a language decorator beats the
 * shared one on the same element, while a shared decorator on a nearer element still
 * beats a language one further out.
 */
export function resolveSetting<V>(
  program: Program,
  setting: string,
  chain: readonly Type[],
  scopes: readonly SettingScope[] = [],
): V | undefined {
  return findSetting<V>(program, setting, chain, scopes)?.value;
}

/** Like `resolveSetting`, but also says which element and scope the value was found on. */
export function findSetting<V>(
  program: Program,
  setting: string,
  chain: readonly Type[],
  scopes: readonly SettingScope[] = [],
): { value: V; target: Type; scope: SettingScope } | undefined {
  for (const element of chain) {
    const byScope = entries(program, setting, element);
    if (!byScope) continue;
    for (const scope of [...scopes, SHARED_SCOPE]) {
      const entry = byScope.get(scope);
      if (entry) return { value: entry.value as V, target: element, scope };
    }
  }
  return undefined;
}

// --- helpers ------------------------------------------------------------------

function sameValue(a: unknown, b: unknown): boolean {
  return a === b || JSON.stringify(a) === JSON.stringify(b);
}

function show(value: unknown): string {
  return typeof value === "string" ? `"${value}"` : JSON.stringify(value);
}

/** A short, readable name for a type in a diagnostic. */
export function describe(type: Type): string {
  switch (type.kind) {
    case "ModelProperty":
      return type.model ? `${describe(type.model)}.${type.name}` : type.name;
    case "Namespace":
    case "Model":
    case "Enum":
    case "Scalar":
    case "Union":
    case "Interface":
    case "Operation":
      return typeof type.name === "string" && type.name ? type.name : `(anonymous ${type.kind})`;
    default:
      return type.kind;
  }
}
