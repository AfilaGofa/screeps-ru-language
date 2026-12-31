Add-Type -AssemblyName System.IO.Compression.FileSystem
Add-Type -AssemblyName System.IO.Compression

function Read-ArchiveText($Archive, [string]$Name) {
    $entry = $Archive.GetEntry($Name)
    if (!$entry -or $entry.Length -gt 4MB) { throw "Некорректный ресурс $Name" }
    $reader = [IO.StreamReader]::new($entry.Open(), [Text.UTF8Encoding]::new($false,$true))
    try { $reader.ReadToEnd() } finally { $reader.Dispose() }
}

function Get-ScreepsStatus([string]$Folder) {
    if (!$Folder -or !(Test-Path -LiteralPath $Folder -PathType Container)) {
        throw 'Папка игры не найдена. Укажите её вручную.'
    }
    $dir = Get-Item -LiteralPath $Folder
    foreach ($file in 'nw.exe','nw.dll','package.nw') {
        if (!(Test-Path -LiteralPath (Join-Path $dir.FullName $file) -PathType Leaf)) {
            throw "В папке отсутствует $file"
        }
    }
    $manifest = Join-Path $dir.Parent.Parent.FullName 'appmanifest_464350.acf'
    $build = 'не определена'
    if ([IO.File]::Exists($manifest)) {
        $data = [IO.File]::ReadAllText($manifest)
        if ($data -match '"appid"\s+"464350"' -and $data -match '"buildid"\s+"(\d+)"') {
            $build = $Matches[1]
        }
    }
    $expected = Get-Content -Raw -Encoding UTF8 -LiteralPath "$PSScriptRoot/compatibility.json" | ConvertFrom-Json
    $package = Join-Path $dir.FullName 'package.nw'
    $hash = (Get-FileHash -LiteralPath $package -Algorithm SHA256).Hash
    $archive = [IO.Compression.ZipFile]::OpenRead($package)
    try {
        $info = Read-ArchiveText $archive 'package.json' | ConvertFrom-Json
        $index = Read-ArchiveText $archive 'index.html'
        $known = $hash -eq $expected.sha256 -and $build -eq $expected.steamBuild -and
            $info.packageVersion -eq $expected.packageVersion -and $info.main -eq 'nw_index.html' -and
            $archive.GetEntry('nw_index.html') -and $archive.GetEntry('app2/main.js') -and
            $index -match 'src="app2/main\.js[^"]*"></script>\s*</body>' -and
            ![IO.File]::Exists("$package.new")
        $managed = $false
        $ru = $null
        $backupDir = Join-Path $PSScriptRoot "../backups/$($expected.sha256)"
        $original = Join-Path $backupDir 'package.nw'
        if (!$known -and $build -eq $expected.steamBuild -and $info.packageVersion -eq $expected.packageVersion -and
            ![IO.File]::Exists("$package.new") -and [IO.File]::Exists($original) -and
            (Get-FileHash -LiteralPath $original).Hash -eq $expected.sha256 -and
            [IO.File]::Exists("$Folder/languages/ru.json")) {
            $ru = (Get-FileHash -LiteralPath "$Folder/languages/ru.json").Hash
            foreach ($job in Get-ChildItem -LiteralPath $backupDir -Directory -Filter 'local-*') {
                $record = Join-Path $job.FullName 'installation.json'
                if (![IO.File]::Exists($record)) { continue }
                $manifest = [IO.File]::ReadAllText($record) | ConvertFrom-Json
                if ($manifest.original -eq $expected.sha256 -and $manifest.installed -eq $hash -and $manifest.ru -eq $ru) {
                    $managed = $true
                    break
                }
            }
        }
        [pscustomobject]@{ Build=$build; Version=$info.packageVersion; Known=($known -or $managed)
            Hash=$hash; Managed=$managed; Original=$expected.sha256; Russian=$ru }
    } finally { $archive.Dispose() }
}
