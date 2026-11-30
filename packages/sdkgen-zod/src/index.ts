import * as d from "./decorators.js";

export { $lib, ZOD_SCOPE, type ZodEmitterOptions } from "./lib.js";
export { $onEmit } from "./emitter/index.js";
export { CONTRACT_VERSION, versionDir } from "./emitter/output/layout.js";
export { ZodOutput } from "./emitter/output/write-output.js";
export { zod } from "./zod.js";
export { runtimeSchemaOf, type RuntimeSchema } from "./decorators.js";

/** Implementations of the `extern dec` declarations in `lib/main.tsp`. */
export const $decorators = {
  "SdkGen.Zod": {
    name: d.$name,
    runtimeSchema: d.$runtimeSchema,
    unknownProps: d.$unknownProps,
    nullOnOptionalProps: d.$nullOnOptionalProps,
    uuidFormat: d.$uuidFormat,
  },
};
