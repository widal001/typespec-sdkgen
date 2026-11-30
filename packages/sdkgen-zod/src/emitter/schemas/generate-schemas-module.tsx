/**
 * `generateSchemasModule()`: a version's `index.ts`: the runtime schema imports, each
 * schema in dependency order, then `EXTENSIBLE_SCHEMAS`.
 */
import { For, type Children } from "@alloy-js/core";
import type { VersionDefinition } from "typespec-sdkgen";
import { runtimeSchemaOf } from "../../decorators.js";
import { join } from "../utils/alloy-children.js";
import { generateSchema, schemaKey } from "./generate-schema.js";
import { runtimeAlias } from "./kinds/scalar.js";

export function generateSchemasModule(version: VersionDefinition): Children {
  const runtimeImports = [...version.schemas.values()]
    .filter((d) => d.kind === "scalar")
    .map((d) => runtimeSchemaOf(d))
    .filter((r) => !!r);
  const extensible = [...version.schemas.values()].filter((d) => d.kind === "model" && d.extensible && !d.templateParameters);
  return (
    <>
      {runtimeImports.map((r) => `import { ${r.exportName} as ${runtimeAlias(r.exportName)} } from ${JSON.stringify(fromVersionDir(r.module))};\n`)}
      {runtimeImports.length ? "\n" : ""}
      {version.number ? `export const VERSION = ${JSON.stringify(version.number)} as const;\n\n` : ""}
      <For each={[...version.schemas.values()]} doubleHardline>
        {(decl) => generateSchema(decl, version)}
      </For>
      {"\n\n"}
      {"/** Models that SDKs can extend with typed custom fields, keyed by TypeSpec model name (invariant I5). */\n"}
      {["export const EXTENSIBLE_SCHEMAS = {", join(extensible.map((d) => [d.typeSpecName, ": ", schemaKey(version, d.fullName)])), "} as const;\n"]}
    </>
  );
}

/** A module specifier as seen from a version directory: relative paths are relative to the output root. */
function fromVersionDir(module: string): string {
  return /^\.\.?\//.test(module) ? `../${module.replace(/^\.\//, "")}` : module;
}
