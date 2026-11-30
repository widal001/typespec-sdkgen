"""Named unions (`kinds/union.ts`)."""

from __future__ import annotations


import pytest
from pydantic import TypeAdapter, ValidationError

from specs.references.v1_0_0 import AnyShape, Circle


class TestDiscriminatedUnion:
    def test_discriminator_picks_variant(self) -> None:
        adapter: TypeAdapter[AnyShape] = TypeAdapter(AnyShape)
        assert isinstance(adapter.validate_python({"kind": "circle", "r": 1}), Circle)
        with pytest.raises(ValidationError):
            adapter.validate_python({"kind": "circle", "side": 1})
