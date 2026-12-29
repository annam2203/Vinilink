//nuove aggiunte per confronto con neo4j
//run tramite mongosh così da avere la stampa per eseguire il confronto con i risultati di neo4j

var catalogoOP7 = db.getSiblingDB("music_catalog_structured");

var casiOP7 = {
  "OP7.1": ["discogs:artist:5999", "discogs:artist:1584729"],
  "OP7.2": ["discogs:artist:81013", "discogs:artist:10263"],
  "OP7.3": ["discogs:artist:2296237", "discogs:artist:42989"]
};

function pipelineOP7(partenza, arrivo) {
  function espandi(campoDa, campoA, livello) {
    const prossimoNodo = "$credito." + campoA;

    return [
      {
        $set: {
          chiave: {
            $cond: [{ $eq: ["$salti", livello - 1] }, "$nodo", null]
          }
        }
      },
      {
        $lookup: {
          from: "release_artists",
          localField: "chiave",
          foreignField: campoDa,
          as: "credito"
        }
      },
      {
        $unwind: {
          path: "$credito",
          preserveNullAndEmptyArrays: true
        }
      },
      {
        $project: {
          stati: [
            {
              origine: "$origine",
              nodo: "$nodo",
              tappe: "$tappe",
              salti: "$salti"
            },
            {
              origine: "$origine",
              nodo: prossimoNodo,
              salti: livello,
              tappe: { $concatArrays: ["$tappe", [prossimoNodo]] }
            }
          ]
        }
      },
      { $unwind: "$stati" },
      { $match: { "stati.nodo": { $type: "string" } } },
      {
        $group: {
          _id: { origine: "$stati.origine", nodo: "$stati.nodo" },
          minimo: {
            $top: {
              sortBy: { "stati.salti": 1 },
              output: "$stati"
            }
          }
        }
      },
      { $replaceWith: "$minimo" }
    ];
  }

  function camminoDa(origine) {
    return {
      $arrayElemAt: [
        {
          $filter: {
            input: "$cammini",
            as: "c",
            cond: { $eq: ["$$c.origine", origine] }
          }
        },
        0
      ]
    };
  }

  return [
    { $match: { _id: { $in: [partenza, arrivo] } } },
    {
      $project: {
        _id: 0,
        origine: "$_id",
        nodo: "$_id",
        tappe: ["$_id"],
        salti: { $literal: 0 }
      }
    },

    // Espande fino a tre salti a partire da entrambi gli artisti.
    ...espandi("artist_id", "release_id", 1),
    ...espandi("release_id", "artist_id", 2),
    ...espandi("artist_id", "release_id", 3),

    // Mantiene i nodi raggiunti da entrambi i lati.
    { $group: { _id: "$nodo", cammini: { $push: "$$ROOT" } } },
    { $match: { "cammini.1": { $exists: true } } },
    {
      $set: {
        sinistra: camminoDa(partenza),
        destra: camminoDa(arrivo)
      }
    },

    // Unisce le tappe senza ripetere il punto d'incontro.
    {
      $project: {
        _id: 0,
        tappe: {
          $concatArrays: [
            "$sinistra.tappe",
            { $slice: [{ $reverseArray: "$destra.tappe" }, 1, 3] }
          ]
        },
        salti: { $add: ["$sinistra.salti", "$destra.salti"] }
      }
    },
    { $sort: { salti: 1 } },
    { $limit: 1 }
  ];
}

function eseguiOP7(caso) {
  return catalogoOP7.artists.aggregate(
    pipelineOP7(...casiOP7[caso]),
    { allowDiskUse: true }
  ).toArray();
}

printjson({ caso: "OP7.1", risultato: eseguiOP7("OP7.1") });
printjson({ caso: "OP7.2", risultato: eseguiOP7("OP7.2") });
printjson({ caso: "OP7.3", risultato: eseguiOP7("OP7.3") });