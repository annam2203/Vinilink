// Esporta dal catalogo completo i documenti MongoDB delle stesse 1.000 edizioni del campione Neo4j.
// Eseguire con mongosh dalla cartella homework2. Legge soltanto dal database e scrive file JSON.
const fs = require('node:fs');
const path = require('node:path');

const catalogo = db.getSiblingDB('music_catalog_structured');
const csv = path.join('neo4j', 'import', 'dati', 'releases.csv');
const destinazione = path.join('mongodb', 'campione', 'dati');

// L'id è la prima colonna. Il controllo sulla fonte ignora eventuali titoli su più righe.
const riga = /^((?:discogs|musicbrainz):release:[^,]+),(?:Discogs|MusicBrainz),/;
const edizioni = [...new Set(
  fs.readFileSync(csv, 'utf8').split(/\r?\n/).map(r => riga.exec(r)?.[1]).filter(Boolean)
)];
if (edizioni.length !== 1000) {
  throw new Error(`Attese 1.000 edizioni in ${csv}, trovate ${edizioni.length}.`);
}

// Cerca a blocchi per non superare i limiti di $in.
function cerca(nome, campo, valori) {
  const documenti = [];
  for (let i = 0; i < valori.length; i += 1000) {
    documenti.push(...catalogo.getCollection(nome)
      .find({ [campo]: { $in: valori.slice(i, i + 1000) } }).toArray());
  }
  return documenti;
}

const campione = {};
campione.releases = cerca('releases', '_id', edizioni);
if (campione.releases.length !== edizioni.length) {
  throw new Error(`Nel database ci sono solo ${campione.releases.length} delle 1.000 edizioni: usare il catalogo completo.`);
}
campione.release_details = cerca('release_details', '_id', edizioni);
campione.media = cerca('media', 'release_id', edizioni);
campione.tracks = cerca('tracks', 'release_id', edizioni);
campione.release_artists = cerca('release_artists', 'release_id', edizioni);
campione.track_artists = cerca('track_artists', 'track_id', campione.tracks.map(t => t._id));
const artisti = [...new Set(
  [...campione.release_artists, ...campione.track_artists].map(c => c.artist_id)
)];
campione.artists = cerca('artists', '_id', artisti);

fs.mkdirSync(destinazione, { recursive: true });
for (const [nome, documenti] of Object.entries(campione)) {
  fs.writeFileSync(path.join(destinazione, `${nome}.json`),
    EJSON.stringify(documenti, null, 1, { relaxed: false }) + '\n', 'utf8');
  print(`${nome}: ${documenti.length} documenti`);
}
print('ESITO: OK');
