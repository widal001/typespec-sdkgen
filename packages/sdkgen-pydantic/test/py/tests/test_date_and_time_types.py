"""Declared date and time scalars, and unions of them, keep what the wire value says.

The scalar table checks every built-in scalar; these check scalars a spec declares over
them, and a property that takes a date or a timestamp.
"""

from __future__ import annotations

import datetime as dt
from typing import Any

import pytest
from pydantic import TypeAdapter, ValidationError

from widgets.v3_0_0 import DateFilter, IsoTime

UTC_MIDNIGHT = dt.datetime(2021, 1, 1, tzinfo=dt.UTC)


class TestDateOrTimestamp:
    def test_timestamp_keeps_time_and_offset(self) -> None:
        assert DateFilter.model_validate({"operator": "gt", "value": "2021-01-01T00:00:00Z"}).value == UTC_MIDNIGHT

    def test_plain_date_stays_date(self) -> None:
        assert DateFilter.model_validate({"operator": "gt", "value": "2021-01-02"}).value == dt.date(2021, 1, 2)

    def test_timestamp_written_back_unchanged(self) -> None:
        parsed = DateFilter.model_validate({"operator": "gt", "value": "2021-01-01T00:00:00Z"})
        assert parsed.model_dump(mode="json")["value"] == "2021-01-01T00:00:00Z"


class TestDeclaredTimeScalar:
    adapter: TypeAdapter[Any] = TypeAdapter(IsoTime)

    def test_accepts_time_without_timezone(self) -> None:
        assert self.adapter.validate_python("14:30:00") == dt.time(14, 30)

    def test_utc_designator_kept_as_utc(self) -> None:
        assert self.adapter.validate_python("14:30:00Z") == dt.time(14, 30, tzinfo=dt.UTC)

    def test_numeric_offset_kept(self) -> None:
        offset = dt.timezone(dt.timedelta(hours=1))
        assert self.adapter.validate_python("14:30:00+01:00") == dt.time(14, 30, tzinfo=offset)

    def test_rejects_hour_past_23(self) -> None:
        with pytest.raises(ValidationError):
            self.adapter.validate_python("24:00")
