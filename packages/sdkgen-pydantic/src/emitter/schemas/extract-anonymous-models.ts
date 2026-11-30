/**
 * Python has no inline classes, so an anonymous model (`{ … }`) becomes a named class
 * (`<Owner><Property>`), written just before the statement that uses it.
 * `extractAnonymousModel()` records one and returns its name; `generateExtractedModels()`
 * writes the recorded classes. Each statement that can use anonymous models keeps its own
 * list of them.
 */
import type { ModelShape, TypeExpression } from "typespec-sdkgen";
import type { ModuleState } from "./generate-schemas-module.js";
import { generateModelShape, type TypeExpressionPlace } from "./generate-type-expression.js";

const TYPING = "typing";

/** A class extracted from an anonymous model (`<Owner><Property>`). */
export interface ExtractedModel {
  name: string;
  shape: ModelShape;
  /** TypeVars it is generic over (template parameters used inside it). */
  typeVars: string[];
}

/**
 * Record a class for an anonymous model where it's used, named `place.path`, and refer to
 * it. It's generic over the template parameters it uses.
 */
export function extractAnonymousModel(shape: ModelShape, place: TypeExpressionPlace, extracted: ExtractedModel[]): string {
  const used = new Set<string>();
  collectParams(shape, used);
  const typeVars = [...(place.typeVars ?? new Map<string, string>())].filter(([p]) => used.has(p)).map(([, v]) => v);
  const name = place.path;
  extracted.push({ name, shape, typeVars });
  return typeVars.length ? `${name}[${typeVars.join(", ")}]` : name;
}

/**
 * The classes recorded in `extracted`, which it empties, each after the classes extracted
 * from its own properties. Their names go in `__all__` when `exported` is true.
 */
export function generateExtractedModels(
  extracted: ExtractedModel[],
  place: TypeExpressionPlace,
  state: ModuleState,
  exported = true,
): string[] {
  const out: string[] = [];
  // Rendering one may extract more (nested anonymous models); those come first.
  while (extracted.length) {
    const s = extracted.shift()!;
    const nested: ExtractedModel[] = [];
    const bases = [state.baseClassName, ...(s.typeVars.length ? [`${state.module.from(TYPING, "Generic")}[${s.typeVars.join(", ")}]`] : [])];
    const lines = generateModelShape({ name: s.name, bases, shape: s.shape, inherited: new Set(), nullable: new Set(), nullAsOmitted: new Set() }, place, state, nested);
    out.push(...generateExtractedModels(nested, place, state, exported), ...lines, "", "");
    if (exported) state.exports.push(s.name);
  }
  return out;
}

function collectParams(shape: ModelShape, out: Set<string>) {
  const visit = (ref: TypeExpression | undefined): void => {
    if (!ref) return;
    switch (ref.kind) {
      case "templateParameter":
        out.add(ref.name);
        return;
      case "templateInstance":
        ref.args.forEach(visit);
        return;
      case "array":
        return visit(ref.items);
      case "record":
        return visit(ref.values);
      case "nullable":
        return visit(ref.type);
      case "tuple":
      case "union":
        (ref.kind === "tuple" ? ref.items : ref.variants).forEach(visit);
        return;
      case "anonymousModel":
        collectParams(ref.shape, out);
        return;
    }
  };
  shape.properties.forEach((p) => visit(p.type));
  visit(shape.additionalProperties);
}
