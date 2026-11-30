import { t } from "@typespec/compiler/testing";
import type { Model, ModelProperty, Namespace, Scalar } from "@typespec/compiler";
import { describe, expect, it } from "vitest";
import { resolveNullOnOptionalProps, resolveUnknownProps, resolveUuidFormat } from "../../src/settings/resolve.js";
import { Tester } from "../tester.js";

describe("resolveUnknownProps", () => {
  it("falls back to the built-in default when nothing sets it", async () => {
    const { Foo, program } = await Tester.compile(t.code`model ${t.model("Foo")} { a: string }`);
    expect(resolveUnknownProps(program, Foo)).toEqual({ value: "drop", source: { kind: "default" } });
  });

  it("is inherited from the nearest namespace", async () => {
    const { Foo, program } = await Tester.compile(t.code`
      @unknownProps("reject") namespace Outer {
        @unknownProps("keep") namespace Inner { model ${t.model("Foo")} {} }
      }`);
    expect(resolveUnknownProps(program, Foo).value).toBe("keep");
  });

  it("prefers the model over its namespace", async () => {
    const { Foo, program } = await Tester.compile(t.code`
      @unknownProps("reject") namespace Ns { @unknownProps("drop") model ${t.model("Foo")} {} }`);
    expect(resolveUnknownProps(program, Foo).value).toBe("drop");
  });

  it("is not inherited through extends", async () => {
    const { Foo, program } = await Tester.compile(t.code`
      @unknownProps("reject") model Base {}
      model ${t.model("Foo")} extends Base {}`);
    expect(resolveUnknownProps(program, Foo)).toEqual({ value: "drop", source: { kind: "default" } });
  });


  it("prefers a language value on the same element", async () => {
    const { Foo, a, program } = await Tester.compile(t.code`
      @unknownProps("reject") model ${t.model("Foo")} { @nullOnOptionalProps("keep") ${t.modelProperty("a")}?: string }`);
    // Simulate `@SdkGen.Pydantic.*` decorators by writing the shared store directly.
    const store = (setting: string, target: Model | ModelProperty | Namespace | Scalar, value: string) => {
      const key = Symbol.for(`typespec-sdkgen.setting.${setting}`);
      const byScope = (program.stateMap(key).get(target) as Map<string, unknown>) ?? new Map();
      byScope.set("pydantic", { value, decorator: "SdkGen.Pydantic." + setting });
      program.stateMap(key).set(target, byScope);
    };
    store("unknownProps", Foo, "keep");
    store("nullOnOptionalProps", Foo, "drop");
    expect(resolveUnknownProps(program, Foo, { scopes: ["pydantic"] }).value).toBe("keep");
    expect(resolveUnknownProps(program, Foo, { scopes: ["zod"] }).value).toBe("reject");
  });
});

describe("resolveNullOnOptionalProps", () => {
  it("defaults to reject", async () => {
    const { a, program } = await Tester.compile(t.code`model Foo { ${t.modelProperty("a")}?: string }`);
    expect(resolveNullOnOptionalProps(program, a).value).toBe("reject");
  });

  it("resolves property over model over namespace", async () => {
    const { a, b, c, program } = await Tester.compile(t.code`
      @nullOnOptionalProps("keep") namespace Ns {
        @nullOnOptionalProps("drop") model Foo {
          @nullOnOptionalProps("reject") ${t.modelProperty("a")}?: string;
          ${t.modelProperty("b")}?: string;
        }
        model Bar { ${t.modelProperty("c")}?: string }
      }`);
    expect(resolveNullOnOptionalProps(program, a).value).toBe("reject");
    expect(resolveNullOnOptionalProps(program, b).value).toBe("drop");
    expect(resolveNullOnOptionalProps(program, c).value).toBe("keep");
  });
});

