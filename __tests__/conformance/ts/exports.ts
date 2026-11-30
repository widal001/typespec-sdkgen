import { describe, expect, it } from "vitest";
import { z } from "zod";
import { schemaExport, type GeneratedOutput } from "./index.js";

export function describeExports({ registry, expected }: GeneratedOutput) {
  describe("exports", () => {
    it.each(expected.versions)("%s exports every name it should", (version) => {
      const exported = Object.keys(registry.schemas[version]!);
      for (const name of expected.exports[version]!.present) {
        expect(exported, `${version} should export ${schemaExport(name)}`).toContain(schemaExport(name));
      }
    });

    it.each(expected.versions)("%s omits names from other versions", (version) => {
      const mod = registry.schemas[version]!;
      for (const name of expected.exports[version]!.absent) {
        expect(schemaExport(name) in mod, `${version} should not export ${schemaExport(name)}`).toBe(false);
      }
    });

    it.each(expected.versions)("%s omits names the spec doesn't generate", (version) => {
      const mod = registry.schemas[version]!;
      for (const name of expected.notExported) {
        expect(schemaExport(name) in mod, `${version} should not export ${schemaExport(name)}`).toBe(false);
      }
    });

    it.each(expected.versions)("%s exports each Schema as a Zod schema or template factory", (version) => {
      for (const [key, value] of Object.entries(registry.schemas[version]!)) {
        if (!key.endsWith("Schema")) continue;
        const ok = value instanceof z.ZodType || typeof value === "function";
        expect(ok, `${version}.${key} should be a Zod schema or template factory`).toBe(true);
      }
    });
  });
}
