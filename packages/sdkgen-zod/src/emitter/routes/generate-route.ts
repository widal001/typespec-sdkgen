/** `generateRoute()`: one route's entry in the `routes` table. `routeKey()` names its scoped schemas. */
import { refkey, type Children, type Refkey } from "@alloy-js/core";
import type { RouteDefinition, VersionDefinition } from "typespec-sdkgen";
import { generateTypeExpression } from "../schemas/generate-type-expression.js";
import { join } from "../utils/alloy-children.js";

export function generateRoute(op: RouteDefinition, version: VersionDefinition): Children {
  const fields: Children[] = [
    ["operationId: ", JSON.stringify(op.operationId)],
    ["method: ", JSON.stringify(op.method)],
    ["path: ", JSON.stringify(op.path)],
    ["tags: ", JSON.stringify(op.tags)],
  ];
  if (op.pathParams.length) fields.push(["pathParams: ", routeKey(version, op, "PathParams")]);
  if (op.query.length) fields.push(["query: ", routeKey(version, op, "Query")]);
  if (op.body) fields.push(["body: ", op.body.kind === "anonymousModel" ? routeKey(version, op, "Body") : generateTypeExpression(op.body, version)]);
  const responses = op.responses.filter((r) => r.body && typeof r.status === "number");
  fields.push(["responses: {", join(responses.map((r) => [String(r.status), ": ", generateTypeExpression(r.body!, version)])), "}"]);
  return [op.name, ": {", join(fields), "}"];
}

/** The refkey of a route's `PathParams`, `Query` or `Body` schema in one version (an operation ID repeats across versions). */
export function routeKey(version: VersionDefinition, op: RouteDefinition, part: string): Refkey {
  return refkey(version, op.operationId, `zod-route-${part}`);
}
