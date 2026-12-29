// Eseguire con mongosh dalla cartella principale del progetto.
const fs = require('node:fs');
const path = require('node:path');
const catalogo = db.getSiblingDB('music_catalog_structured');
const collezioni = [
  'artist_links', 'artists', 'labels', 'media', 'release_artists', 'release_details',
  'release_identifiers', 'release_labels', 'release_links', 'releases', 'track_artists', 'tracks'
];
const dimensione = 1000;

if (JSON.stringify(catalogo.getCollectionNames().sort()) !== JSON.stringify(collezioni)) {
  throw new Error('L’istanza deve contenere le 12 collezioni del catalogo finale.');
}

const statisticheDatabase = catalogo.stats(1, true);
if (Number(statisticheDatabase.ok) !== 1 || Number(statisticheDatabase.objects) !== 48781749) {
  throw new Error('Conteggio inatteso: usare il catalogo completo senza i documenti CRUD di prova.');
}

const statistiche = new Map();
const campioni = new Map();
for (const nome of collezioni) {
  const collezione = catalogo.getCollection(nome);
  const stats = collezione.stats({ scale: 1 });
  if (stats.ns !== `music_catalog_structured.${nome}` || Number(stats.count) < dimensione) {
    throw new Error(`Statistiche inattese per ${nome}.`);
  }
  const documenti = collezione.aggregate([{ $sample: { size: dimensione } }]).toArray();
  if (documenti.length !== dimensione || new Set(documenti.map(doc => doc._id)).size !== dimensione) {
    throw new Error(`${nome}: attesi ${dimensione} documenti distinti.`);
  }
  campioni.set(nome, documenti);
  statistiche.set(nome, stats);
}

function salva(cartella, nome, valore) {
  fs.mkdirSync(cartella, { recursive: true });
  fs.writeFileSync(path.join(cartella, `${nome}.json`),
    EJSON.stringify(valore, null, 2, { relaxed: false }) + '\n', 'utf8');
}

salva('stats', 'database', statisticheDatabase);
for (const nome of collezioni) {
  salva('stats', nome, statistiche.get(nome));
  salva('sample', nome, campioni.get(nome));
  print(`${nome}: ${campioni.get(nome).length} documenti su ${statistiche.get(nome).count}`);
}
