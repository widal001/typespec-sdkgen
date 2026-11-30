/**
 * The definitions for Widgets (`__tests__/widgets/sdkgen.tsp`), version by version. Each
 * version's models are checked against an independent source: the OpenAPI documents
 * `@typespec/openapi3` emits for the same spec. Every model it declares that OpenAPI also
 * names must have the same property set (wire names) and the same required set.
 */
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { compile, NodeHost, type Program } from "@typespec/compiler";
import YAML from "yaml";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildAllDefinitions, type ModelDefinition, type NamespaceDefinition, type UnionDefinition, type VersionDefinition } from "../src/index.js";

const main = resolve(import.meta.dirname, "../../../__tests__/widgets/sdkgen.tsp");
// The spec doesn't depend on @typespec/openapi3, so it's loaded from this package by path.
const openapi3 = resolve(import.meta.dirname, "../node_modules/@typespec/openapi3");
let outputDir: string;
let program: Program;
let sdk: NamespaceDefinition;
let diagnostics: readonly { code: string }[];

beforeAll(async () => {
  outputDir = mkdtempSync(join(tmpdir(), "sdkgen-widgets-"));
  program = await compile(NodeHost, main, { emit: [openapi3], outputDir });
  expect(program.diagnostics.map((d) => d.message)).toEqual([]);
  const [[model], built] = buildAllDefinitions(program);
  diagnostics = built;
  sdk = model!;
}, 60_000);

afterAll(() => rmSync(outputDir, { recursive: true, force: true }));

type Props = Map<string, boolean>; // wire name -> required

/** Properties sdkgen.tsp excludes with `@SdkGen.exclude`: OpenAPI has them, the definitions don't. */
const EXCLUDED = new Set(["internalNote"]);

/** A declared model's full property set, following extends and `is Template<…>`. */
function flatten(version: VersionDefinition, decl: ModelDefinition, out: Props = new Map()): Props {
  for (const p of decl.properties) if (!out.has(p.jsonName)) out.set(p.jsonName, !p.optional);
  for (const parent of [decl.templateInstance, decl.base]) {
    if (!parent) continue;
    const fullName = parent.kind === "templateInstance" ? parent.template : parent.kind === "schema" ? parent.fullName : undefined;
    const next = fullName ? version.schemas.get(fullName) : undefined;
    if (next?.kind === "model") flatten(version, next, out);
  }
  return out;
}

function openapiProps(schema: any, all: Record<string, any>, out: Props = new Map()): Props {
  const required = new Set<string>(schema.required ?? []);
  for (const name of Object.keys(schema.properties ?? {})) if (!out.has(name)) out.set(name, required.has(name));
  for (const part of schema.allOf ?? []) {
    const ref = part.$ref?.split("/").pop();
    openapiProps(ref ? all[ref] : part, all, out);
  }
  return out;
}

const sorted = (props: Props) => [...props].map(([n, r]) => `${n}${r ? "" : "?"}`).sort();
const byName = (v: VersionDefinition, name: string) => [...v.schemas.values()].find((d) => d.name === name);
const props = (v: VersionDefinition, name: string) => flatten(v, byName(v, name) as ModelDefinition);
const version = (number: string) => sdk.versions.find((v) => v.number === number)!;
const latest = () => sdk.versions.at(-1)!;

describe("Widgets definitions", () => {
  it("raise no diagnostics", () => {
    expect(diagnostics.map((d) => d.code)).toEqual([]);
  });

  it("project every version, oldest first", () => {
    expect(sdk.versions.map((v) => v.number)).toEqual(["1.0.0", "2.0.0", "3.0.0"]);
  });

  it("match OpenAPI's property and required sets in every version", () => {
    let compared = 0;
    const mismatches: string[] = [];
    for (const v of sdk.versions) {
      const doc = YAML.parse(readFileSync(join(outputDir, `@typespec/openapi3/openapi.${v.number}.yaml`), "utf8"));
      const schemas: Record<string, any> = doc.components.schemas;
      for (const decl of v.schemas.values()) {
        if (decl.kind !== "model" || decl.templateParameters) continue;
        // OpenAPI keys schemas by their name within the service namespace, or by
        // @friendlyName for named instances.
        const schema = schemas[decl.fullName.replace(/^Widgets\./, "")] ?? schemas[decl.name];
        if (!schema || (!schema.properties && !schema.allOf)) continue;
        compared++;
        const mine = sorted(flatten(v, decl));
        const theirs = sorted(openapiProps(schema, schemas)).filter((p) => !EXCLUDED.has(p.replace(/\?$/, "")));
        if (JSON.stringify(mine) !== JSON.stringify(theirs)) {
          mismatches.push(`${v.number} ${decl.name}: version=${mine.join(",")} openapi=${theirs.join(",")}`);
        }
      }
    }
    expect(mismatches).toEqual([]);
    expect(compared).toBeGreaterThan(50);
  });
});

