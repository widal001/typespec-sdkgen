/**
 * `writePackageFiles()`: the modules at the package root, which don't depend on the spec
 * beyond its version numbers: `__init__.py`, `versions.py`, `registry.py`, `_types.py`,
 * `_scalars.py`, `_helpers.py`, `_base.py` and `py.typed`.
 */
import type { BaseClass } from "../schemas/generate-schemas-module.js";
import { CONTRACT_VERSION, HEADER, versionDir } from "./layout.js";
import type { WriteFile } from "./write-output.js";

/** The root modules, for the versions that have a number (oldest first). */
export async function writePackageFiles(versions: string[], options: { routes: boolean; customBase?: BaseClass }, out: WriteFile): Promise<void> {
  await out("__init__.py", ROOT_INIT);
  await out("versions.py", versionsSource(CONTRACT_VERSION, versions));
  await out("registry.py", registrySource(versions, options.routes));
  await out("_types.py", TYPES_SOURCE);
  await out("_scalars.py", SCALARS_SOURCE);
  await out("_helpers.py", HELPERS_SOURCE);
  await out("_base.py", baseSource(options.customBase));
  await out("py.typed", "");
}

const ROOT_INIT = `"""${HEADER}"""\n`;

const HELPERS_SOURCE = `"""${HEADER}

Helpers the generated modules use. Always imported from here, whatever \`base-class\` is.
"""

from __future__ import annotations


def is_none(value: object) -> bool:
    """For \`Field(exclude_if=is_none)\`: an optional property that is None isn't sent."""
    return value is None
`;

/**
 * `_base.py`: `GeneratedBaseModel`, which every generated model extends and which carries
 * the generated rules. With a custom `base-class`, it subclasses that class (D21).
 */
function baseSource(custom: BaseClass | undefined): string {
  const parent = custom ? "_CustomBase" : "BaseModel";
  const customImport = custom ? `\nfrom ${custom.module} import ${custom.name} as _CustomBase` : "";
  return `"""${HEADER}

The base of every generated model: \`GeneratedBaseModel\`. It extends ${custom ? `the \`base-class\` \`${custom.module}:${custom.name}\`` : "\`pydantic.BaseModel\`"}${custom ? ", wrapping it: that class adds its own methods and settings, and these rules win over its \`model_config\`" : ""}.
It carries:

- camelCase wire aliases for validation and serialization, while also accepting
  snake_case attribute names on input
