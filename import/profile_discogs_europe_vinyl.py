"""Measure a Europe-and-vinyl projection from a Discogs XML gzip dump."""

from __future__ import annotations

import argparse
import gzip
import json
from collections import Counter
from pathlib import Path

from lxml import etree


SNAPSHOT = "20261101"


def text(parent: etree._Element, path: str) -> str | None:
    node = parent.find(path)
    return node.text.strip() if node is not None and node.text else None


def artist_credit(artist: etree._Element) -> dict[str, str | None]:
    return {
        "discogs_artist_id": artist.get("id") or text(artist, "id"),
        "name": text(artist, "name"),
        "name_variation": text(artist, "anv"),
        "join_phrase": text(artist, "join"),
        "role": text(artist, "role"),
        "tracks": text(artist, "tracks"),
    }


def projected_identifier(item: etree._Element) -> dict[str, str | None]:
    def read_value(name: str) -> str | None:
        attribute = item.get(name)
        return (text(item, name) if attribute is None else attribute) or None

    return {
        "type": item.get("type"),
        "value": read_value("value"),
        "description": read_value("description"),
    }


def projected_document(release: etree._Element, country: str) -> dict:
    formats = []
    for item in release.findall("./formats/format"):
        formats.append(
            {
                "quantity": item.get("qty"),
                "name": item.get("name"),
                "descriptions": [
                    description.text.strip()
                    for description in item.findall("./descriptions/description")
                    if description.text
                ],
            }
        )

    artists = [artist_credit(item) for item in release.findall("./artists/artist")]
    extra_artists = [artist_credit(item) for item in release.findall("./extraartists/artist")]
    labels = [
        {
            "discogs_label_id": item.get("id"),
            "name": item.get("name"),
            "catalog_number": item.get("catno"),
        }
        for item in release.findall("./labels/label")
    ]

    tracks = []
    for track in release.findall("./tracklist/track"):
        tracks.append(
            {
                "position": text(track, "position"),
                "title": text(track, "title"),
                "duration": text(track, "duration"),
                "type": track.get("type"),
                "artists": [artist_credit(item) for item in track.findall("./artists/artist")],
            }
        )

    identifiers = [projected_identifier(item) for item in release.findall("./identifiers/identifier")]

    return {
        "_id": f"discogs:release:{release.get('id')}",
        "domain": "music_edition",
        "source": {"name": "Discogs", "snapshot": SNAPSHOT},
        "release": {
            "discogs_release_id": release.get("id"),
            "title": text(release, "title"),
            "country": country,
            "released": text(release, "released"),
            "master_id": text(release, "master_id"),
            "data_quality": text(release, "data_quality"),
            "formats": formats,
            "identifiers": identifiers,
            "genres": [item.text.strip() for item in release.findall("./genres/genre") if item.text],
            "styles": [item.text.strip() for item in release.findall("./styles/style") if item.text],
        },
        "artists": artists,
        "extra_artists": extra_artists,
        "labels": labels,
        "tracks": tracks,
        "filter_scope": {
            "country_policy": "EU-27 exact release-country values",
            "required_format": "Vinyl or Flexi-disc",
        },
    }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("archive", type=Path)
    parser.add_argument(
        "--policy", type=Path, default=Path(__file__).with_name("config") / "discogs_eu27_country_policy.json"
    )
    parser.add_argument(
        "--output", type=Path, default=Path("processed/discogs_eu27_vinyl_profile_20261101.json")
    )
    parser.add_argument("--progress-records", type=int, default=250_000)
    parser.add_argument("--limit", type=int, default=0, help="Limit records for a profile pilot; zero scans the whole dump.")
    args = parser.parse_args()

    policy = json.loads(args.policy.read_text(encoding="utf-8"))
    included = {value.strip().casefold() for value in policy["included_country_values"]}
    review = {value.strip().casefold() for value in policy.get("excluded_or_review_values_seen", [])}

    countries: Counter[str] = Counter()
    formats: Counter[str] = Counter()
    included_vinyl_countries: Counter[str] = Counter()
    review_vinyl_countries: Counter[str] = Counter()
    excluded_vinyl_countries: Counter[str] = Counter()
    unknown_vinyl_countries: Counter[str] = Counter()
    records = missing_country = vinyl_records = included_vinyl_records = 0
    tracks_included = projected_bytes = 0
    artist_id_records = label_id_records = 0
    decompressed_bytes_at_last_report = 0
    progress_step = max(1, args.progress_records)

    with gzip.open(args.archive, "rb") as source:
        context = etree.iterparse(source, events=("end",), tag="release", huge_tree=True)
        for _, release in context:
            records += 1
            country = text(release, "country") or "(missing)"
            countries[country] += 1
            if country == "(missing)":
                missing_country += 1

            release_formats = [item.get("name") or "(missing)" for item in release.findall("./formats/format")]
            formats.update(release_formats)
            has_vinyl = any(
                "vinyl" in value.casefold() or "flexi-disc" in value.casefold()
                for value in release_formats
            )
            if has_vinyl:
                vinyl_records += 1
                key = country.casefold()
                if key in included:
                    included_vinyl_records += 1
                    included_vinyl_countries[country] += 1
                    doc = projected_document(release, country)
                    projected_bytes += len(
                        json.dumps(doc, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
                    ) + 1
                    tracks_included += len(doc["tracks"])
                    if any(item["discogs_artist_id"] for item in doc["artists"]):
                        artist_id_records += 1
                    if doc["labels"]:
                        label_id_records += 1
                elif key in review:
                    review_vinyl_countries[country] += 1
                else:
                    excluded_vinyl_countries[country] += 1
                    if country != "(missing)":
                        unknown_vinyl_countries[country] += 1

            release.clear()
            parent = release.getparent()
            if parent is not None:
                while release.getprevious() is not None:
                    del parent[0]

            if records % progress_step == 0:
                decompressed_bytes_at_last_report = source.tell()
                print(
                    f"Scanned {records:,} releases; {decompressed_bytes_at_last_report:,} decompressed bytes; "
                    f"EU-27 Vinyl/Flexi-disc {included_vinyl_records:,}",
                    flush=True,
                )
            if args.limit and records >= args.limit:
                break

    unknown_values = sorted(unknown_vinyl_countries)
    result = {
        "snapshot": SNAPSHOT,
        "input_archive": str(args.archive),
        "input_file_bytes": args.archive.stat().st_size,
        "records_scanned": records,
        "structural_pilot_only": bool(args.limit),
        "member_decompressed_bytes_at_last_report": decompressed_bytes_at_last_report,
        "country_policy_file": str(args.policy),
        "country_policy_status": policy.get("status"),
        "missing_country_records": missing_country,
        "release_format_occurrences": dict(formats),
        "vinyl_or_flexidisc_records_any_country": vinyl_records,
        "eu27_vinyl_or_flexidisc_release_records": included_vinyl_records,
        "eu27_vinyl_or_flexidisc_tracks": tracks_included,
        "eu27_release_country_counts": dict(included_vinyl_countries),
        "eu27_records_with_artist_ids": artist_id_records,
        "eu27_records_with_labels": label_id_records,
        "projected_jsonl_bytes_eu27": projected_bytes,
        "projected_jsonl_mib_eu27": round(projected_bytes / (1024**2), 2),
        "vinyl_records_in_review_country_values": dict(review_vinyl_countries),
        "vinyl_records_in_excluded_country_values": dict(excluded_vinyl_countries),
        "unclassified_vinyl_country_values": unknown_values,
        "all_country_values_seen": dict(countries),
        "note": "Profile only; no filtered release documents were written. XML was parsed incrementally from gzip. Formats include names containing Vinyl or Flexi-disc; compact JSON bytes include one newline per projected release. Country policy is the EU-27 draft.",
    }
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({key: value for key, value in result.items() if key != "all_country_values_seen"}, ensure_ascii=False, indent=2))
    print(f"Saved profile: {args.output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
