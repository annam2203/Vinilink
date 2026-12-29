# Relazione HW2 – Vinilink

Componenti: Anna Moccia IE22700048 Maria Angela Mancuso IE22700028

## 1\. Workload esteso

| ID | Operazione | Tipo (R/W) | Frequenza stimata | Campi di filtro/ordinamento | Motivazione della stima (1 riga) |
| :---- | :---- | :---- | :---- | :---- | :---- |
| OP1 | Cercare edizioni pubblicate in un paese e in un anno | R | Alta | Filtri `Release.country_code` e `Release.year`. Ordine per `Release.title`, poi `Release.id`. | Paese e anno sono due criteri semplici e intuitivi per esplorare il catalogo. |
| OP2 | Consultare la scaletta di un’edizione per supporto e cercare una traccia in una posizione specifica | R | Alta | Filtro per `Release.id` e, se richiesto, per `Track.position`. Tracce nell’ordine della scaletta, per supporto e posizione. | La scaletta è centrale nella scheda dell’edizione e la posizione aiuta a individuare una traccia. |
| OP3 | Consultare i crediti artistici di un’edizione | R | Media | Filtro su `Release.id`. Dall’edizione si segue `HAS_CREDIT` verso i nodi `Artist`. | I crediti servono quando l’utente vuole approfondire chi ha partecipato all’edizione e con quale ruolo. |
| OP4 | Consultare generi, stili e formati di un’edizione | R | Media | Filtro su `Release.id`, sulla fonte, sulla presenza di tutti gli stili richiesti e di almeno un formato con il nome e la descrizione richiesti. Si seguono `HAS_DETAILS` e `HAS_FORMAT` e si restituiscono tutti i formati in ordine di `ReleaseFormat.position`. | Generi, stili e formati aiutano a verificare le caratteristiche di un’edizione. |
| OP6 | Verificare se due schede di edizione, una MusicBrainz e una Discogs, sono già collegate | R | Bassa | Filtro su `LINKED_RELEASE.id`, costruito a partire dagli id delle due schede. Direzione del collegamento da MusicBrainz a Discogs. | È la verifica che nell'Homework 1 precedeva l'upsert di OP6. OP5 segue lo stesso collegamento. |
| OP7 | Trovare il cammino più breve tra due artisti attraverso i crediti delle edizioni, entro un massimo di 6 salti | R | Bassa | Filtro su `Artist.id` per l’artista di partenza e per quello di arrivo. Si percorre `HAS_CREDIT` in entrambi i versi e si restituisce un solo cammino minimo. | L’utente usa questa funzione per ricostruire il legame tra due artisti specifici a partire dalle edizioni e dai crediti intermedi. |
| OP8 | Trovare altre edizioni in cui è accreditato, nell'edizione stessa, almeno uno degli artisti di una traccia scelta | R | Media | Filtro su `Track.id`, si recuperano gli artisti tramite `HAS_TRACK_CREDIT` e si risale alle edizioni tramite `HAS_CREDIT`. Si ordinano i risultati per numero di artisti, poi per titolo e id, limite 20 edizioni. | Chi consulta una scaletta può voler scoprire altre edizioni a cui hanno partecipato gli artisti della traccia scelta. |
| OP9 | Contare gli artisti raggiungibili da un artista entro due collaborazioni | R | Bassa | Filtro su `Artist.id`. Si percorre `HAS_CREDIT` in entrambi i versi, da 1 a 4 salti, escludendo il segnaposto «Various». Ordine per numero di collaborazioni. | L'utente la usa per esplorare la rete di un artista, senza conoscere già il secondo artista come in OP7. |

## 2\. Modellazione a grafo (max 120 parole per elemento)

Diagramma: `Diagramma.png`

### Nodi

**Elemento del dominio — Edizione (Release)**

- **Scelta.** Ogni record di edizione MusicBrainz o Discogs è un nodo `Release` con proprietà `id`, `source`, `title`, `country_code` e `year`.  
- **Alternativa scartata.** Paese e anno potevano essere modellati come nodi condivisi, collegati alle edizioni. In OP1 entrambi servono come filtri, quindi li abbiamo mantenuti come proprietà di Release.  
- **Operazioni che motivano la scelta.** OP1 filtra le edizioni. OP2, OP3 e OP4 partono dall’edizione. OP6 verifica se due schede sono collegate. OP7 attraversa le edizioni e OP8 le restituisce.  
- **Rischio al crescere dei dati.** Molti crediti per edizione aumentano le relazioni da leggere in OP3 e i percorsi da esplorare in OP7.

**Elemento del dominio — Artista (Artist)**

