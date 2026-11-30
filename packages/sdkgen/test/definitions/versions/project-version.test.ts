import { describe, expect, it } from "vitest";
import type { VersionDefinition } from "../../../src/index.js";
import { model, names } from "../../build.js";
import { buildVersions } from "./versioned-spec.js";

describe("projectVersion", () => {
  it("omits absent types and applies renames per version", async () => {
    const sdk = await buildVersions();
    expect(sdk.versions.map((v) => v.number)).toEqual(["1.0.0", "2.0.0"]);
    const [v1, v2] = sdk.versions as [VersionDefinition, VersionDefinition];
    expect(model(v1, "Opp").properties.map((p) => p.name)).toEqual(["title", "legacy"]);
    expect(model(v2, "Opp").properties.map((p) => p.name)).toEqual(["title", "funders"]);
    expect(names(v1).sort()).toEqual(["OldName", "Opp"]);
    expect(names(v2).sort()).toEqual(["NewName", "Opp", "OppIds"]);
  });

  it("keeps decorator settings on the projected types", async () => {
    const sdk = await buildVersions();
    for (const v of sdk.versions) expect(model(v, "Opp").settings.unknownProps?.value).toBe("reject");
  });
});
