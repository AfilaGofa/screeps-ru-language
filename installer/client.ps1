# Always rebuild from the untouched original.
function Get-EntryDigest($Entry) {
    $stream = $Entry.Open()
    $sha = [Security.Cryptography.SHA256]::Create()
    try { [BitConverter]::ToString($sha.ComputeHash($stream)) }
    finally { $stream.Dispose(); $sha.Dispose() }
}

function Assert-ClientCandidate($Original, $Candidate, $Expected) {
    $sourceZip = [IO.Compression.ZipFile]::OpenRead($Original)
    try {
        $targetZip = [IO.Compression.ZipFile]::OpenRead($Candidate)
        try {
            if ($targetZip.Entries.Count -ne $sourceZip.Entries.Count + 2) { throw 'Изменилось число ресурсов' }
            foreach ($entry in $sourceZip.Entries) {
                if ($entry.FullName -ceq 'index.html') { continue }
                $other = $targetZip.GetEntry($entry.FullName)
                if (!$other -or $entry.Length -ne $other.Length -or
                    (Get-EntryDigest $entry) -ne (Get-EntryDigest $other)) {
                    throw "Изменился исходный ресурс $($entry.FullName)"
                }
            }
            foreach ($name in $Expected.Keys) {
                if ((Read-ArchiveText $targetZip $name) -cne $Expected[$name]) {
                    throw "Не удалось проверить $name"
                }
            }
            return ($sourceZip.Entries.Count - 1)
        } finally { $targetZip.Dispose() }
    } finally { $sourceZip.Dispose() }
}

function Get-PrivateDirectory($Name) {
    $item = [IO.Directory]::CreateDirectory((Join-Path $PSScriptRoot "../$Name"))
    if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Каталог не должен быть ссылкой' }
    return $item.FullName
}

function New-ClientCopy([string]$Folder) {
    Confirm-TrialClosed
    $state = Get-ScreepsStatus $Folder
    if (!$state.Known) { throw 'Неизвестная версия или изменённый пакет' }
    $source = Join-Path $Folder 'package.nw'
    $null = Get-PrivateDirectory 'backups'
    $backupDir = Get-PrivateDirectory "backups/$($state.Original)"
    $backup = Join-Path $backupDir 'package.nw'
    if (!$state.Managed -and ![IO.File]::Exists($backup)) { [IO.File]::Copy($source,$backup) }
    if ((Get-FileHash -LiteralPath $backup).Hash -ne $state.Original) { throw 'Неверная резервная копия' }

    $work = Get-PrivateDirectory '.work'
    $id = 'client-' + [guid]::NewGuid().ToString('N')
    $dir = Join-Path $work $id
    $null = New-Item -ItemType Directory -Path $dir -ErrorAction Stop
    $package = Join-Path $dir 'package.nw'
    $tmp = Join-Path $dir 'candidate.tmp'
    $rollback = Join-Path $dir 'rollback.tmp'
    $expected = @{
        'screeps-ru-language/bootstrap.js' = New-TrialBundle
        'screeps-ru-language/menu.css' = [IO.File]::ReadAllText("$PSScriptRoot/../src/ui/menu.css")
    }

    [IO.File]::Copy($backup,$package)
    [IO.File]::Copy($backup,$tmp)
    try {
        $zip = [IO.Compression.ZipFile]::Open($tmp,'Update')
        try {
            $expected['index.html'] = Get-TrialHtml (Read-ArchiveText $zip 'index.html')
            $zip.GetEntry('index.html').Delete()
            foreach ($name in $expected.Keys) { Add-TrialEntry $zip $name $expected[$name] }
        } finally { $zip.Dispose() }
        $count = Assert-ClientCandidate $backup $tmp $expected
        $after = (Get-FileHash -LiteralPath $tmp).Hash
        $languages = [IO.Directory]::CreateDirectory("$dir/languages").FullName
        foreach ($file in Get-ChildItem -LiteralPath "$PSScriptRoot/../languages" -File -Filter '*.json') {
            if ($file.Attributes -band [IO.FileAttributes]::ReparsePoint) { continue }
            if ($file.Name -cnotmatch '^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*\.json$' -or $file.Length -gt 256KB) { continue }
            $destination = Join-Path $languages $file.Name
            [IO.File]::Copy($file.FullName,$destination)
            if ((Get-FileHash -LiteralPath $destination).Hash -ne (Get-FileHash -LiteralPath $file.FullName).Hash) {
                throw 'Сбой копирования языка'
            }
        }
        if (!(Get-ChildItem -LiteralPath $languages -File)) { throw 'Нет языковых файлов' }
        Confirm-TrialClosed
        if ((Get-FileHash -LiteralPath $package).Hash -ne $state.Original -or !(Get-ScreepsStatus $Folder).Known) {
            throw 'Исходный клиент изменился во время подготовки'
        }
        [IO.File]::Replace($tmp,$package,$rollback)
        if ((Get-FileHash -LiteralPath $package).Hash -ne $after) { throw 'Ошибка итоговой проверки' }
        $record = [ordered]@{mode='offline-copy'; build=$state.Build; version=$state.Version
            original=$state.Original; installed=$after; unchanged=$count}
        [IO.File]::WriteAllText("$dir/installation.json",($record | ConvertTo-Json),[Text.UTF8Encoding]::new($false))
        [IO.File]::Delete($rollback)
        Write-Host "Сверено неизменённых ресурсов: $count"
        return $dir
    } catch {
        if ([IO.File]::Exists($rollback) -and (Get-FileHash -LiteralPath $rollback).Hash -eq $state.Original -and
            (Get-FileHash -LiteralPath $package).Hash -eq $after) {
            [IO.File]::Replace($rollback,$package,"$dir/failed.tmp")
        }
        throw
    } finally {
        if ([IO.File]::Exists($tmp)) { [IO.File]::Delete($tmp) }
    }
}
