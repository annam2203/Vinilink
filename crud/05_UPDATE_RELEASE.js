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

db.releases.updateOne(
  {
    _id: releaseDiscogs,
    source: "Discogs",
    title: "Edizione di prova CRUD",
  },
  { $set: { country: "France", country_code: "FR" } },
);

db.releases.updateOne(
  {
    _id: releaseDiscogs,
    source: "Discogs",
    title: "Edizione di prova CRUD",
  },
  {
    //aggiorna la data originale (date) e i suoi campi derivati (date_parts.year e date_parts.month)
    $set: {
      date: "1996-03-00",
      date_parts: { year: NumberInt(1996), month: NumberInt(3) },
    },
  },
);

//check
db.releases.findOne(
  {
    _id: releaseDiscogs,
    source: "Discogs",
    title: "Edizione di prova CRUD",
  },
  { country: 1, country_code: 1, date: 1, date_parts: 1 },
);

// Aggiunge una descrizione all'array annidato del primo formato Vinyl.
db.release_details.updateOne(
  //percorso formats.0.format.name: 0 è il primo elemento di formats, poi entra in format e raggiunge descriptions
  { _id: releaseDiscogs, source: "Discogs", "formats.0.format.name": "Vinyl" },
  { $addToSet: { "formats.0.format.descriptions": "33 ⅓ RPM" } }, //output: ["LP", "33 ⅓ RPM"]
);
