import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { compile, NodeHost, formatDiagnostic, type CompilerOptions } from "@typespec/compiler";

export const packageRoot = resolve(import.meta.dirname, "..");
export const outputRoot = resolve(import.meta.dirname, "output");

/** Compile `main` with this emitter, writing into `test/output/<name>`. Throws on errors. */
export async function generate(name: string, main: string, options: Record<string, unknown> = {}) {
  const outputDir = resolve(outputRoot, name);
  rmSync(outputDir, { recursive: true, force: true });
  const compilerOptions: CompilerOptions = {
    emit: [packageRoot],
    outputDir,
    options: { "typespec-sdkgen-zod": { "emitter-output-dir": outputDir, ...options } },
  };
  const program = await compile(NodeHost, resolve(main), compilerOptions);
  const errors = program.diagnostics.filter((d) => d.severity === "error");
  if (errors.length) throw new Error(errors.map((d) => formatDiagnostic(d)).join("\n"));
  return { program, outputDir };
}

/**
 * Type-check every `.ts` file under `dir` with strict settings, writing its `tsconfig.json`,
 * and emit declarations as a library built from the output would (`declaration: true`),
 * into a temporary directory, which `inspect` can read before it's removed. Returns tsc's
 * output: empty when it passes.
 */
export function typecheck(dir: string, inspect?: (declarations: string) => void): string {
  const tsconfig = resolve(dir, "tsconfig.json");
  const declarations = mkdtempSync(join(tmpdir(), "sdkgen-zod-dts-"));
  writeFileSync(
    tsconfig,
    JSON.stringify({
      compilerOptions: {
        target: "ES2022", module: "NodeNext", moduleResolution: "NodeNext", strict: true,
        declaration: true, emitDeclarationOnly: true, outDir: declarations, skipLibCheck: true, noUncheckedIndexedAccess: true, verbatimModuleSyntax: true,
        isolatedModules: true, noUnusedLocals: true,
        typeRoots: [], types: [],
        paths: { zod: [resolve(packageRoot, "node_modules/zod")] },
      },
      include: ["**/*.ts"],
    }),
  );
  const tsc = resolve(packageRoot, "node_modules/typescript/bin/tsc");
  try {
    execFileSync(process.execPath, [tsc, "-p", tsconfig], { encoding: "utf8" });
    inspect?.(declarations);
    return "";
  } catch (e) {
    return (e as { stdout?: string }).stdout ?? String(e);
  } finally {
    rmSync(declarations, { recursive: true, force: true });
  }
}
