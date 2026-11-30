"""A custom `base-class` for the D21 feature test: one method, and settings that the
generated rules must win over (`extra`, `serialize_by_alias`) or leave alone
(`str_strip_whitespace`, which the generated rules don't set)."""

from __future__ import annotations

from pydantic import BaseModel, ConfigDict


class CustomBase(BaseModel):
    model_config = ConfigDict(extra="forbid", serialize_by_alias=False, str_strip_whitespace=True)

    def hello(self) -> str:
        return f"hello from {type(self).__name__}"
