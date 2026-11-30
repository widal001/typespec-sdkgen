"""Routes: each version's route table has its routes, each well formed."""

from __future__ import annotations

import re
from collections.abc import Iterator
from typing import TYPE_CHECKING, Any

from pydantic import BaseModel

if TYPE_CHECKING:
    from . import Generated

HTTP_METHODS = {"GET", "POST", "PUT", "PATCH", "DELETE"}
COMPLIANCE_TAGS = {"required", "optional", "experimental"}


def _routes(generated: Generated) -> Iterator[tuple[str, Any]]:
    for version in generated.expected.versions:
        for group, operations in generated.registry.ROUTES[version].items():
            for operation, spec in operations.items():
                yield f"{version} {group}.{operation}", spec


class TestRoutes:
    def test_each_version_has_its_routes_with_method_and_path(self, generated: Generated) -> None:
        for version in generated.expected.versions:
            table = generated.registry.ROUTES[version]
            for route in generated.expected.routes[version].present:
                spec = table.get(route.group, {}).get(route.operation)
                where = f"{version} {route.group}.{route.operation}"
                assert spec is not None, where
                assert (spec.method, spec.path) == (route.method, route.path), where

    def test_each_version_omits_routes_from_other_versions(self, generated: Generated) -> None:
        for version in generated.expected.versions:
            table = generated.registry.ROUTES[version]
            for route in generated.expected.routes[version].absent:
                assert table.get(route.group, {}).get(route.operation) is None, f"{version} {route.group}.{route.operation}"

    def test_route_groups_are_camel_case(self, generated: Generated) -> None:
        for version in generated.expected.versions:
            for group in generated.registry.ROUTES[version]:
                assert re.fullmatch(r"[a-z][A-Za-z0-9]*", group), f"{version} {group}"

    def test_routes_have_http_method_and_absolute_path(self, generated: Generated) -> None:
        for where, spec in _routes(generated):
            assert spec.method in HTTP_METHODS, where
            assert spec.path.startswith("/"), where

    def test_routes_carry_compliance_tier_tag(self, generated: Generated) -> None:
        for where, spec in _routes(generated):
            assert COMPLIANCE_TAGS & set(spec.tags), where

    def test_route_responses_are_models(self, generated: Generated) -> None:
        for where, spec in _routes(generated):
            assert spec.responses, where
            for model in spec.responses.values():
                assert issubclass(model, BaseModel), where

    def test_path_params_match_path_template(self, generated: Generated) -> None:
        for where, spec in _routes(generated):
            templated = sorted(re.findall(r"\{([^}]+)\}", spec.path))
            params: type[BaseModel] | None = spec.path_params
            fields = params.model_fields if params else {}
            declared = sorted(field.serialization_alias or field.alias or name for name, field in fields.items())
            assert declared == templated, where
