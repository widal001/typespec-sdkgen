"""Scalars: each built-in scalar accepts what the Zod output accepts, nothing more.

Checked from both Python objects and JSON text, since Pydantic validates them differently.
"""

from __future__ import annotations

import json
from collections.abc import Iterator
from typing import TYPE_CHECKING, Any

import pytest
from pydantic import BaseModel, ValidationError

if TYPE_CHECKING:
    from . import Generated


def _cases(generated: Generated, verdict: str) -> Iterator[tuple[str, Any]]:
    for prop, cases in generated.expected.scalars["cases"].items():
        for value in cases[verdict]:
            yield prop, value


def _model(generated: Generated) -> type[BaseModel]:
    return generated.schema(generated.expected.scalars["version"], generated.expected.scalars["schema"])


class TestScalars:
    def test_scalars_accept_values_zod_accepts(self, generated: Generated) -> None:
        model = _model(generated)
        for prop, value in _cases(generated, "accepts"):
            model.model_validate({prop: value})
            model.model_validate_json(json.dumps({prop: value}))

    def test_scalars_reject_python_values_zod_rejects(self, generated: Generated) -> None:
        model = _model(generated)
        for prop, value in _cases(generated, "rejects"):
            with pytest.raises(ValidationError):
                model.model_validate({prop: value})

    def test_scalars_reject_json_values_zod_rejects(self, generated: Generated) -> None:
        model = _model(generated)
        for prop, value in _cases(generated, "rejects"):
            with pytest.raises(ValidationError):
                model.model_validate_json(json.dumps({prop: value}))
