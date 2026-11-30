import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";
import { typecheck } from "../../generate.js";
import { loadSpec } from "../../load-spec.js";

describe("generateModelShape: nullOnOptionalProps", () => {
  let mod: Record<string, any>;
  let outputDir: string;
  beforeAll(async () => {
    ({ mod, outputDir } = await loadSpec("null-styles"));
  });

  it("reject (default): missing is fine, null is rejected", () => {
    expect(mod.OptionalSchema.safeParse({}).success).toBe(true);
    expect(mod.OptionalSchema.safeParse({ a: null }).success).toBe(false);
  });

  it("keep: null is accepted and kept", () => {
    expect(mod.NullishSchema.parse({ a: null })).toEqual({ a: null });
  });

  it("drop: null is accepted and dropped", () => {
    expect(mod.OmittedSchema.parse({ a: null })).toEqual({});
  });

  it("drop: reports a bad nested value at its own path", () => {
    const result = mod.OmittedNestedSchema.safeParse({ name: { firstName: 1 } });
    expect(result.success).toBe(false);
    expect(result.error.issues.map((i: { path: unknown[] }) => i.path)).toEqual([["name", "firstName"]]);
  });

  it("drop: documents T | null for input and T for output", () => {
    const output = z.toJSONSchema(mod.OmittedNestedSchema) as { properties: Record<string, unknown> };
    expect(JSON.stringify(output.properties.name)).not.toContain("null");
    expect(output.properties.name).toMatchObject({ type: "object", properties: { firstName: { type: "string" } } });
    const input = z.toJSONSchema(mod.OmittedNestedSchema, { io: "input" }) as { properties: Record<string, { anyOf?: unknown[] }> };
    expect(input.properties.name!.anyOf).toContainEqual({ type: "null" });
  });

  it("drop: null isn't sent", () => {
    expect(JSON.stringify(mod.OmittedSchema.parse({ a: null }))).toBe("{}");
  });

  it("types null as accepted on input and absent from output", () => {
    // OmittedInput is `{ a?: string | null }` and Omitted is `{ a?: string }` (sdks request 5).
    writeFileSync(resolve(outputDir, "null-types.ts"), NULL_TYPE_CHECKS);
    expect(typecheck(outputDir)).toBe("");
  });

  it("T | null is required but nullable; p?: T | null is nullish", () => {
    expect(mod.NullableSchema.safeParse({}).success).toBe(false);
    expect(mod.NullableSchema.parse({ a: null, b: null })).toEqual({ a: null, b: null });
    expect(mod.NullableSchema.parse({ a: null })).toEqual({ a: null });
  });
});

const NULL_TYPE_CHECKS = `import type { Nullish, NullishInput, Omitted, OmittedInput, Optional, OptionalInput } from "./v1_0_0/index.js";
type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
type Expect<T extends true> = T;
export type Checks = [
  Expect<Equal<OmittedInput, { a?: string | null | undefined }>>,
  Expect<Equal<Omitted, { a?: string | undefined }>>,
  Expect<Equal<OptionalInput, { a?: string | undefined }>>,
  Expect<Equal<Optional, { a?: string | undefined }>>,
  Expect<Equal<NullishInput, { a?: string | null | undefined }>>,
  Expect<Equal<Nullish, { a?: string | null | undefined }>>,
];
`;

describe("generateModelShape: unknownProps", () => {
  let mod: Record<string, any>;
  beforeAll(async () => {
    ({ mod } = await loadSpec("object-policies"));
  });

  it("drop (default) drops unknown properties", () => {
    expect(mod.OpenSchema.parse({ a: "x", b: 1 })).toEqual({ a: "x" });
  });
  it("reject rejects unknown properties", () => {
    expect(mod.StrictSchema.safeParse({ a: "x", b: 1 }).success).toBe(false);
    expect(mod.SealedSchema.safeParse({ b: 1 }).success).toBe(false);
  });
  it("keep keeps unknown properties", () => {
    expect(mod.LooseSchema.parse({ a: "x", b: 1 })).toEqual({ a: "x", b: 1 });
  });
  it("...Record<T> types extra properties", () => {
    expect(mod.TypedSchema.parse({ a: "x", b: 1 })).toEqual({ a: "x", b: 1 });
    expect(mod.TypedSchema.safeParse({ a: "x", b: "no" }).success).toBe(false);
  });
  it("SdkGen.Zod override beats shared decorator on same model", () => {
    expect(mod.ZodOpenSchema.parse({ a: "x", b: 1 })).toEqual({ a: "x" });
  });
});

describe("generateTypeExpression: references into a cycle", () => {
  let mod: Record<string, any>;
  beforeAll(async () => {
    ({ mod } = await loadSpec("references"));
  });

  it("parses self-recursive models through property getters", () => {
    const tree = { name: "a", children: [{ name: "b", children: [{ name: "c" }] }] };
    expect(mod.TreeNodeSchema.parse(tree)).toEqual(tree);
    expect(mod.TreeNodeSchema.safeParse({ name: "a", children: [{ children: [] }] }).success).toBe(false);
  });

  it("parses recursion through extra properties", () => {
    expect(mod.MappingSchema.parse({ a: "x", b: { c: "y" } })).toEqual({ a: "x", b: { c: "y" } });
    expect(mod.MappingSchema.safeParse({ a: 1 }).success).toBe(false);
  });
});
