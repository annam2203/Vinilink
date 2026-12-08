//Cercare i crediti di un artista nelle edizioni del catalogo

//$or seleziona i crediti principali oppure quelli aggiuntivi con un ruolo specificato
//ogni risultato rappresenta un credito, ovvero un artista che ha partecipato

db.release_artists.find(
    {
      artist_id: "discogs:artist:81013",
      $or: [
        { credit_type: "main" },
        { credit_type: "extra", role: { $ne: null } }
      ]
    },
    { _id: 0, release_id: 1, credit_type: 1, role: 1, name_at_credit: 1 }
  )
  
//per migliorare le performance della query è stato introdotto un nuovo indice
//`release_artists.artist_id_1_release_id_1` 
//le performance della query con e senza indice sono in:
//explain/explain-6/query3_prima.json
//explain/explain-6/query3_dopo.json 