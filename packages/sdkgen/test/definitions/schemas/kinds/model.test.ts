import { describe, expect, it } from "vitest";
import { build, named, model, names } from "../../../build.js";

describe("buildModelDefinition: templates", () => {
  const spec = `
    model IdentifierT<Id extends string = string, Code extends string = string> {
      registry?: { code?: Code };
      id?: Id;
      allIds?: Array<{ id: Id }>;
    }
    scalar ein extends string;
    model OrgIdEin is IdentifierT<ein, "org:us:ein">;
    model PaginatedT<T> { items: T[] }
    model Page { results: PaginatedT<OrgIdEin> }`;

  it("declares a template with its parameters and parameter references", async () => {
    const { version } = await build(spec);
    const template = model(version, "IdentifierT");
    expect(template.templateParameters).toEqual([
      { name: "Id", default: { kind: "builtInType", fullName: "TypeSpec.string" } },
      { name: "Code", default: { kind: "builtInType", fullName: "TypeSpec.string" } },
    ]);
    expect(template.properties.find((p) => p.name === "id")!.type).toEqual({ kind: "templateParameter", name: "Id" });
  });

  it("builds `model X is Template<…>` from the template", async () => {
    const { version } = await build(spec);
    const ein = model(version, "OrgIdEin");
    expect(ein.templateInstance?.template).toBe(model(version, "IdentifierT")!.fullName);
    expect(ein.templateInstance?.args).toEqual([
      { kind: "schema", fullName: named(version, "Ein")!.fullName },
      { kind: "literal", value: "org:us:ein" },
    ]);
    expect(ein.properties).toEqual([]);
  });

  it("applies a template inline where it's used", async () => {
    const { version } = await build(spec);
    const results = model(version, "Page").properties[0]!.type;
    expect(results.kind).toBe("templateInstance");
    expect(results.kind === "templateInstance" && results.template).toBe(model(version, "PaginatedT")!.fullName);
    expect(results.kind === "templateInstance" && results.args).toEqual([{ kind: "schema", fullName: model(version, "OrgIdEin")!.fullName }]);
  });

  it("declares a template instance named with @friendlyName", async () => {
    const { version } = await build(`
      @friendlyName("{name}Patch", T) model PatchT<T> { value?: T }
      model Foo { a: PatchT<string> }`);
    expect(names(version)).toContain("StringPatch");
    expect(model(version, "StringPatch").templateInstance?.template).toBe(model(version, "PatchT")!.fullName);
    expect(model(version, "Foo").properties[0]!.type).toMatchObject({ kind: "schema" });
  });
});


describe("buildModelDefinition", () => {
  it("records extends as a base reference", async () => {
    const { version } = await build(`model Base { a: string } model Derived extends Base { b: string }`);
    expect(model(version, "Derived").base).toEqual({ kind: "schema", fullName: model(version, "Base")!.fullName });
    expect(model(version, "Derived").properties.map((p) => p.name)).toEqual(["b"]);
  });

  it("marks only @SdkGen.extensible models extensible", async () => {
    const { version } = await build(`
      model CustomField { value: unknown }
      @SdkGen.extensible model Opp { customFields?: Record<CustomField> }
      model OppDetails extends Opp {}
      model Other { customFields?: Record<CustomField> }`);
    expect(model(version, "Opp").extensible).toBe(true);
    expect(model(version, "OppDetails").extensible).toBe(false);
    expect(model(version, "Other").extensible).toBe(false);
  });
});
