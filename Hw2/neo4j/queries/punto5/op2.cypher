// OP2.1 · Consultare la scaletta di un’edizione per supporto e cercare una traccia in una posizione specifica
MATCH (release:Release {id: 'discogs:release:5303221'})-[:HAS_TRACK]->(track:Track)
WITH track, split(split(track.id, '#track:')[1], ':') AS parti
RETURN track.id AS id,
       track.title AS titolo,
       track.position AS posizione,
       track.duration AS durata,
       track.artist_ids AS artisti
ORDER BY toInteger(parti[0]), toInteger(parti[1]);

// OP2.2 · Prova ampliata: The Wall dei Pink Floyd, con due supporti
MATCH (r:Release {id: 'musicbrainz:release:b0db7ed4-83fa-4eb3-afbf-952c02172b97'})
      -[:HAS_MEDIUM]->(m:Medium)
      -[:CONTAINS_TRACK]->(t:Track)
RETURN
    r.id AS id_edizione,
    m.position AS supporto,
    m.format AS formato,
    t.position AS posizione,
    t.title AS titolo,
    t.duration AS durata,
    t.id AS id_traccia
ORDER BY m.position, toInteger(t.position), t.id;

// OP2.3 · Ricerca di una traccia in posizione specifica
MATCH (r:Release {id: 'musicbrainz:release:b0db7ed4-83fa-4eb3-afbf-952c02172b97'})
      -[:HAS_MEDIUM]->(m:Medium)
      -[:CONTAINS_TRACK]->(t:Track)
WHERE t.position = '6'
RETURN
    m.position AS supporto,
    m.format AS formato,
    t.position AS posizione,
    t.title AS titolo,
    t.duration AS durata,
    t.id AS id_traccia
ORDER BY m.position, toInteger(t.position), t.id;
