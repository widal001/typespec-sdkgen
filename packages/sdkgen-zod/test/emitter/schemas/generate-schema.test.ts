import { describe, expect, it } from "vitest";
import { loadSpec } from "../../load-spec.js";

describe("generateSchema", () => {
  it("renames a type for Zod only", async () => {
    const { mod } = await loadSpec("zod-name");
    expect(mod.ArrayOperatorSchema.parse("in")).toBe("in");
    expect("ArrayOperatorsSchema" in mod).toBe(false);
  });
});
