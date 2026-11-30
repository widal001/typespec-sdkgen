"""Schema names (`generate-schema.ts`)."""

from __future__ import annotations

from typing import Any

from pydantic import AnyUrl

from specs.names.v1_0_0 import ArrayOperator, Reserved


class TestNames:
    def test_pydantic_name_renames_enum(self) -> None:
        assert ArrayOperator("in") is ArrayOperator.IN
        assert ArrayOperator.NOT_IN.value == "notIn"

    def test_reserved_and_irregular_names_keep_wire_names(self) -> None:
        payload: dict[str, Any] = {"schema": "https://x.test/s", "class": "a", "samUEI": "b", "opp:us:fon": "c"}
        parsed = Reserved.model_validate(payload)
        assert (parsed.schema_, parsed.class_, parsed.sam_uei, parsed.opp_us_fon) == (AnyUrl("https://x.test/s"), "a", "b", "c")
        assert parsed.model_dump(mode="json", by_alias=True, exclude_unset=True) == payload