describe("resolveUuidFormat", () => {
  const uuid = `@format("uuid") scalar uuid extends string;`;

  it("defaults to strict", async () => {
    const { uuid: s, program } = await Tester.compile(t.code`@format("uuid") scalar ${t.scalar("uuid")} extends string;`);
    expect(resolveUuidFormat(program, s).value).toBe("strict");
  });

  it("is inherited by scalars that extend a decorated one", async () => {
    const { id, program } = await Tester.compile(t.code`
      @uuidFormat("loose") ${uuid}
      scalar ${t.scalar("id")} extends uuid;`);
    expect(resolveUuidFormat(program, id).value).toBe("loose");
  });

  it("lets a property override the scalar", async () => {
    const { s, a, program } = await Tester.compile(t.code`
      @uuidFormat("loose") @format("uuid") scalar ${t.scalar("s")} extends string;
      model Foo { @uuidFormat("strict") ${t.modelProperty("a")}: s }`);
    expect(resolveUuidFormat(program, s, { property: a }).value).toBe("strict");
    expect(resolveUuidFormat(program, s).value).toBe("loose");
  });

  it("falls back to the namespace around the property's model", async () => {
    const { s, a, program } = await Tester.compile(t.code`
      namespace Types { @format("uuid") scalar ${t.scalar("s")} extends string; }
      @uuidFormat("loose") namespace Api { model Foo { ${t.modelProperty("a")}: Types.s } }`);
    expect(resolveUuidFormat(program, s, { property: a }).value).toBe("loose");
  });

});

describe("resolved setting sources", () => {
  it("name decorator, scope and element of value", async () => {
    const { Foo, a, program } = await Tester.compile(t.code`
      @unknownProps("reject") namespace Api {
        model ${t.model("Foo")} { @nullOnOptionalProps("keep") ${t.modelProperty("a")}?: string }
      }`);
    expect(resolveUnknownProps(program, Foo).source).toEqual({
      kind: "decorator",
      scope: "shared",
      target: "Api",
      targetKind: "namespace",
    });
    expect(resolveNullOnOptionalProps(program, a).source).toEqual({
      kind: "decorator",
      scope: "shared",
      target: "Api.Foo.a",
      targetKind: "property",
    });
  });

  it("report Record<never> as spec source, below model decorator", async () => {
    const { Foo, Bar, program } = await Tester.compile(t.code`
      @unknownProps("keep") namespace Api {
        model ${t.model("Foo")} {}
        @unknownProps("drop") model ${t.model("Bar")} {}
      }`);
    expect(resolveUnknownProps(program, Foo, { fromSpec: "reject" })).toEqual({
      value: "reject",
      source: { kind: "spec", target: "Api.Foo" },
    });
    expect(resolveUnknownProps(program, Bar, { fromSpec: "reject" }).value).toBe("drop");
  });
});

describe("config precedence", () => {
  it("comes after every decorator and before the built-in default", async () => {
    const { Plain, Decorated, a, b, program } = await Tester.compile(t.code`
      model ${t.model("Plain")} { ${t.modelProperty("a")}?: string }
      @unknownProps("keep") model ${t.model("Decorated")} { @nullOnOptionalProps("keep") ${t.modelProperty("b")}?: string }`);
    const config = { unknownProps: "reject", nullOnOptionalProps: "drop" } as const;
    expect(resolveUnknownProps(program, Plain, { config })).toEqual({ value: "reject", source: { kind: "config" } });
    expect(resolveUnknownProps(program, Decorated, { config }).value).toBe("keep");
    expect(resolveNullOnOptionalProps(program, a, { config })).toEqual({ value: "drop", source: { kind: "config" } });
    expect(resolveNullOnOptionalProps(program, b, { config }).value).toBe("keep");
  });

  it("comes after the spec's own ...Record<never>", async () => {
    const { Foo, program } = await Tester.compile(t.code`model ${t.model("Foo")} {}`);
    expect(resolveUnknownProps(program, Foo, { fromSpec: "reject", config: { unknownProps: "keep" } }).value).toBe("reject");
  });

  it("sets the UUID format of scalars no decorator covers", async () => {
    const { s, program } = await Tester.compile(t.code`@format("uuid") scalar ${t.scalar("s")} extends string;`);
    expect(resolveUuidFormat(program, s, { config: { uuidFormat: "loose" } })).toEqual({ value: "loose", source: { kind: "config" } });
  });
});
