/** `generateConstraints()`: the Zod calls for a value's validation constraints. */
import type { Children } from "@alloy-js/core";
import type { Constraints } from "typespec-sdkgen";

/** Constraint calls for a value: `.min()`, `.max()`, `.regex()` (with `@pattern`'s message, if any). */
export function generateConstraints(c: Constraints): Children[] {
  const calls: Children[] = [];
  const min = c.minLength ?? c.minItems ?? c.minValue;
  const max = c.maxLength ?? c.maxItems ?? c.maxValue;
  if (min !== undefined) calls.push(`.min(${min})`);
  if (max !== undefined) calls.push(`.max(${max})`);
  if (c.minValueExclusive !== undefined) calls.push(`.gt(${c.minValueExclusive})`);
  if (c.maxValueExclusive !== undefined) calls.push(`.lt(${c.maxValueExclusive})`);
  if (c.pattern !== undefined) {
    const message = c.patternMessage !== undefined ? `, ${JSON.stringify(c.patternMessage)}` : "";
    calls.push(`.regex(${regexLiteral(c.pattern)}${message})`);
  }
  return calls;
}

function regexLiteral(pattern: string): string {
  return `/${pattern.replace(/\//g, "\\/")}/`;
}