- **Scelta.** L’artista è un nodo con `id`, `name`, `source` e `source_artist_id`. Gli identificativi distinguono le schede delle due fonti.  
- **Alternativa scartata.** Salvare soltanto il nome nei crediti renderebbe difficile distinguere due artisti omonimi. Il nodo `Artist` permette di collegare ogni credito alla scheda dell’artista tramite un id.  
- **Operazioni che motivano la scelta.** OP3 legge il nome dell’artista. OP7 usa due artisti come estremi del cammino, OP9 parte da uno solo. OP8 conta gli artisti distinti tramite `Artist.id`.  
- **Rischio al crescere dei dati.** SST (8), con 14.478 crediti, e «Various», segnaposto per le raccolte, con 136.553, sono supernodi: moltiplicano le diramazioni in OP7 e OP8. «Various» può inoltre collegare artisti senza una vera collaborazione.

**Elemento del dominio — Traccia (Track)**

- **Scelta.** Ogni record di una traccia in un’edizione è un nodo con il proprio id. Titolo, posizione e durata sono proprietà. La lista `artist_ids` viene conservata insieme alle relazioni di credito.  
- **Alternativa scartata.** Incorporare le tracce nell’edizione manterrebbe compatta la scheda, ma renderebbe meno diretto partire da una singola traccia e raggiungere i suoi artisti.  
- **Operazioni che motivano la scelta.** OP2 recupera le tracce della scaletta e filtra per posizione. OP8 seleziona la traccia tramite `Track.id` e ne segue i crediti.  
- **Rischio al crescere dei dati.** Il numero di diramazioni da una traccia dipende dai suoi crediti. L’espansione più ampia può avvenire quando si raggiunge un artista molto accreditato.

**Elemento del dominio — Etichetta discografica (Label)**

- **Scelta.** L’etichetta discografica è un nodo con `id`, `name`, `source` e `source_label_id`.  
- **Alternativa scartata.** Copiare il nome dell’etichetta nelle edizioni ripeterebbe l’anagrafica e renderebbe più difficile distinguere etichette omonime.  
- **Operazioni che motivano la scelta.** L’anagrafica dell’etichetta è condivisa dalle edizioni pubblicate dalla stessa etichetta.  
- **Rischio al crescere dei dati.** Partire da un’etichetta con molte edizioni associate può richiedere di attraversare numerosi collegamenti.

**Elemento del dominio — Supporto fisico (Medium)**

- **Scelta.** Il supporto è un nodo con `id`, `position`, `format`, `title` e `track_count`. Rappresenta un supporto specifico di un’edizione.  
- **Alternativa scartata.** Copiare il numero e il formato del supporto in ogni traccia ripeterebbe quelle informazioni e renderebbe meno esplicita la struttura delle edizioni con più supporti.  
- **Operazioni che motivano la scelta.** OP2 raggruppa le tracce per supporto.  
- **Rischio al crescere dei dati.** Il grado del nodo dipende dalle tracce sul singolo supporto. Le nuove edizioni aggiungono nodi `Medium` distinti.

**Elemento del dominio — Dettagli dell’edizione (ReleaseDetails)**

- **Scelta.** Il documento dei dettagli diventa un nodo `ReleaseDetails` collegato alla propria edizione. `genres` e `styles` sono proprietà lista.  
- **Alternativa scartata.** Accorpare i dettagli in `Release` ridurrebbe di un salto la loro consultazione. Il nodo separato conserva il raggruppamento del modello MongoDB e raccoglie i collegamenti a formati ed eventi.  
- **Operazioni che motivano la scelta.** OP4 legge generi e stili dai dettagli dell’edizione e accede ai formati associati.  
- **Rischio al crescere dei dati.** Il grado dipende dai formati e dagli eventi della singola edizione. I generi e gli stili sono liste, non aggiungono diramazioni.

**Elemento del dominio — Formato dell’edizione (ReleaseFormat)**

- **Scelta.** Ogni elemento di `release_details.formats` diventa un nodo con proprietà come `name`, `quantity`, `descriptions` e `position`.  
- **Alternativa scartata.** Un singolo campo testuale sull’edizione perderebbe l’associazione tra nome, quantità e descrizioni di ciascun formato.  
- **Operazioni che motivano la scelta.** OP4 mostra le caratteristiche dei singoli formati, come quantità e descrizioni.  
- **Rischio al crescere dei dati.** Il nodo rappresenta una singola occorrenza di formato. Le edizioni con lo stesso valore, per esempio Vinyl, rimangono distribuite su occorrenze distinte.

**Elemento del dominio — Evento di pubblicazione (ReleaseEvent)**

- **Scelta.** Ogni elemento di `release_details.events` diventa un nodo. Data, area e codici paese sono proprietà dell’evento. Le componenti di `date_parts` diventano `year`, `month` e `day`.  
- **Alternativa scartata.** Una sola data sul nodo `Release` sarebbe sufficiente per un filtro sintetico, ma perderebbe la distinzione tra più eventi con date e luoghi diversi.  
- **Operazioni che motivano la scelta.** Il nodo conserva data e luogo di ciascun evento di pubblicazione dell’edizione.  
- **Rischio al crescere dei dati.** Una scheda con molti eventi aumenta il costo di recuperarli tutti. Ogni evento appartiene ai dettagli di una singola edizione.

