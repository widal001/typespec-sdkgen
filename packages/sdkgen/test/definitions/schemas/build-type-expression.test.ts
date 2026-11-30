import { describe, expect, it } from "vitest";
import type { VersionDefinition } from "../../../src/index.js";
import { build, model, names } from "../../build.js";

describe("buildTypeExpression", () => {
  it("separates nullability from the type", async () => {
    const { version } = await build(`model Foo { a: string | null; b?: string[] | null; c: Record<int32 | null> }`);
    const [a, b, c] = model(version, "Foo").properties;
    expect(a!.type).toEqual({ kind: "nullable", type: { kind: "builtInType", fullName: "TypeSpec.string" } });
    expect(b!.type).toEqual({ kind: "nullable", type: { kind: "array", items: { kind: "builtInType", fullName: "TypeSpec.string" } } });
    expect(c!.type).toEqual({ kind: "record", values: { kind: "nullable", type: { kind: "builtInType", fullName: "TypeSpec.int32" } } });
  });

  it("inlines anonymous models and literal types", async () => {
    const { version } = await build(`model Foo { registry?: { code?: "x" | "y"; n: 3 }; flag: true }`);
    const [registry, flag] = model(version, "Foo").properties;
    expect(registry!.type.kind).toBe("anonymousModel");
    const shape = (registry!.type as { shape: { properties: { type: unknown }[] } }).shape;
    expect(shape.properties.map((p) => p.type)).toEqual([
      { kind: "union", variants: [{ kind: "literal", value: "x" }, { kind: "literal", value: "y" }], discriminator: undefined },
      { kind: "literal", value: 3 },
    ]);
    expect(flag!.type).toEqual({ kind: "literal", value: true });
  });

  it("references enum members", async () => {
    const { version } = await build(`enum Kind { a, b } model A { kind: Kind.a }`);
    expect(model(version, "A").properties[0]!.type).toMatchObject({ kind: "enumMember", member: "a", value: "a" });
  });

  it("keeps the element type of T[] and Array<{…}> in a template declaration", async () => {
    const { version } = await build(`
      model PageT<T> { items: T[]; all: Array<{ id: T }>; byKey: Record<T> }
      model Uses { p: PageT<string> }`);
    const [items, all, byKey] = model(version, "PageT").properties;
    expect(items!.type).toEqual({ kind: "array", items: { kind: "templateParameter", name: "T" } });
    expect(all!.type.kind === "array" && all!.type.items.kind).toBe("anonymousModel");
    expect(byKey!.type).toEqual({ kind: "record", values: { kind: "templateParameter", name: "T" } });
  });

  it("flattens an instance of a template excluded with @@SdkGen.exclude", async () => {
    const { version } = await build(`model WrapT<T> { value: T } @@SdkGen.exclude(WrapT); model Uses { w: WrapT<string> }`);
    expect(names(version)).toEqual(["Uses"]);
    expect(model(version, "Uses").properties[0]!.type.kind).toBe("anonymousModel");
  });

  it("flattens instances of template in excluded namespace", async () => {
    const { version } = await build(`
      @SdkGen.exclude namespace Internal { model WrapT<T> { value: T } }
      model Uses { w: Internal.WrapT<string> }
      model Named is Internal.WrapT<int32>;`);
    expect(names(version).sort()).toEqual(["Named", "Uses"]);
    expect(model(version, "Uses").properties[0]!.type.kind).toBe("anonymousModel");
    expect(model(version, "Named")).toMatchObject({ templateInstance: undefined });
    expect(model(version, "Named").properties.map((p) => p.name)).toEqual(["value"]);
  });
});

