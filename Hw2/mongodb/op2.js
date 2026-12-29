//ispirata alla pipeline1.js fatta nel hw1

//OP2 Consultare la scaletta di un’edizione per supporto e cercare una traccia in una posizione specifica
printjson(db.tracks.aggregate([
  { $match: { release_id: "discogs:release:5303221" } },
  {
    $set: {
      parti_id_traccia: {
        $split: [
          { $arrayElemAt: [{ $split: ["$_id", "#track:"] }, 1] },
          ":"
        ]
      }
    }
  },
  {
    $set: {
      ordine_supporto: {
        $convert: {
          input: { $arrayElemAt: ["$parti_id_traccia", 0] },
          to: "int", onError: 0, onNull: 0
        }
      },
      ordine_traccia: {
        $convert: {
          input: { $arrayElemAt: ["$parti_id_traccia", 1] },
          to: "int", onError: 0, onNull: 0
        }
      }
    }
  },
  { $sort: { ordine_supporto: 1, ordine_traccia: 1 } },
  { $unset: ["parti_id_traccia", "ordine_supporto", "ordine_traccia"] }
]).toArray());


//OP2.2 Prova ampliata: The Wall dei Pink Floyd, con due supporti
printjson(db.tracks.aggregate([
  {
    $match: {
      release_id: "musicbrainz:release:b0db7ed4-83fa-4eb3-afbf-952c02172b97"
    }
  },
  {
    $set: {
      parti_id_traccia: {
        $split: [
          { $arrayElemAt: [{ $split: ["$_id", "#track:"] }, 1] },
          ":"
        ]
      }
    }
  },
  {
    $set: {
      ordine_supporto: {
        $convert: {
          input: { $arrayElemAt: ["$parti_id_traccia", 0] },
          to: "int",
          onError: 0,
          onNull: 0
        }
      },
      ordine_traccia: {
        $convert: {
          input: { $arrayElemAt: ["$parti_id_traccia", 1] },
          to: "int",
          onError: 0,
          onNull: 0
        }
      }
    }
  },
  { $sort: { ordine_supporto: 1, ordine_traccia: 1 } },
  {
    $unset: [
      "parti_id_traccia",
      "ordine_supporto",
      "ordine_traccia"
    ]
  }
]).toArray());


//OP2.3 Ricerca di una traccia in posizione specifica
printjson(db.tracks.aggregate([
  {
    $match: {
      release_id: "musicbrainz:release:b0db7ed4-83fa-4eb3-afbf-952c02172b97",
      position: 6
    }
  },
  { $set: {
      parti_id_traccia: {
        $split: [
          { $arrayElemAt: [{ $split: ["$_id", "#track:"] }, 1] },
          ":"
        ]
      }
    }
  },
  {
    $set: {
      ordine_supporto: {
        $convert: {
          input: { $arrayElemAt: ["$parti_id_traccia", 0] },
          to: "int",
          onError: 0,
          onNull: 0
        }
      },
      ordine_traccia: {
        $convert: {
          input: { $arrayElemAt: ["$parti_id_traccia", 1] },
          to: "int",
          onError: 0,
          onNull: 0
        }
      }
    }
  },
  { $sort: { ordine_supporto: 1, ordine_traccia: 1 } },
  {
    $unset: [
      "parti_id_traccia",
      "ordine_supporto",
      "ordine_traccia"
    ]
  }
]).toArray());

