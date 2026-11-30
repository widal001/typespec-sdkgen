"""The `generated` fixture the shared conformance suite (`__tests__/conformance/py`) runs on."""

from __future__ import annotations

from pathlib import Path

import pytest
from conformance.py import Generated, load_expected

from widgets import registry

EXPECTED = Path(__file__).resolve().parents[5] / "__tests__" / "widgets" / "expected.json"


@pytest.fixture(scope="session")
def generated() -> Generated:
    return Generated(registry, load_expected(EXPECTED))
