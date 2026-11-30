import { describe, expect, it } from "vitest";
import type { z } from "zod";
import { schemaExport, type GeneratedOutput } from "./index.js";

/** Each built-in scalar accepts and rejects the same values in every emitter. */
export function describeScalars({ registry, expected }: GeneratedOutput) {
  const { version, schema: name, cases } = expected.scalars;
  const accepted = Object.entries(cases).flatMap(([property, c]) => c.accepts.map((value) => [property, value] as const));
  const rejected = Object.entries(cases).flatMap(([property, c]) => c.rejects.map((value) => [property, value] as const));
  const schema = () => registry.schemas[version]![schemaExport(name)] as z.ZodType;

  describe("scalars", () => {
    it.each(accepted)("%s accepts %j", (property, value) => {
      expect(schema().safeParse({ [property]: value }).error).toBeUndefined();
    });

    it.each(rejected)("%s rejects %j", (property, value) => {
      expect(schema().safeParse({ [property]: value }).success).toBe(false);
    });
  });
}
