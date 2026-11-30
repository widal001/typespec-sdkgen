/** The emitter's output for Widgets against the shared conformance suite (`__tests__/conformance`). */
import { resolve } from "node:path";
import { describeConformance, loadExpected } from "@typespec-sdkgen/conformance/ts";
import * as registry from "./output/widgets/registry.js";

describeConformance({
  name: "typespec-sdkgen-zod",
  registry,
  expected: loadExpected(resolve(import.meta.dirname, "../../../__tests__/widgets/expected.json")),
});
