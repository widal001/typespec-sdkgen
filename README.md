# typespec-sdkgen

TypeSpec emitters that generate **versioned** schemas and route tables for SDKs: one module
per version of a spec, so an SDK can validate any version a server speaks.

| Package | What it is |
|---|---|
| [`typespec-sdkgen`](packages/sdkgen) | The shared `SdkGen.*` decorators, and `buildAllDefinitions()`, which turns a TypeSpec program into the plain data every emitter generates from. Not an emitter. |
| [`typespec-sdkgen-zod`](packages/sdkgen-zod) | Emits TypeScript with [Zod](https://zod.dev) schemas. |
| [`typespec-sdkgen-pydantic`](packages/sdkgen-pydantic) | Emits Python with [Pydantic](https://docs.pydantic.dev) models. |

[`__tests__/`](__tests__) holds what the emitters' tests share: a small spec,
[Widgets](__tests__/widgets/main.tsp), with the output it must produce, and the
[conformance suites](__tests__/conformance/README.md) for each output language.

## Checks

Needs Node 22, pnpm and [uv](https://docs.astral.sh/uv/) (for the Python checks).

```sh
pnpm install
pnpm check    # build, type-check and test every package, then check what each would publish
```
