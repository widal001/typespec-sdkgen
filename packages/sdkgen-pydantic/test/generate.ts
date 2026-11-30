import { rmSync } from "node:fs";
import { resolve } from "node:path";
import { compile, NodeHost, formatDiagnostic, type CompilerOptions } from "@typespec/compiler";

export const packageRoot = resolve(import.meta.dirname, "..");
export const outputRoot = resolve(import.meta.dirname, "py");

/** Compile `main` with this emitter, writing into `test/output/<name>`. Throws on errors. */
export async function generate(name: string, main: string, options: Record<string, unknown> = {}) {
  const outputDir = resolve(outputRoot, name);
  rmSync(outputDir, { recursive: true, force: true });
  const compilerOptions: CompilerOptions = {
    emit: [packageRoot],
    outputDir,
    options: { "typespec-sdkgen-pydantic": { "emitter-output-dir": outputDir, ...options } },
  };
  const program = await compile(NodeHost, resolve(main), compilerOptions);
  const errors = program.diagnostics.filter((d) => d.severity === "error");
  if (errors.length) throw new Error(errors.map((d) => formatDiagnostic(d)).join("\n"));
  return { program, outputDir };
}
