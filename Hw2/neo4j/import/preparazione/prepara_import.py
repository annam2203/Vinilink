import csv
import gzip
import json
from pathlib import Path
from tempfile import TemporaryDirectory


NODES = {
    "releases": ("Release", {
        "_id": "id:ID(Release)", "source": "source", "title": "title",
        "country_code": "country_code", "date_parts.year": "year:int",
    }),
    "artists": ("Artist", {
        "_id": "id:ID(Artist)", "source": "source", "name": "name",
        "source_artist_id": "source_artist_id",
    }),
    "labels": ("Label", {
        "_id": "id:ID(Label)", "source": "source", "name": "name",
        "source_label_id": "source_label_id",
    }),
}

RELATIONSHIPS = {
    "release_artists": ("Release", "Artist", {
        "_id": "id", "release_id": ":START_ID(Release)", "artist_id": ":END_ID(Artist)",
        "source": "source", "credit_type": "credit_type", "name_at_credit": "name_at_credit",
        "role": "role", "tracks": "tracks", "name_variation": "name_variation",
        "join_phrase": "join_phrase",
    }),
    "release_labels": ("Release", "Label", {
        "_id": "id", "release_id": ":START_ID(Release)", "label_id": ":END_ID(Label)",
        "source": "source", "label_name_at_release": "label_name_at_release",
        "catalog_number": "catalog_number",
    }),
    "release_links": ("Release", "Release", {
        "_id": "id", "musicbrainz_release_id": ":START_ID(Release)",
        "discogs_release_id": ":END_ID(Release)", "source": "source",
        "link_source": "link_source",
    }),
    "artist_links": ("Artist", "Artist", {
        "_id": "id", "musicbrainz_artist_id": ":START_ID(Artist)",
        "discogs_artist_id": ":END_ID(Artist)", "source": "source",
        "link_source": "link_source",
    }),
}


def export_rows(path, columns):
    with path.open(encoding="utf-8-sig", newline="") as source:
        reader = csv.reader(source, strict=True)
        if next(reader, None) != list(columns):
            raise ValueError(f"{path.name}: intestazione CSV inattesa")
        for row in reader:
            if len(row) != len(columns):
                raise ValueError(f"{path.name}: colonne inattese alla riga {reader.line_num}")
            yield row


def open_output(path):
    return gzip.open(path, "wt", encoding="utf-8", newline="", compresslevel=1)


def prepare_nodes(source, target, columns):
    ids = set()
    has_multiline = False
    with open_output(target) as output:
        writer = csv.writer(output)
        writer.writerow(columns.values())
        for row in export_rows(source, columns):
            identity = row[0]
            if not identity or identity in ids:
                raise ValueError(f"{source.name}: ID vuoto o duplicato {identity!r}")
            ids.add(identity)
            has_multiline = has_multiline or any("\n" in value or "\r" in value for value in row)
            writer.writerow(row)
    if not ids:
        raise ValueError(f"{source.name}: esportazione vuota")
    return ids, has_multiline


def prepare_relationships(source, target, columns, start_ids, end_ids):
    rejected = []
    imported = 0
    has_multiline = False
    with open_output(target) as output:
        writer = csv.writer(output)
        writer.writerow(columns.values())
        for row in export_rows(source, columns):
            missing_start = row[1] not in start_ids
            missing_end = row[2] not in end_ids
            if missing_start or missing_end:
                if source.stem not in {"release_links", "artist_links"}:
                    raise ValueError(f"{source.name}: estremo assente per {row[0]}")
                rejected.append([*row, int(missing_start), int(missing_end)])
            else:
                has_multiline = has_multiline or any("\n" in value or "\r" in value for value in row)
                writer.writerow(row)
                imported += 1
    if source.stem in {"release_links", "artist_links"}:
        rejected_path = target.with_name(f"{source.stem}_senza_estremo.csv.gz")
        with open_output(rejected_path) as output:
            writer = csv.writer(output)
            writer.writerow([*columns, "inizio_assente", "fine_assente"])
            writer.writerows(rejected)
    return {
        "righe_export": imported + len(rejected),
        "relazioni_importabili": imported,
        "senza_estremo": len(rejected),
        "campi_multiriga": has_multiline,
    }


def main():
    root = Path(__file__).resolve().parent
    report = {"nodi": {}, "relazioni": {}}
    ids_by_label = {}
    with TemporaryDirectory(prefix="preparazione-", dir=root) as temporary:
        staged = Path(temporary)
        for collection, (label, columns) in NODES.items():
            source = root / "dati" / f"{collection}.csv"
            target = staged / f"{collection}.csv.gz"
            ids, has_multiline = prepare_nodes(source, target, columns)
            ids_by_label[label] = ids
            report["nodi"][label] = {"righe": len(ids), "campi_multiriga": has_multiline}
            print(f"{label}: {len(ids)} nodi", flush=True)

        for collection, (start, end, columns) in RELATIONSHIPS.items():
            source = root / "dati" / f"{collection}.csv"
            target = staged / f"{collection}.csv.gz"
            counts = prepare_relationships(
                source, target, columns, ids_by_label[start], ids_by_label[end]
            )
            report["relazioni"][collection] = counts
            print(f"{collection}: {counts}", flush=True)

        output = root / "pronti"
        output.mkdir(exist_ok=True)
        for path in staged.iterdir():
            path.replace(output / path.name)
        (output / "conteggi.json").write_text(
            json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
        )


if __name__ == "__main__":
    main()
