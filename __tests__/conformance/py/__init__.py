"""The Python conformance suite: runtime checks any emitter's Pydantic output must pass.

An emitter's tests import the `Test*` classes and supply a `generated` fixture: a
`Generated` holding its generated `registry` module and the expected output
(`load_expected()` on an `expected.json`). The suite knows nothing about the spec it was
generated from: every name and payload comes from the expectations.
"""

from __future__ import annotations

import json
from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass
from pathlib import Path
from types import ModuleType
from typing import Any, cast

Json = Any
"""A value parsed from JSON."""


@dataclass(frozen=True)
class RouteRef:
    group: str
    operation: str
    method: str
    path: str


@dataclass(frozen=True)
class Presence:
    """What one version has, and what it lacks because another version has it."""

    present: Sequence[Any]
    absent: Sequence[Any]


@dataclass(frozen=True)
class Expected:
    """`expected.json`, with payload files read and version-ranged lists resolved per version."""

    versions: Sequence[str]
    exports: Mapping[str, Presence]
    """Per version, the spec names exported and not."""
    not_exported: Sequence[str]
    extensible: Mapping[str, Sequence[str]]
    custom_fields: Sequence[dict[str, Json]]
    examples: Sequence[dict[str, Json]]
    pattern_messages: Sequence[dict[str, Json]]
    routes: Mapping[str, Presence]
    """Per version, the `RouteRef`s present and absent."""
    wire_behavior: dict[str, list[dict[str, Json]]]
    scalars: dict[str, Json]
    parameters: dict[str, Json]


@dataclass(frozen=True)
class Generated:
    """An emitter's output for one spec, and what it must contain."""

    registry: ModuleType
    expected: Expected

    def module(self, version: str) -> ModuleType:
        return cast(ModuleType, self.registry.SCHEMAS[version])

    def schema(self, version: str, name: str) -> Any:
        return getattr(self.module(version), name)


def load_expected(file: Path) -> Expected:
    """Reads `expected.json` and the payload and case files it names (in `cases/` beside it)."""
    cases = file.parent / "cases"

    def read(name: str) -> Json:
        return json.loads((cases / name).read_text())

    def with_payload(case: dict[str, Json]) -> dict[str, Json]:
        return case | {"payload": read(case["payload"])}

    def table(name: str) -> dict[str, Json]:
        return {key: value for key, value in read(name).items() if not key.startswith("$")}

    raw: dict[str, Json] = json.loads(file.read_text())
    versions: list[str] = raw["versions"]
    wire = raw["wireBehavior"]
    return Expected(
        versions=versions,
        exports=_resolve_ranged(versions, raw["exports"], lambda name: name),
        not_exported=raw["notExported"],
        extensible={v: p.present for v, p in _resolve_ranged(versions, raw["extensible"], lambda name: name).items()},
        custom_fields=[with_payload(c) for c in raw["customFields"]],
        examples=raw["examples"],
        pattern_messages=raw["patternMessages"],
        routes=_resolve_ranged(versions, _route_refs(raw["routes"]), lambda r: f"{r.group}.{r.operation}"),
        wire_behavior={
            key: [with_payload(c) if "payload" in c else c for c in cases_]
            for key, cases_ in cast(dict[str, list[dict[str, Json]]], wire).items()
        },
        scalars=raw["scalars"] | {"cases": table(raw["scalars"]["cases"])},
        parameters=raw["parameters"] | {"cases": table(raw["parameters"]["cases"])},
    )


def _route_refs(ranged: dict[str, Json]) -> dict[str, Json]:
    def refs(items: list[dict[str, str]]) -> list[RouteRef]:
        return [RouteRef(**item) for item in items]

    return {
        "all": refs(ranged["all"]),
        "added": {v: refs(items) for v, items in ranged["added"].items()},
        "removed": {v: refs(items) for v, items in ranged["removed"].items()},
    }


def _resolve_ranged(versions: Sequence[str], ranged: dict[str, Json], key: Callable[[Any], str]) -> dict[str, Presence]:
    """What each version has and lacks, from what every version has and what versions add and remove."""
    spans: dict[str, tuple[Any, int, int]] = {key(item): (item, 0, len(versions)) for item in ranged["all"]}
    for version, items in ranged["added"].items():
        for item in items:
            spans[key(item)] = (item, versions.index(version), len(versions))
    for version, items in ranged["removed"].items():
        for item in items:
            _, start, _ = spans.get(key(item), (item, 0, len(versions)))
            spans[key(item)] = (item, start, versions.index(version))
    return {
        version: Presence(
            present=[item for item, start, end in spans.values() if start <= i < end],
            absent=[item for item, start, end in spans.values() if i < start or end <= i],
        )
        for i, version in enumerate(versions)
    }


from .examples_and_patterns import TestExamplesAndPatterns  # noqa: E402
from .exports import TestExports  # noqa: E402
from .extensibility import TestExtensibility  # noqa: E402
from .parameters import TestParameters  # noqa: E402
from .routes import TestRoutes  # noqa: E402
from .scalars import TestScalars  # noqa: E402
from .versions import TestVersions  # noqa: E402
from .wire_behavior import TestWireBehavior  # noqa: E402

__all__ = [
    "Expected",
    "Generated",
    "RouteRef",
    "TestExamplesAndPatterns",
    "TestExports",
    "TestExtensibility",
    "TestParameters",
    "TestRoutes",
    "TestScalars",
    "TestVersions",
    "TestWireBehavior",
    "load_expected",
]
