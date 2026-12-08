"""Measure a Europe-and-vinyl projection from MusicBrainz releases in streaming mode."""

from __future__ import annotations

import argparse
import json
import re
import tarfile
from collections import Counter
from pathlib import Path


DISCOGS_RELEASE_URL = re.compile(r"(?:www\.)?discogs\.com/release/(\d+)", re.I)


def is_vinyl_format(value: str) -> bool:
    normalized = value.casefold()
    return "vinyl" in normalized or "flexi-disc" in normalized


def projected_document(record: dict, artist_links: dict[str, set[str]], snapshot: str) -> dict:
    credits = []
    for credit in record.get("artist-credit") or []:
        if not isinstance(credit, dict):
            continue
        artist = credit.get("artist") or {}
        artist_id = artist.get("id")
        credits.append(
            {
                "musicbrainz_artist_id": artist_id,
                "name": credit.get("name") or artist.get("name"),
                "join_phrase": credit.get("joinphrase"),
                "discogs_artist_ids": sorted(artist_links.get(artist_id, set()), key=int),
            }
        )

    media = []
    for medium in record.get("media") or []:
        tracks = []
        for track in medium.get("tracks") or []:
            recording = track.get("recording") or {}
            tracks.append(
                {
                    "position": track.get("position"),
                    "number": track.get("number"),
                    "title": track.get("title"),
                    "length_ms": track.get("length"),
                    "recording": {
                        "musicbrainz_recording_id": recording.get("id"),
                        "title": recording.get("title"),
                    },
                }
            )
        media.append(
            {
                "position": medium.get("position"),
                "format": medium.get("format"),
                "title": medium.get("title"),
                "track_count": medium.get("track-count"),
                "tracks": tracks,
            }
        )

    release_group = record.get("release-group") or {}
    labels = []
    for item in record.get("label-info") or []:
        label = item.get("label") or {}
        labels.append(
            {
                "musicbrainz_label_id": label.get("id"),
                "name": label.get("name"),
                "catalog_number": item.get("catalog-number"),
            }
        )

    release_events = []
    for event in record.get("release-events") or []:
        area = event.get("area") or {}
        release_events.append(
            {
                "date": event.get("date"),
                "area_id": area.get("id"),
                "area_name": area.get("name"),
                "country_codes": area.get("iso-3166-1-codes", []),
            }
        )

    discogs_release_ids = set()
    for relation in record.get("relations") or []:
        url = relation.get("url") or {}
        resource = url.get("resource") or ""
        match = DISCOGS_RELEASE_URL.search(resource)
        if match:
            discogs_release_ids.add(match.group(1))

    return {
        "_id": f"musicbrainz:release:{record.get('id')}",
        "domain": "music_edition",
        "source": {"name": "MusicBrainz", "snapshot": snapshot, "license": "CC0"},
        "release": {
            "musicbrainz_release_id": record.get("id"),
            "title": record.get("title"),
            "country": record.get("country"),
            "date": record.get("date"),
            "status": record.get("status"),
            "release_events": release_events,
            "release_group": {
                "musicbrainz_id": release_group.get("id"),
                "title": release_group.get("title"),
                "primary_type": release_group.get("primary-type"),
            },
            "discogs_release_ids": sorted(discogs_release_ids, key=int),
        },
        "artists": credits,
        "labels": labels,
        "media": media,
        "filter_scope": {
            "country_policy": "EU-27 exact release-country codes",
            "required_format": "format description contains 'vinyl' or 'flexi-disc'; Shellac excluded",
        },
    }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("archive", type=Path)
    parser.add_argument("artist_link_map", type=Path)
    parser.add_argument(
        "--policy", type=Path,
        default=Path(__file__).with_name("config") / "musicbrainz_eu27_country_policy.json",
    )
    parser.add_argument("--snapshot", default="20261031-001001")
    parser.add_argument("--output", type=Path, default=Path("processed/musicbrainz_eu27_vinyl_profile_20261031.json"))
    parser.add_argument("--progress-gib", type=float, default=1.0)
    parser.add_argument("--limit", type=int, default=0, help="Limit records for a structural pilot; zero scans the full member.")
    args = parser.parse_args()

    policy = json.loads(args.policy.read_text(encoding="utf-8"))
    included = set(policy["included_country_codes"]) | set(policy.get("included_historical_country_codes", []))
    review = set(policy.get("review_country_codes", []))
    link_result = json.loads(args.artist_link_map.read_text(encoding="utf-8"))
    link_data = link_result.get("links", {})
    if isinstance(link_data, dict):
        # Compact map: MusicBrainz artist ID -> list of Discogs artist IDs.
        artist_links = {mbid: set(ids) for mbid, ids in link_data.items()}
    else:
        # Backward-compatible support for the detailed artist-link report.
        artist_links = {
            item["musicbrainz_artist_id"]: set(item.get("discogs_artist_ids", []))
            for item in link_data
        }

    countries: Counter[str] = Counter()
    formats: Counter[str] = Counter()
    european_vinyl_countries: Counter[str] = Counter()
    reviewed_vinyl_countries: Counter[str] = Counter()
    records = missing_country = vinyl_records = 0
    europe_vinyl_records = europe_vinyl_with_artist_link = 0
    europe_vinyl_with_release_link = europe_vinyl_with_any_link = 0
    projected_bytes_all = projected_bytes_artist_linked = 0
    projected_bytes_release_linked = projected_bytes_any_linked = 0
    tracks_all = 0
    uncompressed_bytes = 0
    progress_step = max(1, int(args.progress_gib * (1024**3)))
    next_progress = progress_step

    with tarfile.open(args.archive, mode="r|xz") as archive:
        member = next((item for item in archive if item.name == "mbdump/release"), None)
        if member is None:
            raise RuntimeError("Archive does not contain mbdump/release")
        source = archive.extractfile(member)
        if source is None:
            raise RuntimeError("Could not read mbdump/release")

        for raw_line in source:
            uncompressed_bytes += len(raw_line)
            if not raw_line.strip():
                continue
            record = json.loads(raw_line)
            records += 1
            country = record.get("country") or "(missing)"
            countries[country] += 1
            if country == "(missing)":
                missing_country += 1

            media = record.get("media") or []
            release_formats = [item.get("format") or "(missing)" for item in media]
            formats.update(release_formats)
            is_vinyl = any(is_vinyl_format(value) for value in release_formats)
            if is_vinyl:
                vinyl_records += 1
            if is_vinyl and country in review:
                reviewed_vinyl_countries[country] += 1

            if is_vinyl and country in included:
                europe_vinyl_records += 1
                european_vinyl_countries[country] += 1
                tracks_all += sum(len(item.get("tracks") or []) for item in media)
                document = projected_document(record, artist_links, args.snapshot)
                encoded_size = len(json.dumps(document, ensure_ascii=False, separators=(",", ":")).encode("utf-8")) + 1
                projected_bytes_all += encoded_size
                artist_ids = {
                    (credit.get("artist") or {}).get("id")
                    for credit in record.get("artist-credit") or []
                    if isinstance(credit, dict)
                }
                linked_by_artist = any(artist_id in artist_links for artist_id in artist_ids)
                has_discogs_release_link = bool(document["release"]["discogs_release_ids"])
                if linked_by_artist:
                    europe_vinyl_with_artist_link += 1
                    projected_bytes_artist_linked += encoded_size
                if has_discogs_release_link:
                    europe_vinyl_with_release_link += 1
                    projected_bytes_release_linked += encoded_size
                if linked_by_artist or has_discogs_release_link:
                    europe_vinyl_with_any_link += 1
                    projected_bytes_any_linked += encoded_size

            if records % 500_000 == 0:
                print(
                    f"Scanned {records:,} releases; {uncompressed_bytes:,} / {member.size:,} bytes; "
                    f"Selected scope {europe_vinyl_records:,}",
                    flush=True,
                )
            if uncompressed_bytes >= next_progress:
                print(
                    f"Decompressed {uncompressed_bytes:,} / {member.size:,} bytes; "
                    f"{records:,} releases; selected scope {europe_vinyl_records:,}",
                    flush=True,
                )
                next_progress = ((uncompressed_bytes // progress_step) + 1) * progress_step
            if args.limit and records >= args.limit:
                break

    result = {
        "snapshot": args.snapshot,
        "input_archive": str(args.archive),
        "input_member": "mbdump/release",
        "member_uncompressed_bytes": uncompressed_bytes if args.limit else member.size,
        "records_scanned": records,
        "structural_pilot_only": bool(args.limit),
        "country_policy_file": str(args.policy),
        "artist_link_map": str(args.artist_link_map),
        "missing_country_records": missing_country,
        "release_formats": dict(formats),
        "vinyl_records_any_country": vinyl_records,
        "selected_scope_release_records": europe_vinyl_records,
        "selected_scope_tracks": tracks_all,
        "selected_scope_country_counts": dict(european_vinyl_countries),
        "vinyl_records_in_review_countries": dict(reviewed_vinyl_countries),
        "unclassified_country_codes_seen": sorted(set(countries) - included - review - {"(missing)"}),
        "projected_jsonl_bytes_selected_scope": projected_bytes_all,
        "selected_scope_with_direct_discogs_artist_link": europe_vinyl_with_artist_link,
        "projected_jsonl_bytes_with_direct_artist_link": projected_bytes_artist_linked,
        "selected_scope_with_direct_discogs_release_link": europe_vinyl_with_release_link,
        "projected_jsonl_bytes_with_direct_release_link": projected_bytes_release_linked,
        "selected_scope_with_any_direct_discogs_link": europe_vinyl_with_any_link,
        "projected_jsonl_bytes_with_any_direct_link": projected_bytes_any_linked,
        "country_counts_all_records": dict(countries),
        "note": "Profile only; no uncompressed copy of the tar member was created. Scope uses the country codes in the supplied policy and formats containing 'vinyl' or 'flexi-disc'; Shellac is excluded. Projected bytes use the documented compact JSON projection.",
    }
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({key: value for key, value in result.items() if key != "country_counts_all_records"}, ensure_ascii=False, indent=2))
    print(f"Saved profile: {args.output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
