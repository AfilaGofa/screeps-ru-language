$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
. "$PSScriptRoot/discovery.ps1"
. "$PSScriptRoot/compatibility.ps1"
. "$PSScriptRoot/package.ps1"
. "$PSScriptRoot/client.ps1"
. "$PSScriptRoot/update.ps1"

function Show-ScreepsStatus($Folder) {
    try {
        $status = Get-ScreepsStatus $Folder
        Write-Host "Steam Build: $($status.Build)    Версия клиента: $($status.Version)"
        if ($status.Managed) { Write-Host 'Русификатор установлен. Доступно повторное применение.' }
        elseif ($status.Known) { Write-Host 'Исходный клиент. Доступна только изолированная сборка.' }
        else { Write-Host 'Неизвестная версия, изменённый пакет или обновление. Установка недоступна.' }
    } catch { Write-Host "Проверка не выполнена. $($_.Exception.Message)" }
}

Write-Host '=== Screeps — Russian Language ==='
try { $folder = Find-Screeps } catch { $folder = $null }
Show-ScreepsStatus $folder
while ($true) {
    Write-Host '[1] Обновить установленный русификатор'
    Write-Host '[2] Проверить совместимость'
    Write-Host '[3] Указать папку игры'
    Write-Host '[4] Подготовить изолированную копию'
    Write-Host '[0] Выход'
    $choice = Read-Host 'Выберите действие'
    if ($null -eq $choice) { break }
    $choice = $choice.Trim()
    if ($choice -eq '0') { break }
    switch ($choice) {
        '1' {
            try {
                Update-ScreepsLanguage $folder
            } catch { Write-Host "Обновление остановлено. $($_.Exception.Message)" }
        }
        '2' { Show-ScreepsStatus $folder }
        '4' { try { Write-Host (New-ClientCopy $folder) } catch { Write-Host $_.Exception.Message } }
        '3' {
            $folder = (Read-Host 'Каталог Screeps').Trim().Trim('"')
            Show-ScreepsStatus $folder
        }
        default { Write-Host 'Введите номер действия.' }
    }
}
