"""Shared configuration loader for Python puzzle asset generators."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parent.parent


def load_host_config() -> tuple[dict[str, Any], Path]:
    """Load host.config.json if present, otherwise fall back to host.config.example.json."""
    local_cfg = ROOT_DIR / "host.config.json"
    example_cfg = ROOT_DIR / "host.config.example.json"
    path = local_cfg if local_cfg.exists() else example_cfg
    with path.open("r", encoding="utf-8") as fh:
        return json.load(fh), path
