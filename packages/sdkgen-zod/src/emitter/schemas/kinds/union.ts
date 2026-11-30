/** `generateUnion()`: the initializer of a named union's `<Name>Schema`. */
import type { Children } from "@alloy-js/core";
import type { UnionDefinition, VersionDefinition } from "typespec-sdkgen";
import { generateTypeExpression } from "../generate-type-expression.js";

export function generateUnion(decl: UnionDefinition, version: VersionDefinition): Children {
  const expr = generateTypeExpression({ kind: "union", variants: decl.variants, discriminator: decl.discriminator }, version);
  return decl.nullable ? [expr, ".nullable()"] : expr;
}
