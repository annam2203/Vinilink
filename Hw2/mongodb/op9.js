//nuova aggiunta per confronto con neo4j

//OP9 Quanti artisti si raggiungono da un artista entro due collaborazioni
//"Various" (discogs:artist:194) è un segnaposto per le raccolte e viene escluso
printjson(db.release_artists.aggregate([
  //prima collaborazione: edizioni dell'artista e altri artisti accreditati
  { $match: { artist_id: "discogs:artist:2296237" } },
  { $group: { _id: "$release_id" } },
  { $project: { edizione: "$_id" } },
  {
    $lookup: {
      from: "release_artists",
      localField: "edizione",
      foreignField: "release_id",
      as: "credito"
    }
  },
  { $unwind: "$credito" },
  {
    $match: {
      "credito.artist_id": {
        $nin: ["discogs:artist:2296237", "discogs:artist:194"]
      }
    }
  },
  { $group: { _id: "$credito.artist_id" } },

  //seconda collaborazione: conserva gli artisti già trovati e ne cerca altri
  {
    $lookup: {
      from: "release_artists",
      localField: "_id",
      foreignField: "artist_id",
      as: "credito"
    }
  },
  { $unwind: "$credito" },
  {
    $group: {
      _id: "$credito.release_id",
      diretti: { $addToSet: "$_id" }
    }
  },
  { $project: { edizione: "$_id", diretti: 1 } },
  {
    $lookup: {
      from: "release_artists",
      localField: "edizione",
      foreignField: "release_id",
      as: "credito"
    }
  },
  { $unwind: "$credito" },
  {
    $match: {
      "credito.artist_id": {
        $nin: ["discogs:artist:2296237", "discogs:artist:194"]
      }
    }
  },
  {
    $group: {
      _id: "$credito.artist_id",
      collaborazioni: {
        $min: {
          $cond: [{ $in: ["$credito.artist_id", "$diretti"] }, 1, 2]
        }
      }
    }
  },

  //conta gli artisti per distanza
  { $group: { _id: "$collaborazioni", artisti: { $sum: 1 } } },
  { $sort: { _id: 1 } },
  { $project: { _id: 0, collaborazioni: "$_id", artisti: 1 } }
], { allowDiskUse: true }).toArray());
