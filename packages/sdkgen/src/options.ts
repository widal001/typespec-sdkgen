import type { NullOnOptionalProps, SettingsConfig, UnknownProps, UuidFormat } from "./settings/resolve.js";

/**
 * The options every SdkGen emitter shares. Each emitter spreads these into its own option
 * schema (`options: { "typespec-sdkgen-zod": { versions: … } }` in `tspconfig.yaml`), so a
 * setting about the build is spelled the same way in every language.
 */
export interface SdkGenOptions {
  /**
   * Which versions of a `@versioned` namespace to generate: `"all"` (the default),
   * `"latest"`, or a list of version values (e.g. `["0.4.0", "0.5.0"]`).
   */
  versions?: "all" | "latest" | string[];

  /** Generate a route table for each version. Default: `true`. */
  "emit-routes"?: boolean;

  /**
   * The full name of the namespace to generate (e.g. `"Widgets"`). Default: the one
   * namespace with `@versioned`, or else the namespace with `@service`.
   */
  namespace?: string;

  /** Program-wide default for `@SdkGen.unknownProps`. Decorators win over it. */
  "unknown-props"?: UnknownProps;

  /** Program-wide default for `@SdkGen.nullOnOptionalProps`. Decorators win over it. */
  "null-on-optional-props"?: NullOnOptionalProps;

  /** Program-wide default for `@SdkGen.uuidFormat`. Decorators win over it. */
  "uuid-format"?: UuidFormat;
}

/** JSON Schema properties for `SdkGenOptions`, to spread into an emitter's option schema. */
export const sdkGenOptionProperties = {
  versions: {
    oneOf: [
      { type: "string", enum: ["all", "latest"] },
      { type: "array", items: { type: "string" }, minItems: 1 },
    ],
    description: 'Which versions to generate: "all" (default), "latest", or a list of version values.',
  },
  "emit-routes": {
    type: "boolean",
    nullable: true,
    default: true,
    description: "Generate a route table for each version.",
  },
  namespace: {
    type: "string",
    nullable: true,
    description: "Full name of the namespace to generate. Default: the @versioned (or @service) namespace.",
  },
  "unknown-props": {
    type: "string",
    enum: ["drop", "reject", "keep"],
    nullable: true,
    description: "What happens to properties a model doesn't declare, unless a decorator says otherwise. Default: drop.",
  },
  "null-on-optional-props": {
    type: "string",
    enum: ["drop", "reject", "keep"],
    nullable: true,
    description: "What happens to an explicit null on an optional property, unless a decorator says otherwise. Default: reject.",
  },
  "uuid-format": {
    type: "string",
    enum: ["strict", "loose"],
    nullable: true,
    description: "How strictly UUIDs are checked, unless a decorator says otherwise. Default: strict.",
  },
} as const;

/** `SdkGenOptions` with the shared defaults applied. */
export type ResolvedSdkGenOptions = Required<Pick<SdkGenOptions, "versions" | "emit-routes">> &
  Omit<SdkGenOptions, "versions" | "emit-routes">;

/** `options` with the shared defaults applied. */
export function resolveSdkGenOptions(options: SdkGenOptions = {}): ResolvedSdkGenOptions {
  return {
    versions: options.versions ?? "all",
    "emit-routes": options["emit-routes"] ?? true,
    namespace: options.namespace,
    "unknown-props": options["unknown-props"],
    "null-on-optional-props": options["null-on-optional-props"],
    "uuid-format": options["uuid-format"],
  };
}

/** The settings `options` sets program-wide, keyed by setting name. */
export function settingsConfig(options: SdkGenOptions): SettingsConfig {
  return {
    unknownProps: options["unknown-props"],
    nullOnOptionalProps: options["null-on-optional-props"],
    uuidFormat: options["uuid-format"],
  };
}
