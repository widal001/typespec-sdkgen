import { describe, expect, it } from "vitest";
import { buildAllDefinitions } from "../../../src/index.js";
import { Tester } from "../../tester.js";

describe("buildNamespaceDefinition", () => {
  async function unversioned() {
    const { program } = await Tester.compile(`@service namespace Api.Inner { model X {} }`);
    return buildAllDefinitions(program)[0][0]!;
  }

  it("names namespace by its full name", async () => {
    expect((await unversioned()).fullName).toBe("Api.Inner");
  });

  it("builds one version for unversioned namespace", async () => {
    expect((await unversioned()).versions.map((v) => v.number)).toEqual([undefined]);
  });
});

describe("buildNamespaceDefinition: settings from emitter options", () => {
  it("applies option settings to every schema", async () => {
    const { program } = await Tester.compile(`
      @service namespace Api;
      @format("uuid") scalar uuid extends string;
      model Foo { a?: string; id: uuid }`);
    const options = { "unknown-props": "reject", "null-on-optional-props": "drop", "uuid-format": "loose" } as const;
    const [[definition]] = buildAllDefinitions(program, options);
    const schemas = definition!.versions[0]!.schemas;
    const foo = schemas.get("Api.Foo")!;
    expect(foo.kind === "model" && foo.settings.unknownProps?.value).toBe("reject");
    expect(foo.kind === "model" && foo.properties[0]!.settings.nullOnOptionalProps).toEqual({ value: "drop", source: { kind: "config" } });
    expect(schemas.get("Api.uuid")!.settings.uuidFormat).toEqual({ value: "loose", source: { kind: "config" } });
  });
});
