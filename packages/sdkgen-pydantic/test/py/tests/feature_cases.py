"""Shared helpers for the feature tests: dumping as FastAPI does, and a property's JSON Schema."""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel

from specs.null_styles._base import GeneratedBaseModel


def wire(model: BaseModel) -> dict[str, Any]:
    """The model dumped the way FastAPI does, without leaving out unset properties."""
    return model.model_dump(mode="json", by_alias=True, exclude_unset=False)


def property_schema(model: type[GeneratedBaseModel], mode: Literal["validation", "serialization"]) -> dict[str, Any]:
    return model.model_json_schema(mode=mode)["properties"]["a"]
