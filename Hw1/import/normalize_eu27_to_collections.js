// Trasformazione a lotti dei dati di staging nelle 12 collezioni finali.
// Source: music_catalog.eu27_releases
// Target: music_catalog_structured (separate database; source is never modified)

const SOURCE_DB = "music_catalog";
const SOURCE_COLLECTION = "eu27_releases";
const TARGET_DB = "music_catalog_structured";
const BATCH_RELEASES = 5000;
const SOURCE_INDEX = "source.name_1_release.country_1";
const PROGRESS_COLLECTION = "import_progress";
const COLLECTIONS = [
  "releases", "artists", "labels", "tracks", "media",
  "release_artists", "track_artists", "release_labels",
  "release_details", "release_identifiers", "release_links", "artist_links",
];

const codesByDiscogsName = {
  Austria: "AT", Belgium: "BE", Bulgaria: "BG", Croatia: "HR", Cyprus: "CY",
  "Czech Republic": "CZ", Denmark: "DK", Estonia: "EE", Finland: "FI", France: "FR",
  Germany: "DE", Greece: "GR", Hungary: "HU", Ireland: "IE", Italy: "IT", Latvia: "LV",
  Lithuania: "LT", Luxembourg: "LU", Malta: "MT", Netherlands: "NL", Poland: "PL",
  Portugal: "PT", Romania: "RO", Slovakia: "SK", Slovenia: "SI", Spain: "ES", Sweden: "SE",
};
const euCountryCodes = new Set(Object.values(codesByDiscogsName));

const input = db.getSiblingDB(SOURCE_DB).getCollection(SOURCE_COLLECTION);
const targetDb = db.getSiblingDB(TARGET_DB);
const progress = targetDb.getCollection(PROGRESS_COLLECTION);
const existingCollections = targetDb.getCollectionNames();
if (existingCollections.length && !existingCollections.includes(PROGRESS_COLLECTION)) {
  throw new Error(`${TARGET_DB} è già popolato. Usare un’istanza di lavoro vuota.`);
}

const buffers = Object.fromEntries(COLLECTIONS.map((name) => [name, new Map()]));
const totals = Object.fromEntries(COLLECTIONS.map((name) => [name, 0]));
let resumeSafeFlush = false;

function put(collection, document) {
  buffers[collection].set(document._id, document);
}

function normalizedCountry(source, country, releaseId) {
  if (source === "MusicBrainz" && euCountryCodes.has(country)) return country;
  if (source === "Discogs" && Object.hasOwn(codesByDiscogsName, country)) {
    return codesByDiscogsName[country];
  }
  throw new Error(`Paese fuori dal perimetro UE-27 per ${releaseId}: ${country}`);
}

function normalizedDate(date) {
  if (typeof date !== "string") return undefined;
  const match = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(date);
  if (!match || match[0] !== date) return undefined;
  const year = Number(match[1]);
  const month = Number(match[2] ?? 0);
  const day = Number(match[3] ?? 0);
  if (!year || month > 12 || day > 31 || (!month && day)) return undefined;

  const parts = { year: NumberInt(year) };
  if (month) parts.month = NumberInt(month);
  if (day) {
    const calendarDate = new Date(0);
    calendarDate.setUTCFullYear(year, month - 1, day);
    if (calendarDate.getUTCDate() !== day) return undefined;
    parts.day = NumberInt(day);
  }
  return parts;
}

function createReleaseDetailsCollection() {
  const embeddedEntries = {
    bsonType: "array",
    items: { bsonType: "object", required: ["_id"], properties: { _id: { bsonType: "string" } } },
  };
  const stringEntries = { bsonType: "array", items: { bsonType: "string" } };
  targetDb.createCollection("release_details", {
    validator: { $jsonSchema: {
      bsonType: "object",
      required: ["_id", "source"],
      properties: {
        _id: { bsonType: "string" },
        source: { enum: ["Discogs", "MusicBrainz"] },
        formats: embeddedEntries,
        genres: stringEntries,
        styles: stringEntries,
        events: embeddedEntries,
      },
    } },
  });
}

function idForArtist(source, artist, fallback) {
  const nativeId = source === "Discogs"
    ? artist.discogs_artist_id
    : artist.musicbrainz_artist_id;
  return nativeId != null && nativeId !== ""
    ? { id: `${source.toLowerCase()}:artist:${nativeId}`, nativeId }
    : { id: fallback, nativeId: null };
}

function addArtist(source, artist, fallback) {
  const key = idForArtist(source, artist, fallback);
  const details = { ...artist };
  ["discogs_artist_id", "musicbrainz_artist_id", "discogs_artist_ids", "name",
    "name_variation", "role", "tracks", "join_phrase"].forEach((field) => delete details[field]);
  put("artists", {
    _id: key.id,
    source,
    source_artist_id: key.nativeId,
    name: artist.name ?? null,
    source_details: details,
  });
  return key.id;
}