- \`unknownProps\`: unknown properties are ignored by default (\`drop\`,
  \`extra="ignore"\`); models set to \`reject\` or \`keep\`, or sealed or typed in the spec,
  override \`model_config\`
- \`nullOnOptionalProps\`, for an optional property:
  - \`reject\` (default): \`null\` on input is an error, unless the attribute is listed in
    \`__cg_nullable__\`
  - \`drop\`: \`null\` on input is dropped before validation, for attributes listed in
    \`__cg_null_as_omitted__\`
  - \`keep\`: \`null\` is accepted, kept and sent; the attribute is in \`__cg_nullable__\`
- only \`keep\` ever sends \`null\`: a \`reject\` or \`drop\` property that is None is left out
  of the output (\`Field(exclude_if=is_none)\`, even with \`exclude_unset=False\`). The
  JSON schema matches: \`null\` is allowed for \`keep\` properties, and for \`drop\` ones
  on input only
"""

from __future__ import annotations

from typing import Any, ClassVar

from pydantic import AliasGenerator, ${custom ? "" : "BaseModel, "}ConfigDict, GetJsonSchemaHandler, model_validator
from pydantic.alias_generators import to_camel
from pydantic.json_schema import JsonSchemaValue
from pydantic_core import CoreSchema${customImport}

from ._helpers import is_none


class GeneratedBaseModel(${parent}):
    model_config = ConfigDict(
        alias_generator=AliasGenerator(validation_alias=to_camel, serialization_alias=to_camel),
        validate_by_name=True,
        validate_by_alias=True,
        serialize_by_alias=True,
        extra="ignore",
    )

    __cg_nullable__: ClassVar[frozenset[str]] = frozenset()
    """Attribute names whose wire value may be \`null\` (TypeSpec \`T | null\`, \`unknown\`, or \`keep\`)."""

    __cg_null_as_omitted__: ClassVar[frozenset[str]] = frozenset()
    """Attribute names whose \`null\` is treated as if the property were missing (\`drop\`)."""

    @model_validator(mode="before")
    @classmethod
    def _cg_handle_nulls(cls, data: Any) -> Any:
        if not isinstance(data, dict):
            return data
        payload: dict[str, Any] = dict(data)  # pyright: ignore[reportUnknownArgumentType]
        for attr, field in cls.model_fields.items():
            wire = field.serialization_alias or field.alias or attr
            for key in (wire, attr):
                if key not in payload or payload[key] is not None:
                    continue
                if attr in cls.__cg_null_as_omitted__:
                    del payload[key]
                elif attr not in cls.__cg_nullable__:
                    raise ValueError(f"'{wire}' may be omitted but must not be null")
        return payload

    @classmethod
    def __get_pydantic_json_schema__(cls, core_schema: CoreSchema, handler: GetJsonSchemaHandler) -> JsonSchemaValue:
        """Allows \`null\` only where it's accepted (validation) or sent (serialization).

        A \`reject\` or \`drop\` property is never sent as \`null\`, and a \`reject\` one
        doesn't accept it either; a \`drop\` one accepts \`null\` on input as "unset".
        """
        json_schema = super().__get_pydantic_json_schema__(core_schema, handler)
        properties: dict[str, Any] = handler.resolve_ref_schema(json_schema).get("properties", {})
        for attr, field in cls.model_fields.items():
            if field.exclude_if is not is_none:
                continue
            if handler.mode == "validation" and attr in cls.__cg_null_as_omitted__:
                continue
            prop = properties.get(field.serialization_alias or field.alias or attr)
            if prop is not None:
                _remove_null(prop)
        return json_schema


def _remove_null(prop: dict[str, Any]) -> None:
    """Removes the \`null\` branch, and the \`null\` default, from a property's JSON schema."""
    prop.pop("default", None)
    variants: list[Any] = [v for v in prop.pop("anyOf", []) if v != {"type": "null"}]
    if len(variants) == 1:
        prop.update(variants[0])
    elif variants:
        prop["anyOf"] = variants
`;
}

