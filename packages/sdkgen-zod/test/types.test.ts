// Compile-time checks on the generated output: what each version's types allow.
import type { z } from "zod";
import { describe, expectTypeOf, it } from "vitest";
import type { RoutesFor, SchemasFor, Version } from "./output/widgets/registry.js";
import * as v1_0_0 from "./output/widgets/v1_0_0/index.js";
import * as v3_0_0 from "./output/widgets/v3_0_0/index.js";

describe("generated types", () => {
  it("narrow Version to the generated literals", () => {
    expectTypeOf<Version>().toEqualTypeOf<"1.0.0" | "2.0.0" | "3.0.0">();
  });

  it("follow the version through SchemasFor", () => {
    type Widget1 = z.infer<SchemasFor<"1.0.0">["WidgetBaseSchema"]>;
    type Widget3 = z.infer<SchemasFor<"3.0.0">["WidgetBaseSchema"]>;
    expectTypeOf<Widget3>().toHaveProperty("ids");
    expectTypeOf<Widget1>().not.toHaveProperty("ids");
    expectTypeOf<Widget1>().toEqualTypeOf<v1_0_0.WidgetBase>();
  });

  it("make a schema from a later version a compile error", () => {
    // @ts-expect-error Gadget was added in 2.0.0
    void v1_0_0.GadgetSchema;
    void v3_0_0.GadgetSchema;
  });

  it("type template instances generically", () => {
    expectTypeOf<v3_0_0.PaginatedT<v3_0_0.WidgetBase>["items"]>().toEqualTypeOf<v3_0_0.WidgetBase[]>();
    expectTypeOf<v3_0_0.SkuId["registry"]>().toEqualTypeOf<{ code?: "sku:us"; url?: string } | undefined>();
  });

  it("type each route's method and responses", () => {
    type Read = RoutesFor<"3.0.0">["widgets"]["read"];
    expectTypeOf<Read["method"]>().toEqualTypeOf<"GET">();
    type ReadOk = z.infer<Read["responses"][200]>;
    expectTypeOf<ReadOk["data"]>().toEqualTypeOf<v3_0_0.WidgetDetails>();
  });
});
