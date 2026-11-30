"""Models (`kinds/model.ts`): attribute names, templates and the extensible mixin."""

from __future__ import annotations

import pytest
from pydantic import ValidationError

from custom_mixin import CustomFieldsMixin
from specs.extensible_mixin.v1_0_0 import Opp, OppDetails, Plain
from specs.references.v1_0_0 import Circle, Pages, PageT
from tests.feature_cases import wire
from widgets.v3_0_0 import CustomField


class TestAttributeNames:
    def test_snake_case_attribute_names_accepted_on_input(self) -> None:
        field = CustomField(name="x", field_type="string", value=1)  # pyright: ignore[reportArgumentType]
        assert field.model_dump(by_alias=True, exclude_unset=True) == {"name": "x", "fieldType": "string", "value": 1}


class TestTemplates:
    def test_generic_template_instance_validates_items(self) -> None:
        pages = Pages.model_validate({"circles": {"items": [{"kind": "circle", "r": 1}], "total": 1}})
        assert isinstance(pages.circles.items[0], Circle)
        with pytest.raises(ValidationError):
            PageT[Circle].model_validate({"items": [{"kind": "square"}], "total": 1})


class TestExtensibleMixin:
    """With `extensible-mixin`, every model marked @SdkGen.extensible gets the mixin, and keeps the generated rules (D24)."""

    def test_extensible_model_has_mixin_method(self) -> None:
        opp = Opp.model_validate({"title": "x", "customFields": {"b": {"value": 1}, "a": {"value": 2}}})
        assert opp.custom_field_names() == ["a", "b"]

    def test_subclass_inherits_mixin(self) -> None:
        assert issubclass(OppDetails, CustomFieldsMixin)
        assert OppDetails(title="x").custom_field_names() == []

    def test_other_models_lack_mixin(self) -> None:
        assert not issubclass(Plain, CustomFieldsMixin)
        assert not hasattr(Plain(), "custom_field_names")

    def test_camel_case_aliases_apply(self) -> None:
        opp = Opp.model_validate({"title": "x", "customFields": {"a": {"value": 1}}})
        assert wire(opp) == {"title": "x", "customFields": {"a": {"value": 1}}}

    def test_generated_alias_setting_wins_over_mixin(self) -> None:
        # CustomFieldsMixin sets serialize_by_alias=False; the generated True wins.
        assert Opp(title="x", custom_fields={"a": {"value": 1}}).model_dump() == {"title": "x", "customFields": {"a": {"value": 1}}}  # pyright: ignore[reportArgumentType]

    def test_generated_extra_setting_wins_over_mixin(self) -> None:
        # CustomFieldsMixin sets extra="forbid"; the generated "ignore" wins.
        assert wire(Opp.model_validate({"title": "x", "other": 1})) == {"title": "x"}

    def test_reject_property_rejects_null(self) -> None:
        with pytest.raises(ValidationError):
            Opp.model_validate({"title": "x", "summary": None})