**Elemento del dominio — Identificativo (Identifier)**

- **Scelta.** Ogni identificativo è un nodo con `id`, `type`, `value` e `description`, collegato all’edizione.  
- **Alternativa scartata.** Una lista di soli valori sull’edizione perderebbe l’associazione tra codice, tipo e descrizione.  
- **Operazioni che motivano la scelta.** Il nodo associa a ciascun codice il tipo, il valore e la descrizione.  
- **Rischio al crescere dei dati.** Edizioni con molti codici hanno più relazioni in uscita. La ripetizione dello stesso valore su schede diverse, da sola, non concentra le relazioni su un unico nodo.

### Relazioni

**Elemento del dominio — Credito artistico dell’edizione (HAS\_CREDIT)**

- **Scelta.** Relazione diretta da `Release` ad `Artist`. `credit_type`, `role` e `name_at_credit` descrivono l’accredito dell’artista in quella specifica edizione.  
- **Alternativa scartata.** Un nodo intermedio `Credit` potrebbe conservare gli stessi dati, ma porterebbe da uno a due i salti tra edizione e artista.  
- **Operazioni che motivano la scelta.** OP3 legge i crediti. OP7 e OP9 alternano artisti ed edizioni. OP8 raggiunge le edizioni che accreditano direttamente un artista della traccia scelta.  
- **Rischio al crescere dei dati.** Percorrere la relazione al contrario da un artista molto accreditato apre molte diramazioni. Però, il limite di sei salti di OP7 limita la profondità della ricerca.

**Elemento del dominio — Credito artistico della traccia (HAS\_TRACK\_CREDIT)**

- **Scelta.** Relazione diretta da `Track` ad `Artist`, con proprietà del credito come `role`, `name_at_credit` e `join_phrase`.  
- **Alternativa scartata.** Usare soltanto la lista `artist_ids` consentirebbe di leggere gli ID dalla traccia. Per risalire dall’artista alle altre tracce servirebbe una ricerca sulla lista, e i dati specifici del credito richiederebbero una rappresentazione separata.  
- **Operazioni che motivano la scelta.** OP8 segue `HAS_TRACK_CREDIT` dalla traccia di partenza ai suoi artisti. Da questi raggiunge le edizioni candidate tramite `HAS_CREDIT`.  
- **Rischio al crescere dei dati.** Un artista accreditato in molte edizioni aumenta il numero di edizioni candidate. OP8 conta ogni artista una sola volta per edizione.

**Elemento del dominio — Appartenenza della traccia all’edizione (HAS\_TRACK)**

- **Scelta.** Relazione diretta da `Release` a `Track`, ricavata da `tracks.release_id`.  
- **Alternativa scartata.** Passare sempre per `Medium` aggiungerebbe un salto e lascerebbe senza percorso le tracce prive di `media_id`.  
- **Operazioni che motivano la scelta.** OP2 include le tracce prive di un supporto associato. OP8 usa `HAS_TRACK` per individuare l'edizione di partenza ed escluderla dai risultati.  
- **Rischio al crescere dei dati.** Un’edizione con una scaletta lunga ha molte relazioni in uscita. Nella direzione inversa, ogni traccia risale all’edizione indicata dal proprio `release_id`.

**Elemento del dominio — Appartenenza del supporto all’edizione (HAS\_MEDIUM)**

- **Scelta.** Relazione diretta da `Release` a `Medium`, ricavata da `media.release_id`.  
- **Alternativa scartata.** Ricavare i supporti dalle sole tracce renderebbe la consultazione dipendente dalla presenza di tracce associate a ciascun supporto.  
- **Operazioni che motivano la scelta.** OP2 segue la relazione per trovare i supporti dell’edizione e consultarne le tracce.  
- **Rischio al crescere dei dati.** Il numero di rami dipende dai supporti della singola edizione. Le edizioni con molti supporti richiedono più espansioni.

**Elemento del dominio — Appartenenza della traccia al supporto (CONTAINS\_TRACK)**

- **Scelta.** Relazione da `Medium` a `Track`, creata quando è presente `tracks.media_id`.  
- **Alternativa scartata.** Conservare il solo `media_id` come proprietà richiederebbe una ricerca sulle tracce per ricostruire la scaletta di un supporto.  
- **Operazioni che motivano la scelta.** OP2 raggiunge le tracce di ogni specifico supporto passando da `Medium`.  
- **Rischio al crescere dei dati.** Un supporto con molte tracce aumenta il costo di leggere la scaletta completa. Le diramazioni rimangono circoscritte al singolo supporto.

**Elemento del dominio — Collegamento ai dettagli (HAS\_DETAILS)**

