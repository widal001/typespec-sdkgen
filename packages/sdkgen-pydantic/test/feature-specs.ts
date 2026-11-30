/** Small specs for the Python feature tests (`test/py/tests/test_features.py`), by package name. */
export const FEATURE_SPECS: Record<string, string> = {
  null_styles: `
    model Optional { a?: string }
    @SdkGen.nullOnOptionalProps("keep") model Nullish { a?: string }
    @SdkGen.nullOnOptionalProps("drop") model Omitted { a?: string }
    model Nullable { a: string | null; b?: string | null }`,
  object_policies: `
    model Open { a: string }
    @SdkGen.unknownProps("reject") model Strict { a: string }
    @SdkGen.unknownProps("keep") model Loose { a: string }
    model Typed { a: int32; ...Record<int32> }
    model Sealed { ...Record<never> }
    @SdkGen.unknownProps("reject") @SdkGen.Pydantic.unknownProps("drop") model PyOpen { a: string }`,
  names: `
    @SdkGen.Pydantic.name("ArrayOperator") enum ArrayOperators { in, notIn }
    model Reserved { schema?: url; \`class\`: string; samUEI: string; @encodedName("application/json", "opp:us:fon") fon?: string }`,
  references: `
    model TreeNode { name: string; children?: TreeNode[] }
    model Mapping { ...Record<string | Mapping> }
    @discriminator("kind") model Shape { kind: string }
    model Circle extends Shape { kind: "circle"; r: float64 }
    model Square extends Shape { kind: "square"; side: float64 }
    union AnyShape { Circle, Square }
    enum Level { low: 1, high: 2 }
    model PageT<T> { items: T[]; total: int32 }
    model Pages { circles: PageT<Circle> }
    model WithDefaults { level?: Level = Level.high; size?: int32 = 10 }`,
};
