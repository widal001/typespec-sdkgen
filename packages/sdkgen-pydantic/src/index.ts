import * as d from "./decorators.js";

export { $lib, PYDANTIC_SCOPE, type PydanticEmitterOptions } from "./lib.js";
export { $onEmit } from "./emitter/index.js";
export { CONTRACT_VERSION, versionDir } from "./emitter/output/layout.js";
export { attributeName, toCamel, snakeCase } from "./emitter/utils/python-names.js";

/** Implementations of the `extern dec` declarations in `lib/main.tsp`. */
export const $decorators = {
  "SdkGen.Pydantic": {
    name: d.$name,
    unknownProps: d.$unknownProps,
    nullOnOptionalProps: d.$nullOnOptionalProps,
  },
};
