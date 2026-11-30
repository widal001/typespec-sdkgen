/** The namespace at one version → `VersionDefinition`: its schemas and routes. */
import {
  isTemplateDeclaration,
  navigateTypesInNamespace,
  type Diagnostic,
  type Model,
  type Namespace,
  type Operation,
  type Program,
  type Type,
} from "@typespec/compiler";
import { getInclusion } from "../../decorators/selection.js";
import { buildRouteDefinition } from "../routes/build-route-definition.js";
import { selectRoutes } from "../routes/select-routes.js";
import { buildSchemaDefinition } from "../schemas/build-schema-definition.js";
import { orderSchemas } from "../schemas/order-schemas.js";
import type { SchemaContext } from "../schemas/schema-context.js";
import { selectSchemas } from "../schemas/select-schemas.js";
import { isMetadataOnlyModel } from "../schemas/typespec-helpers.js";
import type { DeclarationType, RouteDefinition, SchemaDefinition, TypeExpression, VersionDefinition } from "../types.js";
import { createDiagnostic } from "../../lib.js";
import type { SettingsConfig } from "../../settings/resolve.js";
import type { SettingScope } from "../../settings/store.js";
import { getVersions } from "@typespec/versioning";
import { isMemberInVersion } from "./availability.js";
import type { VersionProjection } from "./project-version.js";

export interface BuildOptions {
  /** Language scopes, most specific first (e.g. `["zod"]`). */
  scopes?: readonly SettingScope[];
  /** Collect HTTP operations for route tables. Default: `true`. */
  operations?: boolean;
  /** Settings the emitter's options set program-wide. */
  config?: SettingsConfig;
}

/**
 * The namespace at one version → `VersionDefinition`. The one place that decides which
 * schemas a version's module exports: selects the types that get a schema, builds each,
 * builds any type they use that wasn't selected, then orders them. Selects and builds the
 * routes the same way.
 */
export function buildVersionDefinition(
  program: Program,
  projection: VersionProjection,
  options: BuildOptions = {},
): [VersionDefinition, readonly Diagnostic[]] {
  const builder = new VersionDefinitionBuilder(program, projection.namespace, options.scopes ?? [], options.config ?? {});
  return builder.build(projection.version, options.operations ?? true);
}

class VersionDefinitionBuilder {
  private readonly declarations = new Map<DeclarationType, SchemaDefinition>();
  private readonly dependencies = new Map<SchemaDefinition, DeclarationType[]>();
  private readonly queue: DeclarationType[] = [];
  private readonly queued = new Set<Type>();
  /** Template declarations in the projected namespace, by the AST node instances point at. */
  private readonly templatesByNode = new Map<object, Model>();
  /** Every declaration in the projected namespace, by AST node: see `SchemaContext.projected`. */
  private readonly projectedByNode = new Map<object, DeclarationType>();
  /** One instance of each template, by the template's AST node: see `metadataSource`. */
  private readonly instancesByNode = new Map<object, Model>();
  private readonly diagnostics: Diagnostic[] = [];
  /** Each route's TypeSpec operation, for diagnostics: route definitions don't hold it. */
  private readonly operationOf = new Map<RouteDefinition, Operation>();
  /** The version being built, and every version oldest first, for `SchemaContext.isInVersion`. */
  private version: string | undefined;
  private versionOrder: readonly string[] = [];

  constructor(
    private readonly program: Program,
    private readonly root: Namespace,
    private readonly scopes: readonly SettingScope[],
    private readonly config: SettingsConfig,
  ) {}

  build(version: string | undefined, withOperations: boolean): [VersionDefinition, readonly Diagnostic[]] {
    this.version = version;
    this.versionOrder = getVersions(this.program, this.root)[1]?.getVersions().map((v) => v.value) ?? [];
    this.collectLookups();
    for (const type of selectSchemas(this.program, this.root, version)) this.enqueue(type);
    const operations = withOperations ? this.operations() : [];

    while (this.queue.length) {
      const type = this.queue.shift()!;
      const uses: DeclarationType[] = [];
      const definition = buildSchemaDefinition(type, this.context((t) => uses.push(t)));
      this.declarations.set(type, definition);
      this.dependencies.set(definition, uses);
    }

    const schemas = orderSchemas([...this.declarations.values()], (d) =>
      (this.dependencies.get(d) ?? []).map((t) => this.declarations.get(t)).filter((x): x is SchemaDefinition => !!x),
    );
    this.checkRouteParameters(operations, schemas);
    this.checkMetadataOnlyBodies();
    const typeOf = new Map([...this.declarations].map(([type, d]) => [d, type] as const));
    this.checkNames([...schemas.values()].map((d) => [typeOf.get(d)!, d]));
    const model: VersionDefinition = { number: version, schemas, routes: operations };
    return [model, this.diagnostics];
  }

