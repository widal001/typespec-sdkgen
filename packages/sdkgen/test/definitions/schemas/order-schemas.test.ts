import { describe, expect, it } from "vitest";
import type { SchemaDefinition } from "../../../src/index.js";
import { build, names } from "../../build.js";

describe("orderSchemas", () => {
  it("orders each schema after its dependencies", async () => {
    const { version } = await build(`
      model A { b: B; c: C[] }
      model B { c: C }
      model C { s: S }
      scalar S extends string;`);
    expect(names(version)).toEqual(["S", "C", "B", "A"]);
  });

  it("marks schemas in reference cycles", async () => {
    const { version } = await build(`model Node { children: Node[] } model A { b?: B } model B { a?: A }`);
    const cyclic = [...version.schemas.values()].filter((d: SchemaDefinition) => d.inCycle).map((d) => d.name).sort();
    expect(cyclic).toEqual(["A", "B", "Node"]);
  });

  it("orders same spec identically every run", async () => {
    const code = `model A { b: B } model B { a?: A; c: C } model C {} enum E { x } union U { A, C }`;
    const first = names((await build(code)).version);
    const second = names((await build(code)).version);
    expect(first).toEqual(second);
  });
});