- **Scelta.** Relazione diretta da `Release` a `ReleaseDetails`, creata facendo corrispondere l’ID dell’edizione a quello del documento dei dettagli.  
- **Alternativa scartata.** Mantenere soltanto l’ID comune richiederebbe una ricerca per proprietà per recuperare i dettagli. Il legame esplicito rende navigabili anche i rami di formati ed eventi.  
- **Operazioni che motivano la scelta.** OP4 segue la relazione per leggere generi e stili e raggiungere i formati.  
- **Rischio al crescere dei dati.** Nel modello importato il legame raggiunge un solo nodo di dettagli per edizione. Le ulteriori diramazioni partono da quel nodo.

**Elemento del dominio — Associazione al formato (HAS\_FORMAT)**

- **Scelta.** Relazione da `ReleaseDetails` a `ReleaseFormat`, una per ogni elemento dell’array MongoDB formats.  
- **Alternativa scartata.** Un nodo condiviso per ogni nome di formato accorperebbe occorrenze con lo stesso nome. Quantità, posizione e descrizioni di ciascuna occorrenza andrebbero conservate separatamente.  
- **Operazioni che motivano la scelta.** OP4 raggiunge dai dettagli ciascuna occorrenza di formato da mostrare nella scheda.  
- **Rischio al crescere dei dati.** L’espansione dipende dai formati di una singola edizione. Un valore comune come Vinyl non crea da solo un nodo condiviso ad alto grado.

**Elemento del dominio — Associazione all’evento (HAS\_RELEASE\_EVENT)**

- **Scelta.** Relazione da `ReleaseDetails` a `ReleaseEvent`, una per ogni elemento dell’array MongoDB events.  
- **Alternativa scartata.** Salvare gli eventi soltanto come JSON nei dettagli conserverebbe il contenuto, ma richiederebbe l’elaborazione del JSON per interrogare i singoli eventi.  
- **Operazioni che motivano la scelta.** La relazione collega i dettagli dell’edizione alle singole occorrenze degli eventi di pubblicazione.  
- **Rischio al crescere dei dati.** Il numero di rami cresce con gli eventi registrati per quella specifica edizione.

**Elemento del dominio — Associazione all’identificativo (HAS\_IDENTIFIER)**

- **Scelta.** Relazione diretta da `Release` a `Identifier`, ricavata da `release_identifiers.release_id`.  
- **Alternativa scartata.** Salvare l’ID dell’edizione come semplice proprietà dell’identificativo richiederebbe una ricerca per proprietà per recuperare tutti i codici di una scheda.  
- **Operazioni che motivano la scelta.** La relazione permette di risalire dall’edizione ai suoi identificativi.  
- **Rischio al crescere dei dati.** Recuperare tutti i codici richiede di seguire un ramo per identificativo. Il costo cresce con i codici associati alla singola edizione.

**Elemento del dominio — Associazione all’etichetta (ISSUED\_BY)**

- **Scelta.** Relazione diretta da `Release` a `Label`. `catalog_number` e `label_name_at_release` descrivono l’associazione con quella specifica edizione.  
- **Alternativa scartata.** Assegnare il numero di catalogo all’anagrafica dell’etichetta confonderebbe i numeri relativi a edizioni diverse.  
- **Operazioni che motivano la scelta.** La relazione associa l’etichetta all’edizione e conserva il numero di catalogo della coppia.  
- **Rischio al crescere dei dati.** Partire da un’etichetta con molte edizioni associate può richiedere di attraversare numerosi collegamenti.

**Elemento del dominio — Collegamento tra edizioni delle due fonti (LINKED\_RELEASE)**

- **Scelta.** Relazione da una `Release` MusicBrainz a una `Release` Discogs. Proprietà come `id` e `link_source` identificano il collegamento e ne documentano la provenienza.  
- **Alternativa scartata.** Fondere le due schede in un nodo unico richiederebbe di risolvere eventuali differenze tra le fonti e renderebbe meno esplicita la coppia verificata.  
- **Operazioni che motivano la scelta.** OP6 verifica l'esistenza del collegamento tra due schede identificate.  
- **Rischio al crescere dei dati.** Una scheda con più collegamenti aumenta le diramazioni nelle ricerche che seguono questo tipo di relazione. OP6 opera sulla coppia specificata.

**Elemento del dominio — Collegamento tra artisti delle due fonti (`LINKED_ARTIST`)**

- **Scelta.** Relazione da un nodo `Artist` MusicBrainz a un nodo `Artist` Discogs. Rende esplicita la corrispondenza tra le due schede e ne conserva la provenienza in `link_source`.  
- **Alternativa scartata.** Fondere le due schede in un unico nodo richiederebbe di riconciliare identificativi, anagrafiche e crediti delle due fonti.  
- **Operazioni che motivano la scelta.** La relazione conserva le corrispondenze della collezione MongoDB `artist_links`.  
- **Rischio al crescere dei dati.** Un’eventuale ricerca tra le fonti dovrebbe esaminare più relazioni per le schede con molte corrispondenze. Gli attraversamenti di OP7 e OP8 seguono i legami di credito.

