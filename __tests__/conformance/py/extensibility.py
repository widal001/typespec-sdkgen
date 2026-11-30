"""Extensibility: the models marked extensible, and their custom fields."""

from __future__ import annotations

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any

from pydantic import BaseModel

if TYPE_CHECKING:
    from . import Generated


def _extensible(generated: Generated, version: str) -> Mapping[str, type[BaseModel]]:
    return generated.module(version).EXTENSIBLE_SCHEMAS


class TestExtensibility:
    def test_extensible_schemas_list_exactly_extensible_models(self, generated: Generated) -> None:
        for version in generated.expected.versions:
            assert sorted(_extensible(generated, version)) == sorted(generated.expected.extensible[version]), version

    def test_extensible_models_have_custom_fields(self, generated: Generated) -> None:
        for version in generated.expected.versions:
            for name, model in _extensible(generated, version).items():
                assert "custom_fields" in model.model_fields, f"{version}: {name}"

    def test_extensible_schemas_hold_exported_classes(self, generated: Generated) -> None:
        for version in generated.expected.versions:
            for name, model in _extensible(generated, version).items():
                assert model is generated.schema(version, name), f"{version}: {name}"

    def test_extensible_models_are_generic_over_custom_fields(self, generated: Generated) -> None:
        """So a plugin can give an extensible model its own custom-field types."""
        for version in generated.expected.versions:
            for name, model in _extensible(generated, version).items():
                assert model.__pydantic_generic_metadata__["parameters"], f"{version}: {name}"

    def test_custom_fields_parse_as_field_schema(self, generated: Generated) -> None:
        for case in generated.expected.custom_fields:
            model: type[BaseModel] = generated.schema(case["version"], case["schema"])
            field_schema: type[BaseModel] = generated.schema(case["version"], case["fieldSchema"])
            parsed: Any = model.model_validate(case["payload"])
            assert isinstance(parsed.custom_fields[case["field"]], field_schema), f"{case['version']} {case['schema']}"
