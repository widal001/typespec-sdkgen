/**
 * The small specs the feature tests use. global-setup.ts generates each one once, into
 * `test/output/<name>`, before any test file loads; tests read the output with `loadSpec()`.
 */

export const PREAMBLE = `
  import "@typespec/http";
  import "@typespec/versioning";
  import "../../../lib/main.tsp";
  using Versioning;
  @versioned(Versions) @service namespace Api;
  enum Versions { v1: "1.0.0" }
`;

export interface FeatureSpec {
  body: string;
  /** Files to write into the output directory after generating, e.g. a module a spec imports. */
  files?: Record<string, string>;
}

export const FEATURE_SPECS: Record<string, FeatureSpec> = {
  "null-styles": { body: `
      model Optional { a?: string }
      @SdkGen.nullOnOptionalProps("keep") model Nullish { a?: string }
      @SdkGen.nullOnOptionalProps("drop") model Omitted { a?: string }
      model Name { firstName: string }
      @SdkGen.nullOnOptionalProps("drop") model OmittedNested { name?: Name }
      model Nullable { a: string | null; b?: string | null }` },
  "object-policies": { body: `
      model Open { a: string }
      @SdkGen.unknownProps("reject") model Strict { a: string }
      @SdkGen.unknownProps("keep") model Loose { a: string }
      model Typed { a: string; ...Record<int32> }
      model Sealed { ...Record<never> }
      @SdkGen.unknownProps("reject") @SdkGen.Zod.unknownProps("drop") model ZodOpen { a: string }` },
  "uuids": { body: `
      @format("uuid") scalar uuid extends string;
      @format("uuid") @SdkGen.uuidFormat("loose") scalar looseId extends string;
      model Ids { strict: uuid; loose: looseId; @SdkGen.uuidFormat("loose") override: uuid }` },
  "zod-name": { body: `@SdkGen.Zod.name("ArrayOperator") enum ArrayOperators { in, notIn }` },
  "runtime-schema": { body: `@SdkGen.Zod.runtimeSchema("./runtime.js", "DateSchema") scalar isoDate extends plainDate;
       model Event { on: isoDate }`, files: { "runtime.ts": `import { z } from "zod";\nexport const DateSchema = z.iso.date().transform((s) => new Date(s));\n` } },
  "references": { body: `
      model TreeNode { name: string; children?: TreeNode[] }
      model Mapping { ...Record<string | Mapping> }
      @discriminator("kind") model Shape { kind: string }
      model Circle extends Shape { kind: "circle"; r: float64 }
      model Square extends Shape { kind: "square"; side: float64 }
      union AnyShape { Circle, Square }
      enum Level { low: 1, high: 2 }
      model PageT<T> { items: T[]; total: int32 }
      model Pages { circles: PageT<Circle> }` },
};
