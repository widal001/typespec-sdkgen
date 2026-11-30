# typespec-sdkgen-zod

A TypeSpec emitter that generates versioned [Zod](https://zod.dev) schemas and route tables,
one module per protocol version. It builds on
[`typespec-sdkgen`](../sdkgen/README.md), whose shared decorators and options it reads.

## Use

```yaml
# tspconfig.yaml
emit:
  - typespec-sdkgen-zod
options:
  typespec-sdkgen-zod:
    emitter-output-dir: "{project-root}/src/generated"
    versions: ["2.0.0", "3.0.0"]
    null-on-optional-props: drop
```

The generated code imports `zod`, so the project that uses it needs `zod` 4.1 or later (`drop` properties use `z.codec`).

## Options

The shared options from `typespec-sdkgen`: `versions`, `emit-routes`, `namespace`,
`unknown-props`, `null-on-optional-props` and `uuid-format`. See its
[README](../sdkgen/README.md#emitter-options).

## Decorators

`SdkGen.Zod.*` decorators apply to the Zod output only, and win over the shared `SdkGen.*`
ones on the same element.

| Decorator | On | What it does |
|---|---|---|
| `@SdkGen.Zod.name(name)` | model, enum, scalar, union | The schema's name in the Zod output (`<name>Schema`) |
| `@SdkGen.Zod.runtimeSchema(module, exportName)` | scalar | Use a schema from another module instead of generating one (e.g. a date that parses into a `Date`) |
| `@SdkGen.Zod.unknownProps(value)` | namespace, model | `unknownProps`, in Zod only |
| `@SdkGen.Zod.nullOnOptionalProps(value)` | namespace, model, property | `nullOnOptionalProps`, in Zod only |
| `@SdkGen.Zod.uuidFormat(value)` | namespace, scalar, property | `uuidFormat`, in Zod only |

## Output

```
generated/
  versions.ts, registry.ts, _types.ts
  v3_0_0/index.ts    every schema in 3.0.0 (`WidgetBaseSchema`, its inferred types, `EXTENSIBLE_SCHEMAS`)
  v3_0_0/routes.ts   the route table for 3.0.0
```

Requires TypeSpec 1.18 or later (`@typespec/emitter-framework` 0.22 needs it) and Node 22.
