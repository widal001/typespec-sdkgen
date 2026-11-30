import { beforeAll, describe, expect, it } from "vitest";
import { loadSpec } from "../../../load-spec.js";

describe("generateModel", () => {
  let mod: Record<string, any>;
  beforeAll(async () => {
    ({ mod } = await loadSpec("references"));
  });

  it("applies template factories", () => {
    expect(mod.PagesSchema.parse({ circles: { items: [{ kind: "circle", r: 1 }], total: 1 } }).circles.total).toBe(1);
    expect(mod.PageTSchema(mod.CircleSchema).safeParse({ items: [{ kind: "square" }], total: 1 }).success).toBe(false);
  });
});
