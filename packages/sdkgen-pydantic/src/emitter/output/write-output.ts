/** `writeOutput()`: every file for every namespace and version. */
import { emitFile, joinPaths, type Program } from "@typespec/compiler";
import type { NamespaceDefinition } from "typespec-sdkgen";
import type { PydanticEmitterOptions } from "../../lib.js";
import type { BaseClass } from "../schemas/generate-schemas-module.js";
import { writeNamespaceFiles } from "./write-namespace-files.js";
import { writePackageFiles } from "./write-package-files.js";

/** Writes one file, at a path relative to the output directory. */
export type WriteFile = (path: string, content: string) => Promise<void>;

/** Write the output for `namespace` to `outputDir`. */
export async function writeOutput(
  program: Program,
  namespace: NamespaceDefinition,
  options: PydanticEmitterOptions,
  outputDir: string,
): Promise<void> {
  const routes = options["emit-routes"] ?? true;
  // Generated models always extend `_base.GeneratedBaseModel`, which wraps a custom
  // `base-class` when one is set (D21).
  const custom = options["base-class"];
  const customBase: BaseClass | undefined = custom ? { module: custom.split(":")[0]!, name: custom.split(":")[1]! } : undefined;
  const base: BaseClass = { module: ".._base", name: "GeneratedBaseModel" };
  const mixinOption = options["extensible-mixin"];
  const mixin: BaseClass | undefined = mixinOption ? { module: mixinOption.split(":")[0]!, name: mixinOption.split(":")[1]! } : undefined;

  const out: WriteFile = (path, content) => emitFile(program, { path: joinPaths(outputDir, path), content });
  await writeNamespaceFiles(namespace, { base, mixin }, routes, out);
  const versions = namespace.versions.filter((v) => v.number !== undefined).map((v) => v.number!);
  await writePackageFiles(versions, { routes, customBase }, out);
}
