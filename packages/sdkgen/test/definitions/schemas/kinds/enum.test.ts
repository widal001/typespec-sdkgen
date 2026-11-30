import { describe, expect, it } from "vitest";
import { build, named } from "../../../build.js";

describe("buildEnumDefinition", () => {
  it("keeps enum members' wire values", async () => {
    const { version } = await build(`enum Status { open, closed: "CLOSED" }`);
    expect(named(version, "Status")).toMatchObject({
      kind: "enum",
      members: [
        { name: "open", value: "open" },
        { name: "closed", value: "CLOSED" },
      ],
    });
  });
});
