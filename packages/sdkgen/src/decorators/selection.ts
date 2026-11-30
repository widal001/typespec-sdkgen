/** `@SdkGen.include`, `@SdkGen.exclude` and `@SdkGen.extensible`, and reading them. */
import { getNamespaceFullName, isTemplateDeclaration, type DecoratorContext, type Enum, type Interface, type Model, type ModelProperty, type Namespace, type Operation, type Program, type Scalar, type Type, type Union } from "@typespec/compiler";
import { reportDiagnostic, stateKeys } from "../lib.js";
import { elementChain } from "../settings/lookup-order.js";
import { describe } from "../settings/store.js";

type Selectable = Namespace | Interface | Operation | Model | Enum | Scalar | Union;

function markInclusion(ctx: DecoratorContext, target: Selectable | ModelProperty, mark: "include" | "exclude") {
  const other = mark === "include" ? stateKeys.exclude : stateKeys.include;
  if (ctx.program.stateSet(other).has(target)) {
    reportDiagnostic(ctx.program, {
      code: "include-and-exclude",
      format: { target: describe(target) },
      target: ctx.decoratorTarget,
    });
    return;
  }
  ctx.program.stateSet(stateKeys[mark]).add(target);
}

/** `@SdkGen.include` */
export const $include = (ctx: DecoratorContext, target: Selectable) =>
  markInclusion(ctx, target, "include");

/** `@SdkGen.exclude` */
export const $exclude = (ctx: DecoratorContext, target: Selectable | ModelProperty) =>
  markInclusion(ctx, target, "exclude");

/** `@SdkGen.extensible` */
export const $extensible = (ctx: DecoratorContext, target: Model) => {
  ctx.program.stateSet(stateKeys.extensible).add(target);
};

// --- readers ------------------------------------------------------------------

/**
 * Whether `type` is selected for generation by the nearest `@SdkGen.include` or
 * `@SdkGen.exclude` on it or around it, or `undefined` when neither applies.
 */
export function getInclusion(program: Program, type: Type): "include" | "exclude" | undefined {
  const included = program.stateSet(stateKeys.include);
  const excluded = program.stateSet(stateKeys.exclude);
  for (const element of elementChain(type)) {
    if (excluded.has(element) || declares(element, "@exclude")) return "exclude";
    if (included.has(element) || declares(element, "@include")) return "include";
  }
  return undefined;
}

/**
 * True when a template declaration carries `decorator`. TypeSpec runs a template's
 * decorators on each instance, never on the declaration itself, so `@SdkGen.exclude` on
 * a template (or `@@SdkGen.exclude(SomeT)`) records nothing for the declaration.
 */
function declares(type: Type, decorator: "@include" | "@exclude"): boolean {
  if (type.kind !== "Model" || !isTemplateDeclaration(type)) return false;
  // Matched by declaration, not function identity: the compiler may load another copy of
  // this module than the caller's.
  return type.decorators.some(
    (d) => d.definition?.name === decorator && d.definition.namespace && getNamespaceFullName(d.definition.namespace) === "SdkGen",
  );
}

/**
 * True when `property` itself has `@SdkGen.exclude`. Unlike `getInclusion`, marks on its
 * model or namespaces don't count: an excluded model that is still generated (because
 * something references it) keeps its properties.
 */
export function isExcludedProperty(program: Program, property: ModelProperty): boolean {
  return program.stateSet(stateKeys.exclude).has(property);
}

/**
 * True when an `@SdkGen.include` can apply to `root`: on something inside it, or on a
 * namespace around it. An include elsewhere would otherwise switch on include-only
 * filtering and leave `root` with nothing to generate. `root` may be a projected copy, so
 * namespaces are compared by full name.
 */
export function hasInclusions(program: Program, root: Namespace): boolean {
  const rootName = getNamespaceFullName(root);
  return [...program.stateSet(stateKeys.include)].some((target) => appliesTo(target, rootName));
}

/**
 * Every `@SdkGen.include` and `@SdkGen.exclude` that can't apply to any of `roots`: its
 * target is outside all of them, and isn't a namespace around one. Each has no effect.
 */
export function marksOutside(program: Program, roots: readonly Namespace[]): { target: Type; mark: "include" | "exclude" }[] {
  const rootNames = roots.map((root) => getNamespaceFullName(root));
  const out: { target: Type; mark: "include" | "exclude" }[] = [];
  for (const mark of ["include", "exclude"] as const) {
    for (const target of program.stateSet(stateKeys[mark])) {
      if (!rootNames.some((rootName) => appliesTo(target, rootName))) out.push({ target, mark });
    }
  }
  return out;
}

/** Whether a mark on `target` can reach types in the namespace named `rootName`. */
function appliesTo(target: Type, rootName: string): boolean {
  const namespace = elementChain(target).find((element): element is Namespace => element.kind === "Namespace");
  const name = namespace ? getNamespaceFullName(namespace) : "";
  const inside = name === rootName || name.startsWith(`${rootName}.`);
  const around = target.kind === "Namespace" && (name === "" || rootName.startsWith(`${name}.`));
  return inside || around;
}

/**
 * True when `model` goes in `EXTENSIBLE_SCHEMAS`: it has `@SdkGen.extensible`. Opt-in
 * only (D16.4): declaring `customFields` isn't enough.
 */
export function isExtensible(program: Program, model: Model): boolean {
  return program.stateSet(stateKeys.extensible).has(model);
}
