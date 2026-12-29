"""Verifica il campione senza connessione al database. Python 3.10+."""
import csv
import gzip
import json
from pathlib import Path
# genera_campione rende disponibili i moduli in preparazione/.
from genera_campione import ROOT, FIXED, LINK, WALL
from prepara_import import NODES, RELATIONSHIPS
from prepara_collezioni_aggiuntive import OUTPUTS

def check(ok, message):
    if not ok:
        raise ValueError(message)

def verify(root=ROOT):
    ready = root / "pronti"
    config = json.loads((ready/"collezioni_aggiuntive.json").read_text(encoding="utf-8-sig"))
    check(config == {n+".csv.gz":dict(gruppo=g,tipo=t) for n,(g,t,h) in OUTPUTS.items()}, "Configurazione errata")
    def load(name, header):
        with gzip.open(ready/(name+".csv.gz"),"rt",encoding="utf8",newline="") as f:
            reader = csv.reader(f,strict=True)
            check(next(reader)==header,name)
            rows = list(reader)
        check(rows and all(len(r)==len(header) for r in rows),name)
        return rows
    tables = {}
    for name,spec in (NODES | RELATIONSHIPS).items():
        tables[name] = load(name,list(spec[-1].values()))
        with (root/"dati"/(name+".csv")).open(encoding="utf8",newline="") as f:
            reader = csv.reader(f,strict=True)
            check(next(reader)==list(spec[-1]) and list(reader)==tables[name],name+" CSV discordanti")
    for name,(_,_,header) in OUTPUTS.items():
        tables[name] = load(name,header.split(","))
    ids = {}
    for name,rows in tables.items():
        if name in NODES or (name in OUTPUTS and OUTPUTS[name][0]=="nodes"):
            label = NODES[name][0] if name in NODES else OUTPUTS[name][1]
            ids[label] = {r[0] for r in rows}
            check("" not in ids[label] and len(ids[label])==len(rows),name)
    for name,rows in tables.items():
        if name in RELATIONSHIPS:
            a,b,_=RELATIONSHIPS[name]
            k=1
        elif name in OUTPUTS and OUTPUTS[name][0]=="relationships":
            import re
            header=OUTPUTS[name][2]
            a,b=re.findall(r"ID\((\w+)\)",header)
            k=int(header.startswith("id,"))
        else: continue
        check(all(r[k] in ids[a] and r[k+1] in ids[b] for r in rows),name+" estremi mancanti")
    check(len(ids["Release"])==1000 and FIXED <= ids["Release"],"Release")
    check(sum(r[3:5]==["IT","1995"] for r in tables["releases"])>=10,"OP1")
    check({"discogs:artist:5999","discogs:artist:1584729"} <= {r[2] for r in tables["release_artists"] if r[1]=="discogs:release:4829"},"OP3/OP7")
    check(any(r[0]==LINK for r in tables["release_links"]),"OP6")
    check(any(r[1]=="discogs:release:7212#track:0:0" for r in tables["track_artists"]),"OP8")
    check(any(r[0]=="discogs:release:5303221" for r in tables["release_tracks"]), "OP2.1")
    media = {m for release,m in tables["release_media"] if release==WALL}
    sixth = {r[0] for r in tables["tracks"] if r[2]=="6"}
    check(len(media)==2 and media <= {m for m,t in tables["medium_tracks"] if t in sixth}, "OP2.2/2.3")
    details = {d for release,d in tables["release_has_details"] if release=="discogs:release:4829"}
    details &= {r[0] for r in tables["release_details"] if r[1]=="Discogs" and {"Tech House","Techno"} <= set(r[3].split("\x1f"))}
    formats = {f for d,f in tables["details_formats"] if d in details}
    check(any(r[0] in formats and r[3]=="Vinyl" and '12"' in r[5].split("\x1f") for r in tables["release_formats"]), "OP4")
    credits = tables["release_artists"]
    check({"discogs:artist:81013","discogs:artist:10263"} <= {r[2] for r in credits if r[1]=="discogs:release:1006037"}, "OP7.2")
    op7_3_credits = {
        ("discogs:release:2945431", "discogs:artist:2296237"),
        ("discogs:release:2945431", "discogs:artist:10263"),
        ("discogs:release:1006037", "discogs:artist:10263"),
        ("discogs:release:1006037", "discogs:artist:42989"),
    }
    check(op7_3_credits <= {(row[1], row[2]) for row in credits}, "OP7.3 crediti del cammino")
    source = "discogs:release:1602578"
    track = source+"#track:0:1"
    artists = {r[2] for r in tables["track_artists"] if r[1]==track}
    check([source,track] in tables["release_tracks"] and len({r[1] for r in credits if r[2] in artists and r[1]!=source})>=20, "OP8 Punto 5")
    print("OK - 1.000 edizioni, estremi e dati necessari per le 15 query verificati.")

if __name__=="__main__":
    verify()
