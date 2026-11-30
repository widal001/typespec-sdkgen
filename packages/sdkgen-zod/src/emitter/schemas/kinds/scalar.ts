/**
 * `generateScalar()`: the initializer of a scalar's `<Name>Schema`. Also the UUID check a
 * property inlines when its format differs from its scalar's, and the local name of a
 * `@SdkGen.Zod.runtimeSchema` import.
 */
import type { Children } from "@alloy-js/core";
import type { ScalarDefinition, UuidFormat, VersionDefinition } from "typespec-sdkgen";
import { runtimeSchemaOf } from "../../../decorators.js";
import { zod } from "../../../zod.js";
import { generateConstraints } from "../generate-constraints.js";
import { generateTypeExpression } from "../generate-type-expression.js";

export function generateScalar(decl: ScalarDefinition, version: VersionDefinition): Children {
  const runtime = runtimeSchemaOf(decl);
  if (runtime) return runtimeAlias(runtime.exportName);
  if (decl.settings.uuidFormat) return generateUuid(decl.settings.uuidFormat.value);
  // A pattern or length constraint on a date/time scalar would apply to its string form;
  // the Zod ISO helpers already check the format, so only plain strings get `.regex()`.
  const base = generateTypeExpression(decl.base, version);
  const { format: _format, ...constraints } = decl.constraints;
  return [base, ...generateConstraints(constraints)];
}

/** `z.uuid()`, or `z.guid()` for the loose format. */
export function generateUuid(format: UuidFormat): Children {
  return [zod.z, format === "loose" ? ".guid()" : ".uuid()"];
}

/** The local name a `@SdkGen.Zod.runtimeSchema` import is bound to. */
export function runtimeAlias(exportName: string): string {
  return `_runtime_${exportName}`;
}