// Each type accepts what the Zod emitter's schema for the same TypeSpec scalar accepts,
// in both Python and JSON input (D16.1). The string patterns are Zod's own
// (`z.iso.date()`, `z.iso.datetime({ offset: true })`, and for times Zod's time pattern
// with an optional offset); Pydantic then
// checks that the date or time exists.
const SCALARS_SOURCE = `"""${HEADER}

TypeSpec's built-in scalars, accepting what the Zod emitter's schemas accept.

In lax mode Pydantic converts between types: \`"5"\` or \`True\` to a number, a
timestamp to a date. These types don't. A number is never a bool or a string, and a
date or time is either the matching Python object or a string in the ISO format Zod
accepts. (Strings and booleans use Pydantic's \`StrictStr\` and \`StrictBool\`. The models
aren't \`strict=True\` as a whole, because that would also reject ISO and UUID strings
passed from Python.)
"""

from __future__ import annotations

import datetime as _dt
import re
from typing import Annotated

from pydantic import AllowInfNan, AwareDatetime, BeforeValidator, Field, Strict

# --- numbers -------------------------------------------------------------------------


def _integer(value: object) -> object:
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        return value
    raise ValueError("Input should be an integer, not a bool or a string")


Integer = Annotated[int, BeforeValidator(_integer)]
"""TypeSpec \`integer\`, \`int64\` and the other integer types: a whole number (\`5\` or \`5.0\`), not a bool or numeric string."""

Int32 = Annotated[Integer, Field(ge=-(2**31), le=2**31 - 1)]
"""TypeSpec \`int32\`: an \`Integer\` in the 32-bit range."""

Number = Annotated[float, Strict(), AllowInfNan(False)]
"""TypeSpec \`float\`, \`numeric\` and \`decimal\`: a finite int or float, not a bool or numeric string."""

# --- dates and times -----------------------------------------------------------------

_HOUR_MINUTE = r"(?:[01][0-9]|2[0-3]):[0-5][0-9]"
_DATE = r"[0-9]{4}-[0-9]{2}-[0-9]{2}"
_DATE_PATTERN = re.compile(_DATE)
_TIME_PATTERN = re.compile(rf"{_HOUR_MINUTE}(?::[0-5][0-9](?:\\.[0-9]+)?)?(?:Z|[+-]{_HOUR_MINUTE})?")
_DATE_TIME_PATTERN = re.compile(rf"{_DATE}T{_HOUR_MINUTE}:[0-5][0-9](?:\\.[0-9]+)?(?:Z|[+-]{_HOUR_MINUTE})")


def _plain_date(value: object) -> object:
    if isinstance(value, str) and _DATE_PATTERN.fullmatch(value):
        return value
    if isinstance(value, _dt.date) and not isinstance(value, _dt.datetime):
        return value
    raise ValueError("Input should be a date in the format YYYY-MM-DD")


def _plain_time(value: object) -> object:
    if isinstance(value, str) and _TIME_PATTERN.fullmatch(value):
        return value
    if isinstance(value, _dt.time):
        return value
    raise ValueError("Input should be a time in the format HH:MM[:SS[.fff]], with an optional Z or +HH:MM offset")


def _offset_date_time(value: object) -> object:
    if isinstance(value, str) and _DATE_TIME_PATTERN.fullmatch(value):
        return value
    if isinstance(value, _dt.datetime):
        return value
    raise ValueError("Input should be a timestamp with seconds and a Z or numeric offset")


PlainDate = Annotated[_dt.date, BeforeValidator(_plain_date)]
"""TypeSpec \`plainDate\`: a \`date\`, or a \`YYYY-MM-DD\` string. Not a datetime."""

PlainTime = Annotated[_dt.time, BeforeValidator(_plain_time)]
"""TypeSpec \`plainTime\`: a \`time\`, or an \`HH:MM[:SS[.fff]]\` string with an optional \`Z\` or \`±HH:MM\` offset."""

OffsetDateTime = Annotated[AwareDatetime, BeforeValidator(_offset_date_time)]
"""TypeSpec \`utcDateTime\` and \`offsetDateTime\`: an aware \`datetime\`, or an RFC 3339 string with a \`Z\` or numeric offset."""

# --- route parameters ----------------------------------------------------------------
# A path or query parameter arrives as a URL string, so a route's \`...PathParams\` and
# \`...Query\` classes parse integers, numbers and booleans from their string form, with an
# exact format. Strings, dates and times use the types above, which already take strings.

_INTEGER_STRING = re.compile(r"-?[0-9]+")
_DECIMAL_STRING = re.compile(r"-?[0-9]+(?:\\.[0-9]+)?")


def _parameter_integer(value: object) -> object:
    if isinstance(value, str) and _INTEGER_STRING.fullmatch(value):
        return int(value)
    raise ValueError("Input should be an integer string, such as 5 or -5")


def _parameter_number(value: object) -> object:
    if isinstance(value, str) and _DECIMAL_STRING.fullmatch(value):
        return float(value)
    raise ValueError("Input should be a decimal string, such as 5 or -0.25")


def _parameter_boolean(value: object) -> object:
    if value == "true":
        return True
    if value == "false":
        return False
    raise ValueError('Input should be "true" or "false"')


ParameterInteger = Annotated[int, BeforeValidator(_parameter_integer)]
"""An integer route parameter: a string matching \`-?[0-9]+\`."""

ParameterInt32 = Annotated[ParameterInteger, Field(ge=-(2**31), le=2**31 - 1)]
"""An \`int32\` route parameter: a \`ParameterInteger\` in the 32-bit range."""

ParameterNumber = Annotated[float, BeforeValidator(_parameter_number)]
"""A number route parameter: a decimal string, such as \`5\` or \`-0.25\`."""

ParameterBoolean = Annotated[bool, BeforeValidator(_parameter_boolean)]
"""A boolean route parameter: exactly \`"true"\` or \`"false"\`."""
`;

