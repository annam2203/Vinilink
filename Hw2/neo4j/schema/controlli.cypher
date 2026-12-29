// Controlli di sola lettura
//Ogni risultato indica il numero di violazioni

MATCH (release:Release)
WHERE release.id IS NOT :: STRING NOT NULL
   OR trim(toStringOrNull(release.id)) = ''
   OR NOT coalesce(release.source IN ['MusicBrainz', 'Discogs'], false)
   OR NOT coalesce(release.country_code IN [
        'AT', 'BE', 'BG', 'CY', 'CZ', 'DE', 'DK', 'EE', 'ES', 'FI',
        'FR', 'GR', 'HR', 'HU', 'IE', 'IT', 'LT', 'LU', 'LV', 'MT',
        'NL', 'PL', 'PT', 'RO', 'SE', 'SI', 'SK'
    ], false)
   OR release.year IS NOT :: INTEGER
   OR release.year < 1 OR release.year > 9999
RETURN count(*) AS edizioni_non_conformi;

MATCH (event:ReleaseEvent)
WHERE event.year IS NOT :: INTEGER OR event.year < 1 OR event.year > 9999
   OR event.month IS NOT :: INTEGER OR event.month < 1 OR event.month > 12
   OR event.day IS NOT :: INTEGER OR event.day < 1 OR event.day > 31
   OR (event.year IS NULL AND (event.month IS NOT NULL OR event.day IS NOT NULL))
   OR (event.day IS NOT NULL AND event.month IS NULL)
   OR event.country_codes IS NOT :: LIST<STRING NOT NULL>
RETURN count(*) AS eventi_non_conformi;

MATCH (format:ReleaseFormat)
WHERE format.descriptions IS NOT :: LIST<STRING NOT NULL>
RETURN count(*) AS formati_con_descrizioni_non_conformi;

MATCH (musicbrainz)-[link:LINKED_RELEASE]->(discogs)
WHERE NOT (musicbrainz:Release) OR NOT (discogs:Release)
   OR NOT coalesce(musicbrainz.source = 'MusicBrainz', false)
   OR NOT coalesce(discogs.source = 'Discogs', false)
   OR NOT coalesce(musicbrainz.id STARTS WITH 'musicbrainz:release:', false)
   OR NOT coalesce(discogs.id STARTS WITH 'discogs:release:', false)
   OR NOT coalesce(link.id = toStringOrNull(musicbrainz.id) + '->' + toStringOrNull(discogs.id), false)
   OR link.link_source IS NOT :: STRING NOT NULL
   OR trim(toStringOrNull(link.link_source)) = ''
RETURN count(*) AS collegamenti_edizione_non_conformi;
