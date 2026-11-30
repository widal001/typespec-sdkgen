import type { Program } from "@typespec/compiler";
import { buildAllDefinitions, type ModelDefinition, type VersionDefinition } from "../src/index.js";
import { Tester } from "./tester.js";

/** Compile `code` inside `@service namespace Api` and build its single (unversioned) version model. */
export async function build(code: string, scopes: string[] = []): Promise<{ version: VersionDefinition; program: Program; diagnostics: readonly unknown[] }> {
  const { program } = await Tester.compile(`@service namespace Api; ${code}`);
  const [[model], diagnostics] = buildAllDefinitions(program, {}, { scopes });
  return { version: model!.versions[0]!, program, diagnostics };
}

export const named = (version: VersionDefinition, name: string) => [...version.schemas.values()].find((d) => d.name === name);
export const model = (version: VersionDefinition, name: string) => named(version, name) as ModelDefinition;
export const names = (version: VersionDefinition) => [...version.schemas.values()].map((d) => d.name);
