import { t } from "@typespec/compiler/testing";
import { describe, expect, it } from "vitest";
import { getInclusion, isExcludedProperty, isExtensible } from "../../src/decorators/selection.js";
import { Tester } from "../tester.js";

describe("getInclusion", () => {
  it("returns nearest mark", async () => {
    const { Kept, Dropped, Plain, program } = await Tester.compile(t.code`
      @include namespace Api {
        model ${t.model("Kept")} {}
        @exclude model ${t.model("Dropped")} {}
      }
      model ${t.model("Plain")} {}`);
    expect(getInclusion(program, Kept)).toBe("include");
    expect(getInclusion(program, Dropped)).toBe("exclude");
    expect(getInclusion(program, Plain)).toBeUndefined();
  });

  it("lets a nearer include override an outer exclude", async () => {
    const { Kept, program } = await Tester.compile(t.code`
      @exclude namespace Internal { @include model ${t.model("Kept")} {} }`);
    expect(getInclusion(program, Kept)).toBe("include");
  });

  it("reads marks on template declarations", async () => {
    const { program } = await Tester.compile(`model WrapT<T> { value: T } @@exclude(WrapT); @include model KeepT<T> { value: T }`);
    const models = program.getGlobalNamespaceType().models;
    expect(getInclusion(program, models.get("WrapT")!)).toBe("exclude");
    expect(getInclusion(program, models.get("KeepT")!)).toBe("include");
  });
});

describe("@SdkGen.include and @SdkGen.exclude", () => {
  it("reports both marks on one element", async () => {
    const diagnostics = await Tester.diagnose(`@include @exclude model Foo {}`);
    expect(diagnostics.map((d) => d.code)).toEqual(["typespec-sdkgen/include-and-exclude"]);
  });
});

describe("isExcludedProperty", () => {
  it("true only for properties marked themselves", async () => {
    const { a, b, c, program } = await Tester.compile(t.code`
      model Foo { ${t.modelProperty("a")}: string; @exclude ${t.modelProperty("b")}: string }
      @exclude model Bar { ${t.modelProperty("c")}: string }`);
    expect(isExcludedProperty(program, a)).toBe(false);
    expect(isExcludedProperty(program, b)).toBe(true);
    expect(isExcludedProperty(program, c)).toBe(false);
  });
});

describe("isExtensible", () => {
  it("true only for decorated models", async () => {
    const { Marked, Declares, Inherits, Plain, program } = await Tester.compile(t.code`
      @extensible model ${t.model("Marked")} { customFields?: Record<unknown> }
      model ${t.model("Declares")} { customFields?: Record<unknown> }
      model ${t.model("Inherits")} extends Marked {}
      model ${t.model("Plain")} {}`);
    expect(isExtensible(program, Marked)).toBe(true);
    expect(isExtensible(program, Declares)).toBe(false);
    expect(isExtensible(program, Inherits)).toBe(false);
    expect(isExtensible(program, Plain)).toBe(false);
  });
});
