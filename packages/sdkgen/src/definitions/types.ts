/**
 * The data sdkgen hands emitters: one `NamespaceDefinition` per generated namespace,
 * with one `VersionDefinition` per generated version.
 */
import type { Enum, Model, Scalar, Union } from "@typespec/compiler";
import type { NullOnOptionalProps, UnknownProps, UuidFormat } from "../settings/resolve.js";
import type { SettingScope } from "../settings/store.js";

/** Everything a language emitter generates from: one definition per selected version. */
export interface NamespaceDefinition {
  /** `Widgets` */
  fullName: string;
  /** Oldest first. The last one is the latest. */
  versions: VersionDefinition[];
}

/**
 * How a type is used at one spot in the spec: a reference to a declaration, a built-in
 * scalar, or an inline shape. Emitters render these; they never need to inspect the
 * TypeSpec type again.
 */
export type TypeExpression =
  /** A model, enum, scalar or union that has its own schema definition in this version. */
  | { kind: "schema"; fullName: string }
  /** A scalar from the TypeSpec standard library (`TypeSpec.string`, `TypeSpec.int32`, …). */
  | { kind: "builtInType"; fullName: string }
  /** A template applied to arguments, e.g. `PaginatedT<WidgetBase>`. */
  | { kind: "templateInstance"; template: string; args: TypeExpression[] }
  /** A template parameter, inside a template declaration. */
  | { kind: "templateParameter"; name: string }
  | { kind: "array"; items: TypeExpression }
  | { kind: "record"; values: TypeExpression }
  | { kind: "tuple"; items: TypeExpression[] }
  | { kind: "literal"; value: string | number | boolean }
  /** `value` is the member's JSON value, as for `literal`. */
  | { kind: "enumMember"; enumFullName: string; member: string; value: string | number }
  /**
   * A union without `null`, with its variants in this version. `discriminator` is the wire
   * name of a literal property every variant's generated shape has, so an emitter can
   * always switch on it; without one, the union is plain.
   */
  | { kind: "union"; variants: TypeExpression[]; discriminator?: string }
  /** `T | null`. */
  | { kind: "nullable"; type: TypeExpression }
  /** An anonymous model, rendered inline. */
  | { kind: "anonymousModel"; shape: ModelShape }
  | { kind: "unknown" }
  | { kind: "never" }
  | { kind: "null" };

/** The TypeSpec types that get a schema definition. sdkgen uses it internally; definitions don't hold them. */
export type DeclarationType = Model | Enum | Scalar | Union;

/** Validation constraints from `@minLength`, `@pattern`, `@format`, etc. */
export interface Constraints {
  minLength?: number;
  maxLength?: number;
  minValue?: number;
  maxValue?: number;
  minValueExclusive?: number;
  maxValueExclusive?: number;
  minItems?: number;
  maxItems?: number;
  pattern?: string;
  /** `@pattern`'s message for a value that doesn't match. */
  patternMessage?: string;
  format?: string;
}

export interface PropertyDefinition {
  /** The TypeSpec name. */
  name: string;
  /** The name on the wire: `@encodedName("application/json", …)`, or the TypeSpec name. */
  jsonName: string;
  optional: boolean;
  type: TypeExpression;
  /**
   * `nullOnOptionalProps`, always. `uuidFormat` only when a `@SdkGen.uuidFormat` on or
   * around the property gives its UUID scalar a different format from the scalar's own,
   * so the emitter must inline the scalar here.
   */
  settings: Settings;
  /** The default value, as JSON. */
  default?: unknown;
  /** The spec's `@example` values for the property, as JSON in wire format. */
  examples?: unknown[];
  doc?: string;
  constraints: Constraints;
}

/** The properties of a model, and what it does with properties it doesn't declare. */
export interface ModelShape {
  properties: PropertyDefinition[];
  /** The type of extra properties, from `...Record<T>` or `extends Record<T>`. */
  additionalProperties?: TypeExpression;
  /** `unknownProps`: what happens to undeclared properties when `additionalProperties` isn't set. */
  settings: Settings;
}

/** The fields every schema definition has. Not part of the public API. */
export interface SchemaDefinitionBase {
  /** `Widgets.Models.WidgetBase`: the key in `schemas`, and what references point at. */
  fullName: string;
  /** The exported name, before any language suffix (`WidgetBase`, `PaginatedT`). */
  name: string;
  /**
   * The type's own name in TypeSpec, before `@friendlyName` or `@SdkGen.name`
   * (`EXTENSIBLE_SCHEMAS` is keyed by it, invariant I5). A named template instance has its
   * template's name.
   */
  typeSpecName: string;
  /** The declaring namespace, outermost first (`["Widgets", "Models"]`). */
  namespace: string[];
  /** Full names of the schemas it uses. */
  dependencies: string[];
  /** In a cycle of dependencies, including one that refers to itself. */
  inCycle: boolean;
  /** The spec's `@example` values for the type, as JSON in wire format (camelCase keys, ISO dates). */
  examples?: unknown[];
  doc?: string;
  /** `name`, and each kind's own settings (`unknownProps` on a model, `uuidFormat` on a UUID scalar). */
  settings: Settings;
}

