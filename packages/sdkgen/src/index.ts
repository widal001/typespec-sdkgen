import type { Program } from "@typespec/compiler";
import { $exclude, $extensible, $include } from "./decorators/selection.js";
import { $name, $nullOnOptionalProps, $unknownProps, $uuidFormat } from "./decorators/settings.js";
import { validateExtensible, validateSettings } from "./decorators/validate.js";

export { $lib } from "./lib.js";

/** Implementations of the `extern dec` declarations in `lib/main.tsp`. */
export const $decorators = {
  SdkGen: {
    include: $include,
    exclude: $exclude,
    unknownProps: $unknownProps,
    nullOnOptionalProps: $nullOnOptionalProps,
    uuidFormat: $uuidFormat,
    name: $name,
    extensible: $extensible,
  },
};

export function $onValidate(program: Program) {
  validateSettings(program);
  validateExtensible(program);
}

// The API a language emitter reads. See src/public.ts.
export * from "./public.js";
