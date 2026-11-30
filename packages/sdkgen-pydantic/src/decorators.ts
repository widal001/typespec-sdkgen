import { settingDecorator, type NullOnOptionalProps, type UnknownProps } from "typespec-sdkgen";
import { PYDANTIC_SCOPE } from "./lib.js";

export const $name = settingDecorator<string>("name", PYDANTIC_SCOPE, "SdkGen.Pydantic.name");
export const $unknownProps = settingDecorator<UnknownProps>("unknownProps", PYDANTIC_SCOPE, "SdkGen.Pydantic.unknownProps");
export const $nullOnOptionalProps = settingDecorator<NullOnOptionalProps>("nullOnOptionalProps", PYDANTIC_SCOPE, "SdkGen.Pydantic.nullOnOptionalProps");
