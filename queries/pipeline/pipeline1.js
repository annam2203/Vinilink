//OP2 tracce 

//da questa pipeline abbiamo studiato la creazione dell'indice: release_id_1_position_1

db.getSiblingDB("music_catalog_structured").tracks.aggregate(
    [
    { $match: { release_id: "discogs:release:4829" } },
    {
      $set: {
        __crud_track_id_parts: {
          $split: [
            { $arrayElemAt: [{ $split: ["$_id", "#track:"] }, 1] },
            ":"
          ]
        }
      }
    },
    {
      $set: {
        __crud_media_order: {
          $convert: {
            input: { $arrayElemAt: ["$__crud_track_id_parts", 0] },
            to: "int",
            onError: 0,
            onNull: 0
          }
        },
        __crud_track_order: {
          $convert: {
            input: { $arrayElemAt: ["$__crud_track_id_parts", 1] },
            to: "int",
            onError: 0,
            onNull: 0
          }
        }
      }
    },
    { $sort: { __crud_media_order: 1, __crud_track_order: 1 } },
    {
      $unset: [
        "__crud_track_id_parts",
        "__crud_media_order",
        "__crud_track_order"
      ]
    }
  ]
  )