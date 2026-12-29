// OP8: ricerca della traccia di partenza e dei suoi artisti accreditati.

MATCH (track:Track {id: 'discogs:release:7212#track:0:0'})-[:HAS_TRACK_CREDIT]->(artist:Artist)
RETURN DISTINCT artist.id AS artista;
