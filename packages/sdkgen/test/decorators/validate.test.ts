import { describe, expect, it } from "vitest";
import { Tester } from "../tester.js";

const uuid = `@format("uuid") scalar uuid extends string;`;

describe("validateSettings", () => {
  it("warns when uuidFormat target isn't UUID", async () => {
    const diagnostics = await Tester.diagnose(`@uuidFormat("loose") scalar notUuid extends string;`);
    expect(diagnostics.map((d) => d.code)).toEqual(["typespec-sdkgen/uuid-format-not-uuid"]);
  });

  it("accepts a property whose type is a nullable UUID", async () => {
    const diagnostics = await Tester.diagnose(`
      ${uuid}
      model Foo { @uuidFormat("loose") a: uuid | null }`);
    expect(diagnostics).toHaveLength(0);
  });
});

describe("validateExtensible", () => {
  it("reports an extensible model without customFields, naming it", async () => {
    const diagnostics = await Tester.diagnose(`@extensible model Plain { a?: string }`);
    expect(diagnostics.map((d) => [d.code, d.severity, d.message])).toEqual([
      [
        "typespec-sdkgen/extensible-without-custom-fields",
        "error",
        "@SdkGen.extensible is on Plain, which has no customFields property (its own or inherited), so SDKs have nowhere to put custom fields.",
      ],
    ]);
  });

  it("accepts customFields declared on the model or inherited from a base", async () => {
    const diagnostics = await Tester.diagnose(`
      model Base { customFields?: Record<unknown> }
      @extensible model Own { customFields?: Record<unknown> }
      @extensible model Derived extends Base {}`);
    expect(diagnostics).toHaveLength(0);
  });
});
