import { describe, expect, it } from "vitest";
import { buildAllDefinitions } from "../../../src/index.js";
import { Tester } from "../../tester.js";
import { buildVersions, versionedSpec } from "./versioned-spec.js";

describe("selectVersions", () => {
  it("selects versions with the versions option", async () => {
    expect((await buildVersions("latest")).versions.map((v) => v.number)).toEqual(["2.0.0"]);
    expect((await buildVersions(["1.0.0"])).versions.map((v) => v.number)).toEqual(["1.0.0"]);
  });

  it("reports an unknown version", async () => {
    const { program } = await Tester.compile(versionedSpec);
    const [, diagnostics] = buildAllDefinitions(program, { versions: ["9.9.9"] });
    expect(diagnostics.map((d) => d.code)).toEqual(["typespec-sdkgen/unknown-version"]);
  });
});
