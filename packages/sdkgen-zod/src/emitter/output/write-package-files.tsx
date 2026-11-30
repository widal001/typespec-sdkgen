/** `writePackageFiles()`: the files at the output root: `versions.ts`, `registry.ts`, `_types.ts`. */
import type { Children } from "@alloy-js/core";
import * as ts from "@alloy-js/typescript";
import { CONTRACT_VERSION, HEADER, versionDir } from "./layout.js";

/** The root files, for the versions that have a number (oldest first). */
export function writePackageFiles(versions: string[], routes: boolean): Children {
  return (
    <>
      <ts.SourceFile path="versions.ts" headerComment={HEADER}>
        {versionsSource(versions)}
      </ts.SourceFile>
      <ts.SourceFile path="registry.ts" headerComment={HEADER}>
        {registrySource(versions, routes)}
      </ts.SourceFile>
      <ts.SourceFile path="_types.ts" headerComment={HEADER}>
        {TYPES_SOURCE}
      </ts.SourceFile>
    </>
  );
}

function versionsSource(versions: string[]): string {
  const latest = versions.at(-1);
  return [
    `export const CONTRACT_VERSION = ${JSON.stringify(CONTRACT_VERSION)} as const;`,
    "",
    `export const VERSIONS = [${versions.map((v) => JSON.stringify(v)).join(", ")}] as const;`,
    "export type Version = (typeof VERSIONS)[number];",
    "",
    latest ? `export const LATEST_VERSION = ${JSON.stringify(latest)} as const satisfies Version;` : "",
    "",
  ].join("\n");
}

function registrySource(versions: string[], routes: boolean): string {
  const lines = ['import type { Version } from "./versions.js";'];
  for (const v of versions) {
    const dir = versionDir(v);
    lines.push(`import * as ${dir} from "./${dir}/index.js";`);
    if (routes) lines.push(`import { routes as routes_${dir} } from "./${dir}/routes.js";`);
  }
  lines.push("", "export const schemas = {");
  for (const v of versions) lines.push(`  ${JSON.stringify(v)}: ${versionDir(v)},`);
  lines.push("} as const satisfies Record<Version, unknown>;", "");
  if (routes) {
    lines.push("export const routes = {");
    for (const v of versions) lines.push(`  ${JSON.stringify(v)}: routes_${versionDir(v)},`);
    lines.push("} as const satisfies Record<Version, unknown>;", "");
  }
  lines.push("export type SchemasFor<V extends Version> = (typeof schemas)[V];");
  if (routes) lines.push("export type RoutesFor<V extends Version> = (typeof routes)[V];");
  lines.push("", `export { ${versions.map(versionDir).join(", ")} };`);
  lines.push('export * from "./versions.js";');
  lines.push('export type { HttpMethod, RouteSpec, RouteTable } from "./_types.js";', "");
  return lines.join("\n");
}

const TYPES_SOURCE = `// Emitter-owned shared types. Declarative only: no runtime logic.
import type { z } from "zod";

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** Describes one HTTP operation in a version's route table. */
export interface RouteSpec {
  readonly operationId: string;
  readonly method: HttpMethod;
  /** RFC 6570 level-1 template, e.g. \`/widgets/{widgetId}\`. */
  readonly path: string;
  /** TypeSpec \`@tag\`s, including the compliance tier: \`required\`, \`optional\`, or \`experimental\`. */
  readonly tags: readonly string[];
  readonly pathParams?: z.ZodObject;
  readonly query?: z.ZodObject;
  readonly body?: z.ZodType;
  /** Response body schema keyed by HTTP status code. */
  readonly responses: { readonly [status: number]: z.ZodType };
}

/** A version's route table: resource (interface/namespace) -> operation name -> spec. */
export type RouteTable = { readonly [resource: string]: { readonly [operation: string]: RouteSpec } };
`;
