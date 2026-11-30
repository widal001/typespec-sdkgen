// The JS that implements the `extern dec` declarations below.
import "../dist/src/index.js";

using TypeSpec.Reflection;

/**
 * Settings shared by every SDK generator.
 *
 * These decorators record facts about the protocol that hold in every language, so a
 * library spec can use them without picking a language. Each emitter package adds its own
 * `SdkGen.<Lib>.*` decorators for overrides that apply to one language only.
 *
 * Precedence, for every setting:
 * 1. A decorator on a nearer element wins: property over model over namespace.
 * 2. On the same element, a language decorator overrides the shared one.
 * 3. Two decorators that disagree on the same element are an error.
 * 4. Anything not set falls back to the built-in default documented in the
 *    generated output contract.
 */
namespace SdkGen;

/** What happens to properties a model doesn't declare. */
alias UnknownProps = "drop" | "reject" | "keep";

/** What happens to an explicit `null` on an optional property. */
alias NullOnOptionalProps = "drop" | "reject" | "keep";

/** How strictly a UUID is checked. */
alias UuidFormat = "strict" | "loose";

/**
 * Generate this namespace, interface, operation, model, enum, scalar or union, and
 * everything inside it.
 *
 * Once anything in the generated namespace (or a namespace around it) is included, only
 * included types and operations (and the types they reference) are generated. A nearer
 * `@exclude` overrides an `@include` further out. An `@include` or `@exclude` outside the
 * generated namespace has no effect, and is reported as a warning.
 */
extern dec include(target: Namespace | Interface | Operation | Model | Enum | Scalar | Union);

/**
 * Don't generate this namespace, interface, operation, model, enum, scalar or union, or
 * anything inside it. A nearer `@include` overrides an `@exclude` further out.
 *
 * A type that something generated still references is generated anyway. An instance of
 * an excluded template is flattened into a plain object instead of a generic.
 *
 * On a property, the property is left out of its model's schema (and of any model that
 * copies it with `is`, a spread or `extends`), so a type used only through it isn't
 * generated. Excluding a required property means the schema accepts data without it.
 */
extern dec exclude(target: Namespace | Interface | Operation | Model | Enum | Scalar | Union | ModelProperty);

/**
 * What happens to properties a model doesn't declare. Built-in default: `"drop"`.
 *
 * - `"drop"`: ignored on input, dropped from output
 * - `"keep"`: kept as they are
 * - `"reject"`: a validation error
 *
 * On a namespace, it sets the default for every model inside it.
 */
extern dec unknownProps(target: Namespace | Model, value: valueof UnknownProps);

/**
 * What happens to an explicit `null` on an optional property. Built-in default:
 * `"reject"` (the protocol's rule: an optional property may be missing, but not `null`).
 *
 * - `"reject"`: `null` is a validation error unless the property's type includes `null`
 * - `"keep"`: `null` is accepted and kept wherever the property may be missing
 * - `"drop"`: `null` is accepted and treated as if the property were missing
 *
 * Use it on a single property only for a divergence from the spec that has been
 * confirmed as intentional.
 */
extern dec nullOnOptionalProps(target: Namespace | Model | ModelProperty, value: valueof NullOnOptionalProps);

/**
 * How strictly a UUID scalar (or a property of one) is validated. Built-in default:
 * `"strict"` (an RFC 9562 UUID); `"loose"` accepts any 8-4-4-4-12 hex string.
 */
extern dec uuidFormat(target: Namespace | Scalar | ModelProperty, format: valueof UuidFormat);

/**
 * The schema's name in generated code, in every language. Built-in default: TypeSpec's
 * `@friendlyName`, or else the type's own name. A language's `@SdkGen.<Lib>.name`
 * overrides it.
 */
extern dec name(target: Model | Enum | Scalar | Union, name: valueof string);

/**
 * List this model in each version's `EXTENSIBLE_SCHEMAS`, so SDKs can extend it with
 * typed custom fields. Only models with this decorator are listed; declaring
 * `customFields` isn't enough.
 */
extern dec extensible(target: Model);