describe("Widgets versioning", () => {
  it("adds properties in the version that adds them", () => {
    expect(props(version("1.0.0"), "WidgetBase").has("ids")).toBe(false);
    expect(props(version("2.0.0"), "WidgetBase").has("ids")).toBe(true);
  });

  it("drops properties from the version that removes them", () => {
    expect(props(version("2.0.0"), "WidgetBase").has("legacyCode")).toBe(true);
    expect(props(version("3.0.0"), "WidgetBase").has("legacyCode")).toBe(false);
  });

  it("uses a renamed property's old wire name before the rename", () => {
    const colors = (v: VersionDefinition) => [...props(v, "WidgetBase").keys()].filter((k) => k.startsWith("colo"));
    expect(colors(version("2.0.0"))).toEqual(["colour"]);
    expect(colors(version("3.0.0"))).toEqual(["color"]);
  });

  it("uses a property's old type before its type changed", () => {
    const weight = (v: VersionDefinition) => (byName(v, "WidgetBase") as ModelDefinition).properties.find((p) => p.name === "weight")!.type;
    expect(weight(version("1.0.0"))).toEqual({ kind: "builtInType", fullName: "TypeSpec.int32" });
    expect(weight(version("2.0.0"))).toEqual({ kind: "builtInType", fullName: "TypeSpec.float64" });
  });

  it("adds a model that is a template instance in its own version, not its template's", () => {
    expect(byName(version("1.0.0"), "IdentifierT")).toBeDefined();
    expect(byName(version("1.0.0"), "SkuId")).toBeUndefined();
    expect(byName(version("2.0.0"), "SkuId")).toBeDefined();
  });
});

describe("Widgets schemas", () => {
  it("declare templates as generics", () => {
    expect((byName(latest(), "IdentifierT") as ModelDefinition).templateParameters?.map((p) => p.name)).toEqual(["Id", "Code"]);
    expect((byName(latest(), "PaginatedT") as ModelDefinition).templateParameters?.map((p) => p.name)).toEqual(["T"]);
  });

  it("declare a template instance with its literal argument", () => {
    const sku = byName(latest(), "SkuId") as ModelDefinition;
    expect(sku.templateInstance?.template).toBe(byName(latest(), "IdentifierT")!.fullName);
    expect(sku.templateInstance?.args[1]).toEqual({ kind: "literal", value: "sku:us" });
  });

  it("declare the named instances a merge-patch template creates", () => {
    expect(byName(latest(), "WidgetPatchData")?.kind).toBe("model");
    expect(byName(latest(), "WidgetPatchPriceOrCreate")?.kind).toBe("model");
  });

  it("find Event's discriminator", () => {
    expect(byName(latest(), "Event")).toMatchObject({ kind: "union", discriminator: "kind" });
  });

  it("mark only the opted-in models extensible", () => {
    const extensible = [...latest().schemas.values()].filter((d) => d.kind === "model" && d.extensible).map((d) => d.name);
    expect(extensible).toEqual(["WidgetBase"]);
  });

  it("leave out an excluded property", () => {
    expect(props(latest(), "WidgetBase").has("internalNote")).toBe(false);
  });

  it("leave out models made only of HTTP metadata", () => {
    for (const v of sdk.versions) {
      expect(byName(v, "Headers"), v.number).toBeUndefined();
      expect(byName(v, "PaginatedQueryParams"), v.number).toBeUndefined();
    }
  });

  it("keep only the body properties of a model that spreads headers", () => {
    expect([...props(latest(), "HealthReport").keys()]).toEqual(["healthy", "checkedAt"]);
  });

  it("don't declare the Versions enum", () => {
    for (const v of sdk.versions) expect([...v.schemas.values()].map((d) => d.name)).not.toContain("Versions");
  });

  it("keep spec examples on models and scalars", () => {
    expect(byName(latest(), "Price")!.examples).toEqual([
      { amount: "10.50", currency: "USD" },
      { amount: "-5", currency: "EUR" },
    ]);
    expect(byName(latest(), "Uuid")!.examples).toEqual(["30a12e5e-5940-4c08-921c-17a8960fcf4b"]);
  });

  it("keep a pattern's message", () => {
    expect(byName(latest(), "DecimalString")).toMatchObject({
      kind: "scalar",
      constraints: { pattern: "^-?[0-9]+\\.?[0-9]*$", patternMessage: "Must be a valid decimal number represented as a string" },
    });
  });
});

