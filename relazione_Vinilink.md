––

# Relazione – Vinilink

Componenti: Anna Moccia IE22700048 Maria Angela Mancuso IE22700028

## Dominio e applicazione

Il progetto è un catalogo consultabile delle edizioni musicali in vinile e flexi-disc pubblicate in Unione europea. Sono presenti circa 2,68 milioni di record di edizioni e circa 18,01 milioni di tracce, per un totale di 48,78 milioni di documenti in 12 collezioni: edizioni, artisti, etichette, tracce e supporti, collegati da crediti, numeri di catalogo e collegamenti tra le fonti. Il database unisce MusicBrainz, che fornisce informazioni su artisti, registrazioni e supporti, e Discogs, che descrive nel dettaglio le edizioni fisiche: formato, etichetta, numero di catalogo, genere e stile. Questo archivio può servire a un collezionista che vuole riconoscere una specifica edizione, a chi ricostruisce la discografia di un artista attraverso etichette e paesi diversi, o a chi studia come variano nel tempo e tra stati le edizioni catalogate. Si cercano le edizioni per paese e anno, si consultano tracce e crediti e si passa da una fonte all'altra quando esiste un collegamento esplicito.

## 1\. Operazioni e workload

|ID|Operazione|Tipo (R/W)|Frequenza stimata (A/M/B)|Campi di filtro/ordinamento|Motivazione della stima (1-2 righe)|
|-|-|-|-|-|-|
|OP1|Cercare edizioni per paese e anno|R|A|`releases.country\_code`, `releases.date\_parts.year`|Il modo più semplice e intuitivo per esplorare il catalogo.|
|OP2|Consultare la scaletta di un’edizione e cercare le tracce in una posizione specifica|R|A|`tracks.release\_id`, `tracks.position`, `tracks.\_id`|La scaletta è una parte centrale di un'edizione. La ricerca per posizione permette di individuare direttamente le tracce in una posizione richiesta.|
|OP3|Consultare i crediti artistici di un’edizione|R|M|`release\_artists.release\_id`|I crediti vengono consultati quando l’utente vuole approfondire chi ha partecipato all’edizione e con quale ruolo.|
|OP4|Consultare i dettagli di un’edizione|R|M|`releases.\_id`, `release\_details.\_id`, `release\_labels.release\_id`, `release\_identifiers.release\_id`, `media.release\_id`|Formato, etichetta, numero di catalogo,codici identificativi, genere, stile e dati di pubblicazione aiutano a distinguere edizioni diverse dello stesso titolo.|
|OP5|Passare da una release MusicBrainz alla release Discogs collegata|R|B|`release\_links.musicbrainz\_release\_id`|Il passaggio serve quando si vuole confrontare la scheda rispetto alle due fonti.|
|OP6|Registrare o aggiornare un collegamento tra le fonti dopo averne verificato la coppia|W|B|`release\_links.\_id`, `musicbrainz\_release\_id`, `discogs\_release\_id`|La scrittura avviene quando si verifica un collegamento. L’upsert sulla chiave della coppia evita di creare collegamenti duplicati.|

## 2\. Modellazione

Relazione 1: Release e artisti Cardinalità: molti-a-molti (N:M): una release può avere più artisti e un artista può comparire in più release. Scelta: Referencing con collezione ponte. release\_artists collega l’edizione e l’artista tramite i loro ID e conserva i dettagli del singolo credito: credit\_type, role, name\_at\_credit, name\_variation, join\_phrase e, quando presenti, tracks. Alternativa scartata (eventuale): incorporare gli artisti nella release, perché gli attributi appartengono al credito e il collegamento deve essere percorribile anche dall’artista. Operazioni che motivano la scelta: OP3, lettura dei crediti di un’edizione. Rischio al crescere dei dati: il ponte supera 11,8 milioni di documenti; per comporre la scheda servono letture delle entità collegate. Esempio: release\_artists collega discogs:release:4829 a discogs:artist:5999.

\---

