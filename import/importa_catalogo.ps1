param(
    [string]$MongoUri = 'mongodb://127.0.0.1:27019'
)

$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $false
$projectRoot = Split-Path -Parent $PSScriptRoot

function Invoke-ImportStep {
    param([string]$Program, [string[]]$Arguments)

    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) { throw "Passaggio fallito con $Program (codice $LASTEXITCODE)." }
}

$checkTarget = @'
const collections = db.getSiblingDB('music_catalog_structured').getCollectionNames();
if (collections.length === 0) {
  print('empty');
} else if (collections.includes('import_progress')) {
  print('resume');
} else {
  throw new Error('music_catalog_structured è già popolato. Usare un’istanza di lavoro vuota.');
}
'@

Push-Location -LiteralPath $projectRoot
try {
    $targetState = Invoke-ImportStep 'mongosh.exe' @($MongoUri, '--norc', '--quiet', '--eval', $checkTarget)
    if ($targetState -eq 'empty') {
        $discogsRelease = '.\raw\discogs\20261101\discogs_20261101_releases.xml.gz'
        $musicbrainzArtist = '.\raw\musicbrainz\20261031-001001\artist.tar.xz'
        $musicbrainzRelease = '.\raw\musicbrainz\20261031-001001\release.tar.xz'
        foreach ($snapshot in @($discogsRelease, $musicbrainzArtist, $musicbrainzRelease)) {
            if (-not (Test-Path -LiteralPath $snapshot -PathType Leaf)) { throw "Snapshot mancante: $snapshot" }
        }

        $links = '.\processed\musicbrainz_discogs_artist_links_20261031.json'
        $map = '.\processed\musicbrainz_discogs_artist_id_map_20261031.json'
        Invoke-ImportStep 'python.exe' @('.\import\build_musicbrainz_discogs_artist_links.py', $musicbrainzArtist, '--snapshot', '20261031-001001', '--output', $links)
        Invoke-ImportStep 'python.exe' @('.\import\compact_musicbrainz_artist_link_map.py', '--input', $links, '--output', $map)
        Invoke-ImportStep 'python.exe' @('.\import\profile_discogs_europe_vinyl.py', $discogsRelease)
        Invoke-ImportStep 'python.exe' @('.\import\profile_musicbrainz_europe_vinyl_releases.py', $musicbrainzRelease, $map)
        Invoke-ImportStep 'python.exe' @('.\import\generate_discogs_eu27_jsonl.py', $discogsRelease)
        Invoke-ImportStep 'python.exe' @('.\import\generate_musicbrainz_eu27_jsonl.py', $musicbrainzRelease, $map)
        & .\import\import_eu27_mongodb.ps1 -Source Discogs -MongoUri $MongoUri
        & .\import\import_eu27_mongodb.ps1 -Source MusicBrainz -MongoUri $MongoUri
    } elseif ($targetState -ne 'resume') {
        throw "Stato inatteso del database di destinazione: $targetState"
    }

    Invoke-ImportStep 'mongosh.exe' @($MongoUri, '--norc', '--file', '.\import\validate_eu27_mongodb.js')
    Invoke-ImportStep 'mongosh.exe' @($MongoUri, '--norc', '--file', '.\import\normalize_eu27_to_collections.js')
    Invoke-ImportStep 'mongosh.exe' @($MongoUri, '--norc', '--file', '.\verifica_ripristino.js')
} finally {
    Pop-Location
}
