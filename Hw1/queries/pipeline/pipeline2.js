//Crediti di un’edizione con il nome dell’artista (OP3)

//pipeline utilizzata per studiare l'indice release_id_1_artist_id_1

db.getSiblingDB("music_catalog_structured").release_artists.aggregate(
[
    { $match: { release_id: "discogs:release:4829" } },
    {
      $lookup: {
        from: "artists",
        localField: "artist_id",
        foreignField: "_id",
        as: "artista"
      }
    },
    { $project: { credit_type: 1, role: 1, name_at_credit: 1, "artista.name": 1 } }
  ]
)