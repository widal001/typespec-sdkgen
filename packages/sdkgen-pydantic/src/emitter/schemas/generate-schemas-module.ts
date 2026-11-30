/**
 * `generateSchemasModule()`: a version's `__init__.py`: imports, `VERSION`, each schema
 * in dependency order, `model_rebuild()` for models in a cycle, `EXTENSIBLE_SCHEMAS` and
 * `__all__`.
 */
import type { ModelDefinition, VersionDefinition } from "typespec-sdkgen";
import { pyString } from "../utils/python-names.js";
import { PyModule } from "../utils/python-module.js";
import { generateSchema } from "./generate-schema.js";

const TYPING = "typing";

/** The classes generated models extend: the base of every model, and a mixin for extensible ones. */
export interface ModelBases {
  base: BaseClass;
  /** The `extensible-mixin` option: mixed into every model marked `@SdkGen.extensible`. */
  mixin?: BaseClass;
}

/** Where the generated models' base class comes from. */
export interface BaseClass {
  /** Module to import it from, relative to a version package (`.._base`), or absolute. */
  module: string;
  name: string;
}

/**
 * One Python module being generated: a version's `__init__.py` or its `routes.py`.
 * Generating code into it adds imports and lines to `module`, and names to `declared` and
 * `exports`. Created by `generateSchemasModule()` and `generateRoutesModule()`.
 */
export interface ModuleState {
  /** The version whose schemas the module declares, or refers to. */
  readonly version: VersionDefinition;
  /** The local name of the base class every generated model extends. */
  readonly baseClassName: string;
  /** The local name of the `extensible-mixin` class, if set. */
  readonly extensibleMixin?: string;
  /** Its imports and body. */
  readonly module: PyModule;
  /** Full names of the schemas declared so far. An eager reference to any other is quoted. */
  readonly declared: Set<string>;
  /** Names for `__all__`, in order. */
  readonly exports: string[];
  /** A schema's local name: as declared in `__init__.py`; imported from it in `routes.py`. */
  readonly localName: (name: string) => string;
}

/** A version's `__init__.py`, with `docstring` as its module docstring. */
export function generateSchemasModule(version: VersionDefinition, bases: ModelBases, docstring: string): string {
  const { base, mixin } = bases;
  const mod = new PyModule();
  mod.from("__future__", "annotations");
  const exports: string[] = [];
  const declared = new Set<string>();
  const baseName = mod.from(base.module, base.name);
  // Imported only where a model uses it, so a version without extensible models doesn't import it.
  let mixinName: string | undefined;
  const state: ModuleState = {
    version,
    baseClassName: baseName,
    get extensibleMixin() {
      if (mixin && mixinName === undefined) mixinName = mod.from(mixin.module, mixin.name);
      return mixinName;
    },
    module: mod,
    declared,
    exports,
    localName: (n) => n,
  };
  const Final = mod.from(TYPING, "Final");
  if (version.number) {
    mod.push(`VERSION: ${Final} = ${pyString(version.number)}`, "", "");
    exports.push("VERSION");
  }
  for (const decl of [...version.schemas.values()]) {
    const lines = generateSchema(decl, state);
    mod.push(...lines, "", "");
    declared.add(decl.fullName);
    exports.push(decl.name);
  }
  // Classes in a reference cycle have forward references to resolve once all are declared.
  const cyclicModels = [...version.schemas.values()].filter((d) => d.kind === "model" && d.inCycle);
  for (const d of cyclicModels) mod.push(`${d.name}.model_rebuild()`);
  if (cyclicModels.length) mod.push("", "");

  const extensible = [...version.schemas.values()].filter((d): d is ModelDefinition => d.kind === "model" && d.extensible && !d.templateParameters);
  mod.push(`EXTENSIBLE_SCHEMAS: ${Final}[dict[str, type[${baseName}]]] = {`);
  for (const d of extensible) mod.push(`    ${pyString(d.typeSpecName)}: ${d.name},`);
  mod.push("}", '"""Models SDKs can extend with typed custom fields, keyed by TypeSpec model name (invariant I5)."""', "");
  exports.push("EXTENSIBLE_SCHEMAS");
  mod.push("__all__ = [", ...[...new Set(exports)].map((e) => `    ${pyString(e)},`), "]");

  return mod.render(docstring);
}
