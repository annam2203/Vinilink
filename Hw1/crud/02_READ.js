db = db.getSiblingDB("music_catalog_structured");

const releaseDiscogs = "discogs:release:99999001";
const releaseMusicBrainz = "musicbrainz:release:00000000-0000-0000-0000-000000000001";
const artista = "discogs:artist:99999001";
const etichetta = "discogs:label:99999001";
const traccia1 = releaseDiscogs + "#track:0:0";
const traccia2 = releaseDiscogs + "#track:0:1";
const creditoTraccia1 = traccia1 + "#artist:0";
const creditoTraccia2 = traccia2 + "#artist:0";
const creditoArtista = releaseDiscogs + "#main-artist:0";
const creditoEtichetta = releaseDiscogs + "#label:0";
const collegamento = releaseMusicBrainz + "->" + releaseDiscogs;

//prendiamo in esempio OP1
//lettura della release fittizia italiana del 1995
db.releases.find(
  { _id: releaseDiscogs, country_code: "IT", "date_parts.year": 1995 },
  { title: 1, source: 1, country_code: 1, date: 1, date_parts: 1 }, //i campi che vogliamo visionare
);
