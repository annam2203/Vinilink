db = db.getSiblingDB("music_catalog_structured");

//---------id fittizi----------
const releaseDiscogs = "discogs:release:99999001";
const releaseMusicBrainz = "musicbrainz:release:00000000-0000-0000-0000-000000000001";
const artista = "discogs:artist:99999001";
const etichetta = "discogs:label:99999001";
const traccia1 = releaseDiscogs + "#track:0:0";//id della prima traccia in tracks
const traccia2 = releaseDiscogs + "#track:0:1";//id della seconda traccia in tracks
const creditoTraccia1 = traccia1 + "#artist:0";
const creditoTraccia2 = traccia2 + "#artist:0";
const creditoArtista = releaseDiscogs + "#main-artist:0";
const creditoEtichetta = releaseDiscogs + "#label:0";
const collegamento = releaseMusicBrainz + "->" + releaseDiscogs;

//check che gli id siano liberi
if (
  db.releases.countDocuments({ _id: { $in: [releaseDiscogs, releaseMusicBrainz] } }) > 0 ||
  db.artists.countDocuments({ _id: artista }) > 0 ||
  db.labels.countDocuments({ _id: etichetta }) > 0 ||
  db.tracks.countDocuments({ _id: { $in: [traccia1, traccia2] } }) > 0 ||
  db.track_artists.countDocuments({ _id: { $in: [creditoTraccia1, creditoTraccia2] } }) > 0 ||
  db.release_artists.countDocuments({ _id: creditoArtista }) > 0 ||
  db.release_labels.countDocuments({ _id: creditoEtichetta }) > 0 ||
  db.release_details.countDocuments({ _id: { $in: [releaseDiscogs, releaseMusicBrainz] } }) > 0 ||
  db.release_links.countDocuments({ _id: collegamento }) > 0
) {
  throw new Error("Almeno un ID di prova esiste già. Fermarsi prima degli inserimenti.");
  //nel caso, sono da cambiare
}

db.releases.insertMany([
  {
    _id: releaseDiscogs,
    source: "Discogs",
    source_release_id: "99999001",
    title: "Edizione di prova CRUD",
    country: "Italy",
    country_code: "IT",
    date: "1995-06-00",
    date_parts: { year: NumberInt(1995), month: NumberInt(6) },
    details: {},
  },
  {
    _id: releaseMusicBrainz,
    source: "MusicBrainz",
    source_release_id: "00000000-0000-0000-0000-000000000001",
    title: "Edizione MusicBrainz di prova CRUD",
    country: "Italy",
    country_code: "IT",
    date: "1995-06",
    date_parts: { year: NumberInt(1995), month: NumberInt(6) },
    details: {},
  },
]);

db.artists.insertOne({
  _id: artista,
  source: "Discogs",
  source_artist_id: "99999001",
  name: "Artista di prova CRUD",
  source_details: {},
});

db.labels.insertOne({
  _id: etichetta,
  source: "Discogs",
  source_label_id: "99999001",
  name: "Etichetta di prova CRUD",
  source_details: {},
});

db.tracks.insertMany([
  {
    _id: traccia1,
    source: "Discogs",
    release_id: releaseDiscogs,
    position: "A1",
    title: "Traccia di prova 1",
    duration: "3:20",
    media_id: null,
    type: null,
    artist_ids: [artista],
    source_details: {},
  },
  {
    _id: traccia2,
    source: "Discogs",
    release_id: releaseDiscogs,
    position: "A2",
    title: "Traccia di prova 2",
    duration: "4:05",
    media_id: null,
    type: null,
    artist_ids: [], //a differenza della traccia1 qui l'array è vuoto perché verrà usato in 04_UPDATE_ARTISTI.js
    source_details: {},
  },
]);

db.track_artists.insertOne({
  _id: creditoTraccia1,
  source: "Discogs",
  track_id: traccia1,
  artist_id: artista,
  role: null,
  name_at_credit: "Artista di prova CRUD",
  join_phrase: null,
});

db.release_artists.insertOne({
  _id: creditoArtista,
  source: "Discogs",
  release_id: releaseDiscogs,
  artist_id: artista,
  credit_type: "main",
  name_at_credit: "Artista di prova CRUD",
  role: null,
  tracks: null,
  name_variation: null,
  join_phrase: null,
});

db.release_labels.insertOne({
  _id: creditoEtichetta,
  source: "Discogs",
  release_id: releaseDiscogs,
  label_id: etichetta,
  label_name_at_release: "Etichetta di prova CRUD",
  catalog_number: "CRUD-001",
});

//inserisce il documento release_details della release MusicBrainz, con liste vuote
db.release_details.insertOne({
  _id: releaseDiscogs,
  source: "Discogs",
  formats: [
    {
      _id: releaseDiscogs + "#format:0",
      format: { name: "Vinyl", quantity: "1", descriptions: ["LP"] },
    },
  ],
  genres: ["Electronic"],
  styles: [],
  events: [],
});

db.release_details.insertOne({
  _id: releaseMusicBrainz,
  source: "MusicBrainz",
  formats: [],
  genres: [],
  styles: [],
  events: [],
});
