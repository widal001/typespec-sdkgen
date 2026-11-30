/** Checks on the decorators that need the whole program, run from `$onValidate`. */
import type { Model, Program, Scalar, Type } from "@typespec/compiler";
import { reportDiagnostic, stateKeys } from "../lib.js";
import { isUuidScalar } from "../settings/resolve.js";
import { describe, settingTargets } from "../settings/store.js";

/** Checks that need the whole program: run from `$onValidate`. */
export function validateSettings(program: Program): void {
  for (const target of settingTargets(program, "uuidFormat")) {
    if (target.kind === "Namespace") continue;
    const scalar =
      target.kind === "Scalar"
        ? target
        : target.kind === "ModelProperty"
          ? scalarOf(target.type)
          : undefined;
    if (!scalar || !isUuidScalar(program, scalar)) {
      reportDiagnostic(program, {
        code: "uuid-format-not-uuid",
        format: { target: describe(target) },
        target,
      });
    }
  }
}

/** The scalar a property's type is, looking through `T | null` and `T[]`. */
function scalarOf(type: Type): Scalar | undefined {
  if (type.kind === "Scalar") return type;
  if (type.kind === "Union") {
    const scalars = [...type.variants.values()]
      .map((v) => scalarOf(v.type))
      .filter((s): s is Scalar => !!s);
    return scalars.length === 1 ? scalars[0] : undefined;
  }
  if (type.kind === "Model" && type.indexer && type.name === "Array") return scalarOf(type.indexer.value);
  return undefined;
}

/** A model marked `@SdkGen.extensible` needs a `customFields` property, its own or inherited (D24). */
export function validateExtensible(program: Program): void {
  for (const target of program.stateSet(stateKeys.extensible)) {
    const model = target as Model;
    let hasCustomFields = false;
    for (let m: Model | undefined = model; m && !hasCustomFields; m = m.baseModel) hasCustomFields = m.properties.has("customFields");
    if (hasCustomFields) continue;
    reportDiagnostic(program, {
      code: "extensible-without-custom-fields",
      format: { model: describe(model) },
      target: model,
    });
  }
}
