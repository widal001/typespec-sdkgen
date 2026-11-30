import { describe, expect, it } from "vitest";
import { build } from "../../build.js";

describe("selectRoutes", () => {
  it("leaves out excluded operations and interfaces", async () => {
    const { version } = await build(`
      using Http;
      @route("/a") interface A { @get list(): void; @SdkGen.exclude @post hidden(): void; }
      @SdkGen.exclude @route("/b") interface B { @get list(): void; }`);
    expect(version.routes.map((r) => r.operationId)).toEqual(["A_list"]);
  });

  it("keeps only included operations once anything is included", async () => {
    const { version } = await build(`
      using Http;
      @route("/a") interface A { @SdkGen.include @get list(): void; @post create(): void; }`);
    expect(version.routes.map((r) => r.operationId)).toEqual(["A_list"]);
  });
});
