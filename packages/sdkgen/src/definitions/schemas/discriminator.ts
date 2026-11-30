/** Finding the property that tells a union's variants apart. */
import { getDiscriminator, resolveEncodedName, type Model, type ModelProperty, type Program, type Type, type Union } from "@typespec/compiler";
import { allProperties, isLiteralType } from "./typespec-helpers.js";

/**
 * The wire name of the property that tells a union's variants apart: from
 * `@discriminator` on the union or on a base model every variant extends, or else a
 * property every variant gives a literal type. `variants` are the union's variant types
 * in this version. Only a property every variant's generated shape has (`isEmitted`)
 * qualifies: a literal `@statusCode` isn't in the body, so it can't tell bodies apart.
 */
export function findDiscriminator(
  program: Program,
  union: Union,
  variants: readonly Type[],
  isEmitted: (property: ModelProperty) => boolean,
): string | undefined {
  if (!variants.length || variants.some((v) => v.kind !== "Model")) return undefined;
  const models = variants as Model[];
  const declared = getDiscriminator(program, union)?.propertyName;
  const candidates = declared
    ? [declared]
    : [
        ...new Set(
          models.flatMap((m) => {
            const names: string[] = [];
            for (let b: Model | undefined = m; b; b = b.baseModel) {
              const d = getDiscriminator(program, b)?.propertyName;
              if (d) names.push(d);
            }
            return names;
          }),
        ),
        ...[...allProperties(models[0]!).keys()],
      ];
  for (const name of candidates) {
    const props = models.map((m) => allProperties(m).get(name));
    if (props.every((p) => p && isEmitted(p) && isLiteralType(p.type))) {
      return resolveEncodedName(program, props[0]!, "application/json");
    }
  }
  return undefined;
}
