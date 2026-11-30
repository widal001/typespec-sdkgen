# typespec-sdkgen-pydantic

A TypeSpec emitter that generates versioned [Pydantic](https://docs.pydantic.dev) models and
route tables, one module per protocol version. It builds on
[`typespec-sdkgen`](../sdkgen/README.md), whose shared decorators and options it reads.

## Use

```yaml
# tspconfig.yaml
emit:
  - typespec-sdkgen-pydantic
options:
  typespec-sdkgen-pydantic:
    emitter-output-dir: "{project-root}/my_sdk/generated"
    versions: ["2.0.0", "3.0.0"]
    base-class: my_sdk.base:MyBaseModel
```

**The generated code needs pydantic 2.12.2 or later** (and `typing_extensions` 4.12 or
later). Optional properties use `Field(exclude_if=...)` so that `None` isn't sent, which
pydantic 2.11 silently ignores; and pydantic 2.12.0 warns spuriously when it dumps a
discriminated union (e.g. Core's `Event`).

## Options

The shared options from `typespec-sdkgen` (`versions`, `emit-routes`, `namespace`,
`unknown-props`, `null-on-optional-props`, `uuid-format`; see its
[README](../sdkgen/README.md#emitter-options)), plus:

| Option | What it does |
|---|---|
| `extensible-mixin` | A class to mix into every model marked `@SdkGen.extensible` (and so into its subclasses), as `module.path:ClassName`, e.g. one with helpers for typed custom fields. It goes first in the bases, so the generated rules still win over its `model_config`. |
| `base-class` | A class for every generated model to extend, as `module.path:ClassName` (a pydantic `BaseModel` subclass). The generated `GeneratedBaseModel` subclasses it, so models get its methods while the generated rules still apply; where both set a `model_config` key, the generated one wins. Default: `pydantic.BaseModel`. |

## Decorators

`SdkGen.Pydantic.*` decorators apply to the Python output only, and win over the shared
`SdkGen.*` ones on the same element.

| Decorator | On | What it does |
|---|---|---|
| `@SdkGen.Pydantic.name(name)` | model, enum, scalar, union | The class or alias name in the Python output |
| `@SdkGen.Pydantic.unknownProps(value)` | namespace, model | `unknownProps`, in Python only |
| `@SdkGen.Pydantic.nullOnOptionalProps(value)` | namespace, model, property | `nullOnOptionalProps`, in Python only |

## Output

```
generated/
  versions.py, registry.py, _types.py, _scalars.py, _helpers.py, _base.py, py.typed
  v3_0_0/__init__.py   every model in 3.0.0 (`WidgetBase`, ..., `EXTENSIBLE_SCHEMAS`)
  v3_0_0/routes.py     the route table for 3.0.0
```

Requires TypeSpec 1.17 or later and Node 22.
