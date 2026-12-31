param([ValidatePattern('^[\p{L}\d][\p{L}\d _-]{0,59}$')][string]$ReleaseName)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$root=(Resolve-Path "$PSScriptRoot/..").Path
$files=@('Install.bat','LICENSE','README.md','languages/ru.json','docs/translation-keys.json',
    'installer/install.ps1','installer/discovery.ps1','installer/client.ps1','installer/package.ps1',
    'installer/compatibility.json','installer/compatibility.ps1','installer/update.ps1',
    'src/ui/menu.css','src/modules.json','src/bootstrap.js','src/core/catalog.js','src/core/start.js',
    'src/localization/adapter.js','src/localization/screens.js','src/ui/menu.js')
$dir=[IO.Directory]::CreateDirectory("$root/dist").FullName
$name=if ($ReleaseName) {"Screeps-RU-$ReleaseName.zip"} else {'candidate.zip'}
$path=Join-Path $dir $name
$temp=Join-Path $dir ([guid]::NewGuid().ToString('N')+'.tmp')
$zip=[IO.Compression.ZipFile]::Open($temp,'Create')
try {
    foreach ($f in $files) {
        $item=Get-Item -LiteralPath "$root/$f"
        if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) {throw "Link: $f"}
        if ([IO.File]::ReadAllText($item.FullName) -match '(?i)[a-z]:[\\/](users|steam|screeps)|github_pat_|ghp_[A-Za-z0-9]+|-----BEGIN .*PRIVATE KEY|@gmail\.') {throw "Private data: $f"}
        $null=[IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,$item.FullName,$f)
    }
} finally {$zip.Dispose()}
$test=Join-Path $root ('.work/release-'+[guid]::NewGuid().ToString('N'))
[IO.Compression.ZipFile]::ExtractToDirectory($temp,$test)
if ((Get-ChildItem -LiteralPath $test -File -Recurse).Count -ne $files.Count) {throw 'Unexpected files'}
foreach ($f in $files) {
    if ((Get-FileHash -LiteralPath "$test/$f").Hash -ne (Get-FileHash -LiteralPath "$root/$f").Hash) {throw "Mismatch: $f"}
}
& "$root/tests/release.ps1" $test
if ($ReleaseName) {[IO.File]::Move($temp,$path)}
else {Move-Item -LiteralPath $temp -Destination $path -Force}
Write-Host "Verified: $name"
