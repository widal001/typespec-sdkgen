/** Which namespaces get generated, each with a module per version. */
import { getNamespaceFullName, isService, type Diagnostic, type Namespace, type Program } from "@typespec/compiler";
import { getVersions } from "@typespec/versioning";
import { createDiagnostic } from "../../lib.js";

/** Every namespace in the program outside the `TypeSpec` standard library, outermost first. */
function userNamespaces(program: Program): Namespace[] {
  const out: Namespace[] = [];
  const walk = (ns: Namespace) => {
    for (const child of ns.namespaces.values()) {
      if (child.name === "TypeSpec" && ns === program.getGlobalNamespaceType()) continue;
      out.push(child);
      walk(child);
    }
  };
  walk(program.getGlobalNamespaceType());
  return out;
}

/**
 * The namespaces whose schemas and routes get generated: the one named by the `namespace`
 * option, or else the single namespace with `@versioned`, or else the single `@service`
 * namespace. For now there's always at most one (D10); none means a `root-namespace` error.
 */
export function selectNamespaces(program: Program, name?: string): [Namespace[], readonly Diagnostic[]] {
  const all = userNamespaces(program);
  if (name) {
    const found = all.find((ns) => getNamespaceFullName(ns) === name);
    return found
      ? [[found], []]
      : [[], [createDiagnostic({ code: "root-namespace", messageId: "notFound", format: { name }, target: program.getGlobalNamespaceType() })]];
  }
  // Namespaces inside a versioned one report its versions too; keep the outermost.
  const isVersioned = (ns: Namespace) => getVersions(program, ns)[1] !== undefined;
  const versioned = all.filter((ns) => isVersioned(ns) && !(ns.namespace && isVersioned(ns.namespace)));
  const candidates = versioned.length ? versioned : all.filter((ns) => isService(program, ns));
  if (candidates.length === 1) return [[candidates[0]!], []];
  return [
    [],
    [
      createDiagnostic({
        code: "root-namespace",
        messageId: candidates.length ? "ambiguous" : "missing",
        format: { names: candidates.map((ns) => getNamespaceFullName(ns)).join(", ") },
        target: program.getGlobalNamespaceType(),
      }),
    ],
  ];
}
