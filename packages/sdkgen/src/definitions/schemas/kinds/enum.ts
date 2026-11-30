/** A named enum → `EnumDefinition`. */
import { getDoc, type Enum } from "@typespec/compiler";
import type { EnumDefinition, SchemaDefinitionBase } from "../../types.js";
import type { SchemaContext } from "../schema-context.js";

export function buildEnumDefinition(type: Enum, base: SchemaDefinitionBase, ctx: SchemaContext): EnumDefinition {
  return {
    ...base,
    kind: "enum",
    members: [...type.members.values()].map((m) => ({
      name: m.name,
      value: m.value ?? m.name,
      doc: getDoc(ctx.program, m),
    })),
  };
}
