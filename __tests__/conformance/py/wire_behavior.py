"""Wire behavior: what payloads parse to, and what the default policies allow."""

from __future__ import annotations

import json
from typing import TYPE_CHECKING, Any

import pytest
from pydantic import BaseModel, TypeAdapter, ValidationError

if TYPE_CHECKING:
    from . import Generated


def _model(generated: Generated, case: dict[str, Any]) -> type[BaseModel]:
    return generated.schema(case["version"], case["schema"])


def _where(case: dict[str, Any]) -> str:
    return f"{case['version']} {case['schema']}"


class TestWireBehavior:
    def test_valid_payloads_round_trip(self, generated: Generated) -> None:
        for case in generated.expected.wire_behavior["roundTrips"]:
            parsed = _model(generated, case).model_validate(case["payload"])
            # Only `keep` properties are sent as null, so the dump matches the wire format even
            # when unset properties aren't left out (as FastAPI dumps).
            for exclude_unset in (True, False):
                dumped = parsed.model_dump(mode="json", by_alias=True, exclude_unset=exclude_unset)
                assert dumped == case["payload"], f"{_where(case)} with {exclude_unset=}"

    def test_older_payloads_parse_as_newer_versions(self, generated: Generated) -> None:
        for case in generated.expected.wire_behavior["olderPayloadParsesAsNewer"]:
            _model(generated, case).model_validate(case["payload"])

    def test_older_versions_drop_properties_added_later(self, generated: Generated) -> None:
        for case in generated.expected.wire_behavior["laterPropertiesDroppedByOlder"]:
            dumped = _model(generated, case).model_validate(case["payload"]).model_dump(mode="json", by_alias=True)
            for prop in case["properties"]:
                assert prop not in dumped, f"{_where(case)} kept {prop}"

    def test_timestamps_with_z_or_offset_accepted(self, generated: Generated) -> None:
        for case in generated.expected.wire_behavior["timestampsNeedTimezone"]:
            for value in case["accepts"]:
                _model(generated, case).model_validate(case["payload"] | {case["property"]: value})

    def test_timestamps_without_timezone_rejected(self, generated: Generated) -> None:
        for case in generated.expected.wire_behavior["timestampsNeedTimezone"]:
            for value in case["rejects"]:
                with pytest.raises(ValidationError):
                    _model(generated, case).model_validate(case["payload"] | {case["property"]: value})

    def test_null_for_null_to_unset_property_reads_as_unset(self, generated: Generated) -> None:
        for case in generated.expected.wire_behavior["optionalPropertiesDropNull"]:
            for prop in case["properties"]:
                parsed = _model(generated, case).model_validate(case["payload"] | {prop: None})
                dumped = parsed.model_dump(mode="json", by_alias=True, exclude_unset=True)
                assert prop not in dumped, f"{_where(case)}: {prop} should read as unset"

    def test_null_to_unset_property_value_kept(self, generated: Generated) -> None:
        for case in generated.expected.wire_behavior["optionalPropertiesDropNull"]:
            parsed = _model(generated, case).model_validate(case["payload"])
            dumped = parsed.model_dump(mode="json", by_alias=True, exclude_unset=False)
            for prop in case["properties"]:
                assert dumped.get(prop) is not None, f"{_where(case)}: {prop} should be kept"

    def test_null_for_optional_property_rejected_at_wire_key(self, generated: Generated) -> None:
        for case in generated.expected.wire_behavior["optionalPropertiesRejectNull"]:
            for prop in case["properties"]:
                with pytest.raises(ValidationError) as caught:
                    _model(generated, case).model_validate(case["payload"] | {prop: None})
                assert f"'{prop}'" in str(caught.value), f"{_where(case)}: the error should name {prop}"

    def test_json_schemas_allow_no_null_for_optional_properties(self, generated: Generated) -> None:
        for case in generated.expected.wire_behavior["optionalPropertiesRejectNull"]:
            for mode in ("validation", "serialization"):
                properties = _model(generated, case).model_json_schema(mode=mode)["properties"]
                for prop in case["properties"]:
                    assert '"null"' not in json.dumps(properties[prop]), f"{_where(case)} {mode} {prop}"

    def test_valid_values_accepted(self, generated: Generated) -> None:
        for case in generated.expected.wire_behavior["valid"]:
            TypeAdapter[Any](generated.schema(case["version"], case["schema"])).validate_python(case["value"])

    def test_invalid_values_rejected(self, generated: Generated) -> None:
        for case in generated.expected.wire_behavior["invalid"]:
            with pytest.raises(ValidationError):
                TypeAdapter[Any](generated.schema(case["version"], case["schema"])).validate_python(case["value"])
