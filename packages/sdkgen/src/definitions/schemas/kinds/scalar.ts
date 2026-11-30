/** A scalar outside the standard library → `ScalarDefinition`. */
import type { Scalar } from "@typespec/compiler";
import { isUuidScalar, resolveUuidFormat } from "../../../settings/resolve.js";
import type { ScalarDefinition, SchemaDefinitionBase } from "../../types.js";
import { buildConstraints } from "../build-constraints.js";
import { buildTypeExpression } from "../build-type-expression.js";
import type { SchemaContext } from "../schema-context.js";
import { fullNameOf, isStd } from "../typespec-helpers.js";

export function buildScalarDefinition(type: Scalar, base: SchemaDefinitionBase, ctx: SchemaContext): ScalarDefinition {
  const uuid = isUuidScalar(ctx.program, type);
  let builtin: Scalar = type;
  while (!isStd(builtin) && builtin.baseScalar) builtin = builtin.baseScalar;
  return {
    ...base,
    kind: "scalar",
    base: type.baseScalar ? buildTypeExpression(type.baseScalar, ctx) : { kind: "builtInType", fullName: `TypeSpec.${type.name}` },
    builtInType: isStd(builtin) ? `TypeSpec.${builtin.name}` : fullNameOf(builtin),
    constraints: buildConstraints(ctx.program, type),
    settings: uuid ? { ...base.settings, uuidFormat: resolveUuidFormat(ctx.program, type, { scopes: ctx.scopes, config: ctx.config }) } : base.settings,
  };
}