function addTrack(source, releaseId, track, index, mediaId = null, mediaPosition = null) {
  const trackId = `${releaseId}#track:${mediaPosition ?? 0}:${index}`;
  const details = { ...track };
  ["position", "number", "title", "duration", "length_ms", "type", "artists"]
    .forEach((field) => delete details[field]);
  const trackArtistIds = [];
  (track.artists ?? []).forEach((artist, artistIndex) => {
    const artistId = addArtist(source, artist, `${trackId}#artist:${artistIndex}`);
    trackArtistIds.push(artistId);
    put("track_artists", {
      _id: `${trackId}#artist:${artistIndex}`,
      track_id: trackId,
      artist_id: artistId,
      source,
      name_at_credit: artist.name ?? null,
      role: artist.role ?? null,
      tracks: artist.tracks ?? null,
      join_phrase: artist.join_phrase ?? null,
    });
  });
  put("tracks", {
    _id: trackId,
    source,
    release_id: releaseId,
    media_id: mediaId,
    position: track.position ?? track.number ?? index + 1,
    title: track.title ?? null,
    duration: track.duration ?? track.length_ms ?? null,
    type: track.type ?? null,
    artist_ids: [...new Set(trackArtistIds)],
    source_details: details,
  });
}

function processRelease(doc, source) {
  const release = doc.release ?? {};
  const releaseDetails = { ...release };
  ["discogs_release_id", "musicbrainz_release_id", "title", "country", "released", "date",
    "formats", "identifiers", "genres", "styles", "release_events", "discogs_release_ids"]
    .forEach((field) => delete releaseDetails[field]);
  const date = source === "Discogs" ? release.released ?? null : release.date ?? null;
  const dateParts = normalizedDate(date);
  put("releases", {
    _id: doc._id,
    source,
    source_metadata: doc.source ?? { name: source },
    filter_scope: doc.filter_scope ?? null,
    source_release_id: source === "Discogs" ? release.discogs_release_id : release.musicbrainz_release_id,
    title: release.title ?? null,
    country: release.country ?? null,
    date,
    details: releaseDetails,
    ...(dateParts ? { date_parts: dateParts } : {}),
    country_code: normalizedCountry(source, release.country, doc._id),
  });

  const details = { _id: doc._id, source };
  if (release.formats?.length) {
    details.formats = release.formats.map((format, index) => ({
      _id: `${doc._id}#format:${index}`, format,
    }));
  }
  if (release.genres?.length) details.genres = release.genres;
  if (release.styles?.length) details.styles = release.styles;
  if (release.release_events?.length) {
    details.events = release.release_events.map((event, index) => {
      const eventDateParts = normalizedDate(event.date);
      return {
        _id: `${doc._id}#event:${index}`,
        ...event,
        ...(eventDateParts ? { date_parts: eventDateParts } : {}),
      };
    });
  }
  put("release_details", details);

  for (const [creditType, artists] of [
    ["main", doc.artists ?? []],
    ["extra", doc.extra_artists ?? []],
  ]) {
    artists.forEach((artist, index) => {
      const artistId = addArtist(source, artist, `${doc._id}#artist:${creditType}:${index}`);
      put("release_artists", {
        _id: `${doc._id}#${creditType}-artist:${index}`,
        release_id: doc._id,
        artist_id: artistId,
        source,
        credit_type: creditType,
        name_at_credit: artist.name ?? null,
        role: artist.role ?? null,
        tracks: artist.tracks ?? null,
        name_variation: artist.name_variation ?? null,
        join_phrase: artist.join_phrase ?? null,
      });
      if (source === "MusicBrainz") {
        (artist.discogs_artist_ids ?? []).forEach((discogsId) => {
          const discogsArtistId = `discogs:artist:${discogsId}`;
          put("artist_links", {
            _id: `${artistId}->${discogsArtistId}`,
            musicbrainz_artist_id: artistId,
            discogs_artist_id: discogsArtistId,
              source: "MusicBrainz",
            link_source: "MusicBrainz artist dump URL relation",
          });
        });
      }
    });
  }

  (doc.labels ?? []).forEach((label, index) => {
    const nativeId = source === "Discogs" ? label.discogs_label_id : label.musicbrainz_label_id;
    const labelId = nativeId != null && nativeId !== ""
      ? `${source.toLowerCase()}:label:${nativeId}`
      : `${doc._id}#label:${index}`;
    const labelDetails = { ...label };
    ["discogs_label_id", "musicbrainz_label_id", "name", "catalog_number"]
      .forEach((field) => delete labelDetails[field]);
    put("labels", {
      _id: labelId,
      source,
      source_label_id: nativeId ?? null,
      name: label.name ?? null,
      source_details: labelDetails,
    });
    put("release_labels", {
      _id: `${doc._id}#label:${index}`,
      release_id: doc._id,
      label_id: labelId,
      source,
      label_name_at_release: label.name ?? null,
      catalog_number: label.catalog_number ?? null,
    });
  });

  (release.identifiers ?? []).forEach(({ type, value, description }, index) => {
    put("release_identifiers", {
      _id: `${doc._id}#identifier:${index}`,
      release_id: doc._id,
      source,
      type: type ?? null,
      ...(value != null && value !== "" ? { value } : {}),
      ...(description != null && description !== "" ? { description } : {}),
    });
  });

  if (source === "Discogs") {
    (doc.tracks ?? []).forEach((track, index) => addTrack(source, doc._id, track, index));
  } else {
    (doc.media ?? []).forEach((medium, mediumIndex) => {
      const mediaPosition = medium.position ?? mediumIndex + 1;
      const mediaId = `${doc._id}#media:${mediaPosition}`;
      const mediaDetails = { ...medium };
      ["position", "format", "title", "track_count", "tracks"]
        .forEach((field) => delete mediaDetails[field]);
      put("media", {
        _id: mediaId,
        release_id: doc._id,
          source,
        position: mediaPosition,
        format: medium.format ?? null,
        title: medium.title ?? null,
        track_count: medium.track_count ?? null,
        source_details: mediaDetails,
      });
      (medium.tracks ?? []).forEach((track, index) =>
        addTrack(source, doc._id, track, index, mediaId, mediaPosition));
    });
    (release.discogs_release_ids ?? []).forEach((discogsId) => {
      const discogsReleaseId = `discogs:release:${discogsId}`;
      put("release_links", {
        _id: `${doc._id}->${discogsReleaseId}`,
        musicbrainz_release_id: doc._id,
        discogs_release_id: discogsReleaseId,
          source: "MusicBrainz",
          link_source: "MusicBrainz release dump URL relation",
      });
    });
  }
}

