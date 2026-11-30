import { beforeAll, describe, expect, it } from "vitest";
import { loadSpec } from "../../../load-spec.js";

describe("generateScalar", () => {
  const nonRfc = "78e2168c-91dc-4ee3-f4cb-fb8e0cff6ea8";
  let mod: Record<string, any>;
  beforeAll(async () => {
    ({ mod } = await loadSpec("uuids"));
  });

  it("checks UUIDs strictly by default and loosely when asked, per scalar or property", () => {
    expect(mod.UuidSchema.safeParse(nonRfc).success).toBe(false);
    expect(mod.LooseIdSchema.safeParse(nonRfc).success).toBe(true);
    expect(mod.IdsSchema.safeParse({ strict: nonRfc, loose: nonRfc, override: nonRfc }).success).toBe(false);
    const ok = "018f2e77-3a4b-7c1d-9e2f-abcdef123456";
    expect(mod.IdsSchema.safeParse({ strict: ok, loose: nonRfc, override: nonRfc }).success).toBe(true);
  });

  it("aliases a scalar to a schema from another module", async () => {
    const { mod, source } = await loadSpec("runtime-schema");
    expect(source).toContain('from "../runtime.js"');
    expect(mod.EventSchema.parse({ on: "2026-01-02" }).on).toBeInstanceOf(Date);
  });
});
