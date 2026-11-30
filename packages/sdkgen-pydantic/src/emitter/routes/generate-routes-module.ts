/**
 * `generateRoutesModule()`: a version's `routes.py`: a class for each route's path
 * parameters, query and inline body, then the `ROUTES` table and `__all__`.
 */
import type { VersionDefinition } from "typespec-sdkgen";
import { generateExtractedModels, type ExtractedModel } from "../schemas/extract-anonymous-models.js";
import type { BaseClass, ModuleState } from "../schemas/generate-schemas-module.js";
import { pyString } from "../utils/python-names.js";
import { PyModule } from "../utils/python-module.js";
import { generateRoute } from "./generate-route.js";

const TYPING = "typing";

/** A version's `routes.py`, with `docstring` as its module docstring. */
export function generateRoutesModule(version: VersionDefinition, base: BaseClass, docstring: string): string {
  const mod = new PyModule();
  mod.from("__future__", "annotations");
  const local = new Set<string>();
  const baseName = base.name;
  const exports: string[] = ["ROUTES"];
  const state: ModuleState = {
    version, baseClassName: baseName, module: mod, declared: new Set([...version.schemas.values()].map((d) => d.fullName)), exports,
    localName: (n) => {
      local.add(n);
      return n;
    },
  };
  // Classes extracted from anonymous models in bodies and responses; written before ROUTES.
  const responseModels: ExtractedModel[] = [];
  const classes: string[] = [];
  const entries = new Map<string, string[]>();
  for (const op of version.routes) {
    const { entry, classes: routeClasses } = generateRoute(op, state, responseModels);
    classes.push(...routeClasses);
    const group = entries.get(op.group) ?? [];
    group.push(entry);
    entries.set(op.group, group);
  }
  const responseClasses = generateExtractedModels(responseModels, { path: "" }, state);
  classes.push(...responseClasses);
  if (classes.length) mod.from(base.module, base.name);
  for (const name of [...local].sort()) mod.from(".", name);
  const RouteTable = mod.from(".._types", "RouteTable");
  const Final = mod.from(TYPING, "Final");
  mod.push(...classes);
  mod.push(`ROUTES: ${Final}[${RouteTable}] = {`);
  for (const [group, ops] of entries) mod.push(`    ${pyString(group)}: {`, ...ops, "    },");
  mod.push("}", "", "__all__ = [", ...exports.map((e) => `    ${pyString(e)},`), "]");
  return mod.render(docstring);
}
