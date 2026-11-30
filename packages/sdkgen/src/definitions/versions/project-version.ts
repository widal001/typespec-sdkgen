/** The namespace as it stood at one version. */
import type { EnumMember, Namespace, Program } from "@typespec/compiler";
import { unsafe_mutateSubgraphWithNamespace } from "@typespec/compiler/experimental";
import type { VersionSnapshotMutation } from "@typespec/versioning";

/** The program's namespace as it stands in one version. */
export interface VersionProjection {
  /** The version's value (`"0.5.0"`), or `undefined` for an unversioned namespace. */
  version: string | undefined;
  /** The member of the `Versions` enum, for a versioned namespace. */
  member?: EnumMember;
  /**
   * The namespace projected to this version: types added later are missing, removed ones
   * are gone, and renamed or retyped ones have their name and type in this version. Every
   * type reached from it is a projected clone, so compare types by identity only within
   * one projection.
   */
  namespace: Namespace;
}

/** Project `root` to `snapshot`'s version; without a snapshot, the namespace as it is. */
export function projectVersion(program: Program, root: Namespace, snapshot?: VersionSnapshotMutation): VersionProjection {
  if (!snapshot) return { version: undefined, namespace: root };
  return {
    version: snapshot.version.value,
    member: snapshot.version.enumMember,
    namespace: unsafe_mutateSubgraphWithNamespace(program, [snapshot.mutator], root).type as Namespace,
  };
}
