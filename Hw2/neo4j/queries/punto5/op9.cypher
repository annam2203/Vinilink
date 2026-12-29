// OP9 – Quanti artisti si raggiungono da un artista entro due collaborazioni
// Una collaborazione vale due salti: artista, edizione condivisa, altro artista.
// "Various" (discogs:artist:194) è un segnaposto per le raccolte e viene escluso.

MATCH percorso = (partenza:Artist {id: 'discogs:artist:2296237'})-[:HAS_CREDIT*1..4]-(altro:Artist)
WHERE altro <> partenza
  AND none(n IN nodes(percorso) WHERE n.id = 'discogs:artist:194')
WITH altro, min(length(percorso)) / 2 AS collaborazioni
RETURN collaborazioni, count(altro) AS artisti
ORDER BY collaborazioni;
