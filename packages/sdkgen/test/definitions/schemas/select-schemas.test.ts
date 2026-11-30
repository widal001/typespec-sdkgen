import { describe, expect, it } from "vitest";
import type { VersionDefinition } from "../../../src/index.js";
import { buildAllDefinitions } from "../../../src/index.js";
import { Tester } from "../../tester.js";
import { build, model, names } from "../../build.js";

describe("selectSchemas", () => {
  it("selects included roots plus types they reference", async () => {
    const { version } = await build(`
      namespace Internal { model Secret {} model Shared {} }
      @SdkGen.include namespace Public { model Visible { s: Internal.Shared } @SdkGen.exclude model Hidden {} }`);
    expect(names(version).sort()).toEqual(["Shared", "Visible"]);
  });

  it("uses a model's own @added over one copied from its `is` source", async () => {
    const { program } = await Tester.compile(`
      @Versioning.versioned(Versions) @service namespace Api;
      enum Versions { v1: "1.0.0", v2: "2.0.0" }
      @Versioning.added(Versions.v1) model IdT<C extends string> { code?: C }
      @Versioning.added(Versions.v2) model FonId is IdT<"fon">;
      @Versioning.added(Versions.v1) model EinId is IdT<"ein">;`);
    const [[sdk]] = buildAllDefinitions(program);
    const [v1, v2] = sdk!.versions as [VersionDefinition, VersionDefinition];
    expect(names(v1).sort()).toEqual(["EinId", "IdT"]);
    expect(names(v2).sort()).toEqual(["EinId", "FonId", "IdT"]);
  });

  it("leaves out an excluded template, and the types only it uses", async () => {
    for (const code of [
      `enum S { a } @SdkGen.exclude model WrapT<T> { value: T; s: S } @SdkGen.exclude enum Unused { b } model Uses { a: string }`,
      `enum S { a } model WrapT<T> { value: T; s: S } @@SdkGen.exclude(WrapT); @@SdkGen.exclude(S); model Uses { a: string }`,
    ]) {
      const { version } = await build(code);
      expect(names(version)).toEqual(code.includes("@@") ? ["Uses"] : ["S", "Uses"]);
    }
  });
});

describe("selectSchemas: models made only of HTTP metadata", () => {
  const spec = `
    using Http;
    model Headers { @header("X-Version") version?: string; @header requestId?: string }
    model Params { @path id: string; @query verbose?: boolean }
    model Report { ...Headers; healthy: boolean }
    model Nothing {}
    @route("/r/{id}") @get op read(...Headers, ...Params): Report;`;

  it("leaves out a model of only headers or only parameters", async () => {
    const { version } = await build(spec);
    expect(names(version)).not.toContain("Headers");
    expect(names(version)).not.toContain("Params");
  });

  it("keeps a model that spreads one, with only its body properties", async () => {
    const { version } = await build(spec);
    expect(model(version, "Report").properties.map((p) => p.name)).toEqual(["healthy"]);
  });

  it("keeps a model with no properties at all", async () => {
    const { version } = await build(spec);
    expect(names(version)).toContain("Nothing");
  });

  it("warns when a body property's type is one, and still generates it", async () => {
    const { version, diagnostics } = await build(`
      using Http;
      model Headers { @header("X-Version") version?: string }
      model Wrapper { headers: Headers }`);
    expect(diagnostics.map((d) => (d as { code: string; message: string }).message)).toEqual([
      "Api.Headers has only HTTP metadata (headers, parameters or a status code), but Api.Wrapper uses it as a body type. It's generated as an object with no properties.",
    ]);
    expect(names(version)).toContain("Headers");
  });
});
