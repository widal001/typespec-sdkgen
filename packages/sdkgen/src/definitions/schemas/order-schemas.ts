/** Putting a version's schemas in dependency order. */
import type { SchemaDefinition } from "../types.js";

/**
 * A version's schemas by full name, each after the ones it depends on. Fills in each
 * definition's `dependencies` (full names) and `inCycle`.
 */
export function orderSchemas(
  definitions: readonly SchemaDefinition[],
  dependenciesOf: (definition: SchemaDefinition) => readonly SchemaDefinition[],
): Map<string, SchemaDefinition> {
  const { order, cyclic } = topologicalOrder(definitions, dependenciesOf);
  const schemas = new Map<string, SchemaDefinition>();
  for (const d of order) {
    d.dependencies = [...new Set(dependenciesOf(d).map((x) => x.fullName))];
    d.inCycle = cyclic.has(d);
    if (schemas.has(d.fullName)) throw new Error(`Two schemas have the full name ${d.fullName}`);
    schemas.set(d.fullName, d);
  }
  return schemas;
}

/**
 * Order `nodes` so that each one comes after the nodes it depends on, using Tarjan's
 * strongly connected components. Nodes in a cycle are grouped together, in the order they
 * were first reached, and reported in `cyclic` so an emitter can defer those references
 * (e.g. `z.lazy`).
 *
 * The order is deterministic: it depends only on the order of `nodes` and of each node's
 * dependencies, never on hashing.
 */
export function topologicalOrder<T>(
  nodes: readonly T[],
  dependencies: (node: T) => readonly T[],
): { order: T[]; cyclic: Set<T> } {
  const index = new Map<T, number>();
  const low = new Map<T, number>();
  const onStack = new Set<T>();
  const stack: T[] = [];
  const order: T[] = [];
  const cyclic = new Set<T>();
  const known = new Set(nodes);
  let counter = 0;

  // Iterative, so a deep reference chain can't overflow the call stack.
  for (const start of nodes) {
    if (index.has(start)) continue;
    const work: { node: T; deps: T[]; i: number }[] = [];
    const enter = (node: T) => {
      index.set(node, counter);
      low.set(node, counter);
      counter++;
      stack.push(node);
      onStack.add(node);
      work.push({ node, deps: dependencies(node).filter((d) => known.has(d)), i: 0 });
    };
    enter(start);
    while (work.length) {
      const frame = work[work.length - 1]!;
      if (frame.i < frame.deps.length) {
        const dep = frame.deps[frame.i++]!;
        if (!index.has(dep)) {
          enter(dep);
        } else if (onStack.has(dep)) {
          low.set(frame.node, Math.min(low.get(frame.node)!, index.get(dep)!));
        }
        continue;
      }
      work.pop();
      const parent = work[work.length - 1];
      if (parent) low.set(parent.node, Math.min(low.get(parent.node)!, low.get(frame.node)!));
      if (low.get(frame.node) === index.get(frame.node)) {
        const component: T[] = [];
        let member: T;
        do {
          member = stack.pop()!;
          onStack.delete(member);
          component.push(member);
        } while (member !== frame.node);
        const selfLoop = component.length === 1 && dependencies(frame.node).includes(frame.node);
        if (component.length > 1 || selfLoop) component.forEach((c) => cyclic.add(c));
        component.sort((a, b) => index.get(a)! - index.get(b)!);
        order.push(...component);
      }
    }
  }
  return { order, cyclic };
}
