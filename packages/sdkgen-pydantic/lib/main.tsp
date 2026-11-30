import "typespec-sdkgen";
// The JS that implements the `extern dec` declarations below.
import "../dist/src/index.js";

using TypeSpec.Reflection;

/**
 * Settings that apply only when generating Pydantic models. Use them in a program that
 * generates a Python SDK (usually with `@@` augment decorators); a library spec should use
 * the shared `SdkGen.*` decorators instead.
 *
 * On the same element, a `SdkGen.Pydantic.*` decorator overrides the shared one.
 */
namespace SdkGen.Pydantic;

/** Export this type under `name` in the Pydantic output only. */
extern dec name(target: Model | Enum | Scalar | Union, name: valueof string);

/** What happens to properties a model doesn't declare, in the Pydantic output only. */
extern dec unknownProps(target: Namespace | Model, value: valueof SdkGen.UnknownProps);

/** What happens to an explicit `null` on an optional property, in the Pydantic output only. */
extern dec nullOnOptionalProps(target: Namespace | Model | ModelProperty, value: valueof SdkGen.NullOnOptionalProps);
