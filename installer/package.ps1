# Only the generated fixture is writable. Never accept a game path here.
function Add-TrialEntry($Archive, $Name, $Content) {
    $stream = $Archive.CreateEntry($Name).Open()
    try {
        $bytes = [Text.Encoding]::UTF8.GetBytes($Content)
        $stream.Write($bytes,0,$bytes.Length)
    } finally { $stream.Dispose() }
}

function New-TrialBundle {
    $src = Join-Path $PSScriptRoot '../src'
    $keys = [IO.File]::ReadAllText("$PSScriptRoot/../docs/translation-keys.json")
    $null = $keys | ConvertFrom-Json
    $scripts = foreach ($module in (Get-Content "$src/modules.json" -Raw | ConvertFrom-Json)) {
        if ($module -notmatch '^([a-z]+/)?[a-z]+\.js$') { throw 'Недопустимый модуль' }
        [IO.File]::ReadAllText("$src/$module")
    }
    "(()=>{ 'use strict';" + [Environment]::NewLine + ($scripts -join [Environment]::NewLine) +
        [Environment]::NewLine + "boot($keys);})();"
}

function Confirm-TrialClosed {
    if (Get-Process -Name nw -ErrorAction SilentlyContinue) {
        throw 'Обнаружен процесс NW.js. Закройте игру перед испытанием.'
    }
}

function Get-TrialHtml([string]$Html) {
    $hook = '<link rel="stylesheet" href="screeps-ru-language/menu.css"><script src="screeps-ru-language/bootstrap.js"></script>'
    if ($Html.Contains('screeps-ru-language/') -or [regex]::Matches($Html,'</body>').Count -ne 1 -or
        $Html -cnotmatch 'src="app2/main\.js[^"]*"></script>\s*</body>') {
        throw 'Неизвестный или уже изменённый пакет'
    }
    return $Html.Replace('</body>', $hook + '</body>')
}

function Invoke-PackageTrial {
    param([ValidateSet('None','BeforeReplace','AfterReplace')]$TestFailure='None',
          [guid]$TrialId=[guid]::NewGuid())
    Confirm-TrialClosed
    $root = [IO.Directory]::CreateDirectory((Join-Path $PSScriptRoot '../.test-output')).FullName
    if ((Get-Item -LiteralPath $root -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) {
        throw 'Ссылки для вывода запрещены'
    }
    $dir = Join-Path $root ('trial-' + $TrialId.ToString('N'))
    $null = New-Item -Path $dir -ItemType Directory -ErrorAction Stop
    $package = Join-Path $dir 'package.nw'
    $backup = Join-Path $dir 'original.bak'
    $temp = Join-Path $dir 'candidate.tmp'
    $encoding = [Text.UTF8Encoding]::new($false)
    $prefix = 'screeps-ru-language/'
    $index = '<!doctype html><html><body><script src="app2/main.js"></script></body></html>'
    $entries = @{
        'index.html'=$index
        'package.json'='{"name":"localization-fixture","main":"index.html","packageVersion":254}'
        'app2/main.js'='/* empty test module */'
    }
    $zip = [IO.Compression.ZipFile]::Open($package,'Create')
    try {
        foreach ($name in $entries.Keys) { Add-TrialEntry $zip $name $entries[$name] }
    } finally { $zip.Dispose() }

    $before = (Get-FileHash -LiteralPath $package).Hash
    [IO.File]::Copy($package,$backup)
    if ((Get-FileHash -LiteralPath $backup).Hash -ne $before) { throw 'Ошибка резервной копии' }
    $replaced = $false
    try {
        $languages = [IO.Directory]::CreateDirectory("$dir/languages").FullName
        foreach ($file in Get-ChildItem -LiteralPath "$PSScriptRoot/../languages" -File -Filter '*.json') {
            if ($file.Attributes -band [IO.FileAttributes]::ReparsePoint) { continue }
            if ($file.Name -cnotmatch '^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*\.json$' -or $file.Length -gt 256KB) { continue }
            [IO.File]::Copy($file.FullName,(Join-Path $languages $file.Name))
        }
        $bundle = New-TrialBundle
        $css = [IO.File]::ReadAllText("$PSScriptRoot/../src/ui/menu.css")
        [IO.File]::Copy($package,$temp)
        $zip = [IO.Compression.ZipFile]::Open($temp,'Update')
        try {
            $html = Read-ArchiveText $zip 'index.html'
            $entries['index.html'] = Get-TrialHtml $html
            $zip.GetEntry('index.html').Delete()
            Add-TrialEntry $zip 'index.html' $entries['index.html']
            $entries[$prefix+'bootstrap.js'] = $bundle
            $entries[$prefix+'menu.css'] = $css
            Add-TrialEntry $zip ($prefix+'bootstrap.js') $bundle
            Add-TrialEntry $zip ($prefix+'menu.css') $css
        } finally { $zip.Dispose() }
        $zip = [IO.Compression.ZipFile]::OpenRead($temp)
        try {
            if ($zip.Entries.Count -ne $entries.Count) { throw 'Лишние ресурсы' }
            foreach ($name in $entries.Keys) {
                if ((Read-ArchiveText $zip $name) -cne $entries[$name]) { throw "Ошибка проверки $name" }
            }
        } finally { $zip.Dispose() }
        $after = (Get-FileHash -LiteralPath $temp).Hash
        Confirm-TrialClosed
        if ($TestFailure -eq 'BeforeReplace' -or (Get-FileHash -LiteralPath $package).Hash -ne $before) {
            throw 'Пакет изменился до замены'
        }
        [IO.File]::Replace($temp,$package,"$dir/rollback.tmp")
        $replaced = $true
        if ((Get-FileHash -LiteralPath $package).Hash -ne $after -or $TestFailure -eq 'AfterReplace') {
            throw 'Ошибка итоговой проверки'
        }
        $state = @{mode='fixture'; original=$before; installed=$after; backup='original.bak'}
        [IO.File]::WriteAllText("$dir/installation.json",($state | ConvertTo-Json),$encoding)
        [IO.File]::Delete("$dir/rollback.tmp")
        return $dir
    } catch {
        if ($replaced -and (Get-FileHash -LiteralPath $package).Hash -eq $after -and
            (Get-FileHash -LiteralPath "$dir/rollback.tmp").Hash -eq $before) {
            [IO.File]::Replace("$dir/rollback.tmp",$package,"$dir/failed.tmp")
            [IO.File]::Delete("$dir/failed.tmp")
        }
        throw
    } finally {
        if ([IO.File]::Exists($temp)) { [IO.File]::Delete($temp) }
    }
}
