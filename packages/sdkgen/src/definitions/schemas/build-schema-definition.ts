/** One TypeSpec type → `SchemaDefinition`: the fields every kind shares, then the kind's own. */
import { getDoc, getFriendlyName, getNamespaceFullName, getTypeName } from "@typespec/compiler";
import { elementChain } from "../../settings/lookup-order.js";
import { found } from "../../settings/resolve.js";
import { settingNamesOn } from "../../settings/store.js";
import type { DeclarationType, ResolvedSetting, SchemaDefinition, SchemaDefinitionBase, Settings } from "../types.js";
import { buildExamples } from "./build-examples.js";
import { buildEnumDefinition } from "./kinds/enum.js";
import { buildModelDefinition } from "./kinds/model.js";
import { buildScalarDefinition } from "./kinds/scalar.js";
import { buildUnionDefinition } from "./kinds/union.js";
import type { SchemaContext } from "./schema-context.js";
import { fullNameOf } from "./typespec-helpers.js";

/**
 * Build the definition of `type`. `dependencies` and `inCycle` are left empty: they need
 * every schema in the version, so `orderSchemas()` fills them in.
 */
export function buildSchemaDefinition(type: DeclarationType, ctx: SchemaContext): SchemaDefinition {
  const name = schemaName(type, ctx);
  const namespace = type.namespace ? getNamespaceFullName(type.namespace) : "";
  const base: SchemaDefinitionBase = {
    fullName: fullNameOf(type),
    name: name.value,
    typeSpecName: typeof type.name === "string" ? type.name : "",
    namespace: namespace ? namespace.split(".") : [],
    dependencies: [],
    inCycle: false,
    doc: getDoc(ctx.program, type),
    examples: buildExamples(ctx.program, type),
    settings: { ...languageSettings(type, ctx), name },
  };
  switch (type.kind) {
    case "Model":
      return buildModelDefinition(type, base, ctx);
    case "Enum":
      return buildEnumDefinition(type, base, ctx);
    case "Scalar":
      return buildScalarDefinition(type, base, ctx);
    case "Union":
      return buildUnionDefinition(type, base, ctx);
  }
}

/** The shared settings, which sdkgen resolves with their own rules where they apply. */
const SHARED_SETTINGS = new Set(["unknownProps", "nullOnOptionalProps", "uuidFormat", "name"]);

/**
 * Every other setting recorded on `type` or around it, for the emitter's scopes: a
 * language's own settings (e.g. `@SdkGen.Zod.runtimeSchema`), resolved like any other
 * decorator, from the target outward. A scope the emitter didn't list isn't read.
 */
function languageSettings(type: DeclarationType, ctx: SchemaContext): Settings {
  const chain = elementChain(type);
  const settings: Settings = {};
  for (const setting of settingNamesOn(ctx.program, chain)) {
    if (SHARED_SETTINGS.has(setting)) continue;
    const resolved = found<unknown>(ctx.program, setting, chain, ctx.scopes);
    if (resolved) settings[setting] = resolved;
  }
  return settings;
}

/**
 * The `name` setting: a language decorator (`@SdkGen.Zod.name`), then the shared
 * `@SdkGen.name`, then `@friendlyName`, then the TypeSpec name.
 */
function schemaName(type: DeclarationType, ctx: SchemaContext): ResolvedSetting<string> {
  const decorated = found<string>(ctx.program, "name", [type], ctx.scopes);
  if (decorated) return decorated;
  const friendly = getFriendlyName(ctx.program, type);
  const name = friendly ?? (typeof type.name === "string" ? type.name : "");
  const value = name.charAt(0).toUpperCase() + name.slice(1);
  return { value, source: friendly ? { kind: "spec", target: getTypeName(type) } : { kind: "default" } };
}
