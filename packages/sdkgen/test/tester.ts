import { createTester } from "@typespec/compiler/testing";
import { fileURLToPath } from "node:url";

/** A tester rooted at this package, so `import "typespec-sdkgen"` resolves as it does in a real spec. */
export const Tester = createTester(fileURLToPath(new URL("..", import.meta.url)), {
  libraries: ["typespec-sdkgen", "@typespec/versioning", "@typespec/http"],
})
  .importLibraries()
  .using("SdkGen");
