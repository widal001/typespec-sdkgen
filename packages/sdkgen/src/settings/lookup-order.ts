/**
 * The elements a setting is looked up on, nearest first: property → model → namespaces,
 * or scalar → the scalars it extends → namespaces.
 */
import type { Namespace, Scalar, Type } from "@typespec/compiler";

/** A namespace and the namespaces enclosing it, innermost first. */
export function namespaceChain(ns: Namespace | undefined): Namespace[] {
  const chain: Namespace[] = [];
  for (let n = ns; n; n = n.namespace) chain.push(n);
  return chain;
}

/** A scalar, the scalars it extends, then the namespaces enclosing it. */
export function scalarChain(scalar: Scalar): Type[] {
  const chain: Type[] = [];
  for (let s: Scalar | undefined = scalar; s; s = s.baseScalar) chain.push(s);
  return [...chain, ...namespaceChain(scalar.namespace)];
}

/**
 * The elements a setting on `type` is looked up on, nearest first:
 * - property: the property, its model, then the model's namespaces
 * - operation: the operation, its interface (if any), then the namespaces
 * - model, enum, union, interface: the type, then its namespaces
 * - scalar: the scalar, the scalars it extends, then its namespaces
 *
 * A model's base model is not in the chain: settings aren't inherited through `extends`.
 */
export function elementChain(type: Type): Type[] {
  switch (type.kind) {
    case "ModelProperty":
      return [type, ...(type.model ? elementChain(type.model) : [])];
    case "Scalar":
      return scalarChain(type);
    case "Namespace":
      return namespaceChain(type);
    case "Operation":
      return type.interface
        ? [type, ...elementChain(type.interface)]
        : [type, ...namespaceChain(type.namespace)];
    case "Model":
    case "Enum":
    case "Union":
    case "Interface":
      return [type, ...namespaceChain(type.namespace)];
    default:
      return [type];
  }
}
