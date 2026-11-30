import { beforeAll, describe, expect, it } from "vitest";
import { loadSpec } from "../../../load-spec.js";

describe("generateEnum", () => {
  let mod: Record<string, any>;
  beforeAll(async () => {
    ({ mod } = await loadSpec("references"));
  });

  it("emits numeric enums as literal unions", () => {
    expect(mod.LevelSchema.parse(2)).toBe(2);
    expect(mod.LevelSchema.safeParse(3).success).toBe(false);
  });
});
