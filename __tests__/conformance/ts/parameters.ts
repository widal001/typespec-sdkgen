import { describe, expect, it } from "vitest";
import type { z } from "zod";
import type { GeneratedOutput } from "./index.js";

/** Path and query parameters parse from their string form; request bodies stay strict. */
export function describeParameters({ registry, expected }: GeneratedOutput) {
  const { version, cases, parsesToJson, query, path, body } = expected.parameters;
  const accepted = Object.entries(cases).flatMap(([name, c]) => c.accepts.map((value) => [name, value] as const));
  const rejected = Object.entries(cases).flatMap(([name, c]) => c.rejects.map((value) => [name, value] as const));
  const route = (r: { group: string; operation: string }) => registry.routes[version]![r.group]![r.operation]!;
  const toJson = new Set(parsesToJson);

  describe("parameters", () => {
    it.each(accepted)("query %s accepts %j", (name, value) => {
      const result = (route(query).query as z.ZodType).safeParse({ [name]: value });
      expect(result.error).toBeUndefined();
      expect((result.data as Record<string, unknown>)[name]).toEqual(toJson.has(name) ? JSON.parse(value as string) : value);
    });

    it.each(rejected)("query %s rejects %j", (name, value) => {
      expect((route(query).query as z.ZodType).safeParse({ [name]: value }).success).toBe(false);
    });

    it("path parameters parse from their string form", () => {
      expect((route(path).pathParams as z.ZodType).parse(path.value)).toEqual(path.parsed);
    });

    it("request bodies accept JSON values", () => {
      for (const value of body.accepts) expect((route(body).body as z.ZodType).safeParse(value).error).toBeUndefined();
    });

    it("request bodies reject strings for numbers and booleans", () => {
      for (const value of body.rejects) expect((route(body).body as z.ZodType).safeParse(value).success, JSON.stringify(value)).toBe(false);
    });
  });
}
