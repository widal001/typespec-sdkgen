/** A named union → `UnionDefinition`. */
import type { Union } from "@typespec/compiler";
import type { SchemaDefinitionBase, UnionDefinition } from "../../types.js";
import { buildUnionExpression } from "../build-type-expression.js";
import type { SchemaContext } from "../schema-context.js";

export function buildUnionDefinition(type: Union, base: SchemaDefinitionBase, ctx: SchemaContext): UnionDefinition {
  const ref = buildUnionExpression(type, ctx);
  const nullable = ref.kind === "nullable";
  const inner = nullable ? ref.type : ref;
  return {
    ...base,
    kind: "union",
    nullable,
    variants: inner.kind === "union" ? inner.variants : [inner],
    discriminator: inner.kind === "union" ? inner.discriminator : undefined,
  };
}