---

**Corrispondenza tra i modelli**

| Elemento MongoDB | Elemento Neo4j | Cosa cambia |
| :---- | :---- | :---- |
| Documento `releases` | Nodo `Release` | Ogni documento diventa un nodo. `_id` diventa `id`, mentre titolo, fonte e codice paese sono proprietà del nodo. |
| Sottodocumento `releases.date_parts` | Proprietà `Release.year` | L’anno viene estratto dal sottodocumento e salvato come intero sul nodo `Release`. |
| Sottodocumenti `releases.source_metadata`, `releases.filter_scope` e `releases.details` | Esclusi dalla migrazione | Questi sottodocumenti restano in MongoDB. Il nodo `ReleaseDetails` deriva dai documenti della collezione separata `release_details`. |
| Documento `artists` | Nodo `Artist` | Ogni documento artista diventa un nodo. `_id` diventa `id`. Nome, fonte e identificativo nella fonte sono proprietà del nodo. |
| Documento `labels` | Nodo `Label` | L’anagrafica dell’etichetta diventa un nodo a cui possono essere collegate più edizioni. |
| Sottodocumenti `artists.source_details` e `labels.source_details` | Esclusi dalla migrazione | I dettagli originali della fonte restano in MongoDB. Nel grafo, `Artist` e `Label` conservano ID, nome, fonte e identificativo nella fonte. |
| Documento `tracks` | Nodo `Track` | Ogni traccia diventa un nodo con un proprio `id`. Titolo, posizione e durata sono proprietà del nodo. |
| Riferimento `tracks.release_id` | `(:Release)-[:HAS_TRACK]->(:Track)` | Il riferimento diventa un collegamento diretto dall’edizione alla traccia. |
| Riferimento `tracks.media_id` | `(:Medium)-[:CONTAINS_TRACK]->(:Track)` | Quando `media_id` è presente, il supporto viene collegato alla traccia. |
| Array di riferimenti `tracks.artist_ids` | Proprietà lista `Track.artist_ids` | Gli ID degli artisti rimangono una lista di stringhe sulla traccia. Per attraversare i crediti, OP8 usa le relazioni `HAS_TRACK_CREDIT` create dai documenti `track_artists`. |
| Documento `media` | Nodo `Medium` e relazione `HAS_MEDIUM` in uscita da `Release` | Ogni supporto diventa un nodo con proprietà come posizione e formato. `release_id` individua l’edizione da cui parte `HAS_MEDIUM`. |
| Sottodocumenti `tracks.source_details` e `media.source_details` | Proprietà `source_details_json` | Quando contengono dati, i sottodocumenti vengono conservati come testo JSON sul rispettivo nodo `Track` o `Medium`. |
| Documento `release_details` | Nodo `ReleaseDetails` e relazione `HAS_DETAILS` in uscita da `Release` | Il documento diventa un nodo. L’ID condiviso con l’edizione permette di creare il collegamento `HAS_DETAILS`. |
| Array `release_details.genres` e `release_details.styles` | Proprietà lista di `ReleaseDetails` | Generi e stili rimangono liste di stringhe, salvate come proprietà del nodo `ReleaseDetails`. |
| Sottodocumenti dell’array `release_details.formats` | Nodi `ReleaseFormat` e relazioni `HAS_FORMAT` | Ogni voce di formato diventa un nodo collegato a `ReleaseDetails`. Nome, quantità e descrizioni diventano proprietà. La voce originale è conservata in `format_json`. |
| Sottodocumenti dell’array `release_details.events` | Nodi `ReleaseEvent` e relazioni `HAS_RELEASE_EVENT` | Ogni evento diventa un nodo collegato a `ReleaseDetails`. Anno, mese e giorno, quando disponibili, diventano proprietà distinte. La voce originale è conservata in `event_json`. |
| Documento `release_identifiers` | Nodo `Identifier` e relazione `HAS_IDENTIFIER` in uscita da `Release` | Tipo, valore e descrizione diventano proprietà dell’identificativo. `release_id` individua l’edizione a cui viene collegato. |
| Documento `release_artists` | `(:Release)-[:HAS_CREDIT]->(:Artist)` | `release_id` e `artist_id` individuano i due nodi collegati. Tipo di credito, ruolo e nome riportato nel credito diventano proprietà della relazione. |
| Documento `track_artists` | `(:Track)-[:HAS_TRACK_CREDIT]->(:Artist)` | `track_id` e `artist_id` individuano i due nodi collegati. Il ruolo e il nome riportato nel credito sono conservati sulla relazione. |
| Documento `release_labels` | `(:Release)-[:ISSUED_BY]->(:Label)` | `release_id` e `label_id` individuano l’edizione e l’etichetta. Numero di catalogo e nome dell’etichetta riportato nell’edizione sono proprietà della relazione. |
| Documento `release_links` | `(:Release)-[:LINKED_RELEASE]->(:Release)` | Gli ID individuano le due schede. La relazione va dalla scheda MusicBrainz a quella Discogs e conserva in `link_source` la provenienza del collegamento. |
| Documento `artist_links` | `(:Artist)-[:LINKED_ARTIST]->(:Artist)` | Gli ID individuano le due schede dello stesso artista. La relazione va dalla scheda MusicBrainz a quella Discogs. |

