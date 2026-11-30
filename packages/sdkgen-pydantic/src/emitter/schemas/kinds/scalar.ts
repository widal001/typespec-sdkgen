/** `generateScalar()`: a scalar's type alias, with its constraints. */
import type { ScalarDefinition } from "typespec-sdkgen";
import { docstring } from "../../utils/python-module.js";
import { pyLiteral } from "../../utils/python-names.js";
import { generateConstraints } from "../generate-constraints.js";
import type { ModuleState } from "../generate-schemas-module.js";
import { generateTypeExpression } from "../generate-type-expression.js";

const TYPING = "typing";

export function generateScalar(decl: ScalarDefinition, state: ModuleState): string[] {
  const { module: mod } = state;
  let base: string;
  if (decl.settings.uuidFormat) base = mod.from("uuid", "UUID");
  // A scalar's base is never an anonymous model, so nothing is extracted from it.
  else base = generateTypeExpression(decl.base, { path: "", eager: true }, state, []);
  const { format: _f, ...c } = decl.constraints;
  const isString = decl.builtInType === "TypeSpec.string" && !decl.settings.uuidFormat;
  const args = generateConstraints(c);
  const examples = decl.examples ? `examples=${pyLiteral(decl.examples)}` : undefined;
  const metadata: string[] = [];
  if (args.length && isString) {
    metadata.push(`${mod.from("pydantic", "StringConstraints")}(${args.join(", ")})`);
    if (examples) metadata.push(`${mod.from("pydantic", "Field")}(${examples})`);
  } else if (args.length || examples) {
    metadata.push(`${mod.from("pydantic", "Field")}(${[...args, ...(examples ? [examples] : [])].join(", ")})`);
  }
  const value = metadata.length ? `${mod.from(TYPING, "Annotated")}[${base}, ${metadata.join(", ")}]` : base;
  return [`${decl.name} = ${value}`, ...docstring(decl.doc, "")];
}
