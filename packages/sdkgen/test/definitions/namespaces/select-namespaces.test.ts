import { describe, expect, it } from "vitest";
import { buildAllDefinitions } from "../../../src/index.js";
import { Tester } from "../../tester.js";

async function select(code: string, namespace?: string) {
  const { program } = await Tester.compile(code);
  const [definitions, diagnostics] = buildAllDefinitions(program, { namespace });
  return { names: definitions.map((d) => d.fullName), diagnostics: diagnostics.map((d) => d.code) };
}

describe("selectNamespaces", () => {
  it("picks namespace named by option", async () => {
    expect(await select(`namespace A { model X {} } namespace B { model Y {} }`, "B")).toEqual({ names: ["B"], diagnostics: [] });
  });

  it("reports unknown namespace option", async () => {
    expect(await select(`namespace A {}`, "Nope")).toEqual({ names: [], diagnostics: ["typespec-sdkgen/root-namespace"] });
  });

  it("prefers @versioned namespace over @service one", async () => {
    const code = `
      @Versioning.versioned(V) namespace Versioned { enum V { v1: "1" } model X {} }
      @service namespace Service {}`;
    expect((await select(code)).names).toEqual(["Versioned"]);
  });

  it("falls back to @service namespace", async () => {
    expect((await select(`@service namespace Api {} namespace Other {}`)).names).toEqual(["Api"]);
  });

  it("reports several candidate namespaces", async () => {
    expect(await select(`@service namespace A {} @service namespace B {}`)).toEqual({ names: [], diagnostics: ["typespec-sdkgen/root-namespace"] });
  });
});