Relazione 2: Release ed etichette Cardinalità: molti-a-molti: una release può riportare più etichette e un’etichetta può comparire su molte release. Scelta: Referencing con collezione ponte. release\_labels conserva un documento per associazione, con label\_name\_at\_release e catalog\_number, che descrivono l’etichetta stampata su quella specifica edizione. Alternativa scartata (eventuale): inserire le etichette in un array di releases, perché il numero di catalogo e il nome stampato appartengono al collegamento e l’etichetta va cercata anche in senso inverso. Operazioni che motivano la scelta: OP4, consultazione dei dettagli dell’edizione. Rischio al crescere dei dati: oltre 3,17 milioni di documenti ponte; il percorso etichetta → release richiede un accesso indicizzato. Esempio: release\_labels collega discogs:release:4829 a discogs:label:791.

\---

Relazione 3: Release, supporti e tracce Cardinalità: una release può avere zero o più tracce e, per MusicBrainz, zero o più supporti; ogni traccia può riferirsi a un supporto tramite media\_id, che è facoltativo. Scelta: Referencing. tracks e media restano documenti separati, così la release non incorpora scalette lunghe e OP2 può leggere le tracce per release. Alternativa scartata (eventuale): incorporare l’intera scaletta nella release, con crescita del documento e aggiornamenti più pesanti. Operazioni che motivano la scelta: OP2, consultazione delle tracce e delle posizioni registrate dalla fonte. Rischio al crescere dei dati: position e duration possono avere rappresentazioni diverse tra le fonti; type può essere nullo. L’ordinamento va interpretato per fonte. media riguarda solo MusicBrainz. Esempio: il documento tracks discogs:release:4829#track:0:0 ha release\_id discogs:release:4829 e posizione A.

\---

Relazione 4: Tracce e artisti Cardinalità: molti-a-molti: una traccia può avere più artisti e un artista può partecipare a molte tracce. Scelta: Referencing con riferimenti duplicati. track\_artists conserva un documento per ogni credito, con il nome al credito e il ruolo. In tracks incorporiamo artist\_ids, che contiene gli id degli artisti e facilita la lettura della scaletta in OP2. Alternativa scartata (eventuale): usare solo tracks.artist\_ids avrebbe conservato gli ID degli artisti, perdendo gli attributi dei singoli crediti, come il nome riportato al credito e il ruolo. Operazioni che motivano la scelta: OP2, consultazione della scaletta con gli artisti associati alle tracce. L’array artist\_ids rende disponibili gli ID già nella lettura delle tracce. La collezione track\_artists permette di recuperare i dettagli dei crediti quando servono. Rischio al crescere dei dati: la relazione è rappresentata sia nell’array sia nel ponte: gli aggiornamenti devono mantenere coerenti entrambi. Esempio: track\_artists collega discogs:release:7212#track:0:0 a discogs:artist:8197.

\---

Relazione 5: Dettagli della release Cardinalità: ogni edizione ha un documento in release\_details con lo stesso \_id di releases. Scelta: modello ibrido. I campi formats ed events contengono sottodocumenti, mentre genres e styles contengono stringhe. Gli identificativi sono in release\_identifiers, collegati tramite release\_id, per supportare ricerche per codice. Alternativa scartata (eventuale): incorporare ogni lista nel documento release: ridurrebbe le letture per la scheda completa, ma renderebbe più variabile e potenzialmente voluminoso il documento. Operazioni che motivano la scelta: OP4 recupera i quattro array con una sola ricerca indicizzata per \_id. Rischio al crescere dei dati: Se gli array crescono, aumenta la dimensione del documento dei dettagli. Esempio: Edizione discogs:release:4829. L’anno di pubblicazione 1995 è incorporato nel documento dell’edizione, nel campo date\_parts.year. La collezione release\_details contiene il formato Vinyl, il genere Electronic e gli stili Tech House e Techno.

\---

Relazione 6: Collegamenti tra le fonti Cardinalità: i collegamenti tra release e tra artisti sono relazioni tra gli identificativi delle due fonti e possono essere uno-a-molti o molti-a-molti. Scelta: Referencing con collezioni ponte. release\_links e artist\_links conservano le coppie di ID e link\_source; \_id è deterministico sulla coppia degli estremi. Alternativa scartata (eventuale): fondere subito record MusicBrainz e Discogs in un’unica entità, perché un link esplicito non prova un’identità uno-a-uno. Operazioni che motivano la scelta: OP5 attraversa il link; OP6 registra o aggiorna una coppia dopo la verifica. Rischio al crescere dei dati: il record di destinazione può essere fuori dal sottoinsieme UE-27 e quindi non comparire in releases o artists. Esempio: release\_links collega musicbrainz:release:4dab480c-cc93-4d35-9186-ddc34813af2f a discogs:release:11320.

