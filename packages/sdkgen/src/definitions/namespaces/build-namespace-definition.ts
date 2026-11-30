/** One TypeSpec namespace → `NamespaceDefinition`, with a definition of each selected version. */
import { getNamespaceFullName, type Diagnostic, type Namespace, type Program } from "@typespec/compiler";
import { settingsConfig, type ResolvedSdkGenOptions } from "../../options.js";
import type { SettingScope } from "../../settings/store.js";
import type { NamespaceDefinition } from "../types.js";
import { buildVersionDefinition } from "../versions/build-version-definition.js";
import { projectVersion } from "../versions/project-version.js";
import { selectVersions } from "../versions/select-versions.js";

/** Select the versions that each get a module, project the namespace to each, and build each one. */
export function buildNamespaceDefinition(
  program: Program,
  namespace: Namespace,
  options: ResolvedSdkGenOptions,
  scopes: readonly SettingScope[],
): [NamespaceDefinition, readonly Diagnostic[]] {
  const diagnostics: Diagnostic[] = [];
  const config = settingsConfig(options);
  const [snapshots, versionDiagnostics] = selectVersions(program, namespace, options.versions);
  diagnostics.push(...versionDiagnostics);
  const versions = (snapshots ?? [undefined]).map((snapshot) => {
    const projection = projectVersion(program, namespace, snapshot);
    const [version, buildDiagnostics] = buildVersionDefinition(program, projection, { scopes, operations: options["emit-routes"], config });
    diagnostics.push(...buildDiagnostics);
    return version;
  });
  return [{ fullName: getNamespaceFullName(namespace), versions }, diagnostics];
}
