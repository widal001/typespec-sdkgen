/**
 * `generateSchema()`: one schema's `export const <Name>Schema = …` and its inferred types.
 * The initializer comes from the schema's kind, in `kinds/`. `schemaKey()` is the refkey
 * every reference to the schema points at.
 */
import { refkey, type Children, type Refkey } from "@alloy-js/core";
import * as ts from "@alloy-js/typescript";
import type { SchemaDefinition, VersionDefinition } from "typespec-sdkgen";
import { zod } from "../../zod.js";
import { join } from "../utils/alloy-children.js";
import { generateEnum } from "./kinds/enum.js";
import { generateModel } from "./kinds/model.js";
import { generateScalar } from "./kinds/scalar.js";
import { generateUnion } from "./kinds/union.js";
import { generateExamples } from "./generate-type-expression.js";

const SCHEMA = Symbol.for("typespec-sdkgen-zod.schema");

export function generateSchema(decl: SchemaDefinition, version: VersionDefinition): Children {
  const name = `${decl.name}Schema`;
  const z = zod.z;
  const isTemplate = decl.kind === "model" && !!decl.templateParameters;
  let types: Children;
  if (isTemplate) {
    const params = decl.templateParameters!.map((p) => p.name);
    const zodTypes = join(params.map((p) => [z, ".ZodType<", p, ">"]));
    types = ["export type ", decl.name, "<", params.join(", "), "> = ", z, ".infer<ReturnType<typeof ", schemaKey(version, decl.fullName), "<", zodTypes, ">>>;"];
  } else {
    types = [
      ["export type ", decl.name, " = ", z, ".infer<typeof ", schemaKey(version, decl.fullName), ">;"],
      decl.kind === "model" ? ["\nexport type ", decl.name, "Input = ", z, ".input<typeof ", schemaKey(version, decl.fullName), ">;"] : "",
    ];
  }
  const initializer = [generateInitializer(decl, version), decl.examples && !isTemplate ? generateExamples(decl.examples) : ""];
  if (isTemplate) {
    return (
      <>
        <ts.VarDeclaration export const name={name} refkey={schemaKey(version, decl.fullName)} doc={decl.doc}>
          {initializer}
        </ts.VarDeclaration>
        {";\n"}
        {types}
      </>
    );
  }
  // The schema's type gets a name: an interface over the inferred type of a local
  // `_<Name>Schema`. TypeScript writes a reference to an interface by name, so a
  // declaration file refers to other schemas instead of repeating their whole structure,
  // which would exceed what it can serialize for a large spec (TS7056).
  const local = `_${name}`;
  return (
    <>
      <ts.VarDeclaration const name={local} refkey={localKey(version, decl.fullName)}>
        {initializer}
      </ts.VarDeclaration>
      {";\n"}
      {["type ", local, " = typeof ", localKey(version, decl.fullName), ";\n"]}
      {["export interface ", name, " extends ", local, " {}\n"]}
      <ts.VarDeclaration export const name={name} refkey={schemaKey(version, decl.fullName)} doc={decl.doc} type={name}>
        {localKey(version, decl.fullName)}
      </ts.VarDeclaration>
      {";\n"}
      {types}
    </>
  );
}

/** The refkey of the local `_<Name>Schema` a non-template schema is built in. */
function localKey(version: VersionDefinition, fullName: string): Refkey {
  return refkey(version, fullName, SCHEMA, "local");
}

/** The refkey of the `<Name>Schema` export for one schema in one version (a full name repeats across versions). */
export function schemaKey(version: VersionDefinition, fullName: string): Refkey {
  return refkey(version, fullName, SCHEMA);
}

/** The initializer of a schema's `<Name>Schema`, by kind. */
function generateInitializer(decl: SchemaDefinition, version: VersionDefinition): Children {
  switch (decl.kind) {
    case "model":
      return generateModel(decl, version);
    case "scalar":
      return generateScalar(decl, version);
    case "enum":
      return generateEnum(decl);
    case "union":
      return generateUnion(decl, version);
  }
}