## 3\. Import (max 100 parole)

| Nodo/relazione | Numero di nodi/relazioni |
| :---- | :---- |
| Nodo `Artist` | 1.793.549 |
| Nodo `Identifier` | 5.355.022 |
| Nodo `Label` | 180.721 |
| Nodo `Medium` | 212.175 |
| Nodo `Release` | 2.680.724 |
| Nodo `ReleaseDetails` | 2.680.724 |
| Nodo `ReleaseEvent` | 197.471 |
| Nodo `ReleaseFormat` | 2.541.224 |
| Nodo `Track` | 18.012.319 |
| **Totale nodi** | **33.653.929** |
| Relazione `CONTAINS_TRACK` | 1.342.418 |
| Relazione `HAS_CREDIT` | 11.877.335 |
| Relazione `HAS_DETAILS` | 2.680.724 |
| Relazione `HAS_FORMAT` | 2.541.224 |
| Relazione `HAS_IDENTIFIER` | 5.355.022 |
| Relazione `HAS_MEDIUM` | 212.175 |
| Relazione `HAS_RELEASE_EVENT` | 197.471 |
| Relazione `HAS_TRACK` | 18.012.319 |
| Relazione `HAS_TRACK_CREDIT` | 2.560.350 |
| Relazione `ISSUED_BY` | 3.175.654 |
| Relazione `LINKED_ARTIST` | 75.879 |
| Relazione `LINKED_RELEASE` | 168.678 |
| **Totale relazioni** | **48.199.249** |

Eventuali trasformazioni e dati persi o duplicati:

`mongoexport` ha estratto i dati da MongoDB e `neo4j-admin database import full` li ha caricati da CSV. I documenti principali sono diventati nodi e i riferimenti e le collezioni ponte sono diventati relazioni. Formati ed eventi incorporati sono diventati nodi distinti. Di `releases.date_parts` è stato importato solo l’anno. `Track.artist_ids` conserva riferimenti già rappresentati da `HAS_TRACK_CREDIT`. Le tracce con supporto sono raggiungibili anche tramite `HAS_MEDIUM` e `CONTAINS_TRACK`. Sono stati esclusi 6.222 collegamenti tra edizioni e 2.397 tra artisti perché uno o entrambi gli estremi erano assenti. Alcuni metadati sorgente sono rimasti fuori dall’esportazione.

## 4\. Vincoli e indici

Vincoli definiti:

Lo schema in `vincoli_indici.cypher` definisce quattro chiavi: `Release.id`, `Artist.id`, `Track.id` e `LINKED_RELEASE.id`. Ognuna impone presenza e unicità dell 'id e crea un indice `RANGE`. Tre vincoli senza indice rendono obbligatori `Release.source` e `Release.country_code` e impongono che `Release.year`, se presente, sia intero.

Cosa garantiva \$jsonSchema e ora non è più garantito, e come lo si compensa:

I vincoli non esprimono valori ammessi, intervalli e dipendenze tra campi, che `$jsonSchema` controllava a ogni scrittura. Li verifica a posteriori `controlli.cypher` su edizioni, eventi, formati e collegamenti `LINKED_RELEASE`.