  /** Index the projected namespace's declarations, templates and template instances by AST node. */
  private collectLookups() {
    navigateTypesInNamespace(this.root, {
      model: (m) => {
        if (m.templateNode && m.templateMapper && !isTemplateDeclaration(m) && !this.instancesByNode.has(m.templateNode)) {
          this.instancesByNode.set(m.templateNode, m);
        }
      },
    });
    const walk = (ns: Namespace) => {
      for (const type of [...ns.scalars.values(), ...ns.enums.values(), ...ns.unions.values(), ...ns.models.values()]) {
        if (type.node) this.projectedByNode.set(type.node, type);
        if (type.kind === "Model" && isTemplateDeclaration(type) && type.node) this.templatesByNode.set(type.node, type);
      }
      for (const child of ns.namespaces.values()) walk(child);
    };
    walk(this.root);
  }

  /** What a schema (or route) being built can see. Every type it uses is queued; `record` also sees it. */
  private context(record: (type: DeclarationType) => void = () => {}): SchemaContext {
    return {
      program: this.program,
      scopes: this.scopes,
      config: this.config,
      use: (type) => {
        record(type);
        this.enqueue(type);
      },
      projected: (type) => {
        for (let ns = type.namespace; ns; ns = ns.namespace) if (ns === this.root) return type;
        const projected = type.node ? this.projectedByNode.get(type.node) : undefined;
        return (projected && projected.kind === type.kind ? projected : type) as typeof type;
      },
      templateOf: (instance) => {
        const node = instance.templateNode;
        const template = node ? this.templatesByNode.get(node) : undefined;
        return template && getInclusion(this.program, template) !== "exclude" ? template : undefined;
      },
      instanceOf: (templateNode) => this.instancesByNode.get(templateNode),
      isInVersion: (member) => isMemberInVersion(member, this.version, this.versionOrder),
    };
  }

  private enqueue(type: DeclarationType) {
    if (this.queued.has(type)) return;
    this.queued.add(type);
    this.queue.push(type);
  }

  // --- routes -------------------------------------------------------------------

  private operations(): RouteDefinition[] {
    const [selected, diagnostics] = selectRoutes(this.program, this.root);
    this.diagnostics.push(...diagnostics);
    return selected.map((http) => {
      const route = buildRouteDefinition(http, this.context());
      this.operationOf.set(route, http.operation);
      return route;
    });
  }

  /**
   * Warn about a path or query parameter that's an object (a model, an inline model, an
   * array or a record of them): a URL string can't carry it, so the emitters leave it
   * strict instead of parsing it from a string (D20).
   */
  private checkRouteParameters(routes: readonly RouteDefinition[], schemas: Map<string, SchemaDefinition>) {
    const isObject = (type: TypeExpression): boolean => {
      switch (type.kind) {
        case "nullable":
          return isObject(type.type);
        case "anonymousModel":
          return true;
        case "array":
          return isObject(type.items);
        case "record":
          return true;
        case "schema":
          return schemas.get(type.fullName)?.kind === "model";
        case "templateInstance":
          return true;
        default:
          return false;
      }
    };
    for (const route of routes) {
      for (const [location, params] of [["path", route.pathParams], ["query", route.query]] as const) {
        for (const param of params) {
          if (!isObject(param.type)) continue;
          this.diagnostics.push(
            createDiagnostic({
              code: "object-route-parameter",
              format: { location, name: param.jsonName, route: route.operationId },
              target: this.operationOf.get(route)!,
            }),
          );
        }
      }
    }
  }

  /**
   * A model made only of HTTP metadata isn't selected, but it's still built if a schema uses
   * it as a body type: a spec mistake, since the metadata means nothing inside a body.
   */
  private checkMetadataOnlyBodies() {
    const typeOf = new Map([...this.declarations].map(([type, d]) => [d, type] as const));
    for (const [type, definition] of this.declarations) {
      if (type.kind !== "Model" || !isMetadataOnlyModel(this.program, type)) continue;
      for (const [user, uses] of this.dependencies) {
        if (user === definition || !uses.includes(type)) continue;
        this.diagnostics.push(
          createDiagnostic({
            code: "metadata-only-body",
            format: { model: definition.fullName, user: user.fullName },
            target: typeOf.get(user) ?? type,
          }),
        );
      }
    }
  }

  // --- names --------------------------------------------------------------------

  /** Each pair is a TypeSpec type and its definition, so a diagnostic can point at the type. */
  private checkNames(declarations: [DeclarationType, SchemaDefinition][]) {
    const seen = new Map<string, SchemaDefinition>();
    for (const [type, d] of declarations) {
      const other = seen.get(d.name);
      if (other) {
        this.diagnostics.push(
          createDiagnostic({
            code: "name-collision",
            format: { first: other.fullName, second: d.fullName, name: d.name },
            target: type,
          }),
        );
      } else {
        seen.set(d.name, d);
      }
    }
  }

}