\---

## 3\. Validazione

Gli schemi richiedono '\_id' testuali non vuoti e 'source' per la tracciabilità. 'artists' e 'labels' ammettono anagrafiche incomplete. 'releases' limita 'country\_code' ai codici UE-27. 'tracks' accetta posizioni testuali o intere, mentre 'media' richiede posizioni intere positive. Le collezioni ponte richiedono gli id collegati e i link verificano i prefissi per evitare inversioni di fonte. 'release\_details' contiene formati, generi, stili ed eventi. Gli schemi di 'releases' e degli eventi in 'release\_details.events' controllano gli intervalli di 'date\_parts'.

Vincolo non imposto: mese e giorno restano facoltativi per conservare date parziali; il giorno è ammesso solo se è presente il mese.

Esempio di inserimento rifiutato: schema/test\_validazione\_releases.js -> country\_code: "Italia" assente dall’`enum` → 121 Document failed validation

## 4\. CRUD (max 80 parole)

|Operazione|File|OP di riferimento (sezione 1)|
|-|-|-|
|Create|`crud/01\_CREATE.js`|OP2, OP3, OP4|
|Read|`crud/02\_READ.js`|OP1|
|Read|`crud/03\_READ\_SCHEDA.js`|OP2, OP3, OP4|
|Update array|`crud/04\_UPDATE\_ARTISTI.js`|OP2|
|Update dei campi e dell’array annidato|`crud/05\_UPDATE\_RELEASE.js`|OP1, OP4|
|Read|`crud/06\_LINK\_FONTI.js`|OP5|
|Upsert (`updateOne`, `upsert: true`)|`crud/06\_LINK\_FONTI.js`|OP6|
|Delete|`crud/07\_DELETE.js`|OP2, OP3, OP4|

Le prove si svolgono nella stessa sessione mongosh partendo dagli id fittizi definiti una sola volta. In 04, `track\_artists` è la fonte di riferimento e `tracks.artist\_ids` ne conserva una copia, aggiornata separatamente con `$addToSet` e `$pull`. Dopo un’interruzione simulata, `distinct` e `$set` ricostruiscono l’array dal ponte. 05 aggiorna ciascuna coppia (country/`country\_code`, date/`date\_parts`) con updateOne. 06 crea o aggiorna il collegamento con un solo upsert. 07 elimina i documenti di prova.

## 5\. Indici (max 100 parole per indice)

