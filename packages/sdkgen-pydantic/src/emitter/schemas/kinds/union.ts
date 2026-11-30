/** `generateUnion()`: a named union's type alias, with the classes extracted from it first. */
import type { UnionDefinition } from "typespec-sdkgen";
import { docstring } from "../../utils/python-module.js";
import { pyLiteral } from "../../utils/python-names.js";
import { generateExtractedModels, type ExtractedModel } from "../extract-anonymous-models.js";
import type { ModuleState } from "../generate-schemas-module.js";
import { generateTypeExpression, type TypeExpressionPlace } from "../generate-type-expression.js";

const TYPING = "typing";

export function generateUnion(decl: UnionDefinition, state: ModuleState): string[] {
  const place: TypeExpressionPlace = { eager: true, path: decl.name };
  const extracted: ExtractedModel[] = [];
  let value = generateTypeExpression({ kind: "union", variants: decl.variants, discriminator: decl.discriminator }, place, state, extracted);
  if (decl.nullable) value = `${state.module.from(TYPING, "Optional")}[${value}]`;
  if (decl.examples) value = `${state.module.from(TYPING, "Annotated")}[${value}, ${state.module.from("pydantic", "Field")}(examples=${pyLiteral(decl.examples)})]`;
  return [...generateExtractedModels(extracted, place, state), `${decl.name} = ${value}`, ...docstring(decl.doc, "")];
}
