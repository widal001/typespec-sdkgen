"""Enums (`kinds/enum.ts`)."""

from __future__ import annotations

from specs.references.v1_0_0 import Level


class TestNumericEnum:
    def test_numeric_enum_accepts_member_values(self) -> None:
        assert Level(2) is Level.HIGH
