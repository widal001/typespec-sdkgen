import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { generate, outputRoot } from "./generate.js";
import { FEATURE_SPECS } from "./feature-specs.js";

const widgets = resolve(import.meta.dirname, "../../../__tests__/widgets/sdkgen.tsp");

/** Generate every package the Python tests import, once, before the tests run. */
export default async function setup() {
  // Widgets, every version, for the conformance suite and the type checks.
  await generate("widgets", widgets);
  // Small specs for feature tests, as packages under `specs/`.
  const specs = resolve(outputRoot, "specs");
  mkdirSync(specs, { recursive: true });
  writeFileSync(resolve(specs, "__init__.py"), "");
  for (const [name, body] of Object.entries(FEATURE_SPECS)) {
    const main = resolve(specs, `${name}.tsp`);
    writeFileSync(main, FEATURE_PREAMBLE + body);
    await generate(`specs/${name}`, main);
  }
  // The same rules with a custom base class that GeneratedBaseModel wraps (D21).
  const custom = resolve(specs, "custom_base.tsp");
  writeFileSync(custom, FEATURE_PREAMBLE + CUSTOM_BASE_SPEC);
  await generate("specs/custom_base", custom, { "base-class": "custom_base:CustomBase" });
  // A mixin added to every extensible model (D24).
  const mixin = resolve(specs, "extensible_mixin.tsp");
  writeFileSync(mixin, FEATURE_PREAMBLE + EXTENSIBLE_MIXIN_SPEC);
  await generate("specs/extensible_mixin", mixin, { "extensible-mixin": "custom_mixin:CustomFieldsMixin" });
}

const EXTENSIBLE_MIXIN_SPEC = `
  model CustomField { value: unknown }
  @SdkGen.extensible model Opp { title: string; summary?: string; customFields?: Record<CustomField> }
  model OppDetails extends Opp { details?: string }
  model Plain { a?: string }
`;

const CUSTOM_BASE_SPEC = `
  model Person {
    firstName: string;
    middleName?: string;
    @SdkGen.nullOnOptionalProps("drop") nickname?: string;
  }
`;

const FEATURE_PREAMBLE = `
  import "@typespec/http";
  import "@typespec/versioning";
  import "../../../lib/main.tsp";
  using Versioning;
  @versioned(Versions) @service namespace Api;
  enum Versions { v1: "1.0.0" }
`;
