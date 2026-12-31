# Import only the original and the matching receipt, never scripts from the old directory.
function Import-ScreepsBackup([string]$Folder,[string]$Previous) {
    if (!$Previous) { throw 'Не указана папка предыдущей версии.' }
    $state = Get-ScreepsStatus $Folder
    $expected = Get-Content -Raw -Encoding UTF8 "$PSScriptRoot/compatibility.json" | ConvertFrom-Json
    if ($state.Known -or $state.Build -ne $expected.steamBuild -or $state.Version -ne $expected.packageVersion -or
        [IO.File]::Exists("$Folder/package.nw.new")) { throw 'Проверьте совместимость клиента.' }
    $source = Join-Path $Previous "backups/$($expected.sha256)"
    $original = Join-Path $source 'package.nw'
    if ((Get-FileHash -LiteralPath $original -ErrorAction Stop).Hash -ne $expected.sha256) { throw 'Неверная копия оригинала.' }
    $hash = (Get-FileHash -LiteralPath "$Folder/languages/ru.json" -ErrorAction Stop).Hash
    foreach ($job in Get-ChildItem -LiteralPath $source -Directory -Filter 'local-*') {
        $path = Join-Path $job.FullName 'installation.json'
        if (![IO.File]::Exists($path)) { continue }
        $record = [IO.File]::ReadAllText($path) | ConvertFrom-Json
        if ($record.original -ne $expected.sha256 -or $record.installed -ne $state.Hash -or $record.ru -ne $hash) { continue }
        $null = Get-PrivateDirectory 'backups'
        $dest = Get-PrivateDirectory "backups/$($expected.sha256)"
        $backup = Join-Path $dest 'package.nw'
        if (![IO.File]::Exists($backup)) { [IO.File]::Copy($original,$backup) }
        if ((Get-FileHash -LiteralPath $backup).Hash -ne $expected.sha256) { throw 'Копия не совпадает с оригиналом.' }
        $history = Get-PrivateDirectory "backups/$($expected.sha256)/local-$([guid]::NewGuid().ToString('N'))"
        $receipt = @{original=$expected.sha256; installed=$state.Hash; ru=$hash; build=$state.Build; version=$state.Version}
        [IO.File]::WriteAllText("$history/installation.json",($receipt | ConvertTo-Json),[Text.UTF8Encoding]::new($false))
        return
    }
    throw 'В выбранной папке нет записи для этой установки. Проверьте прежнюю папку и файлы игры.'
}

# Accept only a verified original or a recorded installation.
function Update-ScreepsLanguage([string]$Folder) {
    Confirm-TrialClosed
    $state = Get-ScreepsStatus $Folder
    if (!$state.Known) { throw 'Неизвестный клиент. Проверьте совместимость и папку с резервной копией.' }
    $package = Join-Path $Folder 'package.nw'
    $ru = Join-Path $Folder 'languages/ru.json'
    $languages = Split-Path $ru
    if (!$state.Managed -and (Test-Path -LiteralPath $ru)) { throw 'Уже существует languages/ru.json. Сохраните его отдельно.' }
    foreach ($path in $package,$ru,$languages) {
        if (!(Test-Path -LiteralPath $path)) { continue }
        if ((Get-Item -LiteralPath $path).Attributes -band [IO.FileAttributes]::ReparsePoint) {
            throw 'Изменение ссылок запрещено'
        }
    }

    $nextRu = (Get-FileHash -LiteralPath "$PSScriptRoot/../languages/ru.json").Hash
    $current = $false
    if ($state.Managed) {
        $zip = [IO.Compression.ZipFile]::OpenRead($package)
        try {
            $current = (Read-ArchiveText $zip 'screeps-ru-language/bootstrap.js') -ceq (New-TrialBundle) -and
                (Read-ArchiveText $zip 'screeps-ru-language/menu.css') -ceq [IO.File]::ReadAllText("$PSScriptRoot/../src/ui/menu.css")
        } finally { $zip.Dispose() }
    }
    if ($current -and $nextRu -eq $state.Russian) {
        Write-Host 'Уже установлена текущая версия. Файлы не изменены.'
        return
    }

    $copy = New-ClientCopy $Folder
    $record = [IO.File]::ReadAllText("$copy/installation.json") | ConvertFrom-Json
    $id = [guid]::NewGuid().ToString('N')
    $history = Get-PrivateDirectory "backups/$($state.Original)/local-$id"
    $null = [IO.Directory]::CreateDirectory($languages)
    $done = [Collections.ArrayList]::new()
    $files = @(
        @{path=$ru; from="$copy/languages/ru.json"; old=$state.Russian; next=$nextRu; name='ru.json'}
        @{path=$package; from="$copy/package.nw"; old=$state.Hash; next=$record.installed; name='package.nw'}
    )
    try {
        foreach ($file in $files) {
            if ($file.old -eq $file.next) { continue }
            $file.temp = "$($file.path).$id.tmp"
            $file.rollback = "$($file.path).$id.bak"
            $saved = Join-Path $history $file.name
            if ($file.old) { [IO.File]::Copy($file.path,$saved) }
            [IO.File]::Copy($file.from,$file.temp)
            if (($file.old -and (Get-FileHash -LiteralPath $saved).Hash -ne $file.old) -or
                (Get-FileHash -LiteralPath $file.temp).Hash -ne $file.next) { throw 'Ошибка подготовки копий' }
        }
        Confirm-TrialClosed
        $now = Get-ScreepsStatus $Folder
        if (!$now.Known -or $now.Managed -ne $state.Managed -or $now.Hash -ne $state.Hash -or $now.Russian -ne $state.Russian) {
            throw 'Установка изменилась во время сборки'
        }
        foreach ($file in $files) {
            if (!$file.temp) { continue }
            Confirm-TrialClosed
            if ([IO.File]::Exists("$package.new") -or ($file.old -and (Get-FileHash -LiteralPath $file.path).Hash -ne $file.old)) {
                throw 'Обнаружено внешнее изменение'
            }
            if ($file.old) { [IO.File]::Replace($file.temp,$file.path,$file.rollback) }
            else { [IO.File]::Move($file.temp,$file.path) }
            $done.Insert(0,$file)
            if ((Get-FileHash -LiteralPath $file.path).Hash -ne $file.next) { throw 'Ошибка проверки записи' }
        }
        $log = @{original=$state.Original; installed=$record.installed; ru=$nextRu; build=$state.Build; version=$state.Version}
        [IO.File]::WriteAllText("$history/installation.json",($log | ConvertTo-Json),[Text.UTF8Encoding]::new($false))
        if (!(Get-ScreepsStatus $Folder).Managed) { throw 'Ошибка итоговой проверки' }
    } catch {
        foreach ($file in $done) {
            if (!$file.old) {
                if ([IO.File]::Exists($file.path) -and (Get-FileHash -LiteralPath $file.path).Hash -eq $file.next) { [IO.File]::Delete($file.path) }
                continue
            }
            if ((Get-FileHash -LiteralPath $file.path).Hash -eq $file.next -and
                (Get-FileHash -LiteralPath $file.rollback).Hash -eq $file.old) {
                [IO.File]::Replace($file.rollback,$file.path,"$($file.path).$id.failed")
                [IO.File]::Delete("$($file.path).$id.failed")
            }
        }
        throw
    } finally {
        foreach ($file in $files) {
            if ($file.temp -and [IO.File]::Exists($file.temp)) { [IO.File]::Delete($file.temp) }
        }
    }
    foreach ($file in $done) { [IO.File]::Delete($file.rollback) }
    Write-Host 'Русификатор установлен. Можно запускать Screeps через Steam.'
}
