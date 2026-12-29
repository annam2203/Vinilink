//stessa pipeline2.js del hw1

printjson(db.release_artists.aggregate([
  { $match: { release_id: "discogs:release:4829" } },
  {
    $lookup: {
      from: "artists",
      localField: "artist_id",
      foreignField: "_id",
      as: "artista"
    }
  },
  {
    $project: {
      credit_type: 1,
      role: 1,
      name_at_credit: 1,
      "artista.name": 1
    }
  }
]).toArray());