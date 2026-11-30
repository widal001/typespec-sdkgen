"""Exports: each version module exports the names its version has, and only those."""

from __future__ import annotations

from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from . import Generated


class TestExports:
    def test_each_version_exports_its_names(self, generated: Generated) -> None:
        for version in generated.expected.versions:
            module = generated.module(version)
            for name in generated.expected.exports[version].present:
                assert name in module.__all__ and hasattr(module, name), f"{version} should export {name}"

    def test_each_version_omits_names_from_other_versions(self, generated: Generated) -> None:
        for version in generated.expected.versions:
            module = generated.module(version)
            for name in generated.expected.exports[version].absent:
                assert name not in module.__all__ and not hasattr(module, name), f"{version} should not export {name}"

    def test_each_version_omits_names_spec_does_not_generate(self, generated: Generated) -> None:
        for version in generated.expected.versions:
            module = generated.module(version)
            for name in generated.expected.not_exported:
                assert name not in module.__all__ and not hasattr(module, name), f"{version} should not export {name}"

    def test_all_names_only_defined_names(self, generated: Generated) -> None:
        for version in generated.expected.versions:
            module = generated.module(version)
            missing = [name for name in module.__all__ if not hasattr(module, name)]
            assert missing == [], f"{version}.__all__ lists undefined names"
