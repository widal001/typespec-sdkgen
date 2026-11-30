/** `generateModel()`: the initializer of a model's `<Name>Schema`; a factory for a template. */
import type { Children } from "@alloy-js/core";
import type { ModelDefinition, VersionDefinition } from "typespec-sdkgen";
import { zod } from "../../../zod.js";
import { join } from "../../utils/alloy-children.js";
import { generateModelShape, generateTypeExpression, type TemplateParameters } from "../generate-type-expression.js";

export function generateModel(decl: ModelDefinition, version: VersionDefinition): Children {
  return decl.templateParameters ? templateExpr(decl, version) : modelExpr(decl, version);
}

/** The initializer of a model's `<Name>Schema` (not a template). */
function modelExpr(decl: ModelDefinition, version: VersionDefinition, templateParameters?: TemplateParameters): Children {
  if (decl.templateInstance) {
    const source = generateTypeExpression(decl.templateInstance, version, templateParameters);
    if (!decl.properties.length && decl.settings.unknownProps?.value === "drop" && !decl.additionalProperties) return source;
    return generateModelShape(decl, version, templateParameters, source);
  }
  if (decl.base) return generateModelShape(decl, version, templateParameters, generateTypeExpression(decl.base, version, templateParameters));
  return generateModelShape(decl, version, templateParameters);
}

/** Factory argument identifiers for a template's parameters. */
function templateParams(decl: ModelDefinition): TemplateParameters {
  return new Map(
    (decl.templateParameters ?? []).map((p) => [p.name, p.name.charAt(0).toLowerCase() + p.name.slice(1) + "Schema"]),
  );
}

/** `<Id extends z.ZodType, …>(id: Id, …) => …` for a template declaration. */
function templateExpr(decl: ModelDefinition, version: VersionDefinition): Children {
  const params = templateParams(decl);
  const typeParams = join((decl.templateParameters ?? []).map((p) => [p.name, " extends ", z(), ".ZodType"]));
  const args = join([...params].map(([type, id]) => `${id}: ${type}`));
  return ["<", typeParams, ">(", args, ") => ", modelExpr(decl, version, params)];
}

const z = (): Children => zod.z;
