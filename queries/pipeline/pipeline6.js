//Quante edizioni con almeno un vinile da 12 pollici sono catalogate in Austria e Italia,
//per decennio e per fonte? 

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
            as: 'vinile12'
          }
        },
        {
          $set: {
            vinile12: { $arrayElemAt: ['$vinile12', 0] }
          }
        },
        {
          $match: {
            'vinile12.formats': {
              $elemMatch: {
                'format.name': 'Vinyl',
                'format.descriptions': '12"'
              }
            }
          }
        },
        {
          $unionWith: {
            coll: 'releases',
            pipeline: [
              {
                $match: {
                  source: 'MusicBrainz',
                  country_code: { $in: ['AT', 'IT'] },
                  'date_parts.year': { $gte: 1990, $lt: 2010 }
                }
              },
              {
                $lookup: {
                  from: 'media',
                  localField: '_id',
                  foreignField: 'release_id',
                  as: 'supporti'
                }
              },
              {
                $match: {
                  'supporti.format': '12" Vinyl'
                }
              },
              { $unset: 'supporti' }
            ]
          }
        },
        {
          $group: {
            _id: {
              paese: '$country_code',
              decennio: {
                $subtract: ['$date_parts.year', { $mod: ['$date_parts.year', 10] }]
              },
              fonte: '$source'
            },
            edizioni: { $sum: 1 }
          }
        },
        {
          $project: {
            _id: 0,
            paese: '$_id.paese',
            decennio: '$_id.decennio',
            fonte: '$_id.fonte',
            edizioni: 1
          }
        },
        {
          $sort: { paese: 1, decennio: 1, fonte: 1 }
        }
      ]
)