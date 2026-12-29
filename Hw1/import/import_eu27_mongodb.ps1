param(
    [Parameter(Mandatory = $true)]
    [ValidateSet("Discogs", "MusicBrainz")]
    [string]$Source,
    [string]$MongoUri = "mongodb://127.0.0.1:27019"
)

$ErrorActionPreference = "Stop"
$PSNativeCommandUseErrorActionPreference = $false
$projectRoot = Split-Path -Parent $PSScriptRoot
Set-Location $projectRoot

$mongoshCommand = Get-Command mongosh.exe -ErrorAction SilentlyContinue
$mongoshExe = if ($mongoshCommand) { $mongoshCommand.Source } else { Join-Path $env:LOCALAPPDATA "Programs\mongosh\mongosh.exe" }
if (-not (Test-Path -LiteralPath $mongoshExe)) {
    throw "mongosh.exe non trovato. Installare MongoDB Shell o aggiungerlo al PATH."
}

$mongoimportCommand = Get-Command mongoimport.exe -ErrorAction SilentlyContinue
$mongoimportExe = if ($mongoimportCommand) { $mongoimportCommand.Source } else { Join-Path $env:ProgramFiles "MongoDB\Tools\100\bin\mongoimport.exe" }
if (-not (Test-Path -LiteralPath $mongoimportExe)) {
    throw "mongoimport.exe non trovato. Installare MongoDB Database Tools o aggiungerlo al PATH."
}

if ($Source -eq "Discogs") {
    $name = "discogs_releases_20261101.jsonl"
} else {
    $name = "musicbrainz_releases_20261031.jsonl"
}
$file = Join-Path $projectRoot "processed\eu27\$name"
$summary = [System.IO.Path]::ChangeExtension($file, ".summary.json")
if (-not (Test-Path -LiteralPath $file)) { throw "JSONL non trovato: $file" }
if (-not (Test-Path -LiteralPath $summary)) { throw "Riepilogo di verifica assente: $summary. Il generatore non ha ancora completato." }
$verified = Get-Content -LiteralPath $summary -Raw | ConvertFrom-Json
if ($verified.matches_full_profile -ne $true) { throw "Il JSONL $name non ha superato il confronto con il profilo." }
if ((Get-Item -LiteralPath $file).Length -ne $verified.jsonl_bytes) { throw "La dimensione del JSONL $name non corrisponde al riepilogo verificato." }
$integrityLines = & python.exe (Join-Path $PSScriptRoot "count_jsonl_integrity.py") $file
if ($LASTEXITCODE -ne 0) { throw "Controllo binario JSONL fallito per $name." }
$integrity = $integrityLines | ConvertFrom-Json
if ($integrity.nul_bytes -ne 0) { throw "Il JSONL $name contiene $($integrity.nul_bytes) byte NUL." }
if ($integrity.newline_records -ne $verified.selected_releases) {
    throw "Conteggio righe JSONL $name errato: $($integrity.newline_records) invece di $($verified.selected_releases)."
}
Write-Host "Integrità JSONL verificata: $($integrity.newline_records) righe, 0 NUL, $($integrity.bytes) byte."

& $mongoshExe $mongoUri --quiet --eval "if (db.adminCommand({ ping: 1 }).ok !== 1) quit(1)"
if ($LASTEXITCODE -ne 0) { throw "MongoDB non risponde su $mongoUri." }

Write-Host "Importazione verificata di $Source ($($verified.selected_releases) record) in music_catalog.eu27_releases..."
& $mongoimportExe `
    --uri $mongoUri `
    --db music_catalog `
    --collection eu27_releases `
    --file $file `
    --mode=upsert `
    --upsertFields=_id `
    --numInsertionWorkers=2
if ($LASTEXITCODE -ne 0) { throw "mongoimport è fallito per $name (codice $LASTEXITCODE)." }
