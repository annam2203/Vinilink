// OP1 · Cercare edizioni pubblicate in un paese e in un anno
MATCH (r:Release {country_code: 'IT', year: 1995})
WHERE r.title IS NOT NULL AND r.id IS NOT NULL
RETURN r.id AS id, r.title AS titolo
ORDER BY titolo, id
LIMIT 10;