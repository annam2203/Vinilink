import argparse
import csv
import json
import subprocess
from collections import Counter
from contextlib import closing, ExitStack
from pathlib import Path
from tempfile import TemporaryDirectory

from prepara_import import open_output


ARRAY_SEPARATOR = "\x1f"
OUTPUTS = {
    "media": ("nodes", "Medium", "id:ID(Medium),source,position:int,format,title,track_count:int,source_details_json"),
    "tracks": ("nodes", "Track", "id:ID(Track),source,position,position_number:int,title,duration,duration_ms:long,type,artist_ids:string[],source_details_json"),
    "release_details": ("nodes", "ReleaseDetails", "id:ID(ReleaseDetails),source,genres:string[],styles:string[]"),
    "release_formats": ("nodes", "ReleaseFormat", "id:ID(ReleaseFormat),source,position:int,name,quantity,descriptions:string[],text,format_json"),
    "release_events": ("nodes", "ReleaseEvent", "id:ID(ReleaseEvent),source,position:int,date,area_id,area_name,country_codes:string[],year:int,month:int,day:int,event_json"),
    "release_identifiers": ("nodes", "Identifier", "id:ID(Identifier),source,type,value,description"),
    "release_media": ("relationships", "HAS_MEDIUM", ":START_ID(Release),:END_ID(Medium)"),
    "release_tracks": ("relationships", "HAS_TRACK", ":START_ID(Release),:END_ID(Track)"),
    "medium_tracks": ("relationships", "CONTAINS_TRACK", ":START_ID(Medium),:END_ID(Track)"),
    "track_artists": ("relationships", "HAS_TRACK_CREDIT", "id,:START_ID(Track),:END_ID(Artist),source,name_at_credit,role,tracks,join_phrase"),
    "release_has_details": ("relationships", "HAS_DETAILS", ":START_ID(Release),:END_ID(ReleaseDetails)"),
    "details_formats": ("relationships", "HAS_FORMAT", ":START_ID(ReleaseDetails),:END_ID(ReleaseFormat)"),
    "details_events": ("relationships", "HAS_RELEASE_EVENT", ":START_ID(ReleaseDetails),:END_ID(ReleaseEvent)"),
    "release_has_identifier": ("relationships", "HAS_IDENTIFIER", ":START_ID(Release),:END_ID(Identifier)"),
}


def mongo_documents(exporter, uri, collection):
    command = [
        str(exporter), "--uri", uri, "--db", "music_catalog_structured",
        "--collection", collection, "--jsonFormat", "relaxed", "--quiet",
    ]
    with subprocess.Popen(command, stdout=subprocess.PIPE, text=True, encoding="utf-8") as process:
        try:
            for index, line in enumerate(process.stdout, start=1):
                if index % 1_000_000 == 0:
                    print(f"{collection}: {index:,} documenti letti", flush=True)
                yield json.loads(line)
            if process.wait():
                raise RuntimeError(f"mongoexport non riuscito per {collection}")
        finally:
            if process.poll() is None:
                process.terminate()


def export_ids(path):
    with path.open(encoding="utf-8-sig", newline="") as source:
        return {row["_id"] for row in csv.DictReader(source)}


def as_array(values):
    values = values or []
    if not isinstance(values, list) or any(
        not isinstance(value, str) or ARRAY_SEPARATOR in value for value in values
    ):
        raise ValueError(f"Lista con valori inattesi: {values!r}")
    return ARRAY_SEPARATOR.join(values)


def as_json(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":")) if value else None


def require_key(key, keys, document):
    if key not in keys:
        raise ValueError(f"Estremo {key!r} assente per {document['_id']}")


class CsvOutputs:
    def __init__(self, directory, stack):
        self.writers = {}
        self.counts = Counter()
        self.multiline = set()
        for name, (_, _, header) in OUTPUTS.items():
            path = directory / f"{name}.csv.gz"
            writer = csv.writer(stack.enter_context(open_output(path)))
            writer.writerow(header.split(","))
            self.writers[name] = writer

    def write(self, name, *row):
        self.writers[name].writerow(row)
        self.counts[name] += 1
        if name not in self.multiline and any(
            isinstance(value, str) and ("\n" in value or "\r" in value) for value in row
        ):
            self.multiline.add(name)


def prepare_media(documents, output, releases):
    medium_releases = {}
    for doc in documents:
        identity, release = doc["_id"], doc["release_id"]
        require_key(release, releases, doc)
        medium_releases[identity] = release
        output.write("media", identity, doc["source"], doc.get("position"), doc.get("format"),
                     doc.get("title"), doc.get("track_count"), as_json(doc.get("source_details")))
        output.write("release_media", release, identity)
    return medium_releases


def prepare_track_credits(documents, output, artists):
    credited_tracks = set()
    for doc in documents:
        artist, track = doc["artist_id"], doc["track_id"]
        require_key(artist, artists, doc)
        credited_tracks.add(track)
        output.write("track_artists", doc["_id"], track, artist, doc["source"],
                     doc.get("name_at_credit"), doc.get("role"), doc.get("tracks"),
                     doc.get("join_phrase"))
    return credited_tracks


