/**
 * `$onEmit()`: builds the definitions with sdkgen, reports their diagnostics, and writes
 * the output. See `output/` for the files and `schemas/` and `routes/` for their code.
 */
import type { EmitContext } from "@typespec/compiler";
import { buildAllDefinitions } from "typespec-sdkgen";
import { ZOD_SCOPE, type ZodEmitterOptions } from "../lib.js";
import { writeOutput } from "./output/write-output.js";

export async function $onEmit(context: EmitContext<ZodEmitterOptions>) {
  const { program } = context;
  if (program.compilerOptions.noEmit) return;
  const [definitions, diagnostics] = buildAllDefinitions(program, context.options, { scopes: [ZOD_SCOPE] });
  // One namespace for now (D10).
  const sdk = definitions[0];
  program.reportDiagnostics(diagnostics);
  if (!sdk) return;
  const emitRoutes = context.options["emit-routes"] ?? true;
  await writeOutput(program, sdk, { routes: emitRoutes }, context.emitterOutputDir);
}