describe("buildModelShape", () => {
  const props = (version: VersionDefinition, name: string) => model(version, name).properties.map((p) => p.name);

  it("drops HTTP status codes and headers from models", async () => {
    const { version } = await build(`
      model OkT<T> { ...Http.OkResponse; @Http.header etag?: string; data: T }
      model Uses { ok: OkT<string> }`);
    expect(model(version, "OkT").properties.map((p) => p.name)).toEqual(["data"]);
  });

  // TypeSpec rejects `...Record<never>` next to declared properties (incompatible-indexer),
  // so it can only seal a model with no properties of its own.
  it("derives unknownProps from Record spreads", async () => {
    const { version } = await build(`
      model Open { a: string }
      model Sealed { ...Record<never> }
      model Typed { a: string; ...Record<int32> }
      model Extends extends Record<boolean> { a: boolean }`);
    expect(model(version, "Open").settings.unknownProps?.value).toBe("drop");
    expect(model(version, "Sealed")).toMatchObject({ settings: { unknownProps: { value: "reject" } }, additionalProperties: undefined });
    expect(model(version, "Typed")).toMatchObject({ settings: { unknownProps: { value: "keep" } }, additionalProperties: { kind: "builtInType", fullName: "TypeSpec.int32" } });
    expect(model(version, "Extends")).toMatchObject({ base: undefined, additionalProperties: { kind: "builtInType", fullName: "TypeSpec.boolean" } });
  });

  it("lets a decorator on the model beat ...Record<never>, but not one further out", async () => {
    const { version } = await build(`
      @SdkGen.unknownProps("keep") model A { ...Record<never> }
      @SdkGen.unknownProps("keep") namespace Inner { model B { ...Record<never> } }`);
    expect(model(version, "A").settings.unknownProps?.value).toBe("keep");
    expect(model(version, "B").settings.unknownProps?.value).toBe("reject");
  });

  it("drops excluded property and types only it uses", async () => {
    const { version } = await build(`
      model Widget { id: string; @SdkGen.exclude parts: Part[] }
      @SdkGen.exclude model Part { form: Form }
      @SdkGen.exclude model Form {}`);
    expect(props(version, "Widget")).toEqual(["id"]);
    expect(names(version)).not.toContain("Part");
    expect(names(version)).not.toContain("Form");
  });

  it("drops excluded property from extends, is and spread copies", async () => {
    const { version } = await build(`
      model Base { a: string; @SdkGen.exclude b: string }
      model Derived extends Base { c: string }
      model Copy is Base;
      model Spread { ...Base }`);
    expect(props(version, "Base")).toEqual(["a"]);
    expect(props(version, "Derived")).toEqual(["c"]);
    expect(props(version, "Copy")).toEqual(["a"]);
    expect(props(version, "Spread")).toEqual(["a"]);
  });

  it("drops excluded property from template generic", async () => {
    const { version } = await build(`
      model WrapT<T> { value: T; @SdkGen.exclude extra: string }
      model Uses { w: WrapT<string> }`);
    expect(props(version, "WrapT")).toEqual(["value"]);
  });

  it("keeps properties of excluded model still declared", async () => {
    const { version } = await build(`
      @SdkGen.exclude model Shared { a: string }
      model Uses { s: Shared }`);
    expect(props(version, "Shared")).toEqual(["a"]);
  });
});

describe("buildPropertyDefinition", () => {
  it("captures properties with wire names, optionality, defaults, docs and constraints", async () => {
    const { version } = await build(`
      model Foo {
        /** The id */ id: string;
        @encodedName("application/json", "opp:us:fon") fon?: string;
        @minValue(1) page?: int32 = 1;
        @maxLength(5) code: string;
      }`);
    const foo = model(version, "Foo");
    expect(foo.properties.map((p) => [p.name, p.jsonName, p.optional])).toEqual([
      ["id", "id", false],
      ["fon", "opp:us:fon", true],
      ["page", "page", true],
      ["code", "code", false],
    ]);
    expect(foo.properties[0]!.doc).toBe("The id");
    expect(foo.properties[2]!).toMatchObject({ default: 1, constraints: { minValue: 1 }, type: { kind: "builtInType", fullName: "TypeSpec.int32" } });
    expect(foo.properties[3]!.constraints).toEqual({ maxLength: 5 });
  });

  it("resolves nullOnOptionalProps and property-level UUID overrides", async () => {
    const { version } = await build(`
      @format("uuid") scalar uuid extends string;
      @SdkGen.nullOnOptionalProps("keep") model Foo { a?: string; @SdkGen.uuidFormat("loose") id: uuid; other: uuid }`);
    const [a, id, other] = model(version, "Foo").properties;
    expect(a!.settings.nullOnOptionalProps?.value).toBe("keep");
    expect(id!.settings.uuidFormat?.value).toBe("loose");
    expect(other!.settings.uuidFormat).toBeUndefined();
  });

  it("reads docs, wire names and constraints of a template's properties from an instance", async () => {
    const { version } = await build(`
      model PageT<T> {
        /** The items */ @encodedName("application/json", "the-items") @maxItems(10) items: T[];
      }
      model Uses { page: PageT<string> }`);
    const [items] = model(version, "PageT").properties;
    expect(items).toMatchObject({ doc: "The items", jsonName: "the-items", constraints: { maxItems: 10 } });
  });
});

describe("buildPropertyDefinition: examples and pattern messages", () => {
  it("keeps property examples and pattern messages", async () => {
    const { version } = await build(`
      model Foo {
        @example("Healthcare Innovation") title: string;
        @pattern("^[0-9]+$", "Digits only") code: string;
        @pattern("^[a-z]+$") plain: string;
      }`);
    const [title, code, plain] = model(version, "Foo").properties;
    expect(title!.examples).toEqual(["Healthcare Innovation"]);
    expect(code!.constraints).toEqual({ pattern: "^[0-9]+$", patternMessage: "Digits only" });
    expect(plain!.constraints).toEqual({ pattern: "^[a-z]+$" });
    expect(plain!.examples).toBeUndefined();
  });
});