def prepare_tracks(documents, output, releases, medium_releases, credited_tracks):
    for doc in documents:
        identity, release = doc["_id"], doc["release_id"]
        require_key(release, releases, doc)
        credited_tracks.discard(identity)
        position, duration = doc.get("position"), doc.get("duration")
        output.write(
            "tracks", identity, doc["source"], position,
            position if isinstance(position, int) else None, doc.get("title"), duration,
            duration if isinstance(duration, int) else None, doc.get("type"),
            as_array(doc.get("artist_ids")), as_json(doc.get("source_details")),
        )
        output.write("release_tracks", release, identity)
        medium = doc.get("media_id")
        if medium:
            if medium_releases.get(medium) != release:
                raise ValueError(f"Supporto {medium!r} assente o incoerente per {identity}")
            output.write("medium_tracks", medium, identity)
    if credited_tracks:
        raise ValueError(f"{len(credited_tracks)} tracce con crediti assenti dall'export")


def prepare_details(documents, output, releases):
    for doc in documents:
        identity, source = doc["_id"], doc["source"]
        require_key(identity, releases, doc)
        output.write("release_details", identity, source, as_array(doc.get("genres")),
                     as_array(doc.get("styles")))
        output.write("release_has_details", identity, identity)
        for index, item in enumerate(doc.get("formats") or []):
            fmt = item["format"]
            format_id = item["_id"]
            output.write("release_formats", format_id, source, index, fmt.get("name"),
                         fmt.get("quantity"), as_array(fmt.get("descriptions")), fmt.get("text"),
                         as_json(item))
            output.write("details_formats", identity, format_id)
        for index, event in enumerate(doc.get("events") or []):
            dates = event.get("date_parts") or {}
            event_id = event["_id"]
            output.write("release_events", event_id, source, index, event.get("date"),
                         event.get("area_id"), event.get("area_name"),
                         as_array(event.get("country_codes")), dates.get("year"),
                         dates.get("month"), dates.get("day"), as_json(event))
            output.write("details_events", identity, event_id)


def prepare_identifiers(documents, output, releases):
    for doc in documents:
        identity, release = doc["_id"], doc["release_id"]
        require_key(release, releases, doc)
        output.write("release_identifiers", identity, doc["source"], doc.get("type"),
                     doc.get("value"), doc.get("description"))
        output.write("release_has_identifier", release, identity)


def main():
    parser = argparse.ArgumentParser(description="Prepara le cinque collezioni aggiuntive per Neo4j.")
    parser.add_argument("--mongoexport", type=Path, required=True)
    parser.add_argument("--uri", default="mongodb://127.0.0.1:27019/?serverSelectionTimeoutMS=5000")
    args = parser.parse_args()
    root = Path(__file__).resolve().parent
    releases = export_ids(root / "dati" / "releases.csv")
    artists = export_ids(root / "dati" / "artists.csv")
    print(f"Caricati gli ID di {len(releases):,} edizioni e {len(artists):,} artisti.", flush=True)

    with TemporaryDirectory(prefix="estensione-", dir=root) as temporary:
        staged = Path(temporary)
        with ExitStack() as stack:
            output = CsvOutputs(staged, stack)

            def read(collection):
                return stack.enter_context(
                    closing(mongo_documents(args.mongoexport, args.uri, collection))
                )

            media = prepare_media(read("media"), output, releases)
            print(f"media: {output.counts['media']:,} documenti", flush=True)
            credited_tracks = prepare_track_credits(read("track_artists"), output, artists)
            print(f"track_artists: {output.counts['track_artists']:,} documenti", flush=True)
            del artists
            prepare_tracks(read("tracks"), output, releases, media, credited_tracks)
            print(f"tracks: {output.counts['tracks']:,} documenti", flush=True)
            prepare_details(read("release_details"), output, releases)
            print(f"release_details: {output.counts['release_details']:,} documenti", flush=True)
            prepare_identifiers(read("release_identifiers"), output, releases)
            print(f"release_identifiers: {output.counts['release_identifiers']:,} documenti", flush=True)

        extension = root / "pronti"
        extension.mkdir(exist_ok=True)
        files = {
            f"{name}.csv.gz": {
                "gruppo": group, "tipo": graph_type, "righe": output.counts[name],
                "campi_multiriga": name in output.multiline,
            }
            for name, (group, graph_type, _) in OUTPUTS.items()
        }
        sources = ("media", "track_artists", "tracks", "release_details", "release_identifiers")
        if any(not output.counts[name] for name in sources):
            raise RuntimeError("Una delle cinque collezioni esportate risulta vuota.")
        for path in staged.iterdir():
            path.replace(extension / path.name)
        (extension / "collezioni_aggiuntive.json").write_text(
            json.dumps(files, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
        )


if __name__ == "__main__":
    main()
