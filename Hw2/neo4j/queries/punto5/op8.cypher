// OP8 – Trovare altre edizioni degli artisti di una traccia scelta
MATCH (track:Track {id: 'discogs:release:1602578#track:0:1'})
      -[:HAS_TRACK_CREDIT]->(artist:Artist)
MATCH (source:Release {id: 'discogs:release:1602578'})
      -[:HAS_TRACK]->(track)
MATCH (candidate:Release)-[:HAS_CREDIT]->(artist)
WHERE candidate.id <> source.id
WITH candidate,
     collect(DISTINCT artist.id) AS id_artisti_condivisi,
     collect(DISTINCT artist.name) AS artisti_condivisi
RETURN candidate.id AS id_edizione,
       candidate.title AS titolo,
       size(id_artisti_condivisi) AS numero_artisti_condivisi,
       artisti_condivisi
ORDER BY numero_artisti_condivisi DESC, titolo ASC, id_edizione ASC
LIMIT 20;
