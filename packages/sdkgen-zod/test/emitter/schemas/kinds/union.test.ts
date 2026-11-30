import { beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";
import { loadSpec } from "../../../load-spec.js";
import { v1_0_0, v2_0_0 } from "../../../output/widgets/registry.js";

describe("generateUnion", () => {
  let mod: Record<string, any>;
  beforeAll(async () => {
    ({ mod } = await loadSpec("references"));
  });

  it("discriminates unions", () => {
    expect(mod.AnyShapeSchema.parse({ kind: "circle", r: 1 })).toEqual({ kind: "circle", r: 1 });
    expect(mod.AnyShapeSchema.safeParse({ kind: "circle", side: 1 }).success).toBe(false);
  });

  it("writes a union versioning leaves with one variant as that variant", () => {
    // Widgets' WithVersionErrors<R>: only R in 1.0.0, R and two errors from 2.0.0.
    expect(v1_0_0.WithVersionErrorsSchema).not.toBeInstanceOf(z.ZodUnion);
    expect(v2_0_0.WithVersionErrorsSchema).toBeInstanceOf(z.ZodUnion);
  });
});
