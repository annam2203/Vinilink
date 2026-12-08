//Edizioni di un’etichetta con i numeri di catalogo

//questa pipeline ci ha permesso di creare e studiare l'indice: label_id_1_release_id_1

db.release_labels.aggregate([
    { $match: { label_id: "discogs:label:791" } },
    {
      $group: {
        _id: "$release_id",
        numeri_catalogo: { $addToSet: "$catalog_number" }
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
        release_id: "$_id",
        titolo: "$edizione.title",
        paese: "$edizione.country_code",
        numeri_catalogo: 1
      }
    }
  ])
  