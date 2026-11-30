import { describe, expect, it } from "vitest";
import { Tester } from "../tester.js";

describe("@SdkGen.unknownProps", () => {
  it("rejects values outside allowed set", async () => {
    const diagnostics = await Tester.diagnose(`@unknownProps("sealed") model Foo {}`);
    expect(diagnostics.length).toBeGreaterThan(0);
  });
});
