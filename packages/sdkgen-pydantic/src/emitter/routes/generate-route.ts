/** `generateRoute()`: one route's `RouteSpec` entry, and the classes for its path parameters, query and body. */
import type { PropertyDefinition, RouteDefinition, TypeExpression, VersionDefinition } from "typespec-sdkgen";
import { generateExtractedModels, type ExtractedModel } from "../schemas/extract-anonymous-models.js";
import type { ModuleState } from "../schemas/generate-schemas-module.js";
import { generateModelShape, generateTypeExpression, type TypeExpressionPlace } from "../schemas/generate-type-expression.js";
import { pyString } from "../utils/python-names.js";

/**
 * The `RouteSpec(...)` entry for `op` in `ROUTES`, and the classes for its path parameters,
 * query and inline body, which go before `ROUTES`. Anonymous models in other bodies and in
 * responses are recorded in `responseModels`.
 */
export function generateRoute(op: RouteDefinition, state: ModuleState, responseModels: ExtractedModel[]): { entry: string; classes: string[] } {
  const baseName = state.baseClassName;
  const classes: string[] = [];
  const prefix = op.exportName;
  const fields: string[] = [
    `operation_id=${pyString(op.operationId)}`,
    `method=${pyString(op.method)}`,
    `path=${pyString(op.path)}`,
    `tags=(${op.tags.map(pyString).join(", ")}${op.tags.length === 1 ? "," : ""})`,
  ];
  const scoped = (suffix: string, properties: PropertyDefinition[], parameter = false) => {
    const name = `${prefix}${suffix}`;
    const place: TypeExpressionPlace = { path: name, parameter };
    const extracted: ExtractedModel[] = [];
    const lines = generateModelShape(
      { name, bases: [baseName], shape: { properties, settings: { unknownProps: { value: "drop", source: { kind: "default" } } } }, inherited: new Set(), nullable: new Set(), nullAsOmitted: new Set() },
      place,
      state,
      extracted,
    );
    // These aren't added to `__all__`, unlike the class they belong to.
    classes.push(...generateExtractedModels(extracted, place, state, false), ...lines, "", "");
    state.exports.push(name);
    return name;
  };
  if (op.pathParams.length) fields.push(`path_params=${scoped("PathParams", op.pathParams, true)}`);
  if (op.query.length) fields.push(`query=${scoped("Query", op.query, true)}`);
  if (op.body) {
    if (op.body.kind === "anonymousModel") fields.push(`body=${scoped("Body", op.body.shape.properties)}`);
    else fields.push(`body=${classExpr(op.body, `${prefix}Body`, state, responseModels)}`);
  }
  const responses = op.responses
    .filter((r) => r.body && typeof r.status === "number")
    .map((r) => `${r.status}: ${classExpr(r.body!, `${prefix}Response${r.status}`, state, responseModels)}`);
  fields.push(`responses={${responses.join(", ")}}`);
  const RouteSpec = state.module.from(".._types", "RouteSpec");
  const entry = `        ${pyString(op.name)}: ${RouteSpec}(\n${fields.map((f) => `            ${f},`).join("\n")}\n        ),`;
  return { entry, classes };
}

function isClassRef(ref: TypeExpression, version: VersionDefinition): boolean {
  if (ref.kind === "templateInstance") return true;
  if (ref.kind === "schema") return version.schemas.get(ref.fullName)?.kind === "model";
  return false;
}

/** A model class for a request or response body: the type itself, or a `RootModel` around it. */
function classExpr(ref: TypeExpression, path: string, state: ModuleState, extracted: ExtractedModel[]): string {
  const expr = generateTypeExpression(ref, { path, eager: false }, state, extracted);
  return isClassRef(ref, state.version) ? expr : `${state.module.from("pydantic", "RootModel")}[${expr}]`;
}
