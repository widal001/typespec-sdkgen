import { describe, expect, it } from "vitest";
import { z } from "zod";
import { schemaExport, type GeneratedOutput } from "./index.js";

export function describeExamplesAndPatterns({ registry, expected }: GeneratedOutput) {
  const schema = (version: string, name: string) => registry.schemas[version]![schemaExport(name)] as z.ZodType;

  describe("examples and patterns", () => {
    for (const version of expected.versions) {
      for (const { schema: name, examples } of expected.examples) {
        it(`${name}'s JSON Schema carries the spec's examples in ${version}`, () => {
          expect((z.toJSONSchema(schema(version, name)) as { examples?: unknown[] }).examples).toEqual(examples);
        });
      }
      for (const { schema: name, value, message } of expected.patternMessages) {
        it(`${name} rejects a value outside its pattern with the spec's message in ${version}`, () => {
          const result = schema(version, name).safeParse(value);
          expect(result.success ? undefined : result.error.issues[0]?.message).toBe(message);
        });
      }
    }
  });
}
