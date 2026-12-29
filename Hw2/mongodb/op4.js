//ispirata alla query2.js utilizzando il filtro su stile e formato

//OP4  Consultare i dettagli di un’edizione per distinguerla da altre edizioni dello stesso titolo
printjson(db.release_details.aggregate([
  {
    $match: {
      _id: "discogs:release:4829",
      source: "Discogs",
      styles: { $all: ["Tech House", "Techno"] },
      formats: {
        $elemMatch: {
          "format.name": "Vinyl",
          "format.descriptions": '12"'
        }
      }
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
  {
    $project: {
      _id: 0,
      id_edizione: "$_id",
      titolo: { $arrayElemAt: ["$edizione.title", 0] },
      fonte: "$source",
      generi: "$genres",
      stili: "$styles",
      formati: {
        $map: {
          input: "$formats",
          as: "f",
          in: {
            nome: "$$f.format.name",
            quantita: "$$f.format.quantity",
            descrizioni: "$$f.format.descriptions"
          }
        }
      }
    }
  }
]).toArray());