| Indice | OP che lo usano | Neo4j Operatore prima → dopo | db hits prima → dopo | ms prima → dopo | File PROFILE |
| :---- | :---- | :---- | :---- | :---- | :---- |
| `release_country_year` su `Release(country_code, year)` | OP1: filtri per paese e anno | `NodeByLabelScan` su `Release` → `NodeIndexSeek` | 5.664.103 → 20.717 | 9.163 → 2.402 | op1\_prima.txt; op1\_dopo.txt |
| `release_op1` su `Release(country_code, year, title, id)` | OP1: filtri e ordinamento per titolo e id | `NodeIndexSeek` \+ `Top` → `NodeIndexSeek` \+ `Limit` | 20.717 → 12 | 161 → 49 | op1\_mediana.txt; op1\_4campi.txt |
| `release_id_key` su `Release.id` | OP2, OP3 e OP4: ricerca dell’edizione. Prova eseguita su OP3. | `NodeByLabelScan` su `Release` → `NodeUniqueIndexSeek` | 5.361.464 → 17 | 6.235 → 336 | op3\_prima.txt; op3\_dopo.txt |
| `artist_id_key` su `Artist.id` | OP7 e OP9: ricerca degli artisti di partenza e, in OP7, di arrivo | Due `NodeByLabelScan` su `Artist` → `MultiNodeIndexSeek` | 7.174.218 → 20 | 4.834 → 529 | op7.1\_prima.txt; op7.1\_dopo.txt |
| `track_id_key` su `Track.id` | OP8: ricerca della traccia di partenza e lettura dei suoi crediti | `NodeByLabelScan` su `Artist` → `NodeUniqueIndexSeek` su `Track` | 9.474.606 → 12 | 223.151 → 323 | op8\_prima.txt; op8\_dopo.txt |
| `linked_release_id_key` su `LINKED_RELEASE.id` | OP6: ricerca in lettura del collegamento tramite ID | `DirectedRelationshipTypeScan` → `DirectedRelationshipUniqueIndexSeek` | 337.365 → 10 | 2.893 → 1.001 | op6\_prima.txt; op6\_dopo.txt |

Lo stato iniziale di `vinilink`, verificato con `SHOW INDEXES` e `SHOW CONSTRAINTS`, comprende due indici `LOOKUP` in stato `ONLINE` e zero vincoli. I due indici riguardano le label dei nodi e i tipi delle relazioni.

Ogni prova usa la stessa query prima e dopo la creazione dell'indice. Fa eccezione `release_op1`, che richiede `IS NOT NULL` su titolo e id: nessuna edizione cercata è priva di titolo, quindi il risultato non cambia. `release_country_year` resta come termine di confronto. I tempi di `release_op1` sono mediane, gli altri provengono da singole esecuzioni.

## 5\. Query in Cypher

| OP | File MongoDB | File Cypher | Più semplice da scrivere e perché (1 riga) |
| :---- | :---- | :---- | :---- |
| OP1 | `mongodb/op1.js` | `neo4j/queries/punto5/op1.cypher` | Entrambe filtrano, ordinano e limitano una sola entità, senza collegamenti. |
| OP2 | `mongodb/op2.js` (varianti OP2.1–OP2.3) | `neo4j/queries/punto5/op2.cypher` (varianti OP2.1–OP2.3) | Cypher è più breve e segue il supporto, di cui restituisce anche il formato; MongoDB deve ricavare l'ordine dall'id. |
| OP3 | `mongodb/op3.js` | `neo4j/queries/punto5/op3.cypher` | Cypher esprime il credito con una relazione; MongoDB richiede `$lookup` per l’artista. |
| OP4 | `mongodb/op4.js` | `neo4j/queries/punto5/op4.cypher` | MongoDB `$elemMatch` filtra i formati già incorporati nel documento; Cypher deve raggiungerli e raccoglierli di nuovo con `collect`. |
| OP7 | `mongodb/op7.js` (OP7.1, OP7.2 e OP7.3) | `neo4j/queries/punto5/op7.cypher` (OP7.1, OP7.2 e OP7.3) | Cypher esprime il cammino minimo con `shortestPath`. MongoDB ricostruisce i collegamenti tra artisti ed edizioni con `$lookup` successivi. |
| OP8 | `mongodb/op8.js` | `neo4j/queries/punto5/op8.cypher` | Cypher segue tre relazioni in un pattern; MongoDB concatena più `$lookup` e `$group`. |
| OP9 | `mongodb/op9.js` | `neo4j/queries/punto5/op9.cypher` | Cypher `HAS_CREDIT*1..4` esprime la profondità; MongoDB ripete i `$lookup` per ogni livello. |

## 6\. Analisi comparativa (max 600 parole)

### Somiglianze

Entrambi i sistemi gestiscono lo stesso catalogo e distinguono le edizioni tramite gli id delle fonti. Le query applicano filtri, ordinamenti e aggregazioni allo stesso dominio. In entrambi i database, gli indici velocizzano la ricerca dei record iniziali.

### Differenze

MongoDB organizza il catalogo in documenti e collezioni. I riferimenti tra collezioni si seguono con `$lookup`. Neo4j rappresenta edizioni, artisti e tracce come nodi e i loro collegamenti come relazioni. Questo rende i percorsi espliciti in Cypher e richiede di trasformare documenti e riferimenti durante l’importazione.

### Esempi

In OP3 MongoDB cerca i crediti in `release_artists` e recupera le anagrafiche con `$lookup`; Cypher segue `HAS_CREDIT`. Il collegamento di OP6 è un documento di `release_links` in MongoDB e una relazione `LINKED_RELEASE` in Neo4j. In OP7 Cypher usa `shortestPath`, MongoDB `$lookup` successivi: per Gun Larsson e David Richards entrambi trovano quattro salti, con artisti intermedi diversi.

### Vantaggi e limiti

