# Vinilink · Homework 2

Il repository contiene un campione di 1.000 edizioni del catalogo Vinilink, in due formati: CSV per Neo4j e JSON per MongoDB.

## 1. Preparare l'ambiente

L'ambiente di riferimento è Windows con PowerShell, Neo4j Desktop, un'istanza locale **Neo4j Enterprise 2026.10.2** e **Java 25**. Python 3.10 o successivo serve solo per il controllo facoltativo dei CSV.

In Neo4j Desktop creare un'istanza locale di prova, impostare la password e arrestare l'istanza prima dell'importazione. Aprire PowerShell in `homework2` e sostituire i due percorsi di esempio con le cartelle che contengono rispettivamente `bin\neo4j-admin.bat` e `bin\java.exe`. Nell'installazione di riferimento, Neo4j Desktop conserva le istanze sotto `$env:USERPROFILE\.Neo4jDesktop2\Data\dbmss` e i runtime Java sotto `$env:USERPROFILE\.Neo4jDesktop2\Cache\runtime`.

```powershell
$istanza = 'C:\percorso\istanza-neo4j'
$java = 'C:\percorso\java-25'
Test-Path "$istanza\bin\neo4j-admin.bat"
Test-Path "$java\bin\java.exe"
Test-Path '.\neo4j\import\importa_vinilink.ps1'
Test-Path '.\neo4j\import\pronti\releases.csv.gz'
```

Proseguire quando i quattro controlli restituiscono `True`. Mantenere aperta la stessa sessione PowerShell.

## 2. Controllare e importare i CSV del campione

Con Python è possibile eseguire un controllo facoltativo prima di importare. Lo script verifica le 1.000 edizioni, gli estremi delle relazioni e la presenza dei dati necessari alle query.

```powershell
python -B .\neo4j\import\verifica_campione.py
```

Con l'istanza arrestata, eseguire prima la verifica dell'importatore in modalità `-DryRun`.

```powershell
& .\neo4j\import\importa_vinilink.ps1 -InstancePath $istanza -JavaPath $java -DryRun
```

Se il controllo termina senza errori, eseguire l'importazione e attendere `IMPORT DONE`.

```powershell
& .\neo4j\import\importa_vinilink.ps1 -InstancePath $istanza -JavaPath $java
```

Se l'istanza contiene già i file di `vinilinkcampione`, lo script si arresta per evitare di sovrascriverli. Per una nuova importazione da zero, usare una nuova istanza locale di prova.

## 3. Registrare il database e verificare il grafo

Avviare la stessa istanza in Neo4j Desktop, aprire **Query** o **Neo4j Browser** e connettersi con le credenziali impostate. Selezionare il database `system` ed eseguire separatamente le due istruzioni.

```cypher
CREATE DATABASE vinilinkcampione IF NOT EXISTS WAIT;
SHOW DATABASES;
```

Quando `vinilinkcampione` risulta `online`, selezionarlo nel menu dei database. In Neo4j Browser si può usare `:use vinilinkcampione` su una riga separata. Eseguire tutte le query successive in `vinilinkcampione`, una istruzione alla volta.

```cypher
MATCH (r:Release) RETURN count(r) AS edizioni;
MATCH (n) RETURN count(n) AS nodi;
MATCH ()-[r]->() RETURN count(r) AS relazioni;
MATCH (n) UNWIND labels(n) AS etichetta RETURN etichetta, count(*) AS totale ORDER BY etichetta;
MATCH ()-[r]->() RETURN type(r) AS tipo, count(*) AS totale ORDER BY tipo;
```

| Controllo | Valore atteso |
|---|---:|
| Edizioni | 1.000 |
| Nodi | 17.372 |
| Relazioni | 18.552 |
| Etichette di nodo | 9 |
| Tipi di relazione | 12 |

Eseguire anche le quattro istruzioni di `controlli.cypher`. I contatori delle violazioni su edizioni, eventi, formati e collegamenti tra fonti devono restituire `0`.

## 4. Applicare vincoli e indici

