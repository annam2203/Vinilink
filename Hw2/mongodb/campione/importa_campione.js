// Importa il campione in un'istanza MongoDB di prova e crea gli indici usati dalle query.
// Eseguire con mongosh dalla cartella homework2. Si ferma se il database esiste già.
const fs = require('node:fs');
const path = require('node:path');

const catalogo = db.getSiblingDB('music_catalog_structured');
if (catalogo.getCollectionNames().length > 0) {
  throw new Error('music_catalog_structured contiene già dei dati: usare un\'istanza MongoDB di prova vuota.');
}

const origine = path.join('mongodb', 'campione', 'dati');
const collezioni = ['releases', 'release_details', 'media', 'tracks', 'release_artists', 'track_artists', 'artists'];
const dati = new Map(collezioni.map(nome =>
  [nome, EJSON.parse(fs.readFileSync(path.join(origine, `${nome}.json`), 'utf8'), { relaxed: false })]
));

for (const [nome, documenti] of dati) {
  catalogo.getCollection(nome).insertMany(documenti);
  print(`${nome}: ${catalogo.getCollection(nome).countDocuments()} documenti`);
}

// Stessi indici visibili dell'homework 1, per le sole collezioni del campione.
catalogo.releases.createIndex({ country_code: 1, 'date_parts.year': 1, title: 1, _id: 1 });
catalogo.media.createIndex({ release_id: 1, position: 1 });
catalogo.tracks.createIndex({ release_id: 1, position: 1 });
catalogo.release_artists.createIndex({ release_id: 1, artist_id: 1 });
catalogo.release_artists.createIndex({ artist_id: 1, release_id: 1 });
catalogo.track_artists.createIndex({ track_id: 1, artist_id: 1 });
print('ESITO: OK');
