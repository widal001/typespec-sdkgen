/** One HTTP operation → `RouteDefinition`, for a version's route table. */
import { getAllTags, getEffectiveModelType, type ModelProperty, type Program, type Type } from "@typespec/compiler";
import { isHeader, isStatusCode, type HttpOperation } from "@typespec/http";
import { buildPropertyDefinition, buildTypeExpression } from "../schemas/build-type-expression.js";
import type { SchemaContext } from "../schemas/schema-context.js";
import type { RouteDefinition } from "../types.js";

/** Every schema the route uses is recorded with `ctx.use`, so the version builds it. */
export function buildRouteDefinition(http: HttpOperation, ctx: SchemaContext): RouteDefinition {
  const { program } = ctx;
  const op = http.operation;
  const container = op.interface ?? op.namespace;
  const containerName = container?.name ?? "";
  const params = http.parameters.parameters;
  const body = http.parameters.body;
  const responses: RouteDefinition["responses"] = [];
  for (const response of http.responses) {
    const codes = response.statusCodes;
    const status = codes === "*" ? "default" : typeof codes === "number" ? codes : codes.start;
    const bodyType = response.responses.find((r) => r.body)?.body?.type;
    responses.push({ status, body: bodyType ? buildTypeExpression(namedModel(program, bodyType), ctx) : undefined });
  }
  return {
    group: containerName.charAt(0).toLowerCase() + containerName.slice(1),
    name: op.name,
    operationId: `${containerName}_${op.name}`,
    exportName: `${capitalize(containerName)}${capitalize(op.name)}`,
    method: http.verb.toUpperCase() as RouteDefinition["method"],
    path: http.path,
    tags: getAllTags(program, op) ?? [],
    pathParams: params.filter((p) => p.type === "path").map((p) => buildPropertyDefinition(p.param, ctx)),
    query: params.filter((p) => p.type === "query").map((p) => buildPropertyDefinition(p.param, ctx)),
    body: body ? buildTypeExpression(namedModel(program, body.type), ctx) : undefined,
    responses,
  };
}

/**
 * HTTP hands back an anonymous copy of a model once it strips metadata (`@statusCode`,
 * `@header`) from a response. Map it back to the named model it came from.
 */
function namedModel(program: Program, type: Type): Type {
  if (type.kind !== "Model" || type.name) return type;
  const effective = getEffectiveModelType(program, type, (p: ModelProperty) => !isStatusCode(program, p) && !isHeader(program, p));
  return effective.name ? effective : type;
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
