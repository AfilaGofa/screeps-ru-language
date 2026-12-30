$ErrorActionPreference = 'Stop'
. "$PSScriptRoot/../installer/discovery.ps1"
. "$PSScriptRoot/../installer/compatibility.ps1"
$base = [IO.Directory]::CreateDirectory((Join-Path $PSScriptRoot '../.work')).FullName
$temp = Join-Path $base ([guid]::NewGuid().ToString())
$apps = Join-Path $temp 'Steam/steamapps'
$second = Join-Path $temp 'Библиотека игр'
$game = Join-Path $second 'steamapps/common/Screeps'
try {
    [void][IO.Directory]::CreateDirectory($apps)
    [void][IO.Directory]::CreateDirectory($game)
    [IO.File]::WriteAllText("$apps/libraryfolders.vdf",('"path" "' + $second.Replace('\','\\') + '"'))
    [IO.File]::WriteAllText("$second/steamapps/appmanifest_464350.acf",'"appid" "464350" "installdir" "Screeps"')
    [IO.File]::WriteAllText("$game/package.nw",'invalid')
    if ([IO.Path]::GetFullPath((Find-Screeps "$temp/Steam")) -ne [IO.Path]::GetFullPath($game)) {
        throw 'Second library missing'
    }
    foreach ($candidate in "$temp/missing",$game) {
        $failed = $false
        try { Get-ScreepsStatus $candidate } catch { $failed = $true }
        if (!$failed) { throw 'Invalid folder accepted' }
    }
    Write-Host 'Discovery PASS'
} finally {
    if ((Split-Path (Resolve-Path -LiteralPath $temp).Path) -eq $base) {
        Remove-Item -LiteralPath $temp -Recurse -Force
    }
}
