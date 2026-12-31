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
    $result = @{lessons=$lessons; room=$room}
    [Console]::Write(($result | ConvertTo-Json -Compress))
} finally { $zip.Dispose() }
