import { createTypeSpecLibrary, paramMessage } from "@typespec/compiler";

/** Named diagnostics, and state keys for everything the shared decorators record. */
export const $lib = createTypeSpecLibrary({
  name: "typespec-sdkgen",
  diagnostics: {
    "conflicting-setting": {
      severity: "error",
      messages: {
        default: paramMessage`${"decorator"} is set twice on ${"target"} with different values (${"first"} and ${"second"}). Remove one of them.`,
      },
    },
    "include-and-exclude": {
      severity: "error",
      messages: {
        default: paramMessage`${"target"} has both @SdkGen.include and @SdkGen.exclude. Remove one of them.`,
      },
    },
    "uuid-format-not-uuid": {
      severity: "warning",
      messages: {
        default: paramMessage`@SdkGen.uuidFormat is on ${"target"}, which isn't a UUID (no @format("uuid") on it or its base scalars), so it has no effect.`,
      },
    },
    "selection-outside-namespace": {
      severity: "warning",
      messages: {
        default: paramMessage`@SdkGen.${"mark"} on ${"target"} has no effect: it's outside ${"namespace"}, the namespace being generated.`,
      },
    },
    "extensible-without-custom-fields": {
      severity: "error",
      messages: {
        default: paramMessage`@SdkGen.extensible is on ${"model"}, which has no customFields property (its own or inherited), so SDKs have nowhere to put custom fields.`,
      },
    },
    "object-route-parameter": {
      severity: "warning",
      messages: {
        default: paramMessage`The ${"location"} parameter "${"name"}" of ${"route"} is an object, which a URL string can't carry. It's generated strict, not parsed from a string.`,
      },
    },
    "metadata-only-body": {
      severity: "warning",
      messages: {
        default: paramMessage`${"model"} has only HTTP metadata (headers, parameters or a status code), but ${"user"} uses it as a body type. It's generated as an object with no properties.`,
      },
    },
    "root-namespace": {
      severity: "error",
      messages: {
        default: "Couldn't find the namespace to generate.",
        notFound: paramMessage`No namespace is named "${"name"}". Set the \`namespace\` option to the full name of a namespace in the program.`,
        missing: "No namespace has @versioned or @service. Set the `namespace` option to the namespace to generate.",
        ambiguous: paramMessage`More than one namespace could be generated (${"names"}). Set the \`namespace\` option to one of them.`,
      },
    },
    "unknown-version": {
      severity: "error",
      messages: {
        default: paramMessage`The \`versions\` option lists "${"version"}", which isn't a version of this namespace. Versions: ${"known"}.`,
      },
    },
    "name-collision": {
      severity: "error",
      messages: {
        default: paramMessage`${"first"} and ${"second"} would both be generated as "${"name"}". Rename one with @SdkGen.name, or with a language's @SdkGen.<Lib>.name.`,
      },
    },
  },
  state: {
    include: { description: "Types marked with @SdkGen.include" },
    exclude: { description: "Types marked with @SdkGen.exclude" },
    extensible: { description: "Models marked with @SdkGen.extensible" },
  },
});

export const { reportDiagnostic, createDiagnostic, stateKeys } = $lib;
