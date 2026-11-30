import { describe, expect, it } from "vitest";
import { z } from "zod";
import { schemaExport, type GeneratedOutput } from "./index.js";

export function describeWireBehavior({ registry, expected }: GeneratedOutput) {
  const schema = (version: string, name: string) => registry.schemas[version]![schemaExport(name)] as z.ZodType;
  const wb = expected.wireBehavior;

  describe("wire behavior", () => {
    it.each(wb.roundTrips)("$schema in $version parses a valid payload and writes it back unchanged", (c) => {
      const parsed = schema(c.version, c.schema).parse(c.payload);
      expect(JSON.parse(JSON.stringify(parsed))).toEqual(c.payload);
    });

    it.each(wb.olderPayloadParsesAsNewer)("$schema in $version accepts a payload from an older version", (c) => {
      expect(schema(c.version, c.schema).safeParse(c.payload).error).toBeUndefined();
    });

    it.each(wb.laterPropertiesDroppedByOlder)("$schema in $version drops properties added in later versions", (c) => {
      const parsed = schema(c.version, c.schema).parse(c.payload) as Record<string, unknown>;
      for (const property of c.properties) expect(parsed).not.toHaveProperty(property);
    });

    it.each(wb.timestampsNeedTimezone)("$schema in $version accepts timestamps with a Z or an offset", (c) => {
      for (const value of c.accepts) {
        expect(schema(c.version, c.schema).safeParse({ ...c.payload, [c.property]: value }).error, value).toBeUndefined();
      }
    });

    it.each(wb.timestampsNeedTimezone)("$schema in $version rejects timestamps without a timezone", (c) => {
      for (const value of c.rejects) {
        expect(schema(c.version, c.schema).safeParse({ ...c.payload, [c.property]: value }).success, value).toBe(false);
      }
    });

    it.each(wb.optionalPropertiesDropNull)("$schema in $version reads null as unset for a null-to-unset property", (c) => {
      for (const property of c.properties) {
        const parsed = schema(c.version, c.schema).parse({ ...c.payload, [property]: null }) as Record<string, unknown>;
        expect(parsed[property], property).toBeUndefined();
      }
    });

    it.each(wb.optionalPropertiesDropNull)("$schema in $version keeps a null-to-unset property's value", (c) => {
      const parsed = schema(c.version, c.schema).parse(c.payload) as Record<string, unknown>;
      for (const property of c.properties) expect(parsed[property], property).toBeDefined();
    });

    it.each(wb.optionalPropertiesRejectNull)("$schema in $version rejects null for an optional property at its wire key", (c) => {
      for (const property of c.properties) {
        const result = schema(c.version, c.schema).safeParse({ ...c.payload, [property]: null });
        expect(result.error?.issues.map((i) => i.path[0]), property).toEqual([property]);
      }
    });

    it.each(wb.optionalPropertiesRejectNull)("$schema in $version JSON Schema allows no null for an optional property", (c) => {
      for (const io of ["input", "output"] as const) {
        const json = z.toJSONSchema(schema(c.version, c.schema), { io }) as { properties: Record<string, unknown> };
        for (const property of c.properties) expect(JSON.stringify(json.properties[property]), `${io} ${property}`).not.toContain('"null"');
      }
    });

    it.each(wb.valid)("$schema in $version accepts $reason", (c) => {
      expect(schema(c.version, c.schema).safeParse(c.value).error).toBeUndefined();
    });

    it.each(wb.invalid)("$schema in $version rejects $reason", (c) => {
      expect(schema(c.version, c.schema).safeParse(c.value).success).toBe(false);
    });
  });
}
