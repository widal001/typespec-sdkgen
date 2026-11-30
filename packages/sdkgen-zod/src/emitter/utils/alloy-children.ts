/**
 * General-purpose helpers for building alloy `Children`. A file belongs in `utils/` only
 * if it knows nothing about definitions: it would work unchanged in any TypeScript code
 * generator built on alloy.
 */
import type { Children } from "@alloy-js/core";

/** `items` separated by `separator`. */
export function join(items: readonly Children[], separator: Children = ", "): Children[] {
  const out: Children[] = [];
  items.forEach((item, i) => {
    if (i > 0) out.push(separator);
    out.push(item);
  });
  return out;
}
