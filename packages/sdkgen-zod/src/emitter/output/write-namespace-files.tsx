/**
 * `writeNamespaceFiles()`: a namespace's files, one folder per version. The namespace
 * has no folder of its own while there's only one (D10).
 */
import { For, type Children } from "@alloy-js/core";
import type { VersionDefinition } from "typespec-sdkgen";
import { writeVersionFiles } from "./write-version-files.js";

export function writeNamespaceFiles(versions: VersionDefinition[], routes: boolean): Children {
  return <For each={versions}>{(version) => writeVersionFiles(version, routes)}</For>;
}
