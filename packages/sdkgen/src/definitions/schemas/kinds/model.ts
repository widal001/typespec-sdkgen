/** A named model, template declaration or named template instance → `ModelDefinition`. */
import { isTemplateDeclaration, type Model, type Type } from "@typespec/compiler";
import { isExtensible } from "../../../decorators/selection.js";
import type { ModelDefinition, SchemaDefinitionBase, TemplateParameter, TypeExpression } from "../../types.js";
import { buildModelShape, buildTemplateArgs, buildTypeExpression } from "../build-type-expression.js";
import type { SchemaContext } from "../schema-context.js";
import { allProperties, fullNameOf, isStd } from "../typespec-helpers.js";

export function buildModelDefinition(type: Model, base: SchemaDefinitionBase, ctx: SchemaContext): ModelDefinition {
  const templateParameters = isTemplateDeclaration(type) ? buildTemplateParameters(type, ctx) : undefined;
  let baseRef: TypeExpression | undefined;
  let additional: TypeExpression | undefined;
  if (type.baseModel) {
    if (isStd(type.baseModel, "Record")) additional = buildTypeExpression(type.baseModel.indexer!.value, ctx);
    else baseRef = buildTypeExpression(type.baseModel, ctx);
  }

  // `model X is Template<…>` (but not `model X is Y` for a plain Y, which is inlined)
  let source: ModelDefinition["templateInstance"];
  const isSource = type.sourceModels?.find((s) => s.usage === "is")?.model;
  if (isSource?.templateMapper && matchesInstance(type, isSource)) {
    const ref = buildTypeExpression(isSource, ctx);
    if (ref.kind === "templateInstance") source = ref;
  }
  // An instance with a `@friendlyName` is declared as a named instance of its template.
  if (!source && type.templateMapper && !isTemplateDeclaration(type)) {
    const template = ctx.templateOf(type);
    if (template) source = { kind: "templateInstance", template: fullNameOf(template), args: buildTemplateArgs(type, ctx) };
  }

  const shape = buildModelShape(type, ctx, {
    skip: source ? new Set(sourceProperties(isSource ?? type)) : undefined,
    additional,
  });
  return {
    ...base,
    ...shape,
    settings: { ...base.settings, ...shape.settings },
    kind: "model",
    templateParameters,
    base: baseRef,
    templateInstance: source,
    extensible: isExtensible(ctx.program, type),
  };
}

/**
 * True when `model`'s properties are still the instance's: same optionality and types.
 * A transformed copy (e.g. HTTP's merge-patch models, which make every property
 * optional) is not, and is declared from its own properties instead.
 */
function matchesInstance(model: Model, instance: Model): boolean {
  const inherited = allProperties(instance);
  for (const [name, p] of inherited) {
    const mine = model.properties.get(name);
    if (!mine || mine.optional !== p.optional || mine.type !== p.type) return false;
  }
  return true;
}

function sourceProperties(instance: Model): string[] {
  const names: string[] = [];
  for (let m: Model | undefined = instance; m; m = m.baseModel) names.push(...m.properties.keys());
  return names;
}

function buildTemplateParameters(type: Model, ctx: SchemaContext): TemplateParameter[] {
  const { program } = ctx;
  const node = type.node as { templateParameters?: readonly { id: { sv: string }; default?: object }[] } | undefined;
  return (node?.templateParameters ?? []).map((p) => {
    let fallback: TypeExpression | undefined;
    if (p.default) {
      const t = program.checker.getTypeForNode(p.default as Parameters<typeof program.checker.getTypeForNode>[0]);
      if (t && "kind" in t) fallback = buildTypeExpression(t as Type, ctx);
    }
    return { name: p.id.sv, default: fallback };
  });
}
