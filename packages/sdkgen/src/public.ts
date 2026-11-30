/**
 * The API a language emitter reads.
 *
 * Everything exported here is public and semver-governed. Nothing else in `src/` is: an
 * emitter that reaches past this module depends on something that can change in a patch.
 */

// --- build: what emitters generate from -------------------------------------------
export { buildAllDefinitions } from "./definitions/index.js";
export type {
  NamespaceDefinition,
  VersionDefinition,
  SchemaDefinition,
  ModelDefinition,
  EnumDefinition,
  ScalarDefinition,
  UnionDefinition,
  TemplateParameter,
  ModelShape,
  PropertyDefinition,
  Constraints,
  TypeExpression,
  RouteDefinition,
  Settings,
  ResolvedSetting,
  SettingSource,
} from "./definitions/types.js";

// --- language decorators: a language's `SdkGen.<Lib>.*` settings -------------------
export {
  /** Build a language package's `SdkGen.<Lib>.*` override of a setting. */
  settingDecorator,
  type SettingScope,
} from "./settings/store.js";
export type { UnknownProps, NullOnOptionalProps, UuidFormat } from "./settings/resolve.js";

// --- options: the options every emitter shares ------------------------------------
export { sdkGenOptionProperties, type SdkGenOptions } from "./options.js";
