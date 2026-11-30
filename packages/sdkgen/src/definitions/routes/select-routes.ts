/** Which HTTP operations in a version get a generated route. */
import type { Diagnostic, Namespace, Program } from "@typespec/compiler";
import { listHttpOperationsIn, type HttpOperation } from "@typespec/http";
import { getInclusion, hasInclusions } from "../../decorators/selection.js";

/**
 * The HTTP operations in `root`, in declaration order, minus those `@SdkGen.exclude`
 * removes; once anything has `@SdkGen.include`, only included ones. (The `emit-routes`
 * option decides whether this runs at all.)
 */
export function selectRoutes(program: Program, root: Namespace): [HttpOperation[], readonly Diagnostic[]] {
  const filtered = hasInclusions(program, root);
  const [httpOperations, diagnostics] = listHttpOperationsIn(program, root);
  const selected = httpOperations.filter((http) => {
    const inclusion = getInclusion(program, http.operation);
    return !(inclusion === "exclude" || (filtered && inclusion !== "include"));
  });
  return [selected, diagnostics];
}
