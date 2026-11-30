/** `writeVersionFiles()`: one version's package (`v0_5_0/`), with its `__init__.py` and `routes.py`. */
import type { VersionDefinition } from "typespec-sdkgen";
import { generateRoutesModule } from "../routes/generate-routes-module.js";
import { generateSchemasModule, type ModelBases } from "../schemas/generate-schemas-module.js";
import { HEADER, versionDir } from "./layout.js";
import type { WriteFile } from "./write-output.js";

export async function writeVersionFiles(version: VersionDefinition, bases: ModelBases, routes: boolean, out: WriteFile): Promise<void> {
  const dir = versionDir(version.number);
  const number = version.number ?? "(unversioned)";
  await out(`${dir}/__init__.py`, generateSchemasModule(version, bases, `${HEADER}\n\nModels for version ${number}.`));
  if (routes) await out(`${dir}/routes.py`, generateRoutesModule(version, bases.base, `${HEADER}\n\nRoute table for version ${number}.`));
}
