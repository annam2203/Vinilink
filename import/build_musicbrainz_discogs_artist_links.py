"""Stream the MusicBrainz artist dump and save direct Discogs artist links."""

from __future__ import annotations

import argparse
import json
import re
import tarfile
from collections import defaultdict
from pathlib import Path


DISCOGS_ARTIST_URL = re.compile(r"(?:www\.)?discogs\.com/artist/(\d+)", re.I)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("archive", type=Path)
    parser.add_argument("--snapshot", default="20261031-001001")
    parser.add_argument(
        "--output",
        type=Path,
        default=Path("processed/musicbrainz_discogs_artist_links_20261031.json"),
    )
    parser.add_argument("--chunk-mb", type=int, default=8)
    parser.add_argument("--progress-mb", type=int, default=256)
    args = parser.parse_args()

    chunk_size = args.chunk_mb * 1024 * 1024
    progress_interval = args.progress_mb * 1024 * 1024
    artists_scanned = 0
    linked_artists: dict[str, dict[str, object]] = {}
    mb_to_discogs: dict[str, set[str]] = defaultdict(set)
    bytes_read = 0
    next_progress = progress_interval

    with tarfile.open(args.archive, mode="r|xz") as archive:
        member = next((item for item in archive if item.name == "mbdump/artist"), None)
        if member is None:
            raise RuntimeError("Archive does not contain mbdump/artist")
        source = archive.extractfile(member)
        if source is None:
            raise RuntimeError("Could not read mbdump/artist")

        carry = b""
        while chunk := source.read(chunk_size):
            bytes_read += len(chunk)
            lines = (carry + chunk).split(b"\n")
            carry = lines.pop()
            for raw_line in lines:
                artists_scanned += 1
                if b"discogs.com/artist/" not in raw_line.lower():
                    continue
                artist = json.loads(raw_line)
                found_ids: set[str] = set()
                found_urls: set[str] = set()
                for relation in artist.get("relations") or []:
                    if relation.get("type") != "discogs":
                        continue
                    url = relation.get("url") or {}
                    resource = url.get("resource") or ""
                    match = DISCOGS_ARTIST_URL.search(resource)
                    if match:
                        found_ids.add(match.group(1))
                        found_urls.add(resource)
                if found_ids:
                    mbid = artist.get("id")
                    if not mbid:
                        continue
                    for discogs_id in found_ids:
                        mb_to_discogs[mbid].add(discogs_id)
                    linked_artists[mbid] = {
                        "musicbrainz_artist_id": mbid,
                        "name": artist.get("name"),
                        "type": artist.get("type"),
                        "country": artist.get("country"),
                        "discogs_artist_ids": sorted(found_ids, key=int),
                        "discogs_urls": sorted(found_urls),
                    }

            if bytes_read >= next_progress:
                print(
                    f"Scanned {bytes_read:,} / {member.size:,} uncompressed bytes; "
                    f"{artists_scanned:,} artist records; "
                    f"{len(linked_artists):,} linked artists so far",
                    flush=True,
                )
                next_progress = ((bytes_read // progress_interval) + 1) * progress_interval

        if carry.strip():
            artists_scanned += 1
            if b"discogs.com/artist/" in carry.lower():
                artist = json.loads(carry)
                mbid = artist.get("id")
                if mbid:
                    for relation in artist.get("relations") or []:
                        url = relation.get("url") or {}
                        resource = url.get("resource") or ""
                        match = DISCOGS_ARTIST_URL.search(resource)
                        if relation.get("type") == "discogs" and match:
                            discogs_id = match.group(1)
                            mb_to_discogs[mbid].add(discogs_id)
                            linked_artists[mbid] = {
                                "musicbrainz_artist_id": mbid,
                                "name": artist.get("name"),
                                "type": artist.get("type"),
                                "country": artist.get("country"),
                                "discogs_artist_ids": sorted(mb_to_discogs[mbid], key=int),
                                "discogs_urls": [resource],
                            }

    result = {
        "snapshot": args.snapshot,
        "input_archive": str(args.archive),
        "input_member": "mbdump/artist",
        "uncompressed_member_bytes": bytes_read,
        "artist_records_scanned": artists_scanned,
        "musicbrainz_artists_with_direct_discogs_artist_url": len(linked_artists),
        "distinct_discogs_artist_ids_linked": len(
            {discogs_id for values in mb_to_discogs.values() for discogs_id in values}
        ),
        "direct_artist_pairs": sum(len(values) for values in mb_to_discogs.values()),
        "links": [linked_artists[mbid] for mbid in sorted(linked_artists)],
    }
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({key: value for key, value in result.items() if key != "links"}, indent=2))
    print(f"Saved direct-link map: {args.output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
