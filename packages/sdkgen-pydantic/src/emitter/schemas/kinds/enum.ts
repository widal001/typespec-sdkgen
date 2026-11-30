/** `generateEnum()`: an enum's class. */
import type { EnumDefinition } from "typespec-sdkgen";
import { enumMemberName, pyLiteral } from "../../utils/python-names.js";
import { docstring } from "../../utils/python-module.js";
import type { ModuleState } from "../generate-schemas-module.js";

export function generateEnum(decl: EnumDefinition, state: ModuleState): string[] {
  const strings = decl.members.every((m) => typeof m.value === "string");
  const ints = decl.members.every((m) => typeof m.value === "number" && Number.isInteger(m.value));
  const kind = state.module.from("enum", strings ? "StrEnum" : ints ? "IntEnum" : "Enum");
  return [
    `class ${decl.name}(${kind}):`,
    ...docstring(decl.doc, "    "),
    ...decl.members.flatMap((m) => [`    ${enumMemberName(m.name)} = ${pyLiteral(m.value)}`, ...docstring(m.doc, "    ")]),
  ];
}
