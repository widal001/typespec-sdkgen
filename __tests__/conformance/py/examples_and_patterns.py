"""Examples and patterns: the spec's examples reach the JSON Schema, and patterns are enforced.

A `@pattern` message is TypeScript only: Pydantic's `pattern` constraint has no message, so
Python reports Pydantic's standard pattern error for the same values.
"""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

import pytest
from pydantic import BaseModel, TypeAdapter, ValidationError

if TYPE_CHECKING:
    from . import Generated


def _adapter(target: Any) -> TypeAdapter[Any]:
    return TypeAdapter[Any](target)


class TestExamplesAndPatterns:
    def test_json_schemas_carry_spec_examples(self, generated: Generated) -> None:
        for version in generated.expected.versions:
            for case in generated.expected.examples:
                target: Any = generated.schema(version, case["schema"])
                schema: dict[str, Any]
                if isinstance(target, type) and issubclass(target, BaseModel):
                    schema = target.model_json_schema()
                else:
                    schema = _adapter(target).json_schema()
                assert schema.get("examples") == case["examples"], f"{version} {case['schema']}"

    def test_values_outside_pattern_fail_with_pattern_error(self, generated: Generated) -> None:
        for version in generated.expected.versions:
            for case in generated.expected.pattern_messages:
                with pytest.raises(ValidationError) as caught:
                    _adapter(generated.schema(version, case["schema"])).validate_python(case["value"])
                assert caught.value.errors()[0]["type"] == "string_pattern_mismatch", f"{version} {case['schema']}"