|Indice|OP servite|Stage prima → dopo|docsExamined prima → dopo|keysExamined|nReturned|ms prima → dopo|File explain|
|-|-|-|-|-|-|-|-|
|(releases) country\_code\_1\_date\_parts.year\_1\_title\_1\_\_id\_1|OP1|COLLSCAN + SORT → IXSCAN + FETCH + LIMIT|2.680.724 → 10|0 → 10|10 → 10|4.974 → 0|explain/op1\_prima.json explain/op1\_quattrocampi.json|
|(release\_identifiers) release\_id\_1|OP4|COLLSCAN → IXSCAN + FETCH|5.355.022 → 3|0 → 3|3 → 3|10.865 → 1|explain/op4\_identifiers\_prima.json explain/op4\_identifiers\_dopo.json|
|(release\_labels) release\_id\_1\_label\_id\_1|OP4|COLLSCAN → IXSCAN + FETCH|3.175.654 → 1|0 → 1|1 → 1|2.413 → 5|explain/op4\_r\_labels\_prima.json explain/op4\_r\_labels\_dopo.json|
|(media) release\_id\_1\_position\_1|OP4|COLLSCAN → IXSCAN + FETCH|212.175 → 1|0 → 1|1 → 1|588 → 2|explain/op4\_media\_prima.json explain/op4\_media\_dopo.json|
|(release\_links) musicbrainz\_release\_id\_1|OP5|COLLSCAN → IXSCAN + FETCH|174.900 → 1|0 → 1|1 → 1|452 → 1|explain/op5\_link\_music\_prima.json explain/op5\_link\_music\_dopo.json|
|(tracks) release\_id\_1\_position\_1|OP2|COLLSCAN → IXSCAN + FETCH|18.012.319 → 3|0 → 3|3 → 3|50.003 → 19|explain/op2\_track\_prima.json explain/op2\_track\_composto.json|
|(track\_artists) track\_id\_1\_artist\_id\_1|OP2|COLLSCAN + PROJECTION\_SIMPLE → IXSCAN + PROJECTION\_COVERED|2.560.350 → 0|0 → 2|2 → 2|6.796 → 22|explain/op2\_trackartist\_prima.json explain/op2\_trackartist\_dopo.json|
|(release\_artists) release\_id\_1\_artist\_id\_1|OP3|COLLSCAN → IXSCAN + FETCH|11.877.337 → 4|2 → 4|2 → 2|27.493 → 115|explain/op3\_r\_artists\_prima.json explain/op3\_r\_artists\_dopo.json|
|(release\_artists) artist\_id\_1\_release\_id\_1|Q3 (OP3)|COLLSCAN → IXSCAN + FETCH|11.877.335 → 2.362|0 → 2.362|2.362 → 2.362|39.596 → 698|explain/explain-6/query3\_prima.json explain/explain-6/query3\_dopo.json|
|(release\_details) mb\_events\_year\_1|Q4 (OP4)|COLLSCAN → IXSCAN + FETCH|2.515.480 → 352|0 → 352|10 → 10|16.587 → 18|explain/explain-6/query4\_prima.json explain/explain-6/query4\_dopo.json|
|(release\_labels) label\_id\_1\_release\_id\_1|Pipeline 3|COLLSCAN + GROUP → IXSCAN + FETCH + GROUP|3.175.654 → 59|0 → 59|58 → 58|4.835 → 86|explain/explain-6/pipeline3\_prima.json explain/explain-6/pipeline3\_dopo.json|

Indici composti – ordine dei campi (se ESR):

* releases.country\_code\_1\_date\_parts.year\_1\_title\_1\_\_id\_1 (OP1): country\_code e date\_parts.year sono i filtri di uguaglianza (E–E). Seguono title e \_id per l’ordinamento richiesto e risolvono le parità di titolo (S–S). L'ordine, quindi, è E-E-S-S. Con country\_code in testa, è possibile eseguire ricerche per solo paese.
* release\_labels.release\_id\_1\_label\_id\_1 (OP4): release\_id viene per primo perchè la query recupera tutte le etichette di un'edizione. Il secondo campo label\_id permette di cercare anche una specifica coppia edizione–etichetta.
* media.release\_id\_1\_position\_1 (OP4): release\_id viene per primo per selezionare i supporti dell’edizione. A parità di release\_id, position può servirne l’ordinamento.
* tracks.release\_id\_1\_position\_1 (OP2): release\_id viene per primo per servire il $match iniziale. Il secondo campo, position, può supportare l’ordinamento per posizione. Nella pipeline (queries/pipeline/pipeline1.js), il $sort resta perché l'ordine della scaletta è calcolato a partire da \_id.
* release\_artists.release\_id\_1\_artist\_id\_1 (OP3): release\_id viene per primo per recuperare tutti i crediti di un’edizione. Il secondo campo, artist\_id, permette la ricerca per coppia edizione–artista. Il $lookup usa l’indice \_id della collezione artists. Indice studiato tramite una pipeline (queries/pipeline/pipeline2.js)
* release\_artists.artist\_id\_1\_release\_id\_1 (Q3): artist\_id viene per primo perché la query cerca per uguaglianza tutti i crediti di un artista. Il secondo campo è release\_id il quale permette di restringere la ricerca a una singola edizione dell’artista.
* release\_labels.label\_id\_1\_release\_id\_1 (OP4): label\_id viene per primo perché la pipeline 3 seleziona per uguaglianza tutte le associazioni dell’etichetta scelta. Il secondo campo dell'indice è poi release\_id il quale permette di cercare una specifica coppia etichetta–edizione. Indice studiato tramite una pipeline (queries/pipeline/pipeline3.js)
* track\_artists.track\_id\_1\_artist\_id\_1 (OP2): track\_id viene per primo perché la query seleziona i crediti di una traccia precisa. artist\_id viene dopo e copre la proiezione.

Indice scartato (e perché):

