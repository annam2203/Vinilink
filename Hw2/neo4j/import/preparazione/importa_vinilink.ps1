param(
    [Parameter(Mandatory = $true)]
    [string] $InstancePath,

    [string] $JavaPath,

    [switch] $DryRun
)

$ErrorActionPreference = 'Stop'
$InstancePath = (Resolve-Path -LiteralPath $InstancePath).Path
$neo4jAdmin = Join-Path $InstancePath 'bin\neo4j-admin.bat'
$destDatabase = Join-Path $InstancePath 'data\databases\vinilink'
$inputPath = Join-Path $PSScriptRoot 'pronti'
$counts = Get-Content -LiteralPath (Join-Path $inputPath 'conteggi.json') -Raw | ConvertFrom-Json

if (Test-Path -LiteralPath $destDatabase) {
    throw "La cartella del database vinilink esiste gia: $destDatabase"
}

$importArgs = @(
    'database', 'import', 'full', 'vinilink',
    '--id-type=string',
    '--input-encoding=UTF-8',
    '--ignore-empty-strings=true',
    '--legacy-style-quoting=false',
    '--bad-tolerance=0',
    "--report-file=$(Join-Path $inputPath 'import.report')",
    "--nodes=Release=$(Join-Path $inputPath 'releases.csv.gz')",
    "--nodes=Artist=$(Join-Path $inputPath 'artists.csv.gz')",
    "--nodes=Label=$(Join-Path $inputPath 'labels.csv.gz')",
    "--relationships=HAS_CREDIT=$(Join-Path $inputPath 'release_artists.csv.gz')",
    "--relationships=ISSUED_BY=$(Join-Path $inputPath 'release_labels.csv.gz')",
    "--relationships=LINKED_RELEASE=$(Join-Path $inputPath 'release_links.csv.gz')",
    "--relationships=LINKED_ARTIST=$(Join-Path $inputPath 'artist_links.csv.gz')"
)

$multilineFiles = @($counts.nodi.PSObject.Properties.Value) +
    @($counts.relazioni.PSObject.Properties.Value) |
    Where-Object campi_multiriga -eq $true
$extensionPath = Join-Path $inputPath 'collezioni_aggiuntive.json'
$extensionHasMultiline = $false
if (Test-Path -LiteralPath $extensionPath) {
    $extension = Get-Content -LiteralPath $extensionPath -Raw | ConvertFrom-Json
    $importArgs += '--array-delimiter=U+001F'
    foreach ($file in $extension.PSObject.Properties) {
        if ($file.Value.righe -gt 0) {
            $inputFile = Join-Path $inputPath $file.Name
            $importArgs += "--$($file.Value.gruppo)=$($file.Value.tipo)=$inputFile"
            $extensionHasMultiline = $extensionHasMultiline -or $file.Value.campi_multiriga
        }
    }
}
if ($multilineFiles -or $extensionHasMultiline) {
    $importArgs += '--multiline-fields=true'
}
if ($DryRun) {
    $importArgs += '--dry-run'
}

$previousJavaHome = $env:JAVA_HOME
try {
    if ($JavaPath) {
        $env:JAVA_HOME = (Resolve-Path -LiteralPath $JavaPath).Path
    }
    & $neo4jAdmin @importArgs
    if ($LASTEXITCODE -ne 0) {
        throw "neo4j-admin terminato con codice $LASTEXITCODE."
    }
}
finally {
    $env:JAVA_HOME = $previousJavaHome
}
