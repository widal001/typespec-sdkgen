/** Which versions of a namespace each get their own generated module. */
import type { Diagnostic, Namespace, Program } from "@typespec/compiler";
import { getVersioningMutators, type VersionSnapshotMutation } from "@typespec/versioning";
import { createDiagnostic } from "../../lib.js";
import type { SdkGenOptions } from "../../options.js";

/**
 * The versions of `root` to generate, oldest first, from the `versions` option: `"all"`
 * (the default), `"latest"`, or a list of version values. `undefined` for an unversioned
 * namespace, which gets one module for the namespace as it is.
 */
export function selectVersions(
  program: Program,
  root: Namespace,
  select: SdkGenOptions["versions"] = "all",
): [VersionSnapshotMutation[] | undefined, readonly Diagnostic[]] {
  const mutators = getVersioningMutators(program, root);
  if (!mutators || mutators.kind === "transient") return [undefined, []];
  let snapshots = mutators.snapshots;
  const diagnostics: Diagnostic[] = [];
  if (select === "latest") {
    snapshots = snapshots.slice(-1);
  } else if (Array.isArray(select)) {
    const known = new Set(snapshots.map((s) => s.version.value));
    for (const v of select) {
      if (!known.has(v)) {
        diagnostics.push(
          createDiagnostic({
            code: "unknown-version",
            format: { version: v, known: [...known].join(", ") },
            target: root,
          }),
        );
      }
    }
    snapshots = snapshots.filter((s) => select.includes(s.version.value));
  }
  return [snapshots, diagnostics];
}
