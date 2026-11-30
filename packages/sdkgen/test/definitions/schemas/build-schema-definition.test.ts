import { describe, expect, it } from "vitest";
import { buildAllDefinitions } from "../../../src/index.js";
import { Tester } from "../../tester.js";
import { build, named, model, names } from "../../build.js";

describe("buildSchemaDefinition", () => {
  it("capitalizes names and keeps template names as they are", async () => {
    const { version } = await build(`
      @pattern("^[0-9]{9}$") scalar samUEI extends string;
      model PaginatedT<T> { items: T[] }
      model Foo { a: samUEI; b: PaginatedT<string> }`);
    expect(names(version)).toEqual(expect.arrayContaining(["SamUEI", "PaginatedT", "Foo"]));
  });

  it("applies language name override only in that language", async () => {
    const { program } = await Tester.compile(`@service namespace Api; model ArrayOperators {}`);
    const target = program.getGlobalNamespaceType().namespaces.get("Api")!.models.get("ArrayOperators")!;
    const key = Symbol.for("typespec-sdkgen.setting.name");
    program.stateMap(key).set(target, new Map([["pydantic", { value: "ArrayOperator", decorator: "SdkGen.Pydantic.name" }]]));
    expect(names(buildAllDefinitions(program, {}, { scopes: ["pydantic"] })[0][0]!.versions[0]!)).toEqual(["ArrayOperator"]);
    expect(names(buildAllDefinitions(program, {}, { scopes: ["zod"] })[0][0]!.versions[0]!)).toEqual(["ArrayOperators"]);
  });

  it("records source of each schema name", async () => {
    const { program } = await Tester.compile(`
      @service namespace Api;
      model Plain {}
      @friendlyName("Friendly") model Named {}
      model Renamed {}`);
    // Simulate `@SdkGen.Zod.name("Short")` by writing the shared store directly.
    const renamed = program.getGlobalNamespaceType().namespaces.get("Api")!.models.get("Renamed")!;
    program.stateMap(Symbol.for("typespec-sdkgen.setting.name")).set(renamed, new Map([["zod", { value: "Short", decorator: "SdkGen.Zod.name" }]]));
    const [[sdk]] = buildAllDefinitions(program, {}, { scopes: ["zod"] });
    const version = sdk!.versions[0]!;
    expect(named(version, "Plain")!.settings.name).toEqual({ value: "Plain", source: { kind: "default" } });
    expect(named(version, "Friendly")!.settings.name).toEqual({ value: "Friendly", source: { kind: "spec", target: "Api.Named" } });
    expect(named(version, "Short")!.settings.name).toEqual({
      value: "Short",
      source: { kind: "decorator", scope: "zod", target: "Api.Renamed", targetKind: "model" },
    });
  });

  it("merges model name and unknownProps settings", async () => {
    const { version } = await build(`@SdkGen.unknownProps("reject") model Foo {}`);
    expect(Object.keys(model(version, "Foo").settings).sort()).toEqual(["name", "unknownProps"]);
  });
});

describe("buildSchemaDefinition: @SdkGen.name", () => {
  it("renames schema in every language, above @friendlyName", async () => {
    const code = `
      @SdkGen.name("Shared") model A {}
      @SdkGen.name("Shared2") @friendlyName("Friendly") model B {}`;
    const { version } = await build(code);
    expect(names(version)).toEqual(["Shared", "Shared2"]);
    expect(named(version, "Shared")!.settings.name).toEqual({
      value: "Shared",
      source: { kind: "decorator", scope: "shared", target: "Api.A", targetKind: "model" },
    });
  });

  it("lets a language's name win over the shared one", async () => {
    const { program } = await Tester.compile(`@service namespace Api; @SdkGen.name("Shared") model A {}`);
    const a = program.getGlobalNamespaceType().namespaces.get("Api")!.models.get("A")!;
    const key = Symbol.for("typespec-sdkgen.setting.name");
    (program.stateMap(key).get(a) as Map<string, unknown>).set("zod", { value: "ZodOnly", decorator: "SdkGen.Zod.name" });
    const [[sdk]] = buildAllDefinitions(program, {}, { scopes: ["zod"] });
    expect(names(sdk!.versions[0]!)).toEqual(["ZodOnly"]);
    const [[shared]] = buildAllDefinitions(program, {}, { scopes: ["pydantic"] });
    expect(names(shared!.versions[0]!)).toEqual(["Shared"]);
  });
});

describe("buildSchemaDefinition: TypeSpec name and language settings", () => {
  it("keeps the TypeSpec name next to the generated one", async () => {
    const { version } = await build(`@SdkGen.name("Renamed") model Original {}`);
    expect(named(version, "Renamed")).toMatchObject({ name: "Renamed", typeSpecName: "Original" });
  });

  it("resolves a language's own settings for that language only", async () => {
    const { program } = await Tester.compile(`@service namespace Api; scalar isoDate extends plainDate;`);
    const isoDate = program.getGlobalNamespaceType().namespaces.get("Api")!.scalars.get("isoDate")!;
    // Simulate `@SdkGen.Zod.runtimeSchema("./runtime.js", "DateSchema")` recording into the shared store.
    const value = { module: "./runtime.js", exportName: "DateSchema" };
    program.stateMap(Symbol.for("typespec-sdkgen.setting.runtimeSchema")).set(isoDate, new Map([["zod", { value, decorator: "SdkGen.Zod.runtimeSchema" }]]));
    program.stateMap(Symbol.for("typespec-sdkgen.setting-names")).set(isoDate, new Set(["runtimeSchema"]));
    const settingsFor = (scope: string) => buildAllDefinitions(program, {}, { scopes: [scope] })[0][0]!.versions[0]!.schemas.get("Api.isoDate")!.settings;
    expect(settingsFor("zod").runtimeSchema).toEqual({
      value,
      source: { kind: "decorator", scope: "zod", target: "Api.isoDate", targetKind: "scalar" },
    });
    expect(settingsFor("pydantic").runtimeSchema).toBeUndefined();
  });
});

describe("buildSchemaDefinition: examples", () => {
  it("keeps type examples as wire-format JSON", async () => {
    const { version } = await build(`
      @example(#{ oppId: "abc", openedAt: utcDateTime.fromISO("2025-01-02T03:04:05Z") })
      model Opp { @encodedName("application/json", "id") oppId: string; openedAt: utcDateTime }
      @example("30a12e5e-5940-4c08-921c-17a8960fcf4b") @format("uuid") scalar uuid extends string;
      model Plain {}`);
    expect(named(version, "Opp")!.examples).toEqual([{ id: "abc", openedAt: "2025-01-02T03:04:05Z" }]);
    expect(named(version, "Uuid")!.examples).toEqual(["30a12e5e-5940-4c08-921c-17a8960fcf4b"]);
    expect(named(version, "Plain")!.examples).toBeUndefined();
  });

  it("lists examples in declaration order", async () => {
    const { version } = await build(`@example("first") @example("second") @example("third") scalar code extends string;`);
    expect(named(version, "Code")!.examples).toEqual(["first", "second", "third"]);
  });
});