* `tracks.release\_id\_1` composto da `release\_id`. Per leggere l’intera scaletta, il singolo e il composto esaminano lo stesso numero di chiavi e documenti. Mentre, la ricerca per edizione e posizione, l'indice composto permette di utilizzare entrambi i campi e riduce da tre a una le chiavi e i documenti esaminati, a parità di risultato. Abbiamo quindi mantenuto il composto perché è più performante e coerente per OP2. (explain/op2\_track\_singolo.json)
* `release.country\_code\_1\_date\_parts.year\_1` composto da `country\_code` e `date\_parts.year`. Con questo indice, sono state esaminate 5.179 chiavi e 5.179 documenti. Poi è stato eseguito un SORT per selezionare le prime dieci edizioni per titolo e \_id. Utilizzare, invece, l'indice a quattro campi `country\_code\_1\_date\_parts.year\_1\_title\_1\_\_id\_1` permette a MongoDB di fermarsi al decimo risultato, esaminando 10 chiavi e 10 documenti. Quindi, a parità di risultati, il tempo è passato da 117 ms a 0 ms. Per questa ragione è stato scartato `release.country\_code\_1\_date\_parts.year\_1`. (explain/op1\_duecampi.json)

## 6\. Query e aggregation

Query: Q1 Edizioni italiane del 1995 | queries/query1.js Q2 Vinili Discogs da 12 pollici con due stili | queries/query2.js Q3 Crediti di un artista | queries/query3.js Q4 Quali edizioni risultano pubblicate in Austria o Germania tra ottobre e dicembre 1998 | queries/query4.js

Pipeline:

pipeline1.js:

|Stage|Ruolo|
|-|-|
|`$match`|Seleziona le tracce dell’edizione tramite `release\_id`|
|`$set`|Estrae dall’`\_id` i due valori che indicano l’ordine del supporto e della traccia|
|`$set`|Converte i due valori in interi per consentirne l’ordinamento|
|`$sort`|Ordina prima per supporto e poi per traccia|
|`$unset`|Rimuove i campi temporanei creati dal risultato|

L'ordine degli stage influisce sulle prestazioni? Sì: il $match iniziale sfrutta il prefisso release\_id dell’indice composto quindi limita i calcoli e l’ordinamento solo alle tracce dell'edizione.

pipeline2.js:

|Stage|Ruolo|
|-|-|
|`$match`|Seleziona i crediti dell’edizione tramite release\_id|
|`$lookup`|Collega release\_artists.artist\_id a artists.\_id per recuperare il documento dell’artista|
|`$project`|Mostra tipo di credito, ruolo, nome associato al credito e il nome dell’artista|

L’ordine influisce sulle prestazioni? Sì: il $match iniziale sfrutta il composto con release\_id come primo campo e passa al $lookup solo i crediti dell’edizione.

pipeline3.js:

|Stage|Ruolo|
|-|-|
|`$match`|Seleziona le associazioni dell’etichetta tramite label\_id|
|`$group`|Riunisce in un documento per edizione i numeri di catalogo distinti dell’etichetta|
|`$lookup`|Recupera la scheda di ciascuna edizione da releases|
|`$unwind`|Estrae l’array prodotto dal collegamento e conserva le edizioni presenti nel catalogo|
|`$project`|Mostra id, titolo, paese e numeri di catalogo|

L’ordine influisce sulle prestazioni? Sì: il $match usa l’indice con label\_id in testa e il $group riduce a uno per edizione i documenti passati al $lookup.

pipeline4.js:

|Stage|Ruolo|
|-|-|
|`$match`|Seleziona Francia e Spagna negli anni 1980–1989 e include i record senza anno degli stessi paesi|
|`$group`|Conta i documenti per paese e anno, usando un gruppo separato per l’anno mancante|
|`$facet`|Produce tre viste a partire dagli stessi conteggi|
|perDecennio `$match`|Seleziona i gruppi con anno noto|
|perDecennio `$group`|Somma i conteggi annuali per paese e decennio, realizzando il roll-up|
|perDecennio `$sort`|Ordina i totali per paese e decennio|
|perAnno `$match`|Seleziona i gruppi con anno noto per il dettaglio annuale, o drill-down|
|perAnno `$sort`|Ordina i conteggi per paese e anno|
|senzaAnno `$match`|Seleziona i gruppi dei documenti senza anno, che non possono essere attribuiti al decennio|
|senzaAnno `$sort`|Ordina i conteggi per paese|

