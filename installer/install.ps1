$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
. "$PSScriptRoot/discovery.ps1"
. "$PSScriptRoot/compatibility.ps1"
. "$PSScriptRoot/package.ps1"
. "$PSScriptRoot/client.ps1"
. "$PSScriptRoot/update.ps1"

function Show-ScreepsStatus($Folder) {
    try {
        Write-Host "Папка игры: $Folder"
        $status = Get-ScreepsStatus $Folder
        Write-Host "Steam Build: $($status.Build)    Версия клиента: $($status.Version)"
        if ($status.Managed) { Write-Host 'Русификатор установлен. Доступно повторное применение.' }
        elseif ($status.Known) { Write-Host 'Исходный клиент. Можно установить русификатор.' }
        elseif ([IO.File]::Exists("$Folder/languages/ru.json")) { Write-Host 'Установка не распознана. Для проверки прежней копии выберите 1.' }
        else { Write-Host 'Неизвестная версия, изменённый пакет или обновление. Установка недоступна.' }
    } catch { Write-Host "Проверка не выполнена. $($_.Exception.Message)" }
}

Write-Host '=== Screeps — Russian Language ==='
try { $folder = Find-Screeps } catch { $folder = $null }
Show-ScreepsStatus $folder
while ($true) {
    Write-Host '[1] Установить или обновить русификатор'
    Write-Host '[2] Проверить совместимость'
    Write-Host '[3] Указать папку игры'
    Write-Host '[0] Выход'
    $choice = Read-Host 'Выберите действие'
    if ($null -eq $choice) { break }
    $choice = $choice.Trim()
    if ($choice -eq '0') { break }
    switch ($choice) {
        '1' {
            try {
                $state = Get-ScreepsStatus $folder
                if (!$state.Known -and [IO.File]::Exists("$folder/languages/ru.json")) {
                    $previous = (Read-Host 'Укажите прежнюю папку русификатора с каталогом backups (Enter для отмены)').Trim().Trim('"')
                    if (!$previous) { continue }
                    Import-ScreepsBackup $folder $previous
                }
                Update-ScreepsLanguage $folder
            } catch { Write-Host "Установка остановлена. $($_.Exception.Message)" }
        }
        '2' { Show-ScreepsStatus $folder }
        '3' {
            $folder = (Read-Host 'Каталог Screeps').Trim().Trim('"')
            Show-ScreepsStatus $folder
        }
        default { Write-Host 'Введите номер действия.' }
    }
}
