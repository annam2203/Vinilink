// OP1: stessi paese, anno e LIMIT del caso misurato nell'homework 1

MATCH (release:Release {country_code: 'IT', year: 1995})
RETURN release.id AS id, release.title AS titolo
ORDER BY titolo, id
LIMIT 10;