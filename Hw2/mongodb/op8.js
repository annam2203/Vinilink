//nuove aggiunte per confronto con neo4j

//OP8 Trovare altre edizioni degli artisti di una traccia scelta
printjson(db.track_artists.aggregate([
  {
    $match: {
      track_id: "discogs:release:1602578#track:0:1"
    }
  },
  {
    $lookup: {
      from: "release_artists",
      localField: "artist_id",
      foreignField: "artist_id",
      as: "credit"
    }
  },
  { $unwind: "$credit" },
  {
    $match: {
      "credit.release_id": {
        $ne: "discogs:release:1602578"
      }
    }
  },
  {
    $group: {
      _id: "$credit.release_id",
      artist_ids: { $addToSet: "$artist_id" }
    }
  },
  {
    $addFields: {
      numero_artisti_condivisi: { $size: "$artist_ids" }
    }
  },
  {
    $lookup: {
      from: "artists",
      localField: "artist_ids",
      foreignField: "_id",
      as: "artisti"
    }
  },
  {
    $lookup: {
      from: "releases",
      localField: "_id",
      foreignField: "_id",
      as: "edizione"
    }
  },
  { $unwind: "$edizione" },
  {
    $project: {
      _id: 0,
      id_edizione: "$_id",
      titolo: "$edizione.title",
      numero_artisti_condivisi: 1,
      artisti_condivisi: "$artisti.name"
    }
  },
  {
    $sort: {
      numero_artisti_condivisi: -1,
      titolo: 1, id_edizione: 1
    }
  },
  { $limit: 20 }
]).toArray());
