/** `writeOutput()`: every file for every namespace and version, as one alloy tree. */
import type { Program } from "@typespec/compiler";
import { Output, writeOutput as writeAlloyOutput } from "@typespec/emitter-framework";
import type { NamespaceDefinition, VersionDefinition } from "typespec-sdkgen";
import { zod } from "../../zod.js";
import { writeNamespaceFiles } from "./write-namespace-files.js";
import { writePackageFiles } from "./write-package-files.js";

/** Write the output for `namespace` to `outputDir`. */
export async function writeOutput(
  program: Program,
  namespace: NamespaceDefinition,
  options: { routes: boolean },
  outputDir: string,
): Promise<void> {
  await writeAlloyOutput(program, <ZodOutput program={program} versions={namespace.versions} routes={options.routes} />, outputDir);
}

/** The alloy tree of every generated file. */
export function ZodOutput(props: { program: Program; versions: VersionDefinition[]; routes: boolean }) {
  const versions = props.versions.filter((v) => v.number !== undefined).map((v) => v.number!) ;
  return (
    <Output program={props.program} externals={[zod]}>
      {writeNamespaceFiles(props.versions, props.routes)}
      {writePackageFiles(versions, props.routes)}
    </Output>
  );
}
