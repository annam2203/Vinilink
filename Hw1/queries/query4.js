//Quali edizioni risultano pubblicate in Austria o Germania tra ottobre e dicembre 1998

//$elemMatch richiede paese, anno e mese dello stesso evento
//events.$ mostra il primo evento corrispondente di ogni edizione

db.release_details.find(
    {
      source: "MusicBrainz",
      events: {
        $elemMatch: {
          country_codes: { $in: ["AT", "DE"] },
          "date_parts.year": 1998,
          "date_parts.month": { $gte: 10, $lte: 12 }
        }
      }
    },
    { "events.$": 1 }
  ).limit(10)
  
//per migliorare le performance della query è stato introdotto un nuovo indice
//`release_details.mb_events_year_1` 
//le performance della query con e senza indice sono in:
//explain/explain-6/query4_prima.json
//explain/explain-6/query4_dopo.json