function flush() {
  for (const name of COLLECTIONS) {
    const docs = [...buffers[name].values()];
    if (!docs.length) continue;
    const collection = targetDb.getCollection(name);
    if (name === "artists" || name === "labels" || name === "artist_links") {
      const operations = docs.map((doc) => ({
        updateOne: { filter: { _id: doc._id }, update: { $setOnInsert: doc }, upsert: true },
      }));
      collection.bulkWrite(operations, { ordered: false });
    } else if (resumeSafeFlush) {
      // After a restart, replace/upsert the first replayed batch. This safely
      // handles a shutdown that happened halfway through the prior batch.
      const operations = docs.map((doc) => ({
        replaceOne: { filter: { _id: doc._id }, replacement: doc, upsert: true },
      }));
      collection.bulkWrite(operations, { ordered: false });
    } else {
      collection.insertMany(docs, { ordered: false });
    }
    totals[name] += docs.length;
    buffers[name].clear();
  }
}

for (const source of ["Discogs", "MusicBrainz"]) {
  const checkpoint = progress.findOne({ _id: source });
  if (checkpoint?.completed) continue;
  const startAt = checkpoint?.processed ?? 0;
  if (!checkpoint) progress.insertOne({ _id: source, processed: 0, updated_at: new Date() });
  if (!targetDb.getCollectionNames().includes("release_details")) createReleaseDetailsCollection();
  let sourceProcessed = startAt;
  resumeSafeFlush = startAt > 0 || existingCollections.some((name) => name !== "migration_progress");
  print(`Starting ${source} at checkpoint ${startAt}`);
  const cursor = input.find({ "source.name": source })
    .hint(SOURCE_INDEX)
    .skip(startAt)
    .batchSize(250)
    .noCursorTimeout();
  while (cursor.hasNext()) {
    const doc = cursor.next();
    processRelease(doc, source);
    sourceProcessed += 1;
    if ((sourceProcessed - startAt) % BATCH_RELEASES === 0) {
      flush();
      progress.updateOne(
        { _id: source },
        { $set: { processed: sourceProcessed, updated_at: new Date() } },
        { upsert: true },
      );
      resumeSafeFlush = false;
      print(`${source}: ${sourceProcessed} processed; ${sourceProcessed - startAt} new in this run`);
    }
  }
  flush();
  progress.updateOne(
    { _id: source },
    { $set: { processed: sourceProcessed, updated_at: new Date(), completed: true } },
    { upsert: true },
  );
  print(`Finished ${source}: ${sourceProcessed} processed`);
  resumeSafeFlush = false;
}

const finalProgress = progress.find().toArray();
printjson({ migration_checkpoints: finalProgress });
print("Creazione degli indici del catalogo finale.");
load("indexes/create_indexes.js");
progress.drop();
printjson({
  source_releases_processed: finalProgress.reduce((sum, item) => sum + item.processed, 0),
  output_collection_counts: Object.fromEntries(
    COLLECTIONS.map((name) => [name, targetDb.getCollection(name).estimatedDocumentCount()]),
  ),
  batch_write_operations: totals,
  target_stats_mib: targetDb.stats(1024 * 1024),
});
