/** `generateConstraints()`: the `Field` / `StringConstraints` arguments for a value's validation constraints. */
import type { Constraints } from "typespec-sdkgen";
import { pyRegex } from "../utils/python-names.js";

export function generateConstraints(c: Constraints): string[] {
  const args: string[] = [];
  const min = c.minLength ?? c.minItems;
  const max = c.maxLength ?? c.maxItems;
  if (min !== undefined) args.push(`min_length=${min}`);
  if (max !== undefined) args.push(`max_length=${max}`);
  if (c.minValue !== undefined) args.push(`ge=${c.minValue}`);
  if (c.maxValue !== undefined) args.push(`le=${c.maxValue}`);
  if (c.minValueExclusive !== undefined) args.push(`gt=${c.minValueExclusive}`);
  if (c.maxValueExclusive !== undefined) args.push(`lt=${c.maxValueExclusive}`);
  if (c.pattern !== undefined) args.push(`pattern=${pyRegex(c.pattern)}`);
  return args;
}
