/** `writeVersionFiles()`: one version's folder (`v0_5_0/`), with its `index.ts` and `routes.ts`. */
import { SourceDirectory, type Children } from "@alloy-js/core";
import * as ts from "@alloy-js/typescript";
import type { VersionDefinition } from "typespec-sdkgen";
import { generateRoutesModule } from "../routes/generate-routes-module.js";
import { generateSchemasModule } from "../schemas/generate-schemas-module.js";
import { HEADER, versionDir } from "./layout.js";

export function writeVersionFiles(version: VersionDefinition, routes: boolean): Children {
  return (
    <SourceDirectory path={versionDir(version.number)}>
      <ts.SourceFile path="index.ts" headerComment={HEADER}>
        {generateSchemasModule(version)}
      </ts.SourceFile>
      {routes && (
        <ts.SourceFile path="routes.ts" headerComment={HEADER}>
          {generateRoutesModule(version)}
        </ts.SourceFile>
      )}
    </SourceDirectory>
  );
}
