/** Every generated version of Widgets type-checks under strict settings, with declaration emit. */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { outputRoot, typecheck } from "./generate.js";

describe("generated TypeScript", () => {
  const declarations: Record<string, string> = {};
  let errors: string;
  beforeAll(() => {
    errors = typecheck(resolve(outputRoot, "widgets"), (dir) => {
      for (const file of ["registry.d.ts", "v3_0_0/index.d.ts", "v3_0_0/routes.d.ts"]) declarations[file] = readFileSync(join(dir, file), "utf8");
    });
  });

  it("type-checks with strict settings and declaration emit", () => {
    expect(errors).toBe("");
  });

  // A large spec's declarations only fit if they name types instead of repeating them (TS7056).
  it("declares each schema with a type of its own name", () => {
    expect(declarations["v3_0_0/index.d.ts"]).toContain("export declare const WidgetDetailsSchema: WidgetDetailsSchema;");
  });

  it("refers to other schemas by name in a schema's declaration", () => {
    expect(declarations["v3_0_0/index.d.ts"]).toMatch(/price: z\.ZodOptional<PriceSchema>/);
  });

  it("refers to each version's route table by name in the registry", () => {
    expect(declarations["registry.d.ts"]).toContain('import("./v3_0_0/routes.js").Routes');
  });
});
