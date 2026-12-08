//Top 5 degli stili dei vinili Discogs da 12 pollici


db.releases.aggregate(
[
    {
      $match: {
        source: 'Discogs',
        country_code: { $in: ['AT', 'IT'] },
        'date_parts.year': { $gte: 1990, $lt: 2010 }
      }
    },
    {
      $lookup: {
        from: 'release_details',
        localField: '_id',
        foreignField: '_id',
        as: 'dettagli'
      }
    },
    {
      $set: {
        dettagli: { $arrayElemAt: ['$dettagli', 0] }
      }
    },
    {
      $match: {
        'dettagli.formats': {
          $elemMatch: {
            'format.name': 'Vinyl',
            'format.descriptions': '12"'
          }
        }
      }
    },
    {
      $project: {
        _id: 0,
        paese: '$country_code',
        decennio: {
          $subtract: ['$date_parts.year', { $mod: ['$date_parts.year', 10] }]
        },
        stile: {
          $setUnion: [{ $ifNull: ['$dettagli.styles', []] }, []]
        }
      }
    },
    { $unwind: '$stile' },
    {
      $group: {
        _id: { paese: '$paese', decennio: '$decennio', stile: '$stile' },
        edizioni: { $sum: 1 }
      }
    },
    {
      $group: {
        _id: { paese: '$_id.paese', decennio: '$_id.decennio' },
        top5: {
          $topN: {
            n: 5,
            sortBy: { edizioni: -1, '_id.stile': 1 },
            output: { stile: '$_id.stile', edizioni: '$edizioni' }
          }
        }
      }
    },
    { $sort: { '_id.paese': 1, '_id.decennio': 1 } }
  ]
)