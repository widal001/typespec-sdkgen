/** Small questions about TypeSpec types that several schema builders ask. */
import {
  getNamespaceFullName,
  getTypeName,
  isTemplateDeclaration,
  type Model,
  type ModelProperty,
  type Program,
  type Scalar,
  type Type,
} from "@typespec/compiler";
import { isHeader, isPathParam, isQueryParam, isStatusCode } from "@typespec/http";
import { isUuidScalar } from "../../settings/resolve.js";
import type { DeclarationType } from "../types.js";

/**
 * The key a schema is stored and referenced under: `Widgets.Models.WidgetBase`.
 * A named template instance (`@friendlyName`) shares its template's name, so it's keyed by
 * TypeSpec's full name with its arguments (`Widgets.Responses.OkT<…>`).
 */
export function fullNameOf(type: DeclarationType): string {
  if (type.kind === "Model" && type.templateMapper && !isTemplateDeclaration(type)) return getTypeName(type);
  const namespace = type.namespace ? getNamespaceFullName(type.namespace) : "";
  const name = typeof type.name === "string" ? type.name : "";
  return namespace ? `${namespace}.${name}` : name;
}

/** True for a type declared directly in the `TypeSpec` standard-library namespace. */
export function isStd(type: Model | Scalar, name?: string): boolean {
  const ns = type.namespace;
  return !!ns && ns.name === "TypeSpec" && ns.namespace?.namespace === undefined && (!name || type.name === name);
}

/** A model's properties, including inherited ones; the derived declaration wins. */
export function allProperties(model: Model): Map<string, ModelProperty> {
  const out = new Map<string, ModelProperty>();
  for (let m: Model | undefined = model; m; m = m.baseModel) {
    for (const [name, p] of m.properties) if (!out.has(name)) out.set(name, p);
  }
  return out;
}

export function isLiteralType(type: Type): boolean {
  return type.kind === "String" || type.kind === "Number" || type.kind === "Boolean" || type.kind === "EnumMember";
}

/** The UUID scalar a property's type is, looking through `T | null`. */
export function uuidScalarOf(program: Program, type: Type): Scalar | undefined {
  if (type.kind === "Scalar") return isUuidScalar(program, type) ? type : undefined;
  if (type.kind === "Union") {
    const found = [...type.variants.values()].map((v) => uuidScalarOf(program, v.type)).filter((s) => !!s);
    return found.length === 1 ? found[0] : undefined;
  }
  return undefined;
}

/** HTTP metadata: a header, status code, path or query parameter, which isn't part of a body. */
export function isHttpMetadata(program: Program, property: ModelProperty): boolean {
  return isHeader(program, property) || isStatusCode(program, property) || isPathParam(program, property) || isQueryParam(program, property);
}

/**
 * A model made only of HTTP metadata, own or inherited: request or response headers,
 * parameters or a status code, with no body properties and no additional properties.
 * TypeSpec's OpenAPI makes these parameters and response headers, never schemas. A model
 * with no properties at all isn't one.
 */
export function isMetadataOnlyModel(program: Program, model: Model): boolean {
  let metadata = 0;
  for (let m: Model | undefined = model; m; m = m.baseModel) {
    if (m.indexer) return false;
    for (const property of m.properties.values()) {
      if (!isHttpMetadata(program, property)) return false;
      metadata++;
    }
  }
  return metadata > 0;
}
