# Reapply only to a previously recorded installation. Never replace an unknown pack.
function Update-ScreepsLanguage([string]$Folder) {
    Confirm-TrialClosed
    $state = Get-ScreepsStatus $Folder
    if (!$state.Managed) { throw 'Не удалось подтвердить предыдущую установку' }
    $package = Join-Path $Folder 'package.nw'
    $ru = Join-Path $Folder 'languages/ru.json'
    foreach ($path in $package,$ru,(Split-Path $ru)) {
        if ((Get-Item -LiteralPath $path).Attributes -band [IO.FileAttributes]::ReparsePoint) {
            throw 'Изменение ссылок запрещено'
        }
    }

    $nextRu = (Get-FileHash -LiteralPath "$PSScriptRoot/../languages/ru.json").Hash
    $zip = [IO.Compression.ZipFile]::OpenRead($package)
    try {
        $current = (Read-ArchiveText $zip 'screeps-ru-language/bootstrap.js') -ceq (New-TrialBundle) -and
            (Read-ArchiveText $zip 'screeps-ru-language/menu.css') -ceq [IO.File]::ReadAllText("$PSScriptRoot/../src/ui/menu.css")
    } finally { $zip.Dispose() }
    if ($current -and $nextRu -eq $state.Russian) {
        Write-Host 'Уже установлена текущая версия. Файлы не изменены.'
        return
    }

    $copy = New-ClientCopy $Folder
    $record = [IO.File]::ReadAllText("$copy/installation.json") | ConvertFrom-Json
    $id = [guid]::NewGuid().ToString('N')
    $history = Get-PrivateDirectory "backups/$($state.Original)/local-$id"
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
            [IO.File]::Copy($file.path,$saved)
            [IO.File]::Copy($file.from,$file.temp)
            if ((Get-FileHash -LiteralPath $saved).Hash -ne $file.old -or
                (Get-FileHash -LiteralPath $file.temp).Hash -ne $file.next) { throw 'Ошибка подготовки копий' }
        }
        Confirm-TrialClosed
        $now = Get-ScreepsStatus $Folder
        if (!$now.Managed -or $now.Hash -ne $state.Hash -or $now.Russian -ne $state.Russian) {
            throw 'Установка изменилась во время сборки'
        }
        foreach ($file in $files) {
            if (!$file.temp) { continue }
            Confirm-TrialClosed
            if ([IO.File]::Exists("$package.new") -or (Get-FileHash -LiteralPath $file.path).Hash -ne $file.old) {
                throw 'Обнаружено внешнее изменение'
            }
            [IO.File]::Replace($file.temp,$file.path,$file.rollback)
            $done.Insert(0,$file)
            if ((Get-FileHash -LiteralPath $file.path).Hash -ne $file.next) { throw 'Ошибка проверки записи' }
        }
        $log = @{original=$state.Original; installed=$record.installed; ru=$nextRu; build=$state.Build; version=$state.Version}
        [IO.File]::WriteAllText("$history/installation.json",($log | ConvertTo-Json),[Text.UTF8Encoding]::new($false))
        if (!(Get-ScreepsStatus $Folder).Managed) { throw 'Ошибка итоговой проверки' }
    } catch {
        foreach ($file in $done) {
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
    Write-Host 'Русификатор обновлён. Можно запускать Screeps через Steam.'
}
