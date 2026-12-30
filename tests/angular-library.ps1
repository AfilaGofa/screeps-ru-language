# Local read-only input for an optional browser check. No extraction to disk.
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
. "$PSScriptRoot/../installer/discovery.ps1"
. "$PSScriptRoot/../installer/compatibility.ps1"
. "$PSScriptRoot/../installer/package.ps1"
$folder = Find-Screeps
if (!(Get-ScreepsStatus $folder).Known) { throw 'Unknown client' }
$archive = [IO.Compression.ZipFile]::OpenRead((Join-Path $folder 'package.nw'))
try {
    $projected = Get-TrialHtml (Read-ArchiveText $archive 'index.html')
    if (!$projected.Contains('screeps-ru-language/bootstrap.js')) { throw 'Hook missing' }
    [Console]::Write((Read-ArchiveText $archive 'vendor/angular/angular.js'))
} finally { $archive.Dispose() }
