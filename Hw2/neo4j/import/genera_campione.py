"""Genera il campione dai CSV completi in preparazione/pronti. Python 3.10+."""
import csv, gzip, json, random, re, sys
from pathlib import Path
from tempfile import TemporaryDirectory
ROOT = Path(__file__).resolve().parent
IMPORT_DIR = ROOT / "preparazione"
SOURCE = IMPORT_DIR / "pronti"
sys.path.insert(0, str(IMPORT_DIR))
from prepara_import import NODES, RELATIONSHIPS, open_output
from prepara_collezioni_aggiuntive import OUTPUTS

csv.field_size_limit(100_000_000)
LINK = "musicbrainz:release:4dab480c-cc93-4d35-9186-ddc34813af2f->discogs:release:11320"
FIXED = {*LINK.split("->"), "discogs:release:4829", "discogs:release:7212"}

WALL = "musicbrainz:release:b0db7ed4-83fa-4eb3-afbf-952c02172b97"
# Edizioni necessarie per OP2, OP7.2, OP7.3 e OP8 del Punto 5.
FIXED.add(WALL)
FIXED.update("discogs:release:"+str(i) for i in (
    5303221, 1006037, 2945431, 1602578,
    10022206,1010138,10140045,10140571,1017510,10223938,10237792,10249625,10286989,10396462,
    10644754,12681872,13951595,16157297,2062980,20664292,2106067,2239926,2246443,2271430))

def rows(name):
    with gzip.open(SOURCE / (name+".csv.gz"), "rt", encoding="utf8", newline="") as f:
        reader = csv.reader(f, strict=True)
        next(reader)
        yield from reader

def choose():
    rng = random.Random(20261217)
    chosen = set(FIXED)
    it = []
    pool = []
    for i, row in enumerate(rows("releases")):
        if row[3:5] == ["IT","1995"] and len(it)<10:
            it.append(row[0])
        if i < 1000:
            pool.append(row[0])
        else:
            j = rng.randrange(i+1)
            if j<1000:
                pool[j] = row[0]
    chosen.update(it)
    rng.shuffle(pool)
    for key in pool:
        if len(chosen)==1000: break
        chosen.add(key)
    if len(chosen)!=1000 or len(it)!=10: raise ValueError("Campione insufficiente")
    return chosen

def generate(stage):
    data, ready = stage/"dati", stage/"pronti"
    data.mkdir()
    ready.mkdir()
    ids = {"Release":choose()}
    manifest = {}
    def save(name, header, selected):
        print(name, flush=True)
        count = 0

        with open_output(ready/(name+".csv.gz")) as f:
            w = csv.writer(f)
            w.writerow(header)
            for row in selected:
                w.writerow(row)
                count += 1

        if name in OUTPUTS:
            group, kind, _ = OUTPUTS[name]
            manifest[name+".csv.gz"] = dict(gruppo=group,tipo=kind)
        if not count: raise ValueError("File vuoto: "+name)

    def edges(name):
        if name in RELATIONSHIPS:
            a,b,cols = RELATIONSHIPS[name]
            header = list(cols.values())
        else:
            header = OUTPUTS[name][2].split(",")
            a,b = re.findall(r'ID\((\w+)\)', OUTPUTS[name][2])
        k = int(header[0]=="id")
        starts = ids[a]
        ends = ids.setdefault(b,set())
        def selected():
            for row in rows(name):
                if row[k] not in starts: continue
                if name=="release_links" and row[k+1] not in ends: continue
                if name=="medium_tracks" and row[k+1] not in ends: raise ValueError(row)
                ends.add(row[k+1])
                yield row
        save(name,header,selected())

    for name in ("release_tracks","release_media","medium_tracks","track_artists",
                 "release_has_details","details_formats","details_events","release_has_identifier",
                 "release_artists","release_labels","release_links"):
        edges(name)
    # Includi anche la controparte di ogni artista direttamente collegato.
    artists = ids["Artist"].copy()
    for r in rows("artist_links"):
        if r[1] in artists or r[2] in artists: ids["Artist"].update(r[1:3])
    save("artist_links",list(RELATIONSHIPS["artist_links"][2].values()),
         (r for r in rows("artist_links") if r[1] in ids["Artist"] and r[2] in ids["Artist"]))
    for name,(group,label,header) in OUTPUTS.items():
        if group=="nodes":
            save(name,header.split(","),(r for r in rows(name) if r[0] in ids[label]))
    for name,(label,cols) in NODES.items():
        save(name,list(cols.values()),(r for r in rows(name) if r[0] in ids[label]))
    # Le sette trasformazioni base cambiano solo le intestazioni.
    for name,spec in (NODES | RELATIONSHIPS).items():
        with gzip.open(ready/(name+".csv.gz"),"rt",encoding="utf8",newline="") as f, (data/(name+".csv")).open("w",encoding="utf8",newline="") as out:
            reader = csv.reader(f)
            next(reader)
            w = csv.writer(out)
            w.writerow(spec[-1])
            w.writerows(reader)
    (ready/"collezioni_aggiuntive.json").write_text(json.dumps(manifest,indent=2),encoding="utf8")

if __name__=="__main__":
    if any((ROOT/d).exists() for d in ("dati","pronti")):
        sys.exit("Destinazione occupata. Spostare prima dati e pronti del campione.")
    with TemporaryDirectory(dir=ROOT) as temp:
        stage = Path(temp)
        generate(stage)
        from verifica_campione import verify
        verify(stage)
        for d in ("dati","pronti"): (stage/d).rename(ROOT/d)


