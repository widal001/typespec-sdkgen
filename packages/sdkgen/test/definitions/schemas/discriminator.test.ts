import { describe, expect, it } from "vitest";
import type { UnionDefinition } from "../../../src/index.js";
import { build, named } from "../../build.js";

describe("findDiscriminator", () => {
  it("uses @discriminator on variants' base", async () => {
    const { version } = await build(`
      @discriminator("eventType") model EventBase { eventType: string }
      model Single extends EventBase { eventType: "single" }
      model Range extends EventBase { eventType: "range" }
      union Event { Single, Range }`);
    const event = named(version, "Event") as UnionDefinition;
    expect(event.discriminator).toBe("eventType");
    expect(event.variants).toHaveLength(2);
  });

  it("infers discriminator from shared literal property, by wire name", async () => {
    const { version } = await build(`
      model A { @encodedName("application/json", "kind") k: "a" }
      model B { @encodedName("application/json", "kind") k: "b" }
      union AB { A, B }`);
    expect((named(version, "AB") as UnionDefinition).discriminator).toBe("kind");
  });

  it("skips a literal status code, which isn't part of the body", async () => {
    const { version } = await build(`
      using Http;
      model A { @statusCode code: 400; detail: string }
      model B { @statusCode code: 410; message: string }
      union AB { A, B }`);
    expect((named(version, "AB") as UnionDefinition).discriminator).toBeUndefined();
  });

  it("picks a body property over a literal status code", async () => {
    const { version } = await build(`
      using Http;
      model A { @statusCode code: 400; kind: "a" }
      model B { @statusCode code: 410; kind: "b" }
      union AB { A, B }`);
    expect((named(version, "AB") as UnionDefinition).discriminator).toBe("kind");
  });

  it("returns none without shared literal property", async () => {
    const { version } = await build(`model A { a: string } model B { b: string } union AB { A, B }`);
    expect((named(version, "AB") as UnionDefinition).discriminator).toBeUndefined();
  });
});
