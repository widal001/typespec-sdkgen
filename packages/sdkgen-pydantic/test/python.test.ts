/**
 * Runs the Python side: pyright (strict) over every generated package, and pytest, which
 * runs the shared conformance suite on the Widgets output, and the feature tests.
 */
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const py = resolve(import.meta.dirname, "py");

function run(args: string[]): string {
  try {
    execFileSync("uv", ["run", ...args], { cwd: py, encoding: "utf8", stdio: "pipe" });
    return "";
  } catch (e) {
    const err = e as { stdout?: string; stderr?: string };
    return `${err.stdout ?? ""}${err.stderr ?? ""}` || String(e);
  }
}

describe("generated Python", () => {
  it("passes pyright in strict mode", () => {
    expect(run(["pyright"])).toBe("");
  });

  it("passes the conformance suite and the feature tests", () => {
    expect(run(["pytest", "-q"])).toBe("");
  });
});
