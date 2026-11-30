# typespec-sdkgen

The shared base for the SdkGen emitters ([`typespec-sdkgen-zod`](../sdkgen-zod),
[`typespec-sdkgen-pydantic`](../sdkgen-pydantic)). It isn't an emitter itself. It has two
parts:

- **Decorators** (`SdkGen.*`) that a spec or an SDK program uses to say what gets generated
  and how strictly it validates.
- **`buildAllDefinitions()`**, which turns a TypeSpec program into plain data that describes
  every schema and route to generate, at every version. Each emitter generates code from
  that data and never reads the TypeSpec program itself.

## Decorators

```tsp
import "typespec-sdkgen";

@@SdkGen.nullOnOptionalProps(Widgets.Models.WidgetSearch, "drop");
@@SdkGen.exclude(Widgets.Models.WidgetBase.internalNote);
@@SdkGen.extensible(Widgets.Models.WidgetBase);
```

| Decorator | On | What it does |
|---|---|---|
| `@SdkGen.include` | namespace, interface, operation, model, enum, scalar, union | Generate it; once anything is included, only included things (and what they use) are generated |
| `@SdkGen.exclude` | the same, plus a property | Don't generate it (a type something generated still uses is generated anyway) |
| `@SdkGen.unknownProps(value)` | namespace, model | Undeclared properties: `drop` (default), `reject` or `keep` |
| `@SdkGen.nullOnOptionalProps(value)` | namespace, model, property | `null` on an optional property: `reject` (default), `drop` or `keep` |
| `@SdkGen.uuidFormat(value)` | namespace, scalar, property | UUID check: `strict` (default) or `loose` |
| `@SdkGen.name(name)` | model, enum, scalar, union | The schema's name in generated code, in every language |
| `@SdkGen.extensible` | model | List it in `EXTENSIBLE_SCHEMAS`, so SDKs can add typed custom fields |

The nearest decorator wins: property, then model, then each namespace around it. Each
emitter adds `SdkGen.<Lang>.*` versions of the settings that win over the shared ones in
that language only. An `include` or `exclude` outside the generated namespace is a
warning.

## Emitter options

Every SdkGen emitter takes these in `tspconfig.yaml`, next to its own options:

```yaml
options:
  typespec-sdkgen-zod:
    versions: ["2.0.0", "3.0.0"]
    null-on-optional-props: drop
```

| Option | Default | What it does |
|---|---|---|
| `versions` | `"all"` | Which versions to generate: `"all"`, `"latest"`, or a list |
| `emit-routes` | `true` | Generate a route table for each version |
| `namespace` | the `@versioned` (or `@service`) namespace | Full name of the namespace to generate |
| `unknown-props` | `drop` | Program-wide `unknownProps`; decorators win |
| `null-on-optional-props` | `reject` | Program-wide `nullOnOptionalProps`; decorators win |
| `uuid-format` | `strict` | Program-wide `uuidFormat`; decorators win |

## For emitter authors

```ts
import { buildAllDefinitions, sdkGenOptionProperties, settingDecorator } from "typespec-sdkgen";

export async function $onEmit(context: EmitContext<MyOptions>) {
  const [definitions, diagnostics] = buildAllDefinitions(context.program, context.options, { scopes: ["mylang"] });
  context.program.reportDiagnostics(diagnostics);
  for (const version of definitions[0]?.versions ?? []) {
    for (const schema of version.schemas.values()) {
      // schema.kind, schema.name, schema.settings.unknownProps?.value, ...
    }
  }
}

// A language's own decorator records into the shared store under its scope.
export const $unknownProps = settingDecorator("unknownProps", "mylang", "SdkGen.MyLang.unknownProps");
```

- Spread `sdkGenOptionProperties` into the emitter's option schema.
- `scopes` lists the emitter's scope names, most specific first. Each setting in the
  result is resolved for them.
- The public API is `src/public.ts`: `buildAllDefinitions`, the result types,
  `settingDecorator` and the setting value types, and the options.
