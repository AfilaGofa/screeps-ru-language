param([switch]$WithAngular)
$ErrorActionPreference = 'Stop'
. "$PSScriptRoot/../installer/compatibility.ps1"
. "$PSScriptRoot/../installer/package.ps1"
$root = [IO.Directory]::CreateDirectory("$PSScriptRoot/../.test-output").FullName
foreach ($mode in 'BeforeReplace','AfterReplace','None') {
    $id = [guid]::NewGuid()
    $failed = $false
    try { $null = Invoke-PackageTrial -TestFailure $mode -TrialId $id } catch {
        if ($mode -eq 'None' -or
            ($mode -eq 'BeforeReplace' -and $_.Exception.Message -ne 'Пакет изменился до замены') -or
            ($mode -eq 'AfterReplace' -and $_.Exception.Message -ne 'Ошибка итоговой проверки')) { throw }
        $failed = $true
    }
    $new = @(Get-Item -LiteralPath (Join-Path $root ('trial-' + $id.ToString('N'))))
    if ($new.Count -ne 1 -or $new[0].Name -notmatch '^trial-[0-9a-f]{32}$') { throw 'Unexpected trial output' }
    $dir = $new[0].FullName
    $before = (Get-FileHash -LiteralPath "$dir/original.bak").Hash
    $after = (Get-FileHash -LiteralPath "$dir/package.nw").Hash
    if ($mode -ne 'None') {
        if (!$failed -or $before -ne $after) { throw 'Rollback failed' }
    } else {
        $result = Get-Content -Raw -LiteralPath "$dir/installation.json" | ConvertFrom-Json
        if ($result.original -ne $before -or $result.installed -ne $after -or $after -eq $before) { throw 'Manifest mismatch' }
        $zip = [IO.Compression.ZipFile]::OpenRead("$dir/package.nw")
        try {
            $html = Read-ArchiveText $zip 'index.html'
            if ([regex]::Matches($html,'bootstrap.js').Count -ne 1) { throw 'Duplicate bootstrap' }
            $rejected = $false
            try { $null = Get-TrialHtml $html } catch { $rejected = $true }
            if (!$rejected) { throw 'Accepted modified HTML' }
            [IO.File]::WriteAllText("$dir/test.js",(Read-ArchiveText $zip 'screeps-ru-language/bootstrap.js'))
        } finally { $zip.Dispose() }
        node --check "$dir/test.js"
        if ($LASTEXITCODE) { throw 'Syntax error' }
        if ($WithAngular) {
            node tests/integration.cjs "$dir/test.js" (Get-Process -Id $PID).Path
            if ($LASTEXITCODE) { throw 'Integration check failed' }
        }
    }
    if ($new[0].Parent.FullName -eq $root -and !($new[0].Attributes -band [IO.FileAttributes]::ReparsePoint)) {
        Remove-Item -LiteralPath $dir -Recurse -Force
    }
    Write-Host "Trial $mode PASS"
}
