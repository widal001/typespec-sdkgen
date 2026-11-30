// utils/ holds general-purpose helpers only: a file belongs here if it knows nothing about
// definitions, i.e. it would work unchanged in any Python code generator.

/** Python naming rules from the generated output contract. */

const KEYWORDS = new Set([
  "False", "None", "True", "and", "as", "assert", "async", "await", "break", "class", "continue", "def",
  "del", "elif", "else", "except", "finally", "for", "from", "global", "if", "import", "in", "is", "lambda",
  "nonlocal", "not", "or", "pass", "raise", "return", "try", "while", "with", "yield", "match", "case", "type",
]);

/** Attributes of `pydantic.BaseModel` that a field must not shadow. */
const BASE_MODEL_ATTRS = new Set([
  "construct", "copy", "dict", "from_orm", "json", "parse_file", "parse_obj", "parse_raw", "schema",
  "schema_json", "update_forward_refs", "validate", "model_computed_fields", "model_config", "model_construct",
  "model_copy", "model_dump", "model_dump_json", "model_extra", "model_fields", "model_fields_set",
  "model_json_schema", "model_parametrized_name", "model_post_init", "model_rebuild", "model_validate",
  "model_validate_json", "model_validate_strings",
]);

/** Python's `str.title()`: upper-case the first letter of each run of letters, lower-case the rest. */
function title(s: string): string {
  let out = "";
  let prevCased = false;
  for (const ch of s) {
    const cased = ch.toLowerCase() !== ch.toUpperCase();
    out += cased ? (prevCased ? ch.toLowerCase() : ch.toUpperCase()) : ch;
    prevCased = cased;
  }
  return out;
}

/** `pydantic.alias_generators.to_camel`, exactly. */
export function toCamel(snake: string): string {
  if (/^[a-z]+[A-Za-z0-9]*$/.test(snake) && !/\d[a-z]/.test(snake)) return snake;
  const pascal = title(snake).replace(/([0-9A-Za-z])_(?=[0-9A-Z])/g, "$1");
  return pascal.replace(/^(_*[A-Z])/, (m) => m.toLowerCase());
}

/** snake_case for a wire name: `customFields` -> `custom_fields`, `opp:us:fon` -> `opp_us_fon`. */
export function snakeCase(name: string): string {
  return name
    .replace(/[^A-Za-z0-9_]+/g, "_")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
}

/** The attribute name for a property, and the alias it needs when the generator wouldn't give its wire name. */
export function attributeName(wireName: string): { attr: string; alias?: string } {
  let attr = snakeCase(wireName) || "field";
  if (/^[0-9]/.test(attr)) attr = `f_${attr}`;
  if (KEYWORDS.has(attr) || BASE_MODEL_ATTRS.has(attr)) attr = `${attr}_`;
  return toCamel(attr) === wireName ? { attr } : { attr, alias: wireName };
}

/** UPPER_SNAKE for an enum member name. */
export function enumMemberName(name: string): string {
  let out = snakeCase(name).toUpperCase() || "VALUE";
  if (/^[0-9]/.test(out)) out = `V_${out}`;
  return KEYWORDS.has(out) ? `${out}_` : out;
}

export const pascal = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** A Python string literal. */
export function pyString(value: string): string {
  return JSON.stringify(value);
}

/** A raw-string regex literal, falling back to a normal string when it can't be raw. */
export function pyRegex(pattern: string): string {
  if (!pattern.includes('"') && !pattern.endsWith("\\")) return `r"${pattern}"`;
  return JSON.stringify(pattern);
}

/** A JSON value as a Python literal. */
export function pyLiteral(value: unknown): string {
  if (value === null || value === undefined) return "None";
  if (value === true) return "True";
  if (value === false) return "False";
  if (typeof value === "string") return pyString(value);
  if (typeof value === "number") return String(value);
  if (Array.isArray(value)) return `[${value.map(pyLiteral).join(", ")}]`;
  if (typeof value === "object") {
    return `{${Object.entries(value).map(([k, v]) => `${pyString(k)}: ${pyLiteral(v)}`).join(", ")}}`;
  }
  return "None";
}

/** A name part for a generated class: `org:us:ein` -> `OrgUsEin`, `allIds` -> `AllIds`. */
export function classPart(name: string): string {
  return name.split(/[^A-Za-z0-9]+/).filter(Boolean).map(pascal).join("");
}
