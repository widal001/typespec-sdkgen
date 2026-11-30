/**
 * `writeNamespaceFiles()`: a namespace's files, one package per version. The namespace
 * has no package of its own while there's only one (D10).
 */
import type { NamespaceDefinition } from "typespec-sdkgen";
import type { ModelBases } from "../schemas/generate-schemas-module.js";
import type { WriteFile } from "./write-output.js";
import { writeVersionFiles } from "./write-version-files.js";

export async function writeNamespaceFiles(namespace: NamespaceDefinition, bases: ModelBases, routes: boolean, out: WriteFile): Promise<void> {
  for (const version of namespace.versions) await writeVersionFiles(version, bases, routes, out);
}