Su un campione appena importato, `SHOW CONSTRAINTS;` restituisce zero vincoli. `SHOW INDEXES;` mostra i due indici `LOOKUP` predefiniti. Per osservare l'effetto degli indici, eseguire i cinque blocchi seguenti **prima** di applicare lo schema, anteponendo `PROFILE` a ciascuna query.

| Prova | Blocco da eseguire |
|---|---|
| OP1 | `neo4j/queries/punto4/op1.cypher` |
| OP3 | `neo4j/queries/punto4/op3.cypher` |
| OP6 | `neo4j/queries/punto4/op6.cypher` |
| OP7.1 | Primo blocco di `neo4j/queries/punto4/op7.cypher` |
| OP8 | `neo4j/queries/punto4/op8.cypher` |

Eseguire una alla volta le nove istruzioni di `neo4j/schema/vincoli_indici.cypher`. Controllare con `SHOW CONSTRAINTS;` che compaiano `release_id_key`, `artist_id_key`, `track_id_key`, `linked_release_id_key`, `release_source_exists`, `release_country_exists` e `release_year_integer`. Controllare con `SHOW INDEXES;` che gli indici associati alle quattro chiavi e gli indici composti `release_country_year` e `release_op1` risultino `ONLINE`. Se un indice è `POPULATING`, attendere e ripetere il controllo.

I `PROFILE` e le misure nella relazione si riferiscono al catalogo completo.

## 5. Eseguire le query sul campione

In `vinilinkcampione` eseguire un blocco alla volta. La verifica del collegamento fra due edizioni (OP6) si trova in `neo4j/queries/punto4/op6.cypher`. Le query del Punto 5 si trovano in `neo4j/queries/punto5`.

| Operazione | Blocco da eseguire |
|---|---|
| OP1 | `neo4j/queries/punto5/op1.cypher` |
| OP2 | I tre blocchi in `neo4j/queries/punto5/op2.cypher` |
| OP3 | `neo4j/queries/punto5/op3.cypher` |
| OP4 | `neo4j/queries/punto5/op4.cypher` |
| OP7 | I tre blocchi in `neo4j/queries/punto5/op7.cypher` |
| OP8 | `neo4j/queries/punto5/op8.cypher` |
| OP9 | `neo4j/queries/punto5/op9.cypher` |

## 6. File di preparazione e confronto

`neo4j/import/dati/` contiene i CSV di base del campione derivato dall'export MongoDB. `neo4j/import/pronti/` contiene i CSV di nodi e relazioni già trasformati per Neo4j.

`neo4j/import/preparazione/` raccoglie gli script usati per esportare, trasformare e importare il catalogo completo. Due moduli di questa cartella servono anche a `verifica_campione.py` per leggere le intestazioni dei CSV. `genera_campione.py` è lo script usato per costruire il campione a partire dai dati completi. Per la prova qui descritta basta il campione già incluso.

Le query MongoDB usate per il confronto con Neo4j sono in `mongodb/`. Gli output di `explain("executionStats")` sono in `mongodb/explain`.

I tempi riportati nella relazione sono stati misurati sul catalogo completo. Ogni query è stata eseguita 6 volte di seguito: la prima è stata scartata e si riporta la mediana delle altre 5. L'unica eccezione è OP7 in MongoDB, la quale è stata misurata con una sola esecuzione a causa della durata. I file in `mongodb/explain` e `neo4j/profile` contengono l'esecuzione mediana, tranne i file `_prima` e `_dopo`, che documentano la prova degli indici del punto 4.

## 7. Eseguire le query MongoDB sul campione

`mongodb/campione/dati/` contiene i documenti MongoDB delle stesse 1.000 edizioni del campione Neo4j, con i relativi dettagli, supporti, tracce, crediti e artisti. In questo modo le stesse operazioni si possono eseguire sui due database e i risultati sono confrontabili.

