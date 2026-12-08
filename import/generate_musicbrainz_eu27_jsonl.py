"""Write selected MusicBrainz EU-27 vinyl/flexi-disc releases as compact JSONL."""

from __future__ import annotations

import argparse
import json
import tarfile
from collections import Counter
from pathlib import Path

from profile_musicbrainz_europe_vinyl_releases import is_vinyl_format, projected_document


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("archive", type=Path)
    parser.add_argument("artist_link_map", type=Path)
    parser.add_argument(
        "--policy", type=Path,
        default=Path(__file__).with_name("config") / "musicbrainz_eu27_country_policy.json",
    )
    parser.add_argument("--profile", type=Path, default=Path("processed/musicbrainz_eu27_vinyl_profile_20261031.json"))
    parser.add_argument("--snapshot", default="20261031-001001")
    parser.add_argument("--output", type=Path, default=Path("processed/eu27/musicbrainz_releases_20261031.jsonl"))
    parser.add_argument("--progress-records", type=int, default=250_000)
    args = parser.parse_args()

    policy = json.loads(args.policy.read_text(encoding="utf-8"))
    included = set(policy["included_country_codes"]) | set(policy.get("included_historical_country_codes", []))
    links_data = json.loads(args.artist_link_map.read_text(encoding="utf-8")).get("links", {})
    if isinstance(links_data, dict):
        artist_links = {mbid: set(ids) for mbid, ids in links_data.items()}
    else:
        artist_links = {item["musicbrainz_artist_id"]: set(item.get("discogs_artist_ids", [])) for item in links_data}
    expected = json.loads(args.profile.read_text(encoding="utf-8"))
    args.output.parent.mkdir(parents=True, exist_ok=True)

    scanned = selected = tracks = written_bytes = 0
    countries: Counter[str] = Counter()
    with args.output.open("w", encoding="utf-8", newline="\n") as target:
        with tarfile.open(args.archive, mode="r|xz") as archive:
            member = next((item for item in archive if item.name == "mbdump/release"), None)
            if member is None:
                raise RuntimeError("Archive does not contain mbdump/release")
            source = archive.extractfile(member)
            if source is None:
                raise RuntimeError("Could not read mbdump/release")
            for raw_line in source:
                if not raw_line.strip():
                    continue
                record = json.loads(raw_line)
                scanned += 1
                country = record.get("country")
                media = record.get("media") or []
                formats = [medium.get("format") or "" for medium in media]
                if country in included and any(is_vinyl_format(value) for value in formats):
                    doc = projected_document(record, artist_links, args.snapshot)
                    if not doc["release"]["musicbrainz_release_id"]:
                        raise ValueError(f"Release without MusicBrainz ID at scanned record {scanned}")
                    line = json.dumps(doc, ensure_ascii=False, separators=(",", ":")) + "\n"
                    target.write(line)
                    written_bytes += len(line.encode("utf-8"))
                    selected += 1
                    tracks += sum(len(medium.get("tracks") or []) for medium in media)
                    countries[country] += 1
                if scanned % max(1, args.progress_records) == 0:
                    print(f"MusicBrainz: scansionati {scanned:,}; scritti {selected:,}; {written_bytes:,} byte", flush=True)

    actual_size = args.output.stat().st_size
    if actual_size != written_bytes:
        raise RuntimeError(f"Output byte count mismatch: tracked={written_bytes}, file={actual_size}")
    if scanned != expected["records_scanned"]:
        raise RuntimeError(f"Scan count differs from profile: {scanned} != {expected['records_scanned']}")
    if selected != expected["selected_scope_release_records"]:
        raise RuntimeError(f"Selected count differs from profile: {selected} != {expected['selected_scope_release_records']}")
    if tracks != expected["selected_scope_tracks"]:
        raise RuntimeError(f"Track count differs from profile: {tracks} != {expected['selected_scope_tracks']}")
    if actual_size != expected["projected_jsonl_bytes_selected_scope"]:
        raise RuntimeError(f"Byte size differs from profile: {actual_size} != {expected['projected_jsonl_bytes_selected_scope']}")

    summary = {
        "source": "MusicBrainz", "snapshot": args.snapshot, "input_archive": str(args.archive),
        "input_member": "mbdump/release", "output_jsonl": str(args.output),
        "records_scanned": scanned, "selected_releases": selected,
        "selected_tracks": tracks, "jsonl_bytes": actual_size,
        "release_counts_by_country_code": dict(countries), "matches_full_profile": True,
        "country_policy": str(args.policy), "artist_link_map": str(args.artist_link_map),
        "format_rule": "medium format contains Vinyl or Flexi-disc",
    }
    summary_path = args.output.with_suffix(".summary.json")
    summary_path.write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(summary, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
