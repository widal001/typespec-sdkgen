"""Type expressions, model shapes and properties (`generate-type-expression.ts`), on the feature specs."""

from __future__ import annotations

import datetime as dt

import pytest
from pydantic import ValidationError

from specs.null_styles.v1_0_0 import Nullable, Nullish, Omitted, Optional
from specs.object_policies.v1_0_0 import Loose, Open, PyOpen, Sealed, Strict, Typed
from specs.references.v1_0_0 import Level, Mapping, TreeNode, WithDefaults
from tests.feature_cases import property_schema, wire
from widgets.v3_0_0 import ScalarSamples as Scalars


class TestRejectNull:
    """`nullOnOptionalProps: reject` (the default): `null` is an error; unset isn't sent."""

    def test_input_rejects_null(self) -> None:
        with pytest.raises(ValidationError):
            Optional.model_validate({"a": None})

    def test_unset_property_not_sent(self) -> None:
        assert wire(Optional.model_validate({})) == {}

    def test_property_set_to_none_after_parsing_not_sent(self) -> None:
        parsed = Optional.model_validate({"a": "x"})
        parsed.a = None
        assert wire(parsed) == {}

    def test_set_property_sent(self) -> None:
        assert wire(Optional.model_validate({"a": "x"})) == {"a": "x"}

    def test_response_schema_excludes_null(self) -> None:
        assert property_schema(Optional, "serialization") == {"title": "A", "type": "string"}

    def test_request_schema_excludes_null(self) -> None:
        assert property_schema(Optional, "validation") == {"title": "A", "type": "string"}


class TestDropNull:
    """`nullOnOptionalProps: drop`: `null` on input means unset; unset isn't sent."""

    def test_input_reads_null_as_unset(self) -> None:
        assert Omitted.model_validate({"a": None}).model_fields_set == set()

    def test_null_input_not_sent(self) -> None:
        assert wire(Omitted.model_validate({"a": None})) == {}

    def test_set_property_sent(self) -> None:
        assert wire(Omitted.model_validate({"a": "x"})) == {"a": "x"}

    def test_response_schema_excludes_null(self) -> None:
        assert property_schema(Omitted, "serialization") == {"title": "A", "type": "string"}

    def test_request_schema_allows_null(self) -> None:
        assert {"type": "null"} in property_schema(Omitted, "validation")["anyOf"]


class TestKeepNull:
    """`nullOnOptionalProps: keep`: `null` is accepted, kept and sent."""

    def test_null_input_sent_as_null(self) -> None:
        assert Nullish.model_validate({"a": None}).model_dump(by_alias=True, exclude_unset=True) == {"a": None}

    def test_unset_property_sent_as_null_without_exclude_unset(self) -> None:
        assert wire(Nullish.model_validate({})) == {"a": None}

    def test_response_schema_allows_null(self) -> None:
        assert {"type": "null"} in property_schema(Nullish, "serialization")["anyOf"]


class TestNullableTypes:
    def test_t_or_null_is_required(self) -> None:
        with pytest.raises(ValidationError):
            Nullable.model_validate({})

    def test_t_or_null_sends_null(self) -> None:
        assert wire(Nullable.model_validate({"a": None})) == {"a": None, "b": None}


class TestUnknownProps:
    def test_drop_drops_unknown(self) -> None:
        assert Open.model_validate({"a": "x", "b": 1}).model_dump() == {"a": "x"}

    def test_reject_rejects_unknown(self) -> None:
        with pytest.raises(ValidationError):
            Strict.model_validate({"a": "x", "b": 1})
        with pytest.raises(ValidationError):
            Sealed.model_validate({"b": 1})

    def test_keep_keeps_unknown(self) -> None:
        assert Loose.model_validate({"a": "x", "b": 1}).model_dump() == {"a": "x", "b": 1}

    def test_record_types_extra_properties(self) -> None:
        assert Typed.model_validate({"a": 1, "b": 2}).model_dump() == {"a": 1, "b": 2}
        with pytest.raises(ValidationError):
            Typed.model_validate({"a": 1, "b": "no"})

    def test_pydantic_override_beats_shared(self) -> None:
        assert PyOpen.model_validate({"a": "x", "b": 1}).model_dump() == {"a": "x"}


class TestCycleReferences:
    def test_self_recursive_model_parses(self) -> None:
        tree = {"name": "a", "children": [{"name": "b", "children": [{"name": "c"}]}]}
        assert TreeNode.model_validate(tree).model_dump(exclude_unset=True) == tree

    def test_recursion_through_extra_properties_parses(self) -> None:
        assert Mapping.model_validate({"a": "x", "b": {"c": "y"}}).model_dump() == {"a": "x", "b": {"c": "y"}}
        with pytest.raises(ValidationError):
            Mapping.model_validate({"a": 1})


class TestPropertyDefaults:
    def test_defaults_apply(self) -> None:
        parsed = WithDefaults.model_validate({})
        assert (parsed.level, parsed.size) == (Level.HIGH, 10)


class TestScalarsFromPythonObjects:
    def test_plain_date_accepts_date(self) -> None:
        assert Scalars(plain_date=dt.date(2021, 1, 1)).plain_date == dt.date(2021, 1, 1)

    def test_plain_date_rejects_datetime(self) -> None:
        with pytest.raises(ValidationError):
            Scalars(plain_date=dt.datetime(2021, 1, 1))

    def test_plain_time_accepts_naive_time(self) -> None:
        assert Scalars(plain_time=dt.time(14, 30)).plain_time == dt.time(14, 30)

    def test_plain_time_accepts_aware_time(self) -> None:
        aware = dt.time(14, 30, tzinfo=dt.UTC)
        assert Scalars(plain_time=aware).plain_time == aware

    def test_utc_date_time_accepts_aware_datetime(self) -> None:
        moment = dt.datetime(2021, 1, 1, tzinfo=dt.UTC)
        assert Scalars(utc_date_time=moment).utc_date_time == moment

    def test_utc_date_time_rejects_naive_datetime(self) -> None:
        with pytest.raises(ValidationError):
            Scalars(utc_date_time=dt.datetime(2021, 1, 1))

    def test_float_rejects_nan(self) -> None:
        with pytest.raises(ValidationError):
            Scalars(float64=float("nan"))

    def test_date_or_timestamp_keeps_timestamp(self) -> None:
        parsed = Scalars.model_validate({"dateOrTimestamp": "2021-01-01T10:00:00+01:00"})
        assert parsed.date_or_timestamp == dt.datetime(2021, 1, 1, 10, tzinfo=dt.timezone(dt.timedelta(hours=1)))
