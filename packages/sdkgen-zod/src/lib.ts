import { createTypeSpecLibrary, type JSONSchemaType } from "@typespec/compiler";
import { sdkGenOptionProperties, type SdkGenOptions } from "typespec-sdkgen";

/** The scope the `SdkGen.Zod.*` decorators record their settings under. */
export const ZOD_SCOPE = "zod";

export interface ZodEmitterOptions extends SdkGenOptions {}

const EmitterOptionsSchema = {
  type: "object",
  additionalProperties: false,
  properties: { ...sdkGenOptionProperties },
  required: [],
} as unknown as JSONSchemaType<ZodEmitterOptions>;

export const $lib = createTypeSpecLibrary({
  name: "typespec-sdkgen-zod",
  diagnostics: {},
  emitter: { options: EmitterOptionsSchema },
});

export const { reportDiagnostic, createDiagnostic } = $lib;
