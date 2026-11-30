"""Parameters: path and query parameters parse from their string form; bodies stay strict."""

from __future__ import annotations

import json
from collections.abc import Iterator
from typing import TYPE_CHECKING, Any

import pytest
from pydantic import BaseModel, ValidationError

if TYPE_CHECKING:
    from . import Generated


def _route(generated: Generated, ref: dict[str, str]) -> Any:
    return generated.registry.ROUTES[generated.expected.parameters["version"]][ref["group"]][ref["operation"]]


def _cases(generated: Generated, verdict: str) -> Iterator[tuple[str, Any]]:
    for name, cases in generated.expected.parameters["cases"].items():
        for value in cases[verdict]:
            yield name, value


class TestParameters:
    def test_query_accepts_values_zod_accepts(self, generated: Generated) -> None:
        query: type[BaseModel] = _route(generated, generated.expected.parameters["query"]).query
        to_json = set(generated.expected.parameters["parsesToJson"])
        for name, value in _cases(generated, "accepts"):
            parsed = query.model_validate({name: value}).model_dump(mode="json", by_alias=True, exclude_unset=True)
            assert parsed[name] == (json.loads(value) if name in to_json else value), f"{name}={value!r}"

    def test_query_rejects_values_zod_rejects(self, generated: Generated) -> None:
        query: type[BaseModel] = _route(generated, generated.expected.parameters["query"]).query
        for name, value in _cases(generated, "rejects"):
            with pytest.raises(ValidationError):
                query.model_validate({name: value})

    def test_path_parameters_parse_from_strings(self, generated: Generated) -> None:
        path = generated.expected.parameters["path"]
        params: type[BaseModel] = _route(generated, path).path_params
        assert params.model_validate(path["value"]).model_dump(mode="json", by_alias=True) == path["parsed"]

    def test_request_bodies_accept_json_values(self, generated: Generated) -> None:
        body = generated.expected.parameters["body"]
        for value in body["accepts"]:
            _route(generated, body).body.model_validate(value)

    def test_request_bodies_reject_strings_for_numbers_and_booleans(self, generated: Generated) -> None:
        body = generated.expected.parameters["body"]
        for value in body["rejects"]:
            with pytest.raises(ValidationError):
                _route(generated, body).body.model_validate(value)
