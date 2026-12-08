// OP6: crea o aggiorna il collegamento tra le release MusicBrainz e Discogs.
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

//aggiorna il collegamento aggiungendo nuove informazioni
//se il collegamento non esiste, lo crea poichà upsert è stato impostato true
db.release_links.updateOne(
  {
    _id: collegamento,
    musicbrainz_release_id: releaseMusicBrainz,
    discogs_release_id: releaseDiscogs,
  },
  { $set: { source: "MusicBrainz", link_source: "Prova CRUD fittizia" } },
  { upsert: true },
);

//OP5: dalla release MusicBrainz si raggiunge la scheda Discogs collegata
db.release_links.aggregate([
  { $match: { _id: collegamento, musicbrainz_release_id: releaseMusicBrainz } },
  {
    //cerca in releases il documento con _id uguale a discogs_release_id e lo aggiunge al risultato nel campo release_discogs
    $lookup: {
      from: "releases",
      localField: "discogs_release_id",
      foreignField: "_id",
      as: "release_discogs",
    },
  },
  {
    $project: {
      discogs_release_id: 1,
      link_source: 1,
      "release_discogs.title": 1,
      "release_discogs.country_code": 1,
    },
  },
]);
