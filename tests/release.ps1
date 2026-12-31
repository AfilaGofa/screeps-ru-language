param([Parameter(Mandatory)][string]$Bundle)
$ErrorActionPreference='Stop'
$root=(Resolve-Path "$PSScriptRoot/..").Path
if ((Split-Path (Resolve-Path $Bundle).Path) -ne "$root\.work" -or (Split-Path $Bundle -Leaf) -notmatch '^release-[a-f0-9]{32}$') {throw 'Expected isolated bundle'}
foreach ($script in 'compatibility','package','client','update') {. "$Bundle/installer/$script.ps1"}
$expected=Get-Content -Raw "$Bundle/installer/compatibility.json" | ConvertFrom-Json
$original="$root/backups/$($expected.sha256)/package.nw"
$base="$Bundle/fixture"
$game=[IO.Directory]::CreateDirectory("$base/common/Screeps").FullName
[IO.File]::WriteAllText("$base/appmanifest_464350.acf",('"appid" "464350" "buildid" "'+$expected.steamBuild+'"'))
foreach ($f in 'nw.exe','nw.dll') {[IO.File]::WriteAllText("$game/$f",'fixture')}
[IO.File]::Copy($original,"$game/package.nw")
# Only exit the actual menu. All write operations below target the new fixture.
Push-Location $Bundle
try {
    $out='0' | & .\Install.bat
    if ($LASTEXITCODE -or !($out -match '\[1\]') -or !($out -match '\[3\]')) {throw 'BAT failed'}
} finally {Pop-Location}
if (!(Get-ScreepsStatus $game).Known) {throw 'Clean client not detected'}
Update-ScreepsLanguage $game
$first=Get-ScreepsStatus $game
if (!$first.Managed) {throw 'First install failed'}
[IO.File]::WriteAllText("$game/languages/xx.json",'{}')
Update-ScreepsLanguage $game
if ((Get-ScreepsStatus $game).Hash -ne $first.Hash) {throw 'Reapplied twice'}
# Recreate a previous build in the sandbox, then install the unmodified candidate again.
$css="$Bundle/src/ui/menu.css"
$ru="$Bundle/languages/ru.json"
$originalRu=[IO.File]::ReadAllBytes($ru)
$bytes=[IO.File]::ReadAllBytes($css)
try {
    [IO.File]::AppendAllText($ru,' ')
    [IO.File]::AppendAllText($css,'/* fixture */')
    Update-ScreepsLanguage $game
    if ((Get-ScreepsStatus $game).Hash -eq $first.Hash) {throw 'Update skipped'}
} finally {
    [IO.File]::WriteAllBytes($css,$bytes)
    [IO.File]::WriteAllBytes($ru,$originalRu)
}
Update-ScreepsLanguage $game
if ((Get-FileHash "$game/languages/ru.json").Hash -ne (Get-FileHash $ru).Hash -or
    !(Get-ScreepsStatus $game).Managed -or [IO.File]::ReadAllText("$game/languages/xx.json") -ne '{}' -or
    (Get-FileHash -LiteralPath "$Bundle/backups/$($expected.sha256)/package.nw").Hash -ne $expected.sha256) {throw 'Backup or language damaged'}
$zip=[IO.Compression.ZipFile]::OpenRead("$game/package.nw")
try {
    if ((Read-ArchiveText $zip 'screeps-ru-language/bootstrap.js') -cne (New-TrialBundle) -or
        (Read-ArchiveText $zip 'screeps-ru-language/menu.css') -cne [IO.File]::ReadAllText($css)) {throw 'Wrong bundle'}
} finally {$zip.Dispose()}
Write-Host 'BAT, clean install, repeat, update and backup PASS'
