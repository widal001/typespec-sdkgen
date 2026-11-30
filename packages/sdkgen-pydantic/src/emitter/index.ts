/**
 * `$onEmit()`: builds the definitions with sdkgen, reports their diagnostics, and writes
 * the output. See `output/` for the files and `schemas/` and `routes/` for their code.
 */
import type { EmitContext } from "@typespec/compiler";
import { buildAllDefinitions } from "typespec-sdkgen";
import { PYDANTIC_SCOPE, type PydanticEmitterOptions } from "../lib.js";
import { writeOutput } from "./output/write-output.js";

export async function $onEmit(context: EmitContext<PydanticEmitterOptions>) {
  const { program } = context;
  if (program.compilerOptions.noEmit) return;
  const [definitions, diagnostics] = buildAllDefinitions(program, context.options, { scopes: [PYDANTIC_SCOPE] });
  // One namespace for now (D10).
  const sdk = definitions[0];
  program.reportDiagnostics(diagnostics);
  if (!sdk) return;
  await writeOutput(program, sdk, context.options, context.emitterOutputDir);
}
