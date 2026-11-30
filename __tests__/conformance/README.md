# Conformance suites

The runtime checks every emitter's output must pass, one suite per output language. Each
takes the generated output and the expected output as input, so it knows nothing about
the spec it was generated from. The emitters' tests run them on
[Widgets](../widgets/main.tsp), with [`expected.json`](../widgets/expected.json) and its
[`cases/`](../widgets/cases).

- **TypeScript (Zod):** `describeConformance({ name, registry, expected })` from
  [`ts/index.ts`](ts/index.ts), with `expected` from `loadExpected(".../expected.json")`.
  Each area is one `describe`.
- **Python (Pydantic):** import the `Test*` classes from [`py/__init__.py`](py/__init__.py)
  (as `conformance.py`, with `__tests__/` on the path) into a test module, and supply a
  `generated` fixture: `Generated(registry, load_expected(Path(".../expected.json")))`.
  Each area is one class.

| Check area | TypeScript | Python |
|---|---|---|
| Versions: one module and route table per version, oldest first | [`ts/versions.ts`](ts/versions.ts) | [`py/versions.py`](py/versions.py) |
| Exports: each version has its names, and only those | [`ts/exports.ts`](ts/exports.ts) | [`py/exports.py`](py/exports.py) |
| Extensibility: `EXTENSIBLE_SCHEMAS` and custom fields | [`ts/extensibility.ts`](ts/extensibility.ts) | [`py/extensibility.py`](py/extensibility.py) |
| Examples and patterns: examples in the JSON Schema, pattern errors | [`ts/examples-and-patterns.ts`](ts/examples-and-patterns.ts) | [`py/examples_and_patterns.py`](py/examples_and_patterns.py) |
| Routes: each version's routes, well formed | [`ts/routes.ts`](ts/routes.ts) | [`py/routes.py`](py/routes.py) |
| Wire behavior: round trips and the default policies | [`ts/wire-behavior.ts`](ts/wire-behavior.ts) | [`py/wire_behavior.py`](py/wire_behavior.py) |
| Scalars: what each built-in scalar accepts and rejects | [`ts/scalars.ts`](ts/scalars.ts) | [`py/scalars.py`](py/scalars.py) |
| Parameters: path and query parameters from strings, strict bodies | [`ts/parameters.ts`](ts/parameters.ts) | [`py/parameters.py`](py/parameters.py) |

A `@pattern` message is TypeScript only. Python checks that the same values fail with
Pydantic's standard pattern error.
