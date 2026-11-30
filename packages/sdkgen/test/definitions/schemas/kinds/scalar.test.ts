import { describe, expect, it } from "vitest";
import { build, named } from "../../../build.js";

describe("buildScalarDefinition", () => {
  it("records built-in ancestor, constraints and UUID format", async () => {
    const { version } = await build(`
      @format("uuid") @SdkGen.uuidFormat("loose") scalar uuid extends string;
      scalar isoDate extends plainDate;
      @pattern("^[0-9]+$") scalar digits extends string;
      scalar id extends uuid;`);
    expect(named(version, "Uuid")).toMatchObject({ kind: "scalar", builtInType: "TypeSpec.string", settings: { uuidFormat: { value: "loose" } }, constraints: { format: "uuid" } });
    expect(named(version, "IsoDate")).toMatchObject({ builtInType: "TypeSpec.plainDate", base: { kind: "builtInType", fullName: "TypeSpec.plainDate" } });
    expect(named(version, "Digits")).toMatchObject({ constraints: { pattern: "^[0-9]+$" } });
    expect(named(version, "Id")).toMatchObject({ builtInType: "TypeSpec.string", settings: { uuidFormat: { value: "loose" } }, base: { kind: "schema" } });
  });
});
