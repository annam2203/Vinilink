//UPDATE OP2: aggiorna il credito e riallinea tracks.artist_ids dal ponte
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

db.track_artists.updateOne(
  { _id: creditoTraccia2, track_id: traccia2, artist_id: artista, source: "Discogs" },
  {
    $setOnInsert: {
      //scrive i campi solo se il credito non esisteva già
      role: "Vocals",
      name_at_credit: "Artista di prova CRUD",
      join_phrase: null,
    },
  },
  { upsert: true }, //mongo inserisce il documento se non lo trova
);

//update: aggiunta dell'artista nella traccia
db.tracks.updateOne(
  { _id: traccia2, release_id: releaseDiscogs, title: "Traccia di prova 2" },
  { $addToSet: { artist_ids: artista } },
);

//----------prova di delete----------
//se eliminato il documento del ponte traccia-artista
db.track_artists.deleteOne({ _id: creditoTraccia2, track_id: traccia2, artist_id: artista, source: "Discogs" });
//devo poi eliminare, quindi aggiornare, il riferimento dell'artista all'interno della traccia
db.tracks.updateOne(
  //cerco la traccia da aggiornare
  { _id: traccia2, release_id: releaseDiscogs, title: "Traccia di prova 2" },
  //tolgo il riferimento all'artista
  { $pull: { artist_ids: artista } },
);

//Simula un'interruzione poichè prima è stato eliminato il collegamento
db.track_artists.updateOne(
  { _id: creditoTraccia2, track_id: traccia2, artist_id: artista, source: "Discogs" },
  {
    $setOnInsert: {
      role: "Vocals",
      name_at_credit: "Artista di prova CRUD",
      join_phrase: null,
    },
  },
  { upsert: true },
);

//ricostruisco il "collegamento"
//prendo gli artisti presenti nel ponte e li aggiorno nella traccia
const artistiNelPonte = db.track_artists.distinct("artist_id", { track_id: traccia2 });
db.tracks.updateOne(
  { _id: traccia2, release_id: releaseDiscogs, title: "Traccia di prova 2" },
  { $set: { artist_ids: artistiNelPonte } },
);
