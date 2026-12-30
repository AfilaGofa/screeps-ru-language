$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
. "$PSScriptRoot/discovery.ps1"
. "$PSScriptRoot/compatibility.ps1"
. "$PSScriptRoot/package.ps1"

function Show-ScreepsStatus($Folder) {
    try {
        $status = Get-ScreepsStatus $Folder
        Write-Host "Steam Build: $($status.Build)    Версия клиента: $($status.Version)"
        if ($status.Known) { Write-Host 'Обнаружен известный исходный пакет. Интеграция ещё не проверена.' }
        else { Write-Host 'Неизвестная версия, изменённый пакет или обновление. Установка недоступна.' }
    } catch { Write-Host "Проверка не выполнена. $($_.Exception.Message)" }
}

Write-Host '=== Screeps — Russian Language ==='
Write-Host 'Установленная игра доступна только для чтения.'
try { $folder = Find-Screeps } catch { $folder = $null }
Show-ScreepsStatus $folder
while ($true) {
    Write-Host '[1] Установить в новый тестовый пакет (без изменения игры)'
    Write-Host '[2] Проверить совместимость   [3] Указать папку игры   [0] Выход'
    $choice = Read-Host 'Выберите действие'
    if ($null -eq $choice) { break }
    $choice = $choice.Trim()
    if ($choice -eq '0') { break }
    switch ($choice) {
        '1' {
            try {
                $result = Invoke-PackageTrial
                Write-Host "Тестовая установка проверена в .test-output/$(Split-Path $result -Leaf)"
                Write-Host 'Это собственный тестовый архив. Установка в Steam не выполнялась.'
            } catch { Write-Host "Испытание остановлено. $($_.Exception.Message)" }
        }
        '2' { Show-ScreepsStatus $folder }
        '3' {
            $folder = (Read-Host 'Каталог Screeps').Trim().Trim('"')
            Show-ScreepsStatus $folder
        }
        default { Write-Host 'Введите номер действия.' }
    }
}