Il campione dell'homework 1 resta invariato e non viene usato qui. Come richiesto dalla traccia, contiene 1.000 documenti casuali per ciascuna collezione, estratti in modo indipendente. Un'edizione può quindi comparire senza le proprie tracce o i propri crediti, mentre le query di questo homework seguono proprio quei collegamenti.

Il dataset è lo stesso dell'homework 1: entrambi i campioni provengono dal catalogo completo `music_catalog_structured`, sul quale sono state raccolte le misure della relazione. Il campione serve a verificare le query, non a riprodurre i tempi.

I file sono già inclusi. Sono stati estratti dal catalogo completo con `mongodb/campione/esporta_campione.js`, che legge gli ID delle edizioni da `neo4j/import/dati/releases.csv`:

```powershell
mongosh "mongodb://127.0.0.1:27019" --quiet --file .\mongodb\campione\esporta_campione.js
```

Per la prova servono MongoDB 8.0 e `mongosh`. Usare un'istanza MongoDB locale di prova, vuota. Se `music_catalog_structured` contiene già dei dati, lo script si arresta senza modificarli. Per avviare un'istanza separata, aprire PowerShell in `homework2` e indicare il percorso di `mongod.exe`:

```powershell
$mongod = 'C:\percorso\mongod.exe'
New-Item -ItemType Directory -Force "$env:TEMP\vinilink-mongo" | Out-Null
& $mongod --dbpath "$env:TEMP\vinilink-mongo" --port 27020
```

Lasciare aperta la finestra. In una seconda finestra PowerShell, sempre in `homework2`, importare il campione e creare gli indici:

```powershell
mongosh "mongodb://127.0.0.1:27020" --quiet --file .\mongodb\campione\importa_campione.js
```

| Collezione | Documenti attesi |
|---|---:|
| `releases` | 1.000 |
| `release_details` | 1.000 |
| `media` | 69 |
| `tracks` | 6.432 |
| `release_artists` | 4.515 |
| `track_artists` | 751 |
| `artists` | 3.929 |

Eseguire infine le query. Ogni file stampa i propri risultati:

```powershell
foreach ($op in 'op1', 'op2', 'op3', 'op4', 'op7', 'op8', 'op9') {
    Write-Host "--- $op"
    mongosh "mongodb://127.0.0.1:27020/music_catalog_structured" --quiet --file ".\mongodb\$op.js"
}
```

| Operazione | Risultati attesi sul campione |
|---|---|
| OP1 | 10 edizioni |
| OP2.1, OP2.2, OP2.3 | 2, 26 e 2 tracce |
| OP3 | 2 crediti |
| OP4 | 1 edizione |
| OP7.1, OP7.2, OP7.3 | Cammini di 2, 2 e 4 salti |
| OP8 | 20 edizioni |
| OP9 | 1 artista a una collaborazione, 2 a due collaborazioni |

I valori della relazione si riferiscono al catalogo completo.

## 8. Ricostruire il catalogo completo in Neo4j

Serve il database MongoDB completo dell'homework 1, attivo su `mongodb://127.0.0.1:27019`. Aprire PowerShell in `homework2`, indicare il percorso di `mongoexport` e riutilizzare `$istanza` e `$java` del passo 1.

```powershell
$mongoexport = 'C:\percorso\mongoexport.exe'
python .\neo4j\import\preparazione\esporta_collezioni_base.py --mongoexport $mongoexport
python .\neo4j\import\preparazione\prepara_import.py
python .\neo4j\import\preparazione\prepara_collezioni_aggiuntive.py --mongoexport $mongoexport
```

I tre comandi vanno eseguiti in questo ordine. Esportano le sette collezioni di base, le trasformano e preparano le altre cinque. Con l'istanza Neo4j arrestata, importare il catalogo:

```powershell
& .\neo4j\import\preparazione\importa_vinilink.ps1 -InstancePath $istanza -JavaPath $java -DryRun
& .\neo4j\import\preparazione\importa_vinilink.ps1 -InstancePath $istanza -JavaPath $java
```

Avviare l'istanza e, nel database `system`, eseguire `CREATE DATABASE vinilink IF NOT EXISTS WAIT;`.