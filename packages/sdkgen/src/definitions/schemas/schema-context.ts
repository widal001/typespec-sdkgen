/** What building one schema definition can see from the version it's in. */
import type { Model, ModelProperty, Program, UnionVariant } from "@typespec/compiler";
import type { SettingsConfig } from "../../settings/resolve.js";
import type { SettingScope } from "../../settings/store.js";
import type { DeclarationType } from "../types.js";

export interface SchemaContext {
  program: Program;
  /** The emitter's language scopes, most specific first (e.g. `["zod"]`). */
  scopes: readonly SettingScope[];
  /** Settings the emitter's options set program-wide: below decorators, above defaults. */
  config: SettingsConfig;
  /** Record that the schema being built uses `type`, so the version builds it too. */
  use(type: DeclarationType): void;
  /**
   * The projected copy of a type. A few references escape projection: the argument of an
   * `Array` inside a template declaration still points at the original type. Types inside
   * the projected namespace come back unchanged.
   */
  projected<T extends DeclarationType>(type: T): T;
  /**
   * The template declaration (in this projection) an instance was made from, if it is
   * generated. An instance of an excluded template, or of one from outside the namespace,
   * gets none and is flattened into a plain object instead.
   */
  templateOf(instance: Model): Model | undefined;
  /** One instance of the template declared at `templateNode`, to read property metadata from. */
  instanceOf(templateNode: object): Model | undefined;
  /**
   * Whether a property or union variant is in this version. Projection removes the ones
   * that aren't, except in a template declaration, which it leaves as written.
   */
  isInVersion(member: ModelProperty | UnionVariant): boolean;
}
