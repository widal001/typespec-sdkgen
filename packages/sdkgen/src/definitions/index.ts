/**
 * `buildAllDefinitions()`: the only function emitters call.
 */
import { getNamespaceFullName, getTypeName, type Diagnostic, type Program } from "@typespec/compiler";
import { marksOutside } from "../decorators/selection.js";
import { createDiagnostic } from "../lib.js";
import { resolveSdkGenOptions, type SdkGenOptions } from "../options.js";
import type { SettingScope } from "../settings/store.js";
import { buildNamespaceDefinition } from "./namespaces/build-namespace-definition.js";
import { selectNamespaces } from "./namespaces/select-namespaces.js";
import type { NamespaceDefinition } from "./types.js";

/**
 * Every namespace whose schemas and routes get generated, at every version that gets its
 * own module, with each setting resolved for `scopes` (the emitter's language, most
 * specific first). Each diagnostic is reported once, however many versions found it.
 */
export function buildAllDefinitions(
  program: Program,
  options: SdkGenOptions = {},
  { scopes = [] }: { scopes?: readonly SettingScope[] } = {},
): [NamespaceDefinition[], readonly Diagnostic[]] {
  const resolved = resolveSdkGenOptions(options);
  const [namespaces, diagnostics] = selectNamespaces(program, resolved.namespace);
  const all: Diagnostic[] = [...diagnostics];
  if (namespaces.length) {
    const generated = namespaces.map((ns) => getNamespaceFullName(ns)).join(", ");
    for (const { target, mark } of marksOutside(program, namespaces)) {
      all.push(createDiagnostic({ code: "selection-outside-namespace", format: { mark, target: getTypeName(target), namespace: generated }, target }));
    }
  }
  const definitions = namespaces.map((namespace) => {
    const [definition, namespaceDiagnostics] = buildNamespaceDefinition(program, namespace, resolved, scopes);
    all.push(...namespaceDiagnostics);
    return definition;
  });
  return [definitions, unique(all)];
}

/**
 * Each version is built from a projected copy of the same spec, so a problem in a type
 * that several versions share is found once per version. Keep the first of each.
 */
function unique(diagnostics: readonly Diagnostic[]): Diagnostic[] {
  const seen = new Set<string>();
  return diagnostics.filter((d) => {
    const key = `${d.code}\u0000${d.message}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
