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
