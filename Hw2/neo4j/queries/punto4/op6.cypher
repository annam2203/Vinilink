// OP6: ricerca del collegamento prima dell'eventuale scrittura

MATCH (musicbrainz:Release)-[link:LINKED_RELEASE]->(discogs:Release)
WHERE link.id = 'musicbrainz:release:4dab480c-cc93-4d35-9186-ddc34813af2f->discogs:release:11320'
RETURN link.id AS collegamento, musicbrainz.id AS musicbrainz, discogs.id AS discogs;