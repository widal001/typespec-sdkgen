/** Validation constraints on a property or scalar. */
import {
  getFormat,
  getMaxItems,
  getMaxLength,
  getMaxValue,
  getMaxValueExclusive,
  getMinItems,
  getMinLength,
  getMinValue,
  getMinValueExclusive,
  getPatternData,
  type ModelProperty,
  type Program,
  type Scalar,
} from "@typespec/compiler";
import type { Constraints } from "../types.js";

/** `@minLength`, `@pattern`, `@format`, … on `type`, leaving out the ones not set. */
export function buildConstraints(program: Program, type: ModelProperty | Scalar): Constraints {
  const p = program;
  const c: Constraints = {
    minLength: getMinLength(p, type),
    maxLength: getMaxLength(p, type),
    minValue: getMinValue(p, type),
    maxValue: getMaxValue(p, type),
    minValueExclusive: getMinValueExclusive(p, type),
    maxValueExclusive: getMaxValueExclusive(p, type),
    minItems: getMinItems(p, type),
    maxItems: getMaxItems(p, type),
    pattern: getPatternData(p, type)?.pattern,
    patternMessage: getPatternData(p, type)?.validationMessage,
    format: getFormat(p, type),
  };
  for (const key of Object.keys(c) as (keyof Constraints)[]) if (c[key] === undefined) delete c[key];
  return c;
}
