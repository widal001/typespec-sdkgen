import { describe, expect, it } from "vitest";
import { z } from "zod";
import type { GeneratedOutput } from "./index.js";

const HTTP_METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE"]);
const COMPLIANCE_TAGS = new Set(["required", "optional", "experimental"]);

export function describeRoutes({ registry, expected }: GeneratedOutput) {
  const each = (version: string) =>
    Object.entries(registry.routes[version]!).flatMap(([group, ops]) =>
      Object.entries(ops).map(([operation, spec]) => ({ where: `${version} ${group}.${operation}`, group, operation, spec })),
    );

  describe("routes", () => {
    it.each(expected.versions)("%s has every route it should, with its method and path", (version) => {
      for (const route of expected.routes[version]!.present) {
        const spec = registry.routes[version]![route.group]?.[route.operation];
        expect(spec, `${version} ${route.group}.${route.operation}`).toMatchObject({ method: route.method, path: route.path });
      }
    });

    it.each(expected.versions)("%s omits routes from other versions", (version) => {
      for (const route of expected.routes[version]!.absent) {
        expect(registry.routes[version]![route.group]?.[route.operation], `${version} ${route.group}.${route.operation}`).toBeUndefined();
      }
    });

    it.each(expected.versions)("%s names route groups in camelCase", (version) => {
      for (const group of Object.keys(registry.routes[version]!)) expect(group).toMatch(/^[a-z][A-Za-z0-9]*$/);
    });

    it.each(expected.versions)("%s gives each route an HTTP method and an absolute path", (version) => {
      for (const { where, spec } of each(version)) {
        expect(HTTP_METHODS.has(spec.method), where).toBe(true);
        expect(spec.path.startsWith("/"), where).toBe(true);
      }
    });

    it.each(expected.versions)("%s tags each route with a compliance tier", (version) => {
      for (const { where, spec } of each(version)) expect(spec.tags.some((t) => COMPLIANCE_TAGS.has(t)), where).toBe(true);
    });

    it.each(expected.versions)("%s gives each route a Zod schema for every response", (version) => {
      for (const { where, spec } of each(version)) {
        expect(Object.keys(spec.responses).length, where).toBeGreaterThan(0);
        for (const schema of Object.values(spec.responses)) expect(schema, where).toBeInstanceOf(z.ZodType);
      }
    });

    it.each(expected.versions)("%s declares exactly the path parameters its path template names", (version) => {
      for (const { where, spec } of each(version)) {
        const templated = [...spec.path.matchAll(/\{([^}]+)\}/g)].map((m) => m[1]).sort();
        const declared = spec.pathParams ? Object.keys((spec.pathParams as z.ZodObject).shape).sort() : [];
        expect(declared, where).toEqual(templated);
      }
    });
  });
}
