import { t } from "@typespec/compiler/testing";
import type { Model, ModelProperty, Namespace, Scalar } from "@typespec/compiler";
import { describe, expect, it } from "vitest";
import { elementChain } from "../../src/settings/lookup-order.js";
import { resolveSetting } from "../../src/settings/store.js";
import { Tester } from "../tester.js";

describe("recordSetting", () => {
  it("accepts same value twice", async () => {
    const diagnostics = await Tester.diagnose(`
      @unknownProps("reject") model Foo {}
      @@unknownProps(Foo, "reject");`);
    expect(diagnostics).toHaveLength(0);
  });

  it("reports conflicting values on one element", async () => {
    const diagnostics = await Tester.diagnose(`
      @unknownProps("reject") model Foo {}
      @@unknownProps(Foo, "drop");`);
    expect(diagnostics.map((d) => d.code)).toEqual(["typespec-sdkgen/conflicting-setting"]);
  });
});

describe("resolveSetting", () => {
  it("prefers a nearer shared value over a language value further out", async () => {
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
    expect(resolveSetting(program, "nullOnOptionalProps", elementChain(a), ["pydantic"])).toBe("keep");
  });
});
