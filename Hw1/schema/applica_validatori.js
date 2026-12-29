//eseguire con mongosh dopo la normalizzazione
const fs = require("node:fs");
const percorso = process.env.VINILINK_SCHEMA_PATH ?? "schema/validatori_vinilink.json";
const schemi = Object.entries(JSON.parse(fs.readFileSync(percorso, "utf8")));

if (schemi.length === 0 || schemi.some(([, validatore]) => !validatore?.$jsonSchema)) {
  throw new Error(`Il file ${percorso} deve contenere i validatori $jsonSchema delle collezioni.`);
}

//verifica che tutte le collezioni esistano prima di aggiornare il primo validatore
const catalogo = db.getSiblingDB("music_catalog_structured");
const collezioni = new Set(catalogo.getCollectionNames());
const mancanti = schemi.map(([nome]) => nome).filter(nome => !collezioni.has(nome));
if (mancanti.length > 0) {
  throw new Error(`Collezioni mancanti in music_catalog_structured: ${mancanti.join(", ")}. Completare la normalizzazione.`);
}

for (const [nome, validatore] of schemi) {
  const esito = catalogo.runCommand({
    collMod: nome,
    validator: validatore,
    validationLevel: "strict",
    validationAction: "error",
  });
  if (Number(esito.ok) !== 1) {
    throw new Error(`Errore nell'applicazione del validatore di ${nome}: ${esito.errmsg ?? "risposta inattesa"}`);
  }
  print(`Validatore attivo su ${nome}.`);
}

print(`ESITO: OK (${schemi.length} validatori applicati)`);
