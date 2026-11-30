import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { outputRoot } from "./generate.js";

/** A feature spec's generated output (see feature-specs.ts): its 1.0.0 module, its source, and its directory. */
export async function loadSpec(name: string) {
  const outputDir = resolve(outputRoot, name);
  const source = readFileSync(resolve(outputDir, "v1_0_0/index.ts"), "utf8");
  const mod = await import(resolve(outputDir, "v1_0_0/index.ts"));
  return { mod: mod as Record<string, any>, source, outputDir };
}
