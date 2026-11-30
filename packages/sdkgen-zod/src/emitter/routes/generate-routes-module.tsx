/**
 * `generateRoutesModule()`: a version's `routes.ts`: a schema for each route's path
 * parameters, query and inline body, then the `routes` table.
 */
import { For, type Children } from "@alloy-js/core";
import * as ts from "@alloy-js/typescript";
import type { RouteDefinition, VersionDefinition } from "typespec-sdkgen";
import { zod } from "../../zod.js";
import { generateModelShape, generateTypeExpression } from "../schemas/generate-type-expression.js";
import { join } from "../utils/alloy-children.js";
import { generateRoute, routeKey } from "./generate-route.js";

interface RouteSchema {
  op: RouteDefinition;
  part: "PathParams" | "Query" | "Body";
  value: Children;
}

export function generateRoutesModule(version: VersionDefinition): Children {
  const scoped: RouteSchema[] = [];
  for (const op of version.routes) {
    if (op.pathParams.length) {
      scoped.push({ op, part: "PathParams", value: generateModelShape({ properties: op.pathParams, settings: { unknownProps: { value: "drop", source: { kind: "default" } } } }, version, undefined, undefined, undefined, { parameters: true }) });
    }
    if (op.query.length) {
      scoped.push({ op, part: "Query", value: generateModelShape({ properties: op.query, settings: { unknownProps: { value: "drop", source: { kind: "default" } } } }, version, undefined, undefined, undefined, { parameters: true }) });
    }
    if (op.body?.kind === "anonymousModel") scoped.push({ op, part: "Body", value: generateTypeExpression(op.body, version) });
  }
  const groups = new Map<string, RouteDefinition[]>();
  for (const op of version.routes) groups.set(op.group, [...(groups.get(op.group) ?? []), op]);

  return (
    <>
      {'import type { RouteTable } from "../_types.js";\n\n'}
      <For each={scoped} doubleHardline>
        {(s) => {
          const base = `${s.op.exportName}${s.part}`;
          return (
            <>
              <ts.VarDeclaration export const name={`${base}Schema`} refkey={routeKey(version, s.op, s.part)}>
                {s.value}
              </ts.VarDeclaration>
              {";\n"}
              {["export type ", base, " = ", zod.z, ".infer<typeof ", routeKey(version, s.op, s.part), ">;"]}
            </>
          );
        }}
      </For>
      {scoped.length ? "\n\n" : ""}
      {["const _routes = {", join([...groups].map(([group, ops]) => [group, ": {", join(ops.map((op) => generateRoute(op, version))), "}"])), "} as const satisfies RouteTable;\n\n"]}
      {/* An interface, so declaration files (and registry.ts) refer to the table by name: see generateSchema. */ ""}
      {"type _Routes = typeof _routes;\nexport interface Routes extends _Routes {}\nexport const routes: Routes = _routes;\n"}
    </>
  );
}