MongoDB conviene per le schede del catalogo: ricerche con filtri (OP1) e dettagli annidati letti insieme (OP4). Il limite emerge quando i collegamenti sono molti, perché ogni passaggio richiede un `$lookup`. Neo4j conviene quando la domanda riguarda i legami: cammini (OP7), reti di collaborazioni (OP9) e suggerimenti (OP8). Richiede però una trasformazione dei dati e controlli separati sui valori. In entrambi, gli artisti con molti crediti aumentano il lavoro. Per Vinilink useremmo MongoDB per il catalogo e Neo4j per esplorare le collaborazioni.

### Prestazioni delle query

| Caso | Righe | MongoDB (ms) | Documenti/chiavi MongoDB | Neo4j (ms) | DB Hits Neo4j |
| :---- | ----: | ----: | ----: | ----: | ----: |
| OP1 | 10 | \< 1 | 10/10 | 49 | 12 |
| OP2.1 | 2 | \< 1 | 2/2 | 26 | 22 |
| OP2.2 | 26 | 1 | 26/26 | 24 | 250 |
| OP2.3 | 2 | 1 | 2/2 | 13 | 110 |
| OP3 | 2 | 2 | 4/4 | 12 | 17 |
| OP4 | 1 | 3 | 2/2 | 12 | 31 |
| OP7.1 | 1 | 789.383 | 2.173.641/2.173.645 | 9 | 20 |
| OP7.2 | 1 | 214.744 | 690.164/690.168 | 29 | 2.629 |
| OP7.3 | 1 | 157.457 | 434.223/434.227 | 23 | 1.279 |
| OP8 | 20 | 144 | 1.479/1.484 | 36 | 4.389 |
| OP9 | 2 | 1.528 | 42.175/45.340 | 110 | 65.258 |

I tempi sono la mediana di 5 esecuzioni, dopo una prima scartata; OP7 in MongoDB è misurata una sola volta. I tempi provengono da `executionTimeMillis` in MongoDB e dal tempo di completamento riportato da `PROFILE` in Neo4j. MongoDB è più rapido in OP1–OP4, Neo4j in OP7, OP8 e OP9. In OP1 entrambi usano un indice su paese, anno, titolo e id, che evita l'ordinamento: MongoDB esamina 10 documenti, Neo4j registra 12 DB Hits. In OP7 la pipeline MongoDB espande sempre tre livelli per lato, anche quando ne basta uno: il costo dipende dai crediti incontrati, non dalla lunghezza del cammino.

### Un'idea diffusa smentita o ridimensionata dai nostri dati

L'idea che il grafo sia sempre la scelta migliore per dati collegati va analizzata. In OP1–OP4 MongoDB è più rapido e in OP4 la sua query è anche più semplice, i formati sono già incorporati nel documento. Per la scaletta di *The Wall* (OP2.2) entrambi restituiscono 26 tracce, ma seguire le relazioni non rende Neo4j più veloce: 24 ms contro 1\. Il vantaggio del grafo emerge quando la domanda riguarda i legami, come in OP8 e soprattutto in OP7, dove il risultato è il percorso stesso.

## 7\. Riflessione critica e uso dell'AI (max 250 parole)

Parti in cui è stata usata l'AI: Abbiamo usato l’AI come supporto nella migrazione da MongoDB a Neo4j, per preparare gli script di esportazione e trasformazione dei dati in CSV e per impostare il caricamento. Nella preparazione del campione di 1.000 edizioni, l’AI ci ha aiutato a individuare quali edizioni, tracce e collegamenti del catalogo includere affinché le query già scritte restituissero risultati anche sul campione. Dopo l’importazione abbiamo verificato i conteggi e controllato i risultati delle query. Durante il lavoro l’AI ci ha offerto un altro punto di vista, suggerendo correzioni e aiutandoci a stendere il README.

Un suggerimento rifiutato e perché: L’AI ci aveva proposto di valutare un nodo intermedio Credit tra l’edizione e l’artista. Abbiamo scartato l’idea perché il ruolo e il nome riportato al credito possono essere salvati direttamente come proprietà della relazione HAS\_CREDIT. Questa scelta incide su OP7: per passare da un artista a un altro attraverso un’edizione condivisa servono due salti. Con un nodo per ogni credito ne servirebbero quattro.

Cosa cambieremmo nel modello MongoDB dell'homework 1: Aggiungeremmo alla collezione tracks due campi numerici per indicare l’ordine del supporto nell’edizione e l’ordine della traccia nel supporto. Così OP2 potrebbe usarli direttamente, evitando di estrarli dall’identificativo della traccia e convertirli a ogni esecuzione. Un indice composto su release\_id e sui due nuovi campi potrebbe inoltre consentire a MongoDB di leggere le tracce di un’edizione già nell’ordine della scaletta, evitando un ordinamento separato. Ovviamente, le prestazioni sarebbero, poi, da verificare.