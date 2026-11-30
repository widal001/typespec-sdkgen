import { describe, expect, it } from "vitest";
import { build } from "../../build.js";

describe("buildVersionDefinition", () => {
  it("reports two schemas with the same name", async () => {
    const { diagnostics } = await build(`namespace A { model Foo {} } namespace B { model Foo {} }`);
    expect(diagnostics.map((d) => (d as { code: string }).code)).toEqual(["typespec-sdkgen/name-collision"]);
  });
});

describe("buildVersionDefinition: route parameters", () => {
  it("warns about an object-valued query or path parameter", async () => {
    const { diagnostics } = await build(`
      using Http;
      model Filters { status?: string }
      @route("/things") interface Things {
        @get list(@query filters?: Filters, @query page?: int32, @query tags?: string[]): void;
      }`);
    expect(diagnostics.map((d) => (d as { code: string; message: string }).message)).toEqual([
      `The query parameter "filters" of Things_list is an object, which a URL string can't carry. It's generated strict, not parsed from a string.`,
    ]);
  });
});