const TYPES_SOURCE = `"""${HEADER}

Emitter-owned shared types. Declarative only: no runtime logic.
"""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass
from typing import Literal

from pydantic import BaseModel

HttpMethod = Literal["GET", "POST", "PUT", "PATCH", "DELETE"]


@dataclass(frozen=True, kw_only=True)
class RouteSpec:
    """Describes one HTTP operation in a version's route table."""

    operation_id: str
    method: HttpMethod
    path: str
    """RFC 6570 level-1 template, e.g. \`/widgets/{widgetId}\`."""
    tags: tuple[str, ...]
    """TypeSpec \`@tag\`s, including the compliance tier: required, optional, or experimental."""
    responses: Mapping[int, type[BaseModel]]
    """Response body model keyed by HTTP status code."""
    path_params: type[BaseModel] | None = None
    query: type[BaseModel] | None = None
    body: type[BaseModel] | None = None


RouteTable = Mapping[str, Mapping[str, RouteSpec]]
"""A version's route table: resource (interface/namespace) -> operation name -> spec."""
`;

function versionsSource(contractVersion: string, versions: string[]): string {
  const literal = versions.length ? `Literal[${versions.map((v) => JSON.stringify(v)).join(", ")}]` : "str";
  return `"""${HEADER}"""

from __future__ import annotations

from typing import Final, Literal

CONTRACT_VERSION: Final = ${JSON.stringify(contractVersion)}

Version = ${literal}
VERSIONS: Final[tuple[Version, ...]] = (${versions.map((v) => JSON.stringify(v)).join(", ")}${versions.length === 1 ? "," : ""})
${versions.length ? `LATEST_VERSION: Final[Version] = ${JSON.stringify(versions.at(-1))}\n` : ""}
__all__ = ["CONTRACT_VERSION", "Version", "VERSIONS"${versions.length ? ', "LATEST_VERSION"' : ""}]
`;
}

function registrySource(versions: string[], routes: boolean): string {
  const lines = [
    `"""${HEADER}"""`,
    "",
    "from __future__ import annotations",
    "",
    "from collections.abc import Mapping",
    "from types import ModuleType",
    "from typing import Final",
    "",
  ];
  if (versions.length) lines.push(`from . import ${versions.map(versionDir).join(", ")}`);
  lines.push("from ._types import RouteSpec, RouteTable");
  if (routes) for (const v of versions) lines.push(`from .${versionDir(v)} import routes as routes_${versionDir(v)}`);
  lines.push(`from .versions import CONTRACT_VERSION, ${versions.length ? "LATEST_VERSION, " : ""}VERSIONS, Version`, "");
  lines.push("SCHEMAS: Final[Mapping[Version, ModuleType]] = {");
  for (const v of versions) lines.push(`    ${JSON.stringify(v)}: ${versionDir(v)},`);
  lines.push("}", "");
  lines.push("ROUTES: Final[Mapping[Version, RouteTable]] = {");
  if (routes) for (const v of versions) lines.push(`    ${JSON.stringify(v)}: routes_${versionDir(v)}.ROUTES,`);
  lines.push("}", "");
  const all = ["SCHEMAS", "ROUTES", "RouteSpec", "RouteTable", "CONTRACT_VERSION", ...(versions.length ? ["LATEST_VERSION"] : []), "VERSIONS", "Version", ...versions.map(versionDir)];
  lines.push("__all__ = [", ...all.map((n) => `    ${JSON.stringify(n)},`), "]", "");
  return lines.join("\n");
}
