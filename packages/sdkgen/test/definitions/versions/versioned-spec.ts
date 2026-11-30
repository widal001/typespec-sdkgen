import { expect } from "vitest";
import { buildAllDefinitions, type NamespaceDefinition } from "../../../src/index.js";
import { Tester } from "../../tester.js";

/** A small versioned spec: a property added and one removed in 2.0.0, a model added, one renamed. */
export const versionedSpec = `
  @Versioning.versioned(Versions)
  @service
  namespace Api;
  enum Versions { v1: "1.0.0", v2: "2.0.0" }
  @SdkGen.unknownProps("reject")
  model Opp {
    title: string;
    @Versioning.added(Versions.v2) funders?: string[];
    @Versioning.removed(Versions.v2) legacy?: string;
  }
  @Versioning.added(Versions.v2) model OppIds { fon?: string }
  @Versioning.renamedFrom(Versions.v2, "OldName") model NewName {}`;

/** Build `versionedSpec` with the `versions` option, expecting no diagnostics. */
export async function buildVersions(select?: "all" | "latest" | string[]): Promise<NamespaceDefinition> {
  const { program } = await Tester.compile(versionedSpec);
  const [[sdk], diagnostics] = buildAllDefinitions(program, { versions: select });
  expect(diagnostics).toEqual([]);
  return sdk!;
}
