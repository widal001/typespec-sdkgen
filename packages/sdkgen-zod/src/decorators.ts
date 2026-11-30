import type { DecoratorContext, Scalar } from "@typespec/compiler";
import { settingDecorator, type NullOnOptionalProps, type SchemaDefinition, type UnknownProps, type UuidFormat } from "typespec-sdkgen";
import { ZOD_SCOPE } from "./lib.js";

export const $name = settingDecorator<string>("name", ZOD_SCOPE, "SdkGen.Zod.name");
export const $unknownProps = settingDecorator<UnknownProps>("unknownProps", ZOD_SCOPE, "SdkGen.Zod.unknownProps");
export const $nullOnOptionalProps = settingDecorator<NullOnOptionalProps>("nullOnOptionalProps", ZOD_SCOPE, "SdkGen.Zod.nullOnOptionalProps");
export const $uuidFormat = settingDecorator<UuidFormat>("uuidFormat", ZOD_SCOPE, "SdkGen.Zod.uuidFormat");

export interface RuntimeSchema {
  module: string;
  exportName: string;
}

const recordRuntimeSchema = settingDecorator<RuntimeSchema>("runtimeSchema", ZOD_SCOPE, "SdkGen.Zod.runtimeSchema");

/** `@SdkGen.Zod.runtimeSchema`: a Zod-only setting, recorded in sdkgen's store like the others. */
export function $runtimeSchema(ctx: DecoratorContext, target: Scalar, module: string, exportName: string) {
  recordRuntimeSchema(ctx, target, { module, exportName });
}

/** A scalar's `runtimeSchema` setting, which sdkgen resolves into its definition's settings. */
export function runtimeSchemaOf(decl: SchemaDefinition): RuntimeSchema | undefined {
  return decl.settings.runtimeSchema?.value as RuntimeSchema | undefined;
}
