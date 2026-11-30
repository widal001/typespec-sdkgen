import { describe, expect, it } from "vitest";
import type { GeneratedOutput } from "./index.js";

export function describeVersions({ registry, expected }: GeneratedOutput) {
  describe("versions", () => {
    it("lists the spec's versions, oldest first", () => {
      expect([...registry.VERSIONS]).toEqual(expected.versions);
    });

    it("names the newest version LATEST_VERSION", () => {
      expect(registry.LATEST_VERSION).toBe(expected.versions.at(-1));
    });

    it("gives CONTRACT_VERSION as semver", () => {
      expect(registry.CONTRACT_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
    });

    it("has one schema module and one route table per version", () => {
      expect(Object.keys(registry.schemas)).toEqual(expected.versions);
      expect(Object.keys(registry.routes)).toEqual(expected.versions);
    });

    it.each(expected.versions)("tags module %s with its own VERSION", (version) => {
      expect(registry.schemas[version]!.VERSION).toBe(version);
    });
  });
}
