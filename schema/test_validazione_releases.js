//eseguire con mongosh. VINILINK_SCHEMA_PATH indica il percorso del file degli schemi

const fs = require("node:fs");
const percorso = process.env.VINILINK_SCHEMA_PATH ?? "validatori_vinilink.json";
const schemi = JSON.parse(fs.readFileSync(percorso, "utf8"));

if (!schemi.releases || !schemi.release_details) {
  throw new Error("Il file degli schemi deve contenere releases e release_details.");
}

//cerca il campo e la regola attesi nei dettagli dell’errore MongoDB
function contieneViolazione(dettaglio, proprieta, operatore) {
  if (dettaglio === null || typeof dettaglio !== "object") return false;
  //quando trova il campo, controlla quale regola è stata violata
  if (dettaglio.propertyName === proprieta) {
    return dettaglio.details?.some(regola => regola.operatorName === operatore) ?? false;
  }
  //esamina anche gli oggetti e gli array annidati
  return Object.values(dettaglio).some(voce => contieneViolazione(voce, proprieta, operatore));
}

//nome diverso a ogni esecuzione per isolare le prove
const testDb = db.getSiblingDB(`vinilink_schema_test_${new ObjectId().toHexString()}`);
//applica i vincoli a ogni inserimento e aggiornamento
const opzioni = { validationLevel: "strict", validationAction: "error" };
try {
  //crea le due collezioni temporanee con i validatori del progetto
  testDb.createCollection("releases", { ...opzioni, validator: schemi.releases });
  testDb.createCollection("release_details", { ...opzioni, validator: schemi.release_details });

  const prove = [
    //l’enum accetta codici come "IT" e rifiuta "Italia"
    {
      collezione: "releases",
      campo: "country_code",
      regola: "enum",
      documento: { _id: "discogs:release:prova", source: "Discogs", country_code: "Italia" },
    },
    //NumberInt imposta il tipo BSON int
    //il campo snapshot richiede una stringa
    {
      collezione: "releases",
      campo: "source_metadata.snapshot",
      regola: "bsonType",
      documento: {
        _id: "discogs:release:prova-snapshot",
        source: "Discogs",
        country_code: "IT",
        source_metadata: { name: "Discogs", snapshot: NumberInt(20261101) },
      },
    },
    //il valore 13 ha il tipo intero previsto e supera il massimo di 12
    {
      collezione: "release_details",
      campo: "events.date_parts.month",
      regola: "maximum",
      documento: {
        _id: "musicbrainz:release:prova-mese",
        source: "MusicBrainz",
        events: [{
          _id: "musicbrainz:release:prova-mese#event:0",
          date_parts: { year: NumberInt(1998), month: NumberInt(13) },
        }],
      },
    },
  ];

  //tenta un inserimento per ogni caso
  for (const { collezione, campo, regola, documento } of prove) {
    try {
      testDb.getCollection(collezione).insertOne(documento);
    } catch (errore) {
      const proprieta = campo.split(".").at(-1);
      if (errore.code !== 121 || !contieneViolazione(errore.errInfo?.details, proprieta, regola)) {
        throw errore;
      }
      print(`${collezione}.${campo} (${regola}) - ${errore.code} ${errore.message}`);
      continue;
    }
    throw new Error(`Inserimento accettato per ${collezione}.${campo}.`);
  }

  print("ESITO: OK");
} finally {
  //elimina il database temporaneo
  testDb.dropDatabase();
}
