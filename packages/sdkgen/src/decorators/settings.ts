/** The shared setting decorators: `@SdkGen.unknownProps`, `nullOnOptionalProps`, `uuidFormat` and `name`. */
import type { DecoratorContext, Enum, Model, ModelProperty, Namespace, Scalar, Union } from "@typespec/compiler";
import type { NullOnOptionalProps, UnknownProps, UuidFormat } from "../settings/resolve.js";
import { recordSetting, SHARED_SCOPE } from "../settings/store.js";

/** `@SdkGen.unknownProps` */
export const $unknownProps = (
  ctx: DecoratorContext,
  target: Namespace | Model,
  value: UnknownProps,
) => recordSetting(ctx, "unknownProps", SHARED_SCOPE, "SdkGen.unknownProps", target, value);

/** `@SdkGen.nullOnOptionalProps` */
export const $nullOnOptionalProps = (
  ctx: DecoratorContext,
  target: Namespace | Model | ModelProperty,
  value: NullOnOptionalProps,
) => recordSetting(ctx, "nullOnOptionalProps", SHARED_SCOPE, "SdkGen.nullOnOptionalProps", target, value);

/** `@SdkGen.uuidFormat` */
export const $uuidFormat = (
  ctx: DecoratorContext,
  target: Namespace | Scalar | ModelProperty,
  format: UuidFormat,
) => recordSetting(ctx, "uuidFormat", SHARED_SCOPE, "SdkGen.uuidFormat", target, format);

/** `@SdkGen.name` */
export const $name = (ctx: DecoratorContext, target: Model | Enum | Scalar | Union, name: string) =>
  recordSetting(ctx, "name", SHARED_SCOPE, "SdkGen.name", target, name);
