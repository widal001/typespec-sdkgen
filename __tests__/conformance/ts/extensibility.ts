import { describe, expect, it } from "vitest";
import { z } from "zod";
import { schemaExport, type GeneratedOutput } from "./index.js";

export function describeExtensibility({ registry, expected }: GeneratedOutput) {
  const extensible = (version: string) => registry.schemas[version]!.EXTENSIBLE_SCHEMAS as Record<string, unknown>;

  describe("extensibility", () => {
    it.each(expected.versions)("%s lists exactly the extensible models in EXTENSIBLE_SCHEMAS", (version) => {
      expect(Object.keys(extensible(version)).sort()).toEqual([...expected.extensible[version]!].sort());
    });

    it.each(expected.versions)("%s gives each extensible model a customFields property", (version) => {
      for (const [name, schema] of Object.entries(extensible(version))) {
        expect(schema, name).toBeInstanceOf(z.ZodObject);
        expect(Object.keys((schema as z.ZodObject).shape), name).toContain("customFields");
      }
    });

    it.each(expected.versions)("%s lists the exported schema itself in EXTENSIBLE_SCHEMAS", (version) => {
      // The same object, so registries keyed by schema identity keep working.
      for (const [name, schema] of Object.entries(extensible(version))) {
        expect(registry.schemas[version]![schemaExport(name)], name).toBe(schema);
      }
    });

    it.each(expected.versions)("%s lets a plugin replace an extensible model's customFields", (version) => {
      const typed = z.object({ value: z.number() });
      for (const [name, schema] of Object.entries(extensible(version))) {
        const extended = (schema as z.ZodObject).extend({ customFields: z.object({ rating: typed }).optional() });
        expect(extended.shape.customFields, name).not.toBe((schema as z.ZodObject).shape.customFields);
      }
    });

    for (const c of expected.customFields) {
      it(`types ${c.schema}'s custom fields as ${c.fieldSchema} in ${c.version}`, () => {
        const mod = registry.schemas[c.version]!;
        const parsed = (mod[schemaExport(c.schema)] as z.ZodType).parse(c.payload) as { customFields: Record<string, unknown> };
        const field = (c.payload.customFields as Record<string, unknown>)[c.field];
        expect(parsed.customFields[c.field]).toEqual((mod[schemaExport(c.fieldSchema)] as z.ZodType).parse(field));
      });
    }
  });
}
