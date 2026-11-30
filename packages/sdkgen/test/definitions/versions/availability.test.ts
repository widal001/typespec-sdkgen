import { describe, expect, it } from "vitest";
import { buildAllDefinitions, type ModelDefinition, type UnionDefinition, type VersionDefinition } from "../../../src/index.js";
import { named, names } from "../../build.js";
import { Tester } from "../../tester.js";

/** Members added in 2.0.0 inside template declarations, and a union whose variants all are. */
const spec = `
  using Http;
  @Versioning.versioned(Versions)
  @service
  namespace Api;
  enum Versions { v1: "1.0.0", v2: "2.0.0" }
  @Versioning.added(Versions.v2) model Later { a: string }
  @Versioning.added(Versions.v2) model Gone { message: string }
  model BoxT<X> { value: X; @Versioning.added(Versions.v2) later?: Later }
  union OrErrorT<R> { R, @Versioning.added(Versions.v2) Gone }
  union OnlyLater { @Versioning.added(Versions.v2) later: Later, @Versioning.added(Versions.v2) gone: Gone }
  @route("/box") @get op box(): BoxT<string>;
  @route("/maybe") @get op maybe(): OrErrorT<BoxT<string>>;`;

async function versions(): Promise<[VersionDefinition, VersionDefinition]> {
  const { program } = await Tester.compile(spec);
  const [[sdk], diagnostics] = buildAllDefinitions(program);
  expect(diagnostics).toEqual([]);
  return sdk!.versions as [VersionDefinition, VersionDefinition];
}

describe("versioning inside template declarations", () => {
  it("leaves a template's property out of versions before it was added", async () => {
    const [v1, v2] = await versions();
    expect((named(v1, "BoxT") as ModelDefinition).properties.map((p) => p.name)).toEqual(["value"]);
    expect((named(v2, "BoxT") as ModelDefinition).properties.map((p) => p.name)).toEqual(["value", "later"]);
  });

  it("leaves a template union's variant out of versions before it was added", async () => {
    const [v1, v2] = await versions();
    expect((named(v1, "OrErrorT") as UnionDefinition).variants).toHaveLength(1);
    expect((named(v2, "OrErrorT") as UnionDefinition).variants).toHaveLength(2);
  });

  it("declares no model only those members reach before it was added", async () => {
    const [v1] = await versions();
    expect(names(v1)).not.toContain("Later");
    expect(names(v1)).not.toContain("Gone");
  });
});

describe("unions whose variants were added later", () => {
  it("aren't declared in versions where they have no variants", async () => {
    const [v1, v2] = await versions();
    expect(names(v1)).not.toContain("OnlyLater");
    expect(names(v2)).toContain("OnlyLater");
  });
});
