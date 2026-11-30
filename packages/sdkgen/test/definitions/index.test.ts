import { describe, expect, it } from "vitest";
import { buildAllDefinitions } from "../../src/index.js";
import { Tester } from "../tester.js";

async function generate(code: string) {
  const { program } = await Tester.compile(code);
  const [[definition], diagnostics] = buildAllDefinitions(program);
  return { names: [...definition!.versions[0]!.schemas.keys()], diagnostics };
}

describe("buildAllDefinitions", () => {
  it("warns about marks outside generated namespace", async () => {
    const { diagnostics } = await generate(`
      @service namespace Api { model A {} }
      namespace Other { @SdkGen.include model B {} @SdkGen.exclude model C {} }`);
    expect(diagnostics.map((d) => [d.code, d.severity, d.message])).toEqual([
      ["typespec-sdkgen/selection-outside-namespace", "warning", "@SdkGen.include on Other.B has no effect: it's outside Api, the namespace being generated."],
      ["typespec-sdkgen/selection-outside-namespace", "warning", "@SdkGen.exclude on Other.C has no effect: it's outside Api, the namespace being generated."],
    ]);
  });

  it("ignores includes outside generated namespace", async () => {
    const { names } = await generate(`@service namespace Api { model A {} } namespace Other { @SdkGen.include model B {} }`);
    expect(names).toEqual(["Api.A"]);
  });

  it("accepts marks inside or around generated namespace", async () => {
    const { names, diagnostics } = await generate(`
      @SdkGen.include namespace Outer {
        @service namespace Api { model A { @SdkGen.exclude b?: string } @SdkGen.exclude model C {} }
      }`);
    expect(diagnostics).toEqual([]);
    expect(names).toEqual(["Outer.Api.A"]);
  });
});
