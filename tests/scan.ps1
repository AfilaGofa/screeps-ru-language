param([string]$Package)
$ErrorActionPreference='Stop'
. "$PSScriptRoot/../installer/compatibility.ps1"
if (!$Package) {
    $id=(Get-Content -Raw "$PSScriptRoot/../installer/compatibility.json"|ConvertFrom-Json).sha256
    $Package="$PSScriptRoot/../backups/$id/package.nw"
}
$work=[IO.Directory]::CreateDirectory("$PSScriptRoot/../.work")
$archive=[IO.Compression.ZipFile]::OpenRead($Package)
try {
    $files=@{}
    foreach ($e in $archive.Entries) {
        if ($e.FullName -notmatch '\.(html?|js)$' -or $e.FullName -like 'screeps-ru-language/*') {continue}
        $reader=[IO.StreamReader]::new($e.Open())
        try {$files[$e.FullName]=$reader.ReadToEnd()} finally {$reader.Dispose()}
    }
    [IO.File]::WriteAllText("$work/client-input.json",($files|ConvertTo-Json -Compress),[Text.UTF8Encoding]::new($false))
} finally {$archive.Dispose()}
node "$PSScriptRoot/scan.cjs"
if ($LASTEXITCODE) {throw 'Scanner failed'}