describe("Widgets unions", () => {
  it("leave out a union's variants before they were added", () => {
    const variants = (v: VersionDefinition) => (byName(v, "WithVersionErrors") as UnionDefinition).variants.length;
    expect(variants(version("1.0.0"))).toBe(1);
    expect(variants(version("2.0.0"))).toBe(3);
  });

  it("leave out the models only a union's later variants use", () => {
    for (const name of ["VersionNotSupported", "VersionGone", "VersionErrorDetail"]) {
      expect(byName(version("1.0.0"), name), name).toBeUndefined();
      expect(byName(version("2.0.0"), name), name).toBeDefined();
    }
  });

  it("don't discriminate on a literal status code, which isn't in the body", () => {
    expect((byName(version("2.0.0"), "VersionError") as UnionDefinition).discriminator).toBeUndefined();
  });
});

describe("Widgets routes", () => {
  const route = (v: VersionDefinition, group: string, name: string) => v.routes.find((o) => o.group === group && o.name === name);

  it("are the concrete routes, not the reusable route interfaces", () => {
    expect(latest().routes.map((o) => `${o.group}.${o.name}`)).toEqual([
      "widgets.list", "widgets.read", "widgets.search", "widgets.update",
      "gadgets.create",
      "health.check",
      "samples.list", "samples.read", "samples.search",
    ]);
  });

  it("describe widgets.read's method, path, tags, parameters and responses", () => {
    const read = route(latest(), "widgets", "read")!;
    expect(read).toMatchObject({ operationId: "Widgets_read", method: "GET", path: "/widgets/{widgetId}", tags: ["Widgets", "required"] });
    expect(read.pathParams.map((p) => p.name)).toEqual(["widgetId"]);
    expect(read.responses.map((r) => r.status)).toEqual([200, 404]);
    const ok = read.responses[0]!.body!;
    expect(ok.kind === "templateInstance" && latest().schemas.get(ok.template)?.name).toBe("OkT");
    const notFound = read.responses[1]!.body!;
    expect(notFound.kind === "schema" && latest().schemas.get(notFound.fullName)?.name).toBe("Error");
  });

  it("describe widgets.list's spread query parameters with their defaults", () => {
    const list = route(latest(), "widgets", "list")!;
    expect(list.query.map((p) => [p.name, p.optional, p.default])).toEqual([
      ["page", true, 1],
      ["pageSize", true, 100],
    ]);
  });

  it("describe a merge-patch body", () => {
    const update = route(latest(), "widgets", "update")!;
    expect(update.body?.kind === "schema" && latest().schemas.get(update.body.fullName)?.name).toBe("WidgetPatchData");
  });

  it("leave a route out of versions before it was added", () => {
    expect(route(version("1.0.0"), "gadgets", "create")).toBeUndefined();
    expect(route(version("2.0.0"), "gadgets", "create")).toBeDefined();
  });

  it("leave a route out of versions after it was removed", () => {
    expect(route(version("1.0.0"), "widgets", "legacyList")).toBeDefined();
    expect(route(version("2.0.0"), "widgets", "legacyList")).toBeUndefined();
  });
});

describe("Widgets plain data", () => {
  it("contain no TypeSpec objects", () => {
    const found: string[] = [];
    const seen = new Set<unknown>();
    const walk = (value: unknown, path: string) => {
      if (!value || typeof value !== "object" || seen.has(value)) return;
      seen.add(value);
      if ("entityKind" in value) found.push(path);
      const entries = value instanceof Map ? [...value.entries()] : Object.entries(value);
      for (const [key, child] of entries) walk(child, `${path}.${String(key)}`);
    };
    walk(sdk, "sdk");
    expect(found).toEqual([]);
  });
});
