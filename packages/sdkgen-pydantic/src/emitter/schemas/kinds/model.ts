/** `generateModel()`: a model's class, with the TypeVars and extracted classes it needs first. */
import type { ModelDefinition, TypeExpression, VersionDefinition } from "typespec-sdkgen";
import { attributeName, pyString } from "../../utils/python-names.js";
import { generateExtractedModels, type ExtractedModel } from "../extract-anonymous-models.js";
import type { ModuleState } from "../generate-schemas-module.js";
import { generateModelShape, generateTypeExpression, type TypeExpressionPlace } from "../generate-type-expression.js";

const TYPING = "typing";

export function generateModel(decl: ModelDefinition, state: ModuleState): string[] {
  const out: string[] = [];
  const params = decl.templateParameters ?? [];
  const typeVars = new Map(params.map((p) => [p.name, typeVarName(decl.name, p.name)]));
  const TypeVar = params.length || decl.extensible ? state.module.from("typing_extensions", "TypeVar") : "";
  const Generic = () => state.module.from(TYPING, "Generic");
  const inner: TypeExpressionPlace = { typeVars: params.length ? typeVars : undefined, path: decl.name };
  // Anonymous models in the TypeVar defaults, the bases and the class body.
  const extracted: ExtractedModel[] = [];

  if (params.length) {
    out.push(`# Template ${decl.name}<${params.map((p) => p.name).join(", ")}> (invariant I4)`);
    for (const p of params) {
      const def = p.default ? `, default=${generateTypeExpression(p.default, { ...inner, eager: true, path: `${decl.name}${p.name}Default` }, state, extracted)}` : "";
      out.push(`${typeVars.get(p.name)} = ${TypeVar}(${pyString(typeVars.get(p.name)!)}${def})`);
    }
  }

  const bases: string[] = [];
  const parent = decl.templateInstance ?? decl.base;
  if (parent) {
    let baseExpr = generateTypeExpression(parent, { ...inner, eager: true }, state, extracted);
    const parentModel = parentDecl(parent, state.version);
    const parentCf = parentModel ? cfVar(parentModel, state.version) : undefined;
    if (parentCf && parent.kind === "schema") baseExpr = `${baseExpr}[${parentCf}]`;
    bases.push(baseExpr);
  } else {
    bases.push(state.baseClassName);
  }
  const cf = cfVar(decl, state.version);
  const generics = [...typeVars.values(), ...(cf ? [cf] : [])];
  if (cf && decl.extensible && decl.properties.some((p) => p.name === "customFields")) {
    const own = decl.properties.find((p) => p.name === "customFields")!;
    // The default's own anonymous models (if any) must exist before the TypeVar.
    const cfPlace: TypeExpressionPlace = { ...inner, eager: true, path: `${decl.name}CustomFields` };
    const cfExtracted: ExtractedModel[] = [];
    const def = generateTypeExpression(own.type.kind === "nullable" ? own.type.type : own.type, cfPlace, state, cfExtracted);
    out.push(...generateExtractedModels(cfExtracted, cfPlace, state));
    out.push("# Extensible: generic over its custom-fields container (invariant I5)");
    out.push(`${cf} = ${TypeVar}(${pyString(cf)}, default=${def})`);
  }
  if (generics.length) bases.push(`${Generic()}[${generics.join(", ")}]`);
  // First in the bases, so the generated rules win: Pydantic applies the bases'
  // `model_config` in order, and the later one wins (D24).
  if (decl.extensible && !params.length && state.extensibleMixin) bases.unshift(state.extensibleMixin);

  const { attrs, nullable, nullAsOmitted } = ancestry(parentDecl(parent, state.version), state.version);
  const examples = params.length ? undefined : decl.examples;
  const clearInheritedExamples = !examples && hasExamplesUpstream(parentDecl(parent, state.version), state.version);
  const lines = generateModelShape(
    { name: decl.name, bases, doc: decl.doc, shape: decl, inherited: attrs, nullable, nullAsOmitted, cf, examples, clearInheritedExamples },
    inner,
    state,
    extracted,
  );
  // Classes for anonymous models go first, so the class body can refer to them.
  // TypeVars first (anonymous models inside a template use them), then classes for
  // anonymous models, so the class body can refer to them.
  const extractedClasses = generateExtractedModels(extracted, inner, state);
  if (out.length) out.push("", "");
  return [...out, ...extractedClasses, ...lines];
}

// --- helpers -------------------------------------------------------------------------

/** Whether `decl` or a class it extends has examples in its `model_config`. */
function hasExamplesUpstream(decl: ModelDefinition | undefined, version: VersionDefinition): boolean {
  for (let d = decl, seen = 0; d && seen < 50; seen++) {
    if (d.examples && !d.templateParameters) return true;
    d = parentDecl(d.templateInstance ?? d.base, version);
  }
  return false;
}

/** The TypeVar for a template parameter: `_IdentifierT_Id`. */
const typeVarName = (template: string, param: string) => `_${template}_${param}`;
/** The TypeVar for an extensible model's custom-fields container: `_WidgetBase_CF`. */
const cfVarName = (model: string) => `_${model}_CF`;

/** A model declaration that is generic over its custom-fields container, directly or through its base. */
function cfVar(decl: ModelDefinition, version: VersionDefinition): string | undefined {
  if (decl.templateParameters) return undefined;
  if (decl.extensible && decl.properties.some((p) => p.name === "customFields")) return cfVarName(decl.name);
  if (decl.base?.kind === "schema") {
    const base = version.schemas.get(decl.base.fullName);
    if (base?.kind === "model") return cfVar(base, version);
  }
  return undefined;
}

/** Attribute names declared by `decl` and its ancestors, and the nullable ones among them. */
function ancestry(decl: ModelDefinition | undefined, version: VersionDefinition, seen = new Set<ModelDefinition>()) {
  const attrs = new Set<string>();
  const nullable = new Set<string>();
  const nullAsOmitted = new Set<string>();
  const add = (d: ModelDefinition | undefined) => {
    if (!d || seen.has(d)) return;
    seen.add(d);
    for (const p of d.properties) {
      const { attr } = attributeName(p.jsonName);
      attrs.add(attr);
      if (p.type.kind === "nullable" || p.type.kind === "unknown" || (p.optional && p.settings.nullOnOptionalProps?.value === "keep")) nullable.add(attr);
      if (p.optional && p.settings.nullOnOptionalProps?.value === "drop") nullAsOmitted.add(attr);
    }
    for (const parent of [d.base, d.templateInstance]) {
      if (!parent) continue;
      const t = parent.kind === "schema" ? parent.fullName : parent.kind === "templateInstance" ? parent.template : undefined;
      const next = t ? version.schemas.get(t) : undefined;
      if (next?.kind === "model") add(next);
    }
  };
  add(decl);
  return { attrs, nullable, nullAsOmitted };
}

function parentDecl(ref: TypeExpression | undefined, version: VersionDefinition): ModelDefinition | undefined {
  const t = ref?.kind === "schema" ? ref.fullName : ref?.kind === "templateInstance" ? ref.template : undefined;
  const d = t ? version.schemas.get(t) : undefined;
  return d?.kind === "model" ? d : undefined;
}
