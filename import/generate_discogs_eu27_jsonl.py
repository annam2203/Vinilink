"""Write the selected Discogs EU-27 vinyl/flexi-disc records as compact JSONL."""

from __future__ import annotations

import argparse
import json
from collections import Counter
from pathlib import Path

from lxml import etree

from profile_discogs_europe_vinyl import SNAPSHOT, projected_document, text


def is_selected_release(release: etree._Element, country: str | None, included: set[str]) -> bool:
    if not country or country.casefold() not in included:
        return False
    formats = (item.get("name", "").casefold() for item in release.findall("./formats/format"))
    return any("vinyl" in value or "flexi-disc" in value for value in formats)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("archive", type=Path)
    parser.add_argument(
        "--policy", type=Path,
        default=Path(__file__).with_name("config") / "discogs_eu27_country_policy.json",
    )
    parser.add_argument("--profile", type=Path, default=Path("processed/discogs_eu27_vinyl_profile_20261101.json"))
    parser.add_argument("--output", type=Path, default=Path("processed/eu27/discogs_releases_20261101.jsonl"))
    parser.add_argument("--progress-records", type=int, default=250_000)
    args = parser.parse_args()

    policy = json.loads(args.policy.read_text(encoding="utf-8"))
    included = {value.strip().casefold() for value in policy["included_country_values"]}
    expected = json.loads(args.profile.read_text(encoding="utf-8"))
    args.output.parent.mkdir(parents=True, exist_ok=True)

    scanned = selected = tracks = written_bytes = 0
    countries: Counter[str] = Counter()
    with args.output.open("w", encoding="utf-8", newline="\n") as target:
        import gzip

        with gzip.open(args.archive, "rb") as source:
            context = etree.iterparse(source, events=("end",), tag="release", huge_tree=True)
            for _, release in context:
                scanned += 1
                country = text(release, "country")
                if is_selected_release(release, country, included):
                    doc = projected_document(release, country)
                    if not doc["release"]["discogs_release_id"]:
                        raise ValueError(f"Release without Discogs ID at scanned record {scanned}")
                    line = json.dumps(doc, ensure_ascii=False, separators=(",", ":")) + "\n"
                    target.write(line)
                    written_bytes += len(line.encode("utf-8"))
                    selected += 1
                    tracks += len(doc["tracks"])
                    countries[country] += 1

                release.clear()
                parent = release.getparent()
                if parent is not None:
                    while release.getprevious() is not None:
                        del parent[0]
                if scanned % max(1, args.progress_records) == 0:
                    print(f"Discogs: scansionati {scanned:,}; scritti {selected:,}; {written_bytes:,} byte", flush=True)

    actual_size = args.output.stat().st_size
    if actual_size != written_bytes:
        raise RuntimeError(f"Output byte count mismatch: tracked={written_bytes}, file={actual_size}")
    if scanned != expected["records_scanned"]:
        raise RuntimeError(f"Scan count differs from profile: {scanned} != {expected['records_scanned']}")
    if selected != expected["eu27_vinyl_or_flexidisc_release_records"]:
        raise RuntimeError(f"Selected count differs from profile: {selected} != {expected['eu27_vinyl_or_flexidisc_release_records']}")
    if tracks != expected["eu27_vinyl_or_flexidisc_tracks"]:
        raise RuntimeError(f"Track count differs from profile: {tracks} != {expected['eu27_vinyl_or_flexidisc_tracks']}")
    if actual_size != expected["projected_jsonl_bytes_eu27"]:
        raise RuntimeError(f"Byte size differs from profile: {actual_size} != {expected['projected_jsonl_bytes_eu27']}")

    summary = {
        "source": "Discogs", "snapshot": SNAPSHOT, "input_archive": str(args.archive),
        "output_jsonl": str(args.output), "records_scanned": scanned,
        "selected_releases": selected, "selected_tracks": tracks,
        "jsonl_bytes": actual_size, "release_counts_by_country": dict(countries),
        "matches_full_profile": True, "country_policy": str(args.policy),
        "format_rule": "format name contains Vinyl or Flexi-disc",
    }
    summary_path = args.output.with_suffix(".summary.json")
    summary_path.write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(summary, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
