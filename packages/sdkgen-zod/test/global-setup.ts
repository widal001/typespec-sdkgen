import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { FEATURE_SPECS, PREAMBLE } from "./feature-specs.js";
import { generate, outputRoot } from "./generate.js";

const widgets = resolve(import.meta.dirname, "../../../__tests__/widgets/sdkgen.tsp");

/** Generate the outputs the tests import, once, before any test file loads. */
export default async function setup() {
  // Widgets, every version, for the conformance suite and the type checks.
  await generate("widgets", widgets);
  // Small specs for the feature tests, each into test/output/<name>.
  const specs = resolve(outputRoot, "specs");
  mkdirSync(specs, { recursive: true });
  for (const [name, spec] of Object.entries(FEATURE_SPECS)) {
    const main = resolve(specs, `${name}.tsp`);
    writeFileSync(main, PREAMBLE + spec.body);
    const { outputDir } = await generate(name, main);
    for (const [path, content] of Object.entries(spec.files ?? {})) writeFileSync(resolve(outputDir, path), content);
  }
}
