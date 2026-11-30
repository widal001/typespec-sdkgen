/** The spec's `@example` values on a model, property, scalar, enum or union, as JSON. */
import { getExamples, serializeValueAsJson, type Enum, type Model, type ModelProperty, type Program, type Scalar, type Union } from "@typespec/compiler";

/**
 * Each `@example` on `target`, in declaration order, as the JSON it stands for on the wire
 * (JSON names from `@encodedName`, dates as ISO strings). `undefined` when there are none.
 * An example TypeSpec can't serialize is left out rather than failing the build.
 */
export function buildExamples(program: Program, target: Model | Scalar | Enum | Union | ModelProperty): unknown[] | undefined {
  const type = target.kind === "ModelProperty" ? target.type : target;
  const examples: unknown[] = [];
  // TypeSpec runs stacked decorators from the bottom up, so `getExamples()` lists them in
  // reverse of how they're written. Reverse back to declaration order.
  for (const example of [...getExamples(program, target)].reverse()) {
    try {
      examples.push(serializeValueAsJson(program, example.value, type));
    } catch {
      // e.g. a scalar constructor the serializer doesn't support
    }
  }
  return examples.length ? examples : undefined;
}
