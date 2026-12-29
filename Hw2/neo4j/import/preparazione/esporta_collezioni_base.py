import argparse
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

from prepara_import import NODES, RELATIONSHIPS


def export_base(exporter, uri, destination):
    destination.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(prefix="export-", dir=destination.parent) as temporary:
        staged = Path(temporary)
        for collection, definition in (NODES | RELATIONSHIPS).items():
            path = staged / f"{collection}.csv"
            columns = definition[-1]
            subprocess.run(
                [
                    str(exporter), "--uri", uri, "--db", "music_catalog_structured",
                    "--collection", collection, "--type", "csv",
                    "--fields", ",".join(columns), "--out", str(path),
                ],
                check=True,
            )
        for path in staged.iterdir():
            path.replace(destination / path.name)


def main():
    parser = argparse.ArgumentParser(description="Esporta le sette collezioni di base di Vinilink.")
    parser.add_argument("--mongoexport", type=Path, required=True)
    parser.add_argument("--uri", default="mongodb://127.0.0.1:27019/?serverSelectionTimeoutMS=5000")
    args = parser.parse_args()
    export_base(args.mongoexport, args.uri, Path(__file__).resolve().parent / "dati")


if __name__ == "__main__":
    main()
