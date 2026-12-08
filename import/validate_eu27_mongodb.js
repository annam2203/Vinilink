// Esegui dopo import/import_eu27_mongodb.ps1 con:
// mongosh "mongodb://127.0.0.1:27019" --quiet --file import/validate_eu27_mongodb.js
const database = db.getSiblingDB("music_catalog");
const releases = database.getCollection("eu27_releases");
const expected = { Discogs: 2484772, MusicBrainz: 195952 };
const expectedLinks = { musicBrainzWithDiscogsReleaseId: 174487, musicBrainzWithDiscogsArtistId: 191067 };

releases.createIndexes([
  { "source.name": 1, "release.country": 1 },
  { "release.formats.name": 1 },
  { "artists.discogs_artist_id": 1 },
  { "artists.musicbrainz_artist_id": 1 },
  { "release.discogs_release_ids": 1 },
]);

const bySource = releases.aggregate([
  { $group: { _id: "$source.name", documents: { $sum: 1 } } },
  { $sort: { _id: 1 } },
], { hint: "source.name_1_release.country_1" }).toArray();
const observed = Object.fromEntries(bySource.map((item) => [item._id, item.documents]));
const countries = releases.aggregate([
  { $group: { _id: { source: "$source.name", country: "$release.country" }, documents: { $sum: 1 } } },
  { $sort: { "_id.source": 1, "_id.country": 1 } },
], { hint: "source.name_1_release.country_1" }).toArray();
const linkCounts = releases.aggregate([
  { $match: { "source.name": "MusicBrainz" } },
  {
    $group: {
      _id: null,
      releaseLinks: {
        $sum: {
          $cond: [
            { $gt: [{ $size: { $ifNull: ["$release.discogs_release_ids", []] } }, 0] },
            1,
            0,
          ],
        },
      },
      artistLinks: {
        $sum: {
          $cond: [
            {
              $gt: [
                {
                  $size: {
                    $filter: {
                      input: { $ifNull: ["$artists", []] },
                      as: "artist",
                      cond: { $gt: [{ $size: { $ifNull: ["$$artist.discogs_artist_ids", []] } }, 0] },
                    },
                  },
                },
                0,
              ],
            },
            1,
            0,
          ],
        },
      },
    },
  },
], { hint: "source.name_1_release.country_1" }).toArray()[0] || { releaseLinks: 0, artistLinks: 0 };
const musicBrainzWithDiscogsReleaseId = linkCounts.releaseLinks;
const musicBrainzWithDiscogsArtistId = linkCounts.artistLinks;
const examples = {
  Discogs: releases.findOne({ "source.name": "Discogs" }, { _id: 1, "release.title": 1, "release.country": 1, "artists": { $slice: 1 }, "tracks": { $slice: 1 } }),
  MusicBrainz: releases.findOne({ "source.name": "MusicBrainz" }, { _id: 1, "release.title": 1, "release.country": 1, "artists": { $slice: 1 }, "media": { $slice: 1 } }),
};

const report = {
  database: database.getName(),
  collection: releases.getName(),
  expected,
  observed: { bySource: observed, total: Object.values(observed).reduce((sum, count) => sum + count, 0) },
  countryCounts: countries,
  crossSourceLinkChecks: {
    musicBrainzWithDiscogsReleaseId,
    musicBrainzWithDiscogsArtistId,
    expectedFromFullProfile: expectedLinks,
  },
  indexes: releases.getIndexes().map((index) => index.name),
  examples,
};
printjson(report);

for (const [source, count] of Object.entries(expected)) {
  if (observed[source] !== count) {
    throw new Error(`${source} count mismatch: expected ${count}, observed ${observed[source] || 0}`);
  }
}
if (report.observed.total !== expected.Discogs + expected.MusicBrainz) {
  throw new Error("Total release count mismatch");
}
if (!examples.Discogs || !examples.MusicBrainz) {
  throw new Error("Missing sample documents from one of the sources");
}
if (musicBrainzWithDiscogsReleaseId !== expectedLinks.musicBrainzWithDiscogsReleaseId) {
  throw new Error("MusicBrainz release-link count differs from the full streaming profile");
}
if (musicBrainzWithDiscogsArtistId !== expectedLinks.musicBrainzWithDiscogsArtistId) {
  throw new Error("MusicBrainz artist-link count differs from the full streaming profile");
}
