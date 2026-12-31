# Local read-only input for an optional browser check. No extraction to disk.
param([switch]$Angular8)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
. "$PSScriptRoot/../installer/discovery.ps1"
. "$PSScriptRoot/../installer/compatibility.ps1"
. "$PSScriptRoot/../installer/package.ps1"
$folder = Find-Screeps
$state = Get-ScreepsStatus $folder
if (!$state.Known) { throw 'Unknown client' }
$archive = [IO.Compression.ZipFile]::OpenRead((Join-Path $folder 'package.nw'))
try {
    $projected = Read-ArchiveText $archive 'index.html'
    if (!$state.Managed) { $projected = Get-TrialHtml $projected }
    if (!$projected.Contains('screeps-ru-language/bootstrap.js')) { throw 'Hook missing' }
    if ($Angular8) {
        $reader = [IO.StreamReader]::new($archive.GetEntry('app2/main.js').Open())
        try {
            $scripts = @{ main=$reader.ReadToEnd(); runtime=(Read-ArchiveText $archive 'app2/runtime.js')
                polyfills=(Read-ArchiveText $archive 'app2/polyfills.js') }
            [Console]::Write(($scripts | ConvertTo-Json -Compress))
        } finally { $reader.Dispose() }
    } else { [Console]::Write((Read-ArchiveText $archive 'vendor/angular/angular.js')) }
} finally { $archive.Dispose() }
