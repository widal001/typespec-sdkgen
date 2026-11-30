import "typespec-sdkgen";
// The JS that implements the `extern dec` declarations below.
import "../dist/src/index.js";

using TypeSpec.Reflection;

/**
 * Settings that apply only when generating Zod schemas. Use them in a program that
 * generates a TypeScript SDK (usually with `@@` augment decorators); a library spec should
 * use the shared `SdkGen.*` decorators instead.
 *
 * On the same element, a `SdkGen.Zod.*` decorator overrides the shared one.
 */
namespace SdkGen.Zod;

/** Export this type under `name` (plus the `Schema` suffix) in the Zod output only. */
extern dec name(target: Model | Enum | Scalar | Union, name: valueof string);

/**
 * Use a schema from another module for this scalar, instead of generating one: e.g. a
 * `utcDateTime` schema that parses into a `Date`. The generated `<Name>Schema` export is
 * an alias of `exportName` imported from `module` (a package specifier, or a path relative
 * to the output directory's root).
 */
extern dec runtimeSchema(target: Scalar, module: valueof string, exportName: valueof string);

/** What happens to properties a model doesn't declare, in the Zod output only. */
extern dec unknownProps(target: Namespace | Model, value: valueof SdkGen.UnknownProps);

/** What happens to an explicit `null` on an optional property, in the Zod output only. */
extern dec nullOnOptionalProps(target: Namespace | Model | ModelProperty, value: valueof SdkGen.NullOnOptionalProps);

/** How strictly a UUID is validated, in the Zod output only. */
extern dec uuidFormat(target: Namespace | Scalar | ModelProperty, format: valueof SdkGen.UuidFormat);
