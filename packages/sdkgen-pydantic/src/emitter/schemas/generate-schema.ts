/** `generateSchema()`: one schema's statements, from its kind in `kinds/`. */
import type { SchemaDefinition } from "typespec-sdkgen";
import type { ModuleState } from "./generate-schemas-module.js";
import { generateEnum } from "./kinds/enum.js";
import { generateModel } from "./kinds/model.js";
import { generateScalar } from "./kinds/scalar.js";
import { generateUnion } from "./kinds/union.js";

export function generateSchema(decl: SchemaDefinition, state: ModuleState): string[] {
  switch (decl.kind) {
    case "model":
      return generateModel(decl, state);
    case "scalar":
      return generateScalar(decl, state);
    case "enum":
      return generateEnum(decl, state);
    case "union":
      return generateUnion(decl, state);
  }
}
