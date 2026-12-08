"""Count JSONL bytes, newline records, and NUL bytes without loading the file."""

from __future__ import annotations

import argparse
import json
from pathlib import Path


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("path", type=Path)
    args = parser.parse_args()
    lines = nul_bytes = size = 0
    with args.path.open("rb") as source:
        while chunk := source.read(8 * 1024 * 1024):
            lines += chunk.count(b"\n")
            nul_bytes += chunk.count(b"\x00")
            size += len(chunk)
    print(json.dumps({"path": str(args.path), "newline_records": lines, "nul_bytes": nul_bytes, "bytes": size}))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
