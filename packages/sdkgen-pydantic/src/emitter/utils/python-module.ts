// utils/ holds general-purpose helpers only: a file belongs here if it knows nothing about
// definitions, i.e. it would work unchanged in any Python code generator.

/** A Python module under construction: its imports, and its body as lines. */
export class PyModule {
  private readonly fromImports = new Map<string, Map<string, string | undefined>>();
  private readonly plainImports = new Map<string, string | undefined>();
  readonly lines: string[] = [];

  /** `from module import name [as alias]`; returns the local name. */
  from(module: string, name: string, alias?: string): string {
    let names = this.fromImports.get(module);
    if (!names) this.fromImports.set(module, (names = new Map()));
    names.set(name, alias);
    return alias ?? name;
  }

  /** `import module [as alias]`; returns the local name. */
  import(module: string, alias?: string): string {
    this.plainImports.set(module, alias);
    return alias ?? module;
  }

  push(...lines: string[]): void {
    this.lines.push(...lines);
  }

  /** The module source: docstring, imports grouped as stdlib, third-party and local, then the body. */
  render(docstring: string): string {
    const stdlib = new Set(["__future__", "collections.abc", "dataclasses", "datetime", "enum", "types", "typing", "uuid"]);
    const group = (m: string) => (m === "__future__" ? 0 : m.startsWith(".") ? 3 : stdlib.has(m.split(".")[0]!) || stdlib.has(m) ? 1 : 2);
    const statements: { group: number; key: string; text: string }[] = [];
    for (const [module, alias] of this.plainImports) {
      statements.push({ group: group(module), key: `0${module}`, text: `import ${module}${alias ? ` as ${alias}` : ""}` });
    }
    for (const [module, names] of this.fromImports) {
      const items = [...names]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([n, alias]) => (alias ? `${n} as ${alias}` : n));
      const one = `from ${module} import ${items.join(", ")}`;
      const text = one.length <= 100 ? one : `from ${module} import (\n${items.map((i) => `    ${i},`).join("\n")}\n)`;
      statements.push({ group: group(module), key: `1${module}`, text });
    }
    statements.sort((a, b) => a.group - b.group || a.key.localeCompare(b.key));
    const blocks: string[] = [];
    let current = -1;
    for (const s of statements) {
      if (s.group !== current && blocks.length) blocks.push("");
      current = s.group;
      blocks.push(s.text);
    }
    return [`"""${docstring}"""`, "", ...blocks, "", ...trimBlank(this.lines), ""].join("\n");
  }
}

function trimBlank(lines: string[]): string[] {
  let start = 0;
  while (start < lines.length && lines[start] === "") start++;
  let end = lines.length;
  while (end > start && lines[end - 1] === "") end--;
  return lines.slice(start, end);
}

/** A docstring body, indented, or nothing. */
export function docstring(doc: string | undefined, indent: string): string[] {
  if (!doc) return [];
  const text = doc.replace(/\\/g, "\\\\").replace(/"""/g, '\\"\\"\\"').trim();
  const lines = text.split("\n");
  if (lines.length === 1) return [`${indent}"""${text}"""`];
  return [`${indent}"""${lines[0]}`, ...lines.slice(1).map((l) => (l ? `${indent}${l}` : "")), `${indent}"""`];
}
