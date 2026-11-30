import type { SymbolCreator } from "@alloy-js/core";
import { createPackage, type ExternalPackage } from "@alloy-js/typescript";

// The explicit type keeps declaration emit from naming pnpm's install path (TS2742).
type ZodPackage = ReturnType<typeof createPackage<{ ".": { named: ["z"] } }>>;

/** The `zod` package, for alloy to import `z` from wherever generated code uses it. */
export const zod: ZodPackage & SymbolCreator & ExternalPackage = createPackage({
  name: "zod",
  version: "^4.1.0",
  descriptor: { ".": { named: ["z"] } },
});
