/**
 * The TypeScript conformance suite: runtime checks any emitter's Zod output must pass.
 *
 * An emitter's test calls `describeConformance()` with its generated registry and the
 * expected output (`loadExpected()` on an `expected.json`). The suite knows nothing about
 * the spec it was generated from: every name and payload comes from the expectations.
 */
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { describe } from "vitest";
import { describeExamplesAndPatterns } from "./examples-and-patterns.js";
import { describeExports } from "./exports.js";
import { describeExtensibility } from "./extensibility.js";
import { describeParameters } from "./parameters.js";
import { describeRoutes } from "./routes.js";
import { describeScalars } from "./scalars.js";
import { describeVersions } from "./versions.js";
import { describeWireBehavior } from "./wire-behavior.js";

/** An emitter's output for one spec, and what it must contain. */
export interface GeneratedOutput {
  /** The emitter, for the suite's title. */
  name: string;
  /** The generated `registry.ts` module. */
  registry: Registry;
  expected: Expected;
}

export interface Registry {
  VERSIONS: readonly string[];
  LATEST_VERSION: string;
  CONTRACT_VERSION: string;
  schemas: Record<string, Record<string, unknown>>;
  routes: Record<string, Record<string, Record<string, RouteSpec>>>;
}

export interface RouteSpec {
  operationId: string;
  method: string;
  path: string;
  tags: readonly string[];
  pathParams?: unknown;
  query?: unknown;
  body?: unknown;
  responses: Record<number, unknown>;
}

export interface RouteRef {
  group: string;
  operation: string;
  method: string;
  path: string;
}

/** A schema in one version, and a payload for it. */
export interface PayloadCase {
  version: string;
  schema: string;
  payload: Record<string, unknown>;
}

export interface ValueCase {
  version: string;
  schema: string;
  value: unknown;
  reason: string;
}

export interface AcceptRejectTable {
  [key: string]: { accepts: unknown[]; rejects: unknown[] };
}

/** `expected.json`, with payload files read and version-ranged lists resolved per version. */
export interface Expected {
  versions: string[];
  /** Names each version exports and doesn't, without the TypeScript `Schema` suffix. */
  exports: Record<string, { present: string[]; absent: string[] }>;
  notExported: string[];
  extensible: Record<string, string[]>;
  customFields: (PayloadCase & { field: string; fieldSchema: string })[];
  examples: { schema: string; examples: unknown[] }[];
  patternMessages: { schema: string; value: string; message: string }[];
  routes: Record<string, { present: RouteRef[]; absent: RouteRef[] }>;
  wireBehavior: {
    roundTrips: PayloadCase[];
    olderPayloadParsesAsNewer: PayloadCase[];
    laterPropertiesDroppedByOlder: (PayloadCase & { properties: string[] })[];
    timestampsNeedTimezone: (PayloadCase & { property: string; accepts: string[]; rejects: string[] })[];
    optionalPropertiesDropNull: (PayloadCase & { properties: string[] })[];
    optionalPropertiesRejectNull: (PayloadCase & { properties: string[] })[];
    valid: ValueCase[];
    invalid: ValueCase[];
  };
  scalars: { version: string; schema: string; cases: AcceptRejectTable };
  parameters: {
    version: string;
    cases: AcceptRejectTable;
    parsesToJson: string[];
    query: { group: string; operation: string };
    path: { group: string; operation: string; value: Record<string, unknown>; parsed: Record<string, unknown> };
    body: { group: string; operation: string; accepts: unknown[]; rejects: unknown[] };
  };
}

export function describeConformance(output: GeneratedOutput) {
  describe(`conformance: ${output.name}`, () => {
    describeVersions(output);
    describeExports(output);
    describeExtensibility(output);
    describeExamplesAndPatterns(output);
    describeRoutes(output);
    describeWireBehavior(output);
    describeScalars(output);
    describeParameters(output);
  });
}

/** A schema export: its spec name with the TypeScript `Schema` suffix. */
export function schemaExport(name: string): string {
  return `${name}Schema`;
}

interface Ranged<T> {
  all: T[];
  added: Record<string, T[]>;
  removed: Record<string, T[]>;
}

/** Reads `expected.json` and the payload and case files it names (in `cases/` beside it). */
export function loadExpected(file: string): Expected {
  const cases = resolve(dirname(file), "cases");
  const read = (name: string) => JSON.parse(readFileSync(resolve(cases, name), "utf8"));
  const raw = JSON.parse(readFileSync(file, "utf8"));
  const versions: string[] = raw.versions;
  const withPayload = <T extends { payload: string }>(c: T) => ({ ...c, payload: read(c.payload) });
  const table = (name: string): AcceptRejectTable =>
    Object.fromEntries(Object.entries(read(name)).filter(([key]) => !key.startsWith("$"))) as AcceptRejectTable;
  const wb = raw.wireBehavior;
  return {
    versions,
    exports: resolveRanged(versions, raw.exports as Ranged<string>, (n) => n),
    notExported: raw.notExported,
    extensible: Object.fromEntries(
      Object.entries(resolveRanged(versions, raw.extensible as Ranged<string>, (n) => n)).map(([v, r]) => [v, r.present]),
    ),
    customFields: raw.customFields.map(withPayload),
    examples: raw.examples,
    patternMessages: raw.patternMessages,
    routes: resolveRanged(versions, raw.routes as Ranged<RouteRef>, (r) => `${r.group}.${r.operation}`),
    wireBehavior: {
      roundTrips: wb.roundTrips.map(withPayload),
      olderPayloadParsesAsNewer: wb.olderPayloadParsesAsNewer.map(withPayload),
      laterPropertiesDroppedByOlder: wb.laterPropertiesDroppedByOlder.map(withPayload),
      timestampsNeedTimezone: wb.timestampsNeedTimezone.map(withPayload),
      optionalPropertiesDropNull: wb.optionalPropertiesDropNull.map(withPayload),
      optionalPropertiesRejectNull: wb.optionalPropertiesRejectNull.map(withPayload),
      valid: wb.valid,
      invalid: wb.invalid,
    },
    scalars: { ...raw.scalars, cases: table(raw.scalars.cases) },
    parameters: { ...raw.parameters, cases: table(raw.parameters.cases) },
  };
}

/** What each version has and lacks, from what every version has and what versions add and remove. */
function resolveRanged<T>(versions: string[], ranged: Ranged<T>, key: (item: T) => string) {
  const spans = new Map<string, { item: T; from: number; until: number }>();
  for (const item of ranged.all) spans.set(key(item), { item, from: 0, until: versions.length });
  for (const [version, items] of Object.entries(ranged.added)) {
    for (const item of items) spans.set(key(item), { item, from: versions.indexOf(version), until: versions.length });
  }
  for (const [version, items] of Object.entries(ranged.removed)) {
    for (const item of items) {
      const span = spans.get(key(item)) ?? { item, from: 0, until: versions.length };
      spans.set(key(item), { ...span, until: versions.indexOf(version) });
    }
  }
  return Object.fromEntries(
    versions.map((version, i) => {
      const all = [...spans.values()];
      return [version, {
        present: all.filter((s) => s.from <= i && i < s.until).map((s) => s.item),
        absent: all.filter((s) => i < s.from || s.until <= i).map((s) => s.item),
      }];
    }),
  );
}
