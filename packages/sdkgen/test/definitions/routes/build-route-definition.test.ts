import { describe, expect, it } from "vitest";
import { build } from "../../build.js";

const spec = `
  using Http;
  model Item { id: string }
  model NotFound { @statusCode code: 404; message: string }
  @route("/items") interface Items {
    @get read(@path id: string, @query verbose?: boolean): Item | NotFound;
    @post create(@body body: Item): { @statusCode code: 201; @body item: Item };
  }`;

describe("buildRouteDefinition", () => {
  it("captures method, path, group, parameters and responses", async () => {
    const { version } = await build(spec);
    const read = version.routes.find((r) => r.name === "read")!;
    expect(read).toMatchObject({ group: "items", operationId: "Items_read", exportName: "ItemsRead", method: "GET", path: "/items/{id}" });
    expect(read.pathParams.map((p) => p.name)).toEqual(["id"]);
    expect(read.query.map((p) => [p.name, p.optional])).toEqual([["verbose", true]]);
    expect(read.responses).toEqual([
      { status: 200, body: { kind: "schema", fullName: "Api.Item" } },
      { status: 404, body: { kind: "schema", fullName: "Api.NotFound" } },
    ]);
  });

  it("maps metadata-stripped body to named model", async () => {
    const { version } = await build(spec);
    const create = version.routes.find((r) => r.name === "create")!;
    expect(create.body).toEqual({ kind: "schema", fullName: "Api.Item" });
    expect(create.responses).toEqual([{ status: 201, body: { kind: "schema", fullName: "Api.Item" } }]);
  });

  it("declares schemas routes use", async () => {
    const { version } = await build(`using Http; model Only {} @route("/x") @get op get(): Only;`);
    expect([...version.schemas.keys()]).toEqual(["Api.Only"]);
  });
});
