# Vinilink — guida alla riproduzione del database

Questo README descrive la procedura per ricostruire il database Vinilink a partire dai dump pubblici e per produrre gli artefatti di verifica richiesti dalla traccia.

## Progetto e dataset

Vinilink integra le edizioni musicali (release) in vinile o flexi-disc presenti in Discogs e MusicBrainz e associate a uno dei 27 Stati membri UE. I dump originali e i JSONL intermedi non sono inclusi nella consegna per le loro dimensioni. I comandi di questa guida scaricano i dump e generano i JSONL nelle cartelle di lavoro.

| Fonte e versione | File | A cosa serve |
|---|---|---|
| MusicBrainz, `20261031-001001` | `release.tar.xz` | Seleziona e prepara le release MusicBrainz |
| MusicBrainz, `20261031-001001` | `artist.tar.xz` | Trova i collegamenti URL tra artisti MusicBrainz e Discogs |
| Discogs, `20261101` | `discogs_20261101_releases.xml.gz` | Seleziona e prepara le release Discogs |

MusicBrainz distingue i dati di base dai dati supplementari; per i dettagli consultare la [pagina ufficiale sulle licenze](https://musicbrainz.org/doc/About/Data_License). I file sono dump distribuiti dalle fonti, non pagine web estratte con scraping. Per Discogs fare riferimento alla [pagina ufficiale dei dump](https://data.discogs.com/) e alle condizioni indicate per lo snapshot utilizzato.

Il filtro include le release con paese corrispondente esattamente a uno dei 27 Stati UE e almeno un formato con `Vinyl` o `Flexi-disc`. `Shellac` da solo non basta. I valori `Europe` e `XE` non vengono ricondotti a Stati attuali. Per MusicBrainz si considera il paese principale della release; si conservano anche gli eventi di pubblicazione riferiti ad altri paesi. I nomi `europe` in alcuni script sono storici: il filtro UE-27 è definito dai file `import/config/*_eu27_country_policy.json`. Questa procedura usa le policy `*_eu27_country_policy.json`; quelle `*_europe_country_policy.json` non sono usate.

## Requisiti

- Windows PowerShell e Python 3.10 o successivo. Per i filtri serve il pacchetto Python `lxml`.
- MongoDB Server 8.0.x installato in locale, `mongosh` e MongoDB Database Tools (`mongoimport`). I comandi di questa guida usano `mongodb://127.0.0.1:27019`.

- Spazio per gli archivi originali, i file JSONL creati e il database.

Se i pacchetti Python non sono già installati, installarli così:

```powershell
python -m pip install lxml
```

Controllare che gli strumenti siano disponibili e che MongoDB risponda:

```powershell
python --version
mongosh --version
mongoimport --version
mongosh "mongodb://127.0.0.1:27019" --quiet --eval "db.adminCommand({ping: 1}).ok"
```

## 1. Scaricare e controllare gli archivi

Creare le cartelle di lavoro e scaricare gli archivi usati per il progetto:

```powershell
New-Item -ItemType Directory -Force -Path .\raw\musicbrainz\20261031-001001, .\raw\discogs\20261101, .\processed\eu27 | Out-Null

curl.exe -L --fail --continue-at - --output ".\raw\musicbrainz\20261031-001001\release.tar.xz" "https://ftp.musicbrainz.org/pub/musicbrainz/data/json-dumps/20261031-001001/release.tar.xz"
curl.exe -L --fail --continue-at - --output ".\raw\musicbrainz\20261031-001001\artist.tar.xz" "https://ftp.musicbrainz.org/pub/musicbrainz/data/json-dumps/20261031-001001/artist.tar.xz"
curl.exe -L --fail --continue-at - --output ".\raw\discogs\20261101\discogs_20261101_releases.xml.gz" "https://data.discogs.com/?download=data/2026/discogs_20261101_releases.xml.gz"
```

Prima di usare i file, controllare che le loro impronte SHA-256 corrispondano a quelle attese:

| File | SHA-256 atteso |
|---|---|
| `artist.tar.xz` | `3ac19b36e2d86ca2ffa681a19230f3d14ae055ca64e28ed036f8168069b92c02` |
| `release.tar.xz` | `896b49967d44b1db2049b428d5aaa1a3ee6a701749414a716aeef6631d3a7f27` |
| `discogs_20261101_releases.xml.gz` | `1d9781c775cf6ae01c9b18e1539a19cbec25dd440c99ba797d68dee8d3f6d01f` |

Esempio:

```powershell
Get-FileHash ".\raw\musicbrainz\20261031-001001\release.tar.xz" -Algorithm SHA256
```

Ripetere `Get-FileHash` per ciascun archivio e confrontare il risultato con la tabella. Non usare il vecchio archivio MusicBrainz degli artisti `20261024-001001`: per questo progetto serve la versione `20261031-001001`.

## 2. Preparare i collegamenti fra artisti

Il primo comando estrae dal dump MusicBrainz gli URL che collegano gli artisti a Discogs. Il secondo raccoglie i risultati in un file più compatto, che sarà usato nei passaggi successivi:

```powershell
python .\import\build_musicbrainz_discogs_artist_links.py .\raw\musicbrainz\20261031-001001\artist.tar.xz --snapshot 20261031-001001 --output .\processed\musicbrainz_discogs_artist_links_20261031.json
python .\import\compact_musicbrainz_artist_link_map.py --input .\processed\musicbrainz_discogs_artist_links_20261031.json --output .\processed\musicbrainz_discogs_artist_id_map_20261031.json
```

Il secondo script legge il rapporto un po’ alla volta, senza caricarlo tutto in memoria. L’impronta SHA-256 della mappa attesa è `1f03064acb5e3f872489308c390fb1682542420a2c14101ebdb70c6051ef1d51`.

## 3. Verificare il filtro e creare i JSONL

I primi due comandi contano quante release vengono lette e quante rispettano i criteri. I risultati servono a controllare i due comandi successivi, che creano i file JSONL. Un JSONL contiene un documento JSON per ogni riga. Gli archivi vengono letti a pezzi, senza essere estratti tutti in una cartella.

```powershell
python .\import\profile_discogs_europe_vinyl.py .\raw\discogs\20261101\discogs_20261101_releases.xml.gz --policy .\import\config\discogs_eu27_country_policy.json --output .\processed\discogs_eu27_vinyl_profile_20261101.json
python .\import\profile_musicbrainz_europe_vinyl_releases.py .\raw\musicbrainz\20261031-001001\release.tar.xz .\processed\musicbrainz_discogs_artist_id_map_20261031.json --policy .\import\config\musicbrainz_eu27_country_policy.json --snapshot 20261031-001001 --output .\processed\musicbrainz_eu27_vinyl_profile_20261031.json

python .\import\generate_discogs_eu27_jsonl.py .\raw\discogs\20261101\discogs_20261101_releases.xml.gz --policy .\import\config\discogs_eu27_country_policy.json --profile .\processed\discogs_eu27_vinyl_profile_20261101.json --output .\processed\eu27\discogs_releases_20261101.jsonl
python .\import\generate_musicbrainz_eu27_jsonl.py .\raw\musicbrainz\20261031-001001\release.tar.xz .\processed\musicbrainz_discogs_artist_id_map_20261031.json --policy .\import\config\musicbrainz_eu27_country_policy.json --profile .\processed\musicbrainz_eu27_vinyl_profile_20261031.json --snapshot 20261031-001001 --output .\processed\eu27\musicbrainz_releases_20261031.jsonl
```

Ogni generatore crea anche un file `.summary.json` con un riepilogo. Se il numero di release, tracce o byte non corrisponde a quello previsto, lo script si ferma e segnala l’errore.

## 4. Importare e controllare i dati

MongoDB deve essere avviato. Importare un file alla volta nella raccolta temporanea `music_catalog.eu27_releases`:

```powershell
.\import\import_eu27_mongodb.ps1 -Source Discogs
.\import\import_eu27_mongodb.ps1 -Source MusicBrainz
mongosh "mongodb://127.0.0.1:27019" --quiet --file .\import\validate_eu27_mongodb.js
```

Prima di importare, lo script controlla che il JSONL sia completo e corrisponda al suo riepilogo. La raccolta temporanea è usata come punto di partenza per il passaggio successivo; non fa parte del database finale.

## 5. Organizzare il catalogo finale

Prima di avviare la normalizzazione, il database music_catalog_structured deve essere vuoto. Lo script legge i documenti dalla raccolta temporanea music_catalog.eu27_releases e crea direttamente le 12 collezioni finali. Nella storia del progetto era stata usata anche una struttura intermedia di 15 collezioni; il normalizzatore presente in questa cartella produce direttamente la struttura finale, con i dettagli raccolti in release_details.

```powershell
mongosh "mongodb://127.0.0.1:27019" --quiet --file .\import\normalize_eu27_to_collections.js
```

La trasformazione assegna ID con prefisso della fonte, mantiene country e date originali e aggiunge country_code e date_parts quando i valori sono validi. Formati, generi, stili ed eventi sono raccolti in release_details. I collegamenti tra fonti conservano gli identificativi originali; link_source indica quale relazione del dump ha fornito il collegamento. Il generatore Discogs legge gli identificativi dal dump XML mentre prepara il JSONL: non serve un passaggio di recupero separato.

La normalizzazione lavora a lotti e salva i progressi. Se si interrompe, rilanciare lo stesso comando sulla stessa istanza MongoDB per riprendere. Non rilanciarlo su un catalogo già completato né cancellare i progressi di una lavorazione interrotta.

## 6. Indici e verifiche

Al termine della normalizzazione, lo script carica indexes/create_indexes.js e crea gli indici del catalogo finale. Il database risultante comprende gli indici automatici _id_, gli indici previsti per le operazioni e due alternative nascoste. Le motivazioni e i confronti con explain("executionStats") sono descritti nella relazione; i risultati completi in JSON e le immagini dei piani sono in explain/.

## 7. Validazione, CRUD e query

### Applicare i validatori al catalogo

Dopo la normalizzazione, eseguire il comando seguente dalla cartella `Vinilink`.

```powershell
mongosh "mongodb://127.0.0.1:27019" --quiet --file .\schema\applica_validatori.js
```

Lo script legge `schema/validatori_vinilink.json` e applica gli schemi alle 12 collezioni di `music_catalog_structured`. MongoDB controlla i successivi inserimenti e aggiornamenti. L’esito atteso è `ESITO: OK (12 validatori applicati)`.

### Verificare gli inserimenti rifiutati

Eseguire il test dalla cartella `Vinilink`.

```powershell
$env:VINILINK_SCHEMA_PATH = ".\schema\validatori_vinilink.json"
mongosh "mongodb://127.0.0.1:27019" --quiet --file .\schema\test_validazione_releases.js
Remove-Item Env:\VINILINK_SCHEMA_PATH
```

Il test crea un database temporaneo e lo elimina al termine. Verifica che MongoDB restituisca il codice `121` per tre casi. In `releases` prova `country_code: "Italia"` e un valore numerico in `source_metadata.snapshot`. In `release_details` prova un evento con il mese `13`. L’esito atteso è `ESITO: OK`.

### Eseguire i CRUD

Le prove usano soltanto ID fittizi. Aprire una sessione Compass Shell o avviare `mongosh`:

```powershell
mongosh "mongodb://127.0.0.1:27019"
```

Dal file `crud/01_CREATE.js` copiare il blocco iniziale, da `db = db.getSiblingDB("music_catalog_structured")` fino a `const collegamento`. Eseguire prima il controllo degli ID: se uno è già occupato, fermarsi senza inserire i dati. Se il controllo passa, eseguire le operazioni di creazione una alla volta. Nei file da 02 a 07, usare lo stesso blocco iniziale già caricato e copiare i comandi successivi a `const collegamento`. Eseguire i passaggi nello stesso ordine:

1. `01_CREATE.js` crea due release fittizie, artisti, etichetta, tracce, crediti e dettagli. `insertMany()` inserisce insieme entrambe le release o entrambe le tracce.
2. `02_READ.js` cerca la release Discogs italiana del 1995 e mostra i campi selezionati. Eseguirlo prima di 05, che cambia paese, codice paese e data.
3. `03_READ_SCHEDA.js` legge le tracce nell’ordine della fonte, collega i crediti agli artisti con `$lookup` e mostra scheda, dettagli ed etichetta. Eseguirlo prima di 05, che modifica anche una descrizione del formato.
4. `04_UPDATE_ARTISTI.js` aggiunge e rimuove un artista sia dal ponte `track_artists` sia dall’array `tracks.artist_ids`. Le due scritture non sono atomiche insieme: il ponte è la fonte di riferimento e, dopo un’interruzione, `distinct()` e `$set` ricostruiscono l’array.
5. `05_UPDATE_RELEASE.js` aggiorna la release fittizia a France / FR e alla data `1996-03-00` (anno 1996, mese 3). Poi usa `$addToSet` su `release_details.formats.0.format.descriptions` per aggiungere `33 ⅓ RPM`. Dopo la prima esecuzione l’array contiene `LP` e `33 ⅓ RPM`; ripetere il comando non aggiunge una voce duplicata.
6. `06_LINK_FONTI.js` legge un collegamento e usa `updateOne()` con `upsert: true` per crearlo o aggiornare source e link_source. L’aggregazione finale recupera titolo e paese della release collegata.
7. `07_DELETE.js` rimuove i documenti fittizi nell’ordine necessario. Il conteggio finale delle due release deve essere 0; possono restare collezioni vuote.

Se si chiude la shell, le scritture eseguite restano nel database ma le variabili della sessione scompaiono: ricaricare il blocco iniziale e riprendere dal comando successivo. Se l’interruzione avviene in 04 dopo la ricreazione del credito, ripetere la lettura `distinct()` prima dell’ultimo aggiornamento dell’array.

`queries/` contiene le query e le pipeline di aggregation. `explain/` raccoglie gli output JSON e le immagini dei controlli prima e dopo l’uso degli indici.

## Artefatti e campioni

La cartella consegnata contiene gli artefatti richiesti dalla traccia:

- `import/` contiene gli script di selezione, generazione, importazione e normalizzazione; le policy UE-27 sono in `import/config/`.
- `indexes/create_indexes.js` contiene gli indici finali, caricati dal normalizzatore.
- `schema/` contiene gli schemi `$jsonSchema`, lo script che li applica al catalogo e il test degli inserimenti rifiutati.
- `crud/` contiene gli script CRUD descritti sopra.
- `queries/` contiene le query e le pipeline di aggregation.
- `explain/` contiene gli output JSON e le immagini dei piani prima e dopo gli indici.
- `sample/` contiene un file JSON per ciascuna delle 12 collezioni finali: `artist_links`, `artists`, `labels`, `media`, `release_artists`, `release_details`, `release_identifiers`, `release_labels`, `release_links`, `releases`, `track_artists` e `tracks`.
- `stats/` contiene `database.json` e le statistiche complete di ciascuna collezione.
- `esempi_collezioni_vinilink.json` contiene un documento di esempio per collezione; non sostituisce i campioni casuali.
- `relazione_Vinilink.md` documenta dominio, workload, modellazione, validazione, CRUD, indici, query e uso dell’AI.

Ogni file in `sample/` contiene 1.000 documenti distinti estratti dal catalogo completo il 7 dicembre 2026. Per ciascuna collezione è stato usato il solo stage `{ $sample: { size: 1000 } }`, senza proiezioni. Le estrazioni sono indipendenti: un ID collegato può non essere presente nel campione dell’altra collezione. I file sono in Extended JSON canonico per conservare i tipi BSON.

`stats/` contiene 13 output: `database.json` riporta `db.stats()`; gli altri 12 file riportano le statistiche della rispettiva collezione. Le dimensioni sono in byte. I campioni e le statistiche sono già inclusi nella cartella.

Per riprodurre l’estrazione con il catalogo completo attivo, eseguire dalla cartella principale:

```powershell
mongosh "mongodb://127.0.0.1:27019" --file .\sample\esporta_campioni_e_stats.js
```

Questo script estrae nuovamente i campioni e aggiorna gli output in `sample/` e `stats/`. I dump originali e i JSONL intermedi non sono inclusi per le loro dimensioni: i passaggi iniziali creano `raw/` e `processed/`. La prima contiene gli archivi scaricati; la seconda le mappe, i profili, i riepiloghi e i JSONL usati per l’importazione.
