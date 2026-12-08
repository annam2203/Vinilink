"""Convert the detailed MusicBrainz–Discogs artist-link report to a compact map.

The input is the JSON report produced by build_musicbrainz_discogs_artist_links.py.
The large `links` array is parsed one object at a time; the compact result is
written incrementally so the conversion does not load the full report in memory.
"""
from __future__ import annotations

import argparse
import json
import re
from pathlib import Path

CHUNK_SIZE = 1024 * 1024
SNAPSHOT_RE = re.compile(r'"snapshot"\s*:\s*("(?:\\.|[^"\\])*")')
LINKS_RE = re.compile(r'"links"\s*:\s*\[')


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--input",
        type=Path,
        default=Path("processed/musicbrainz_discogs_artist_links_20261031.json"),
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=Path("processed/musicbrainz_discogs_artist_id_map_20261031.json"),
    )
    args = parser.parse_args()
    if args.input.resolve() == args.output.resolve():
        raise ValueError("Input and output paths must differ")

    args.output.parent.mkdir(parents=True, exist_ok=True)
    temporary = args.output.with_suffix(args.output.suffix + ".tmp")
    decoder = json.JSONDecoder()
    artist_count = pair_count = 0

    try:
        with args.input.open("r", encoding="utf-8") as source:
            buffer = source.read(CHUNK_SIZE)
            snapshot_match = SNAPSHOT_RE.search(buffer)
            links_match = LINKS_RE.search(buffer)
            while (snapshot_match is None or links_match is None) and len(buffer) < 8 * CHUNK_SIZE:
                more = source.read(CHUNK_SIZE)
                if not more:
                    break
                buffer += more
                snapshot_match = SNAPSHOT_RE.search(buffer)
                links_match = LINKS_RE.search(buffer)
            if snapshot_match is None or links_match is None:
                raise ValueError("Input is not the expected artist-link report")
            snapshot = json.loads(snapshot_match.group(1))
            position = links_match.end()

            with temporary.open("w", encoding="utf-8", newline="\n") as target:
                target.write("{\"snapshot\":")
                target.write(json.dumps(snapshot, ensure_ascii=False))
                target.write(",\"links\":{")
                first = True

                while True:
                    while True:
                        while position < len(buffer) and (buffer[position].isspace() or buffer[position] == ","):
                            position += 1
                        if position < len(buffer):
                            break
                        more = source.read(CHUNK_SIZE)
                        if not more:
                            raise ValueError("Unexpected end of input inside links array")
                        buffer = buffer[position:] + more
                        position = 0

                    if buffer[position] == "]":
                        position += 1
                        break

                    try:
                        item, end = decoder.raw_decode(buffer, position)
                    except json.JSONDecodeError:
                        more = source.read(CHUNK_SIZE)
                        if not more:
                            raise
                        buffer = buffer[position:] + more
                        position = 0
                        continue

                    if not isinstance(item, dict):
                        raise ValueError("Each artist-link entry must be a JSON object")
                    mbid = item.get("musicbrainz_artist_id")
                    discogs_ids = item.get("discogs_artist_ids") or []
                    if not mbid or not isinstance(discogs_ids, list):
                        raise ValueError("Artist-link entry lacks an ID or ID list")
                    if not first:
                        target.write(",")
                    target.write(json.dumps(str(mbid), ensure_ascii=False))
                    target.write(":")
                    target.write(json.dumps([str(value) for value in discogs_ids], ensure_ascii=False, separators=(",", ":")))
                    first = False
                    artist_count += 1
                    pair_count += len(discogs_ids)
                    position = end

                    if position >= CHUNK_SIZE:
                        buffer = buffer[position:]
                        position = 0

                # No trailing newline: the rebuilt compact map is byte-for-byte
                # comparable with the checked-in map for this project snapshot.
                target.write("}}")

        temporary.replace(args.output)
    except Exception:
        temporary.unlink(missing_ok=True)
        raise

    print(json.dumps({
        "snapshot": snapshot,
        "input": str(args.input),
        "output": str(args.output),
        "linked_musicbrainz_artists": artist_count,
        "direct_artist_pairs": pair_count,
    }, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
