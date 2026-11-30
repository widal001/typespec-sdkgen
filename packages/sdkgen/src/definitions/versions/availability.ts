/** Whether a type or member is in a version, by its own `@added` and `@removed`. */
import { isTemplateDeclaration, type DecoratorApplication, type ModelProperty, type UnionVariant } from "@typespec/compiler";

interface Decorated {
  decorators: DecoratorApplication[];
  node?: object;
}

/**
 * Whether `type` is in `version` (one of `order`, oldest first) by its own `@added` and
 * `@removed`, ignoring ones it copied from elsewhere. `model X is T<…>` copies T's
 * decorators, so an `OppIdFon is IdentifierT<…>` marked `@added(v0_5)` also carries
 * IdentifierT's `@added(v0_4)`, and versioning keeps it in 0.4.0. Its own decorators say
 * what the author meant.
 *
 * It reads the decorator applications rather than versioning's state, so it also works on
 * a member of a template declaration, where TypeSpec records decorators but never runs them.
 */
export function isInVersion(type: Decorated, version: string, order: readonly string[]): boolean {
  if (!type.node) return true;
  const at = order.indexOf(version);
  if (at < 0) return true;
  const own = type.decorators.filter((d) => (d.node as { parent?: unknown } | undefined)?.parent === type.node);
  const versionsOf = (name: string) =>
    own
      .filter((d) => d.decorator.name === name)
      .map((d) => order.indexOf(((d.args[0]?.value ?? d.args[0]?.jsValue) as { value?: string } | undefined)?.value ?? ""))
      .filter((i) => i >= 0);
  const added = versionsOf("$added");
  const removed = versionsOf("$removed");
  if (added.length && Math.min(...added) > at) return false;
  if (removed.length && Math.min(...removed) <= at && !added.some((a) => a > Math.min(...removed) && a <= at)) return false;
  return true;
}

/**
 * Whether a property or union variant is in `version`. Versioning's projection already
 * removed members that aren't, except in a template declaration, which it leaves as
 * written: those are checked by their own decorators.
 */
export function isMemberInVersion(member: ModelProperty | UnionVariant, version: string | undefined, order: readonly string[]): boolean {
  const container = member.kind === "ModelProperty" ? member.model : member.union;
  if (!version || !container || !isTemplateDeclaration(container)) return true;
  return isInVersion(member, version, order);
}
