// OP3 – Consultare i crediti artistici di un’edizione
MATCH (release:Release {id: 'discogs:release:4829'})-[credit:HAS_CREDIT]->(artist:Artist)
RETURN credit.credit_type AS tipo,
       credit.role AS ruolo,
       credit.name_at_credit AS nome_al_credito,
       artist.name AS artista;
