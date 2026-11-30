/** Which types in a version get a generated schema of their own. */
import type { Namespace, Program } from "@typespec/compiler";
import { getVersions } from "@typespec/versioning";
import { getInclusion, hasInclusions } from "../../decorators/selection.js";
import type { DeclarationType } from "../types.js";
import { isInVersion, isMemberInVersion } from "../versions/availability.js";
import { isMetadataOnlyModel } from "./typespec-helpers.js";

/**
 * The types in `root` (projected to `version`) that get a schema, in declaration order:
 * each namespace's scalars, enums, unions and models, then its sub-namespaces.
 *
 * - `@SdkGen.exclude` removes a type; once anything has `@SdkGen.include`, only included
 *   types are selected.
 * - A type the version builder finds through a selected one is generated anyway.
 * - The enum listing the namespace's versions is never selected.
 * - A union with no variants in the version isn't selected.
 * - Nor is a model made only of HTTP metadata (headers, parameters, a status code): a
 *   route's parameters and response headers, never a body.
 */
export function selectSchemas(program: Program, root: Namespace, version: string | undefined): DeclarationType[] {
  const filtered = hasInclusions(program, root);
  const versionsEnum = getVersions(program, root)[1]?.getVersions()[0]?.enumMember.enum;
  const versionOrder = getVersions(program, root)[1]?.getVersions().map((v) => v.value) ?? [];
  const selected: DeclarationType[] = [];
  const walk = (ns: Namespace) => {
    const members: DeclarationType[] = [...ns.scalars.values(), ...ns.enums.values(), ...ns.unions.values(), ...ns.models.values()];
    for (const type of members) {
      if (type.kind === "Enum" && versionsEnum && type.node === versionsEnum.node) continue;
      if (version && !isInVersion(type, version, versionOrder)) continue;
      if (type.kind === "Union" && ![...type.variants.values()].some((v) => isMemberInVersion(v, version, versionOrder))) continue;
      if (type.kind === "Model" && isMetadataOnlyModel(program, type)) continue;
      const inclusion = getInclusion(program, type);
      if (inclusion === "exclude" || (filtered && inclusion !== "include")) continue;
      selected.push(type);
    }
    for (const child of ns.namespaces.values()) walk(child);
  };
  walk(root);
  return selected;
}
