
CREATE CONSTRAINT release_id_key IF NOT EXISTS
FOR (release:Release) REQUIRE release.id IS NODE KEY;

CREATE CONSTRAINT artist_id_key IF NOT EXISTS
FOR (artist:Artist) REQUIRE artist.id IS NODE KEY;

CREATE CONSTRAINT track_id_key IF NOT EXISTS
FOR (track:Track) REQUIRE track.id IS NODE KEY;

CREATE CONSTRAINT linked_release_id_key IF NOT EXISTS
FOR ()-[link:LINKED_RELEASE]-() REQUIRE link.id IS RELATIONSHIP KEY;

CREATE RANGE INDEX release_country_year IF NOT EXISTS
FOR (release:Release) ON (release.country_code, release.year);

CREATE RANGE INDEX release_op1 IF NOT EXISTS
FOR (r:Release) ON (r.country_code, r.year, r.title, r.id);

CREATE CONSTRAINT release_source_exists IF NOT EXISTS
FOR (release:Release) REQUIRE release.source IS NOT NULL;

CREATE CONSTRAINT release_country_exists IF NOT EXISTS
FOR (release:Release) REQUIRE release.country_code IS NOT NULL;

CREATE CONSTRAINT release_year_integer IF NOT EXISTS
FOR (release:Release) REQUIRE release.year IS :: INTEGER;