param(
    [Parameter(Mandatory = $true)]
    [string] $InstancePath,

    [string] $JavaPath,

    [switch] $DryRun
)

$ErrorActionPreference = 'Stop'
$InstancePath = (Resolve-Path -LiteralPath $InstancePath).Path
$neo4jAdmin = Join-Path $InstancePath 'bin\neo4j-admin.bat'
$destDatabase = Join-Path $InstancePath 'data\databases\vinilinkcampione'
$inputPath = Join-Path $PSScriptRoot 'pronti'


if (Test-Path -LiteralPath $destDatabase) {
    throw "La cartella del database vinilinkcampione esiste gia: $destDatabase"
}

$importArgs = @(
    'database', 'import', 'full', 'vinilinkcampione',
    '--id-type=string',
    '--input-encoding=UTF-8',
    '--ignore-empty-strings=true',
    '--legacy-style-quoting=false',
    '--bad-tolerance=0',
    "--report-file=$(Join-Path $InstancePath 'vinilinkcampione.report')",
    "--nodes=Release=$(Join-Path $inputPath 'releases.csv.gz')",
    "--nodes=Artist=$(Join-Path $inputPath 'artists.csv.gz')",
    "--nodes=Label=$(Join-Path $inputPath 'labels.csv.gz')",
    "--relationships=HAS_CREDIT=$(Join-Path $inputPath 'release_artists.csv.gz')",
    "--relationships=ISSUED_BY=$(Join-Path $inputPath 'release_labels.csv.gz')",
    "--relationships=LINKED_RELEASE=$(Join-Path $inputPath 'release_links.csv.gz')",
    "--relationships=LINKED_ARTIST=$(Join-Path $inputPath 'artist_links.csv.gz')"
)

$extensionPath = Join-Path $inputPath 'collezioni_aggiuntive.json'
$extension = Get-Content -LiteralPath $extensionPath -Raw | ConvertFrom-Json
$importArgs += '--array-delimiter=U+001F'
$importArgs += '--multiline-fields=true'
foreach ($file in $extension.PSObject.Properties) {
    $inputFile = Join-Path $inputPath $file.Name
    $importArgs += "--$($file.Value.gruppo)=$($file.Value.tipo)=$inputFile"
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


