$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
. "$PSScriptRoot/../installer/discovery.ps1"
. "$PSScriptRoot/../installer/compatibility.ps1"
$dir = Find-Screeps
if (!(Get-ScreepsStatus $dir).Known) { throw 'Unknown client' }
$zip = [IO.Compression.ZipFile]::OpenRead("$dir/package.nw")
try {
    $lessons = foreach ($entry in $zip.Entries) {
        if ($entry.FullName -match '^components/game/tutorial/section\d+/step\d+\.html$') {
            Read-ArchiveText $zip $entry.FullName
        }
    }
    $room = Read-ArchiveText $zip 'components/game/room/room.html'
    $build = Read-ArchiveText $zip 'build.min.js'
    $dialogs = @([regex]::Matches($build,'"(Your remote scripts have been changed\.|Your script will be saved,|The Controller in this room is already captured)[^"]+"') | ForEach-Object { $_.Value.Trim('"') } | Sort-Object -Unique)
    $result = @{lessons=$lessons; room=$room; dialogs=$dialogs}
    [Console]::Write(($result | ConvertTo-Json -Compress))
} finally { $zip.Dispose() }
