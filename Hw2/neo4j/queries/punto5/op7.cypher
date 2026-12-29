// OP7.1 – Trovare il cammino più breve tra due artisti attraverso i crediti delle edizioni
MATCH percorso = shortestPath(
    (partenza:Artist {id: 'discogs:artist:5999'})-[:HAS_CREDIT*1..6]-
    (arrivo:Artist {id: 'discogs:artist:1584729'})
)
RETURN [nodo IN nodes(percorso) | nodo.id] AS tappe,
       length(percorso) AS salti;

// OP7.2 – Cammino minimo tra Queen e David Bowie
MATCH percorso = shortestPath(
    (partenza:Artist {id: 'discogs:artist:81013'})-[:HAS_CREDIT*1..6]-
    (arrivo:Artist {id: 'discogs:artist:10263'})
)
RETURN [n IN nodes(percorso) | n.id] AS tappe,
       length(percorso) AS salti;

// OP7.3 – Cammino minimo tra Gun Larsson e David Richards
MATCH percorso = shortestPath(
    (partenza:Artist {id: 'discogs:artist:2296237'})-[:HAS_CREDIT*1..6]-
    (arrivo:Artist {id: 'discogs:artist:42989'})
)
RETURN [n IN nodes(percorso) | n.id] AS tappe,
       length(percorso) AS salti;