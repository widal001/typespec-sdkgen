/** `generateEnum()`: the initializer of an enum's `<Name>Schema`. */
import type { Children } from "@alloy-js/core";
import type { EnumDefinition } from "typespec-sdkgen";
import { zod } from "../../../zod.js";
import { join } from "../../utils/alloy-children.js";

export function generateEnum(decl: EnumDefinition): Children {
  return decl.members.every((m) => typeof m.value === "string")
    ? [z(), ".enum([", join(decl.members.map((m) => literal(m.value))), "])"]
    : [z(), ".union([", join(decl.members.map((m) => [z(), ".literal(", literal(m.value), ")"])), "])"];
}

const z = (): Children => zod.z;
const literal = (value: string | number | boolean) => JSON.stringify(value);
