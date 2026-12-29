// OP4 – Consultare generi, stili e formati di un’edizione
MATCH (release:Release {id: 'discogs:release:4829'})
      -[:HAS_DETAILS]->(details:ReleaseDetails)
WHERE details.source = 'Discogs'
  AND all(stile IN ['Tech House', 'Techno'] WHERE stile IN details.styles)
  AND EXISTS {
    MATCH (details)-[:HAS_FORMAT]->(formato_filtro:ReleaseFormat)
    WHERE formato_filtro.name = 'Vinyl'
      AND '12"' IN formato_filtro.descriptions
  }
MATCH (details)-[:HAS_FORMAT]->(formato:ReleaseFormat)
WITH release, details, formato
ORDER BY formato.position
RETURN release.id AS id_edizione,
       release.title AS titolo,
       details.source AS fonte,
       details.genres AS generi,
       details.styles AS stili,
       collect({
         nome: formato.name,
         quantita: formato.quantity,
         descrizioni: formato.descriptions
       }) AS formati;