export interface TemplateParameter {
  name: string;
  default?: TypeExpression;
}

export interface ModelDefinition extends SchemaDefinitionBase, ModelShape {
  kind: "model";
  /** Set for a template declaration: it is emitted as a generic. */
  templateParameters?: TemplateParameter[];
  /** `extends Base` (a declaration, or a template instance). */
  base?: TypeExpression;
  /**
   * `model X is Template<…>`: the instance X is built from. `properties` then holds only
   * the properties X adds to it.
   */
  templateInstance?: TypeExpression & { kind: "templateInstance" };
  /** Listed in `EXTENSIBLE_SCHEMAS`. */
  extensible: boolean;
}

export interface EnumDefinition extends SchemaDefinitionBase {
  kind: "enum";
  members: { name: string; value: string | number; doc?: string }[];
}

export interface ScalarDefinition extends SchemaDefinitionBase {
  kind: "scalar";
  /** The scalar this one extends: a built-in, or another declared scalar. */
  base: TypeExpression;
  /** Full name of the nearest standard-library scalar it derives from (`TypeSpec.string`). */
  builtInType: string;
  constraints: Constraints;
}

export interface UnionDefinition extends SchemaDefinitionBase {
  kind: "union";
  variants: TypeExpression[];
  nullable: boolean;
  /** As for a `union` type expression: a literal property every variant's shape has. */
  discriminator?: string;
}

export type SchemaDefinition = ModelDefinition | EnumDefinition | ScalarDefinition | UnionDefinition;

/** One HTTP operation, for a version's route table. */
export interface RouteDefinition {
  /** The interface or namespace it belongs to, lowerCamel (`widgets`). */
  group: string;
  /** The operation's name, as it is (`list`, `read`). */
  name: string;
  /** `<Container>_<name>` (`Widgets_list`). */
  operationId: string;
  /**
   * The start of the route's generated export names: `<Container><Name>` with each part
   * capitalized (`WidgetsList`). Emitters add `PathParams`, `Query` or `Body`.
   */
  exportName: string;
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD";
  /** RFC 6570 template, e.g. `/widgets/{widgetId}`. */
  path: string;
  /** From `@tag` on the operation and its containers. */
  tags: string[];
  pathParams: PropertyDefinition[];
  query: PropertyDefinition[];
  body?: TypeExpression;
  /** By status code; `"default"` for `*`. A response without a body has no `body`. */
  responses: { status: number | "default"; body?: TypeExpression }[];
}

/** Everything one emitter needs to generate one version. */
export interface VersionDefinition {
  number: string | undefined;
  /** By full name, in dependency order: each definition comes after the ones it depends on. */
  schemas: Map<string, SchemaDefinition>;
  /** HTTP operations, in declaration order. Empty when routes aren't generated. */
  routes: RouteDefinition[];
}

// --- settings -------------------------------------------------------------------

/** Where a setting's value came from. */
export type SettingSource =
  | {
      kind: "decorator";
      scope: SettingScope;
      /** Full name of the element the decorator is on. */
      target: string;
      targetKind: "namespace" | "model" | "property" | "scalar" | "enum" | "union";
    }
  /** The spec itself: `...Record<never>` / `...Record<T>`, or `@friendlyName` for `name`. */
  | { kind: "spec"; target: string }
  | { kind: "config" }
  | { kind: "default" };

/** A setting's chosen value and where it came from. */
export interface ResolvedSetting<V> {
  value: V;
  source: SettingSource;
}

/**
 * Every setting that applies to one definition, property or anonymous model, resolved.
 * sdkgen types the shared settings; a language-only one (e.g. Zod's `runtimeSchema` on a
 * scalar) appears under its own name on schema definitions, and its emitter types it.
 */
export interface Settings {
  unknownProps?: ResolvedSetting<UnknownProps>;
  nullOnOptionalProps?: ResolvedSetting<NullOnOptionalProps>;
  uuidFormat?: ResolvedSetting<UuidFormat>;
  name?: ResolvedSetting<string>;
  [languageSetting: string]: ResolvedSetting<unknown> | undefined;
}
