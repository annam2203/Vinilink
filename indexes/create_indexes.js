
// MongoDB crea automaticamente l'indice _id_ di ciascuna collezione.

db = db.getSiblingDB("music_catalog_structured");

db.media.createIndex(
  { release_id: 1, position: 1 },
  { name: "release_id_1_position_1" }
);

db.release_artists.createIndex(
  { artist_id: 1, release_id: 1 },
  { name: "artist_id_1_release_id_1" }
);

db.release_artists.createIndex(
  { release_id: 1, artist_id: 1 },
  { name: "release_id_1_artist_id_1" }
);

db.release_details.createIndex(
  { "events.date_parts.year": 1 },
  {
    name: "mb_events_year_1",
    partialFilterExpression: { source: "MusicBrainz" }
  }
);

db.release_identifiers.createIndex(
  { release_id: 1 },
  { name: "release_id_1" }
);

db.release_labels.createIndex(
  { release_id: 1, label_id: 1 },
  { name: "release_id_1_label_id_1" }
);

db.release_labels.createIndex(
  { label_id: 1, release_id: 1 },
  { name: "label_id_1_release_id_1" }
);

db.release_links.createIndex(
  { musicbrainz_release_id: 1 },
  { name: "musicbrainz_release_id_1" }
);

db.releases.createIndex(
  { country_code: 1, "date_parts.year": 1, title: 1, _id: 1 },
  { name: "country_code_1_date_parts.year_1_title_1__id_1" }
);

// Alternativa scartata nella prova di OP1, conservata nascosta
db.releases.createIndex(
  { country_code: 1, "date_parts.year": 1 },
  { name: "country_code_1_date_parts.year_1", hidden: true }
);

db.track_artists.createIndex(
  { track_id: 1, artist_id: 1 },
  { name: "track_id_1_artist_id_1" }
);

db.tracks.createIndex(
  { release_id: 1, position: 1 },
  { name: "release_id_1_position_1" }
);

// Alternativa scartata nella prova di OP2, conservata nascosta.
db.tracks.createIndex(
  { release_id: 1 },
  { name: "release_id_1", hidden: true }
);
