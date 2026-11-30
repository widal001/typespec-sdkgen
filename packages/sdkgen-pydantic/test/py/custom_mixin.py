"""An `extensible-mixin` for the D24 feature test: one method, and settings that the
generated rules must win over (`extra`, `serialize_by_alias`)."""

from __future__ import annotations

from pydantic import BaseModel, ConfigDict


class CustomFieldsMixin(BaseModel):
    model_config = ConfigDict(extra="forbid", serialize_by_alias=False)

    def custom_field_names(self) -> list[str]:
        custom_fields: object = getattr(self, "custom_fields", None)
        return sorted(custom_fields) if isinstance(custom_fields, dict) else []  # pyright: ignore[reportUnknownArgumentType]
