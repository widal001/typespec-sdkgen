"""Package files (`output/write-package-files.ts`): `_base.py` wrapping a custom base class."""

from __future__ import annotations

import pytest
from pydantic import ValidationError

from custom_base import CustomBase
from specs.custom_base._base import GeneratedBaseModel as CustomGeneratedBaseModel
from specs.custom_base.v1_0_0 import Person
from tests.feature_cases import wire


class TestCustomBaseClass:
    """With `base-class`, GeneratedBaseModel wraps the custom class: models get its methods and keep the generated rules (D21)."""

    def test_generated_base_wraps_custom_class(self) -> None:
        assert issubclass(CustomGeneratedBaseModel, CustomBase)
        assert issubclass(Person, CustomGeneratedBaseModel)

    def test_models_have_custom_method(self) -> None:
        assert Person(first_name="Ada").hello() == "hello from Person"

    def test_camel_case_aliases_apply(self) -> None:
        person = Person.model_validate({"firstName": "Ada"})
        assert person.first_name == "Ada"
        assert wire(person) == {"firstName": "Ada"}

    def test_generated_alias_setting_wins_over_custom(self) -> None:
        # CustomBase sets serialize_by_alias=False; GeneratedBaseModel's True wins.
        assert Person(first_name="Ada").model_dump() == {"firstName": "Ada"}

    def test_generated_extra_setting_wins_over_custom(self) -> None:
        # CustomBase sets extra="forbid"; GeneratedBaseModel's "ignore" wins.
        assert wire(Person.model_validate({"firstName": "Ada", "other": 1})) == {"firstName": "Ada"}

    def test_custom_setting_generated_rules_leave_alone_applies(self) -> None:
        assert Person.model_validate({"firstName": " Ada "}).first_name == "Ada"

    def test_reject_property_rejects_null(self) -> None:
        with pytest.raises(ValidationError):
            Person.model_validate({"firstName": "Ada", "middleName": None})

    def test_drop_property_reads_null_as_unset(self) -> None:
        assert wire(Person.model_validate({"firstName": "Ada", "nickname": None})) == {"firstName": "Ada"}

    def test_unset_optional_properties_not_sent(self) -> None:
        assert wire(Person(first_name="Ada")) == {"firstName": "Ada"}

    def test_serialization_schema_excludes_null(self) -> None:
        properties = Person.model_json_schema(mode="serialization")["properties"]
        assert properties["middleName"] == {"title": "Middlename", "type": "string"}
        assert properties["nickname"] == {"title": "Nickname", "type": "string"}
