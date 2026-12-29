//Rimuoviamo soli i documenti fittizi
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

db.track_artists.deleteMany({
  //il documento, per essere eliminato deve avere come id uno di questi due
  _id: { $in: [creditoTraccia1, creditoTraccia2] },
  //questa origine
  source: "Discogs",
  //e questo artista
  artist_id: artista,
  //oppure deve essere una di queste due combinazioni
  $or: [
    { _id: creditoTraccia1, track_id: traccia1 },
    { _id: creditoTraccia2, track_id: traccia2 },
  ],
});

db.release_details.deleteMany({
  _id: { $in: [releaseDiscogs, releaseMusicBrainz] },
  //associa ciascun ID alla sua fonte corretta
  $or: [
    { _id: releaseDiscogs, source: "Discogs" },
    { _id: releaseMusicBrainz, source: "MusicBrainz" },
  ],
});

db.tracks.deleteMany({
  _id: { $in: [traccia1, traccia2] },
  release_id: releaseDiscogs,
  source: "Discogs",
  $or: [
    { _id: traccia1, title: "Traccia di prova 1" },
    { _id: traccia2, title: "Traccia di prova 2" },
  ],
});

db.release_artists.deleteOne({ _id: creditoArtista, release_id: releaseDiscogs, artist_id: artista });
db.release_labels.deleteOne({ _id: creditoEtichetta, release_id: releaseDiscogs, label_id: etichetta });

//elimina il link solo se coincidono ID e i due estremi MusicBrainz e Discogs
db.release_links.deleteOne({
  _id: collegamento,
  musicbrainz_release_id: releaseMusicBrainz,
  discogs_release_id: releaseDiscogs,
});

db.artists.deleteOne({ _id: artista, name: "Artista di prova CRUD", source: "Discogs" });
db.labels.deleteOne({ _id: etichetta, name: "Etichetta di prova CRUD", source: "Discogs" });
db.releases.deleteOne({ _id: releaseDiscogs, title: "Edizione di prova CRUD", source: "Discogs" });
db.releases.deleteOne({ _id: releaseMusicBrainz, title: "Edizione MusicBrainz di prova CRUD", source: "MusicBrainz" });