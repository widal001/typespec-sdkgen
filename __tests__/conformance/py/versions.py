"""Versions: one module and one route table per spec version, oldest first."""

from __future__ import annotations

import re
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from . import Generated


class TestVersions:
    def test_versions_list_spec_versions_oldest_first(self, generated: Generated) -> None:
        assert list(generated.registry.VERSIONS) == list(generated.expected.versions)

    def test_latest_version_names_newest_version(self, generated: Generated) -> None:
        assert generated.registry.LATEST_VERSION == generated.expected.versions[-1]

    def test_contract_version_is_semver(self, generated: Generated) -> None:
        assert re.fullmatch(r"\d+\.\d+\.\d+", generated.registry.CONTRACT_VERSION)

    def test_each_version_has_one_schema_module_and_route_table(self, generated: Generated) -> None:
        assert list(generated.registry.SCHEMAS) == list(generated.expected.versions)
        assert list(generated.registry.ROUTES) == list(generated.expected.versions)

    def test_each_module_carries_its_own_version(self, generated: Generated) -> None:
        for version in generated.expected.versions:
            assert generated.module(version).VERSION == version