L’ordine influisce sulle prestazioni? Sì: il $match iniziale può sfruttare il composto di OP1 e il $group riduce i documenti a pochi gruppi prima di passarli ai tre rami di $facet.

pipeline5.js:

|Stage|Ruolo|
|-|-|
|`$match`|Seleziona le edizioni Discogs di Austria e Italia dal 1990 al 2009|
|`$lookup`|Recupera release\_details tramite lo stesso \_id dell’edizione|
|`$set`|Estrae il documento dei dettagli dall’array del $lookup|
|`$match`|Richiede che uno stesso elemento di formats sia Vinyl e riporti la dimensione 12"|
|`$project`|Seleziona il paese, calcola il decennio e rimuove gli stili duplicati nella stessa edizione|
|`$unwind`|Produce una riga per ogni stile distinto dell’edizione|
|`$group`|Conta le edizioni per paese, decennio e stile|
|`$group`|Seleziona con $topN fino a cinque stili per paese e decennio, in base al numero di edizioni|
|`$sort`|Ordina le classifiche per paese e decennio|

L’ordine influisce sulle prestazioni? Sì: il $match iniziale riduce le edizioni da collegare. Dopo il $lookup, $set estrae il documento dei dettagli e il secondo $match seleziona le edizioni con un formato Vinyl da 12 pollici.

pipeline6.js:

|Stage|Ruolo|
|-|-|
|Discogs `$match`|Seleziona le edizioni Discogs di Austria e Italia dal 1990 al 2009|
|Discogs `$lookup`|Recupera il documento di release\_details con lo stesso \_id dell’edizione|
|Discogs `$set`|Estrae il documento dei dettagli dall’array del $lookup|
|Discogs `$match`|Mantiene le edizioni con almeno un elemento di formats che sia Vinyl e riporti la dimensione 12"|
|`$unionWith`|Aggiunge al risultato intermedio le edizioni selezionate nel ramo MusicBrainz|
|MusicBrainz `$match`|Seleziona le edizioni MusicBrainz negli stessi paesi e nello stesso periodo|
|MusicBrainz `$lookup`|Recupera i supporti dell’edizione da media tramite release\_id|
|MusicBrainz `$match`|Mantiene una sola riga per edizione con almeno un supporto di formato 12" Vinyl|
|MusicBrainz `$unset`|Rimuove l’array temporaneo 'supporti'|
|`$group`|Conta i record di edizione per paese, decennio e fonte|
|`$project`|Restituisce paese, decennio, fonte e conteggio|
|`$sort`|Ordina i risultati per paese, decennio e fonte|

L’ordine degli stage influisce sulle prestazioni? Sì: i $match iniziali riducono le edizioni da collegare e applicare il filtro sul formato dopo il $lookup di uguaglianza ha consentito l’uso di EQ\_LOOKUP in entrambi i rami.

## 7\. Riflessione critica e uso dell'AI (max 250 parole)

Parti in cui è stata usata l'AI: come supporto per predisporre i comandi e gli script usati per scaricare e importare i dump e per scrivere e controllare il codice degli indici (che avevamo inizialmente fatto con l'interfaccia di MongoDB Compass). Abbiamo eseguito le procedure e verificato i risultati sul database.

Un suggerimento rifiutato e perché: non abbiamo aggiunto un indice semplice su tracks.release\_id, perché l’indice composto esistente {release\_id: 1, position: 1} lo copre già come prefisso; il nuovo indice non avrebbe eliminato l’ordinamento calcolato dalla pipeline OP2.

La scelta che ci convince meno: riportare gli ID degli artisti sia nel campo tracks.artist\_ids sia nella collezione track\_artists. Così OP2 trova gli artisti direttamente insieme alle tracce; track\_artists conserva anche i ruoli e i nomi dei crediti. Il rischio è che i due punti contengano informazioni diverse dopo una modifica. Per evitarlo, consideriamo track\_artists il riferimento: la CRUD 04 aggiorna tracks.artist\_ids leggendo gli ID da lì. Non abbiamo misurato se la lettura più semplice giustifica la duplicazione.

