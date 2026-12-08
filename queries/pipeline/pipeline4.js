//Edizioni per paese, anno e decennio

db.releases.aggregate(
[
    {
     $match: {
      country_code: { $in: ["FR", "ES"] },
      $or: [
        { "date_parts.year": { $gte: 1980, $lt: 1990 } },
        { "date_parts.year": null }
      ]
    }
  },
    {
      $group: {
        _id: {
          paese: "$country_code",
          anno: { $ifNull: ["$date_parts.year", null] }
        },
        edizioni: { $sum: 1 }
      }
    },
    {
      $facet: {
        perDecennio: [
          { $match: { "_id.anno": { $ne: null } } },
          {
            $group: {
              _id: {
                paese: "$_id.paese",
                decennio: {
                  $subtract: ["$_id.anno", { $mod: ["$_id.anno", 10] }]
                }
              },
              edizioni: { $sum: "$edizioni" }
            }
          },
          { $sort: { "_id.paese": 1, "_id.decennio": 1 } }
        ],
        perAnno: [
          { $match: { "_id.anno": { $ne: null } } },
          { $sort: { "_id.paese": 1, "_id.anno": 1 } }
        ],
        senzaAnno: [
          { $match: { "_id.anno": null } },
          { $sort: { "_id.paese": 1 } }
        ]
      }
    }
  ]
)