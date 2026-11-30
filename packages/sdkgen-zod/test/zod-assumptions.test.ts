// Guards the Zod behaviors the generated output relies on, so a Zod upgrade that changes
// them fails loudly.
import { describe, expect, it } from "vitest";
import { v3_0_0 } from "./output/widgets/registry.js";

describe("zod", () => {
  it("strips unknown keys by default", () => {
    expect(v3_0_0.WidgetIdsSchema.parse({ unexpected: true })).toEqual({});
  });

  it("strips unknown keys through .extend()", () => {
    expect(v3_0_0.OneDaySchema.parse({ kind: "oneDay", name: "x", on: "2026-01-10", nope: 1 })).toEqual({
      kind: "oneDay",
      name: "x",
      on: "2026-01-10",
    });
  });

  it("accepts Z-suffixed UTC datetimes for utcDateTime properties", () => {
    expect(v3_0_0.WidgetBaseSchema.shape.createdAt.safeParse("2026-01-10T12:00:00Z").success).toBe(true);
  });
});
