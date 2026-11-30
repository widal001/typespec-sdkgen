import { createTypeSpecLibrary, paramMessage, type JSONSchemaType } from "@typespec/compiler";
import { sdkGenOptionProperties, type SdkGenOptions } from "typespec-sdkgen";

/** The scope the `SdkGen.Pydantic.*` decorators record their settings under. */
export const PYDANTIC_SCOPE = "pydantic";

export interface PydanticEmitterOptions extends SdkGenOptions {
  /**
   * A class for every generated model to extend, as `module.path:ClassName` (an absolute
   * import path; it must be a pydantic `BaseModel` subclass). The generated
   * `_base.GeneratedBaseModel` subclasses it, so models get its methods and settings,
   * while the generated rules (camelCase aliases, `null` handling, the JSON schema without
   * `null` for properties that never send it) still apply. Where both set the same
   * `model_config` key, `GeneratedBaseModel`'s wins, because Pydantic merges a subclass's
   * `model_config` over its parent's; keys it doesn't set (e.g. `str_strip_whitespace`)
   * come from the custom class. Default: `pydantic.BaseModel`.
   */
  "base-class"?: string;

  /**
   * A class to mix into every model marked `@SdkGen.extensible`, as `module.path:ClassName`
   * (an absolute import path), e.g. one with helpers for typed custom fields. It goes first
   * in the model's bases (`class WidgetBase(CustomFieldsMixin, GeneratedBaseModel, ...)`),
   * so the generated rules still win: Pydantic applies the bases' `model_config` in order,
   * and the later one wins. Subclasses of an extensible model inherit it.
   */
  "extensible-mixin"?: string;
}

const EmitterOptionsSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    ...sdkGenOptionProperties,
    "base-class": {
      type: "string",
      nullable: true,
      pattern: "^[A-Za-z_][A-Za-z0-9_.]*:[A-Za-z_][A-Za-z0-9_]*$",
      description: "Base class for generated models, as `module.path:ClassName`.",
    },
    "extensible-mixin": {
      type: "string",
      nullable: true,
      pattern: "^[A-Za-z_][A-Za-z0-9_.]*:[A-Za-z_][A-Za-z0-9_]*$",
      description: "A class to mix into every model marked @SdkGen.extensible, as `module.path:ClassName`.",
    },
  },
  required: [],
} as unknown as JSONSchemaType<PydanticEmitterOptions>;

export const $lib = createTypeSpecLibrary({
  name: "typespec-sdkgen-pydantic",
  diagnostics: {
    "unsupported-response": {
      severity: "warning",
      messages: {
        default: paramMessage`The ${"status"} response of ${"operation"} isn't a model, so it's wrapped in a RootModel.`,
      },
    },
  },
  emitter: { options: EmitterOptionsSchema },
});

export const { reportDiagnostic, createDiagnostic } = $lib;
