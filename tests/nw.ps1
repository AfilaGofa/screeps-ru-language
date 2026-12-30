# Run the exact installed module with the client's NW.js runtime in a separate
# temporary app. Never start Steam, load game scripts or reuse the game profile.
param([Parameter(Mandatory)][string]$Copy)
$ErrorActionPreference = 'Stop'
. "$PSScriptRoot/../installer/discovery.ps1"
. "$PSScriptRoot/../installer/compatibility.ps1"
. "$PSScriptRoot/../installer/package.ps1"
. "$PSScriptRoot/../installer/client.ps1"
$game = Find-Screeps
$state = Get-ScreepsStatus $game
if (!$state.Known) { throw 'Unknown client' }
$base = Get-PrivateDirectory '.work'
$inputDir = Get-Item -LiteralPath $Copy
if ($inputDir.Parent.FullName -ne $base -or $inputDir.Name -notmatch '^client-[a-f0-9]{32}$' -or
    ($inputDir.Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw 'Expected isolated copy' }
$dir = Join-Path $base ('nw-' + [guid]::NewGuid().ToString('N'))
$null = New-Item -Path $dir -ItemType Directory
try {
    foreach ($name in 'nw.exe','nw.dll','nw_elf.dll','node.dll','ffmpeg.dll','icudtl.dat',
      'nw_100_percent.pak','nw_200_percent.pak','resources.pak','v8_context_snapshot.bin',
      'libEGL.dll','libGLESv2.dll','d3dcompiler_47.dll','vulkan-1.dll') {
        [IO.File]::Copy((Join-Path $game $name),(Join-Path $dir $name))
    }
    Copy-Item -LiteralPath (Join-Path $game 'locales') -Destination $dir -Recurse
    $null = [IO.Directory]::CreateDirectory("$dir/languages")
    [IO.File]::Copy("$Copy/languages/ru.json","$dir/languages/ru.json")
    $client = [IO.Compression.ZipFile]::OpenRead("$Copy/package.nw")
    try {
        $bundle = Read-ArchiveText $client 'screeps-ru-language/bootstrap.js'
        if ($bundle -cne (New-TrialBundle)) { throw 'Unexpected bootstrap' }
        $css = Read-ArchiveText $client 'screeps-ru-language/menu.css'
    } finally { $client.Dispose() }
    $html = @'
<!doctype html><meta charset="utf-8"><body>
<app-menu><a class="menu__item"><div class="--column"><div>Change server</div></div></a></app-menu>
<div class="simulation"><button class="aside-block-header"><i></i>Simulation Room</button></div>
<script src="app2/main.js"></script></body>
'@
    $probe = @'
window.addEventListener('load',()=>{
  const fs=require('fs'), path=require('path');
  const dir=path.dirname(process.execPath);
  const marker=path.join(dir,'first.ok');
  let result='PASS';
  try {
    const button=document.querySelector('.ru-selector > button');
    const header=document.querySelector('.aside-block-header');
    const first=!fs.existsSync(marker);
    if(!button || button.textContent!==(first?'Language':'Язык')) throw Error('initial language');
    button.click();
    document.querySelector(first?'[lang="ru"]':'[lang="en"]').click();
    if(header.textContent!==(first?'Комната симуляции':'Simulation Room')) throw Error('panel');
    if(!header.querySelector('i') || document.querySelectorAll('.ru-selector').length!==1) throw Error('DOM');
    if(first) fs.writeFileSync(marker,'ok');
  } catch(e) {result=e.message}
  fs.writeFileSync(path.join(dir,'result.txt'),result);
  setTimeout(()=>nw.App.quit(),400);
});
'@
    $zip = [IO.Compression.ZipFile]::Open("$dir/package.nw",'Create')
    try {
        Add-TrialEntry $zip 'package.json' '{"name":"screeps-locale-check","main":"index.html","window":{"show":false}}'
        Add-TrialEntry $zip 'index.html' (Get-TrialHtml $html)
        Add-TrialEntry $zip 'app2/main.js' $probe
        Add-TrialEntry $zip 'screeps-ru-language/bootstrap.js' $bundle
        Add-TrialEntry $zip 'screeps-ru-language/menu.css' $css
    } finally { $zip.Dispose() }
    foreach ($pass in 1,2) {
        $process = Start-Process -FilePath "$dir/nw.exe" -WorkingDirectory $dir -WindowStyle Hidden -PassThru -ArgumentList ('--user-data-dir="' + $dir + '\profile"')
        if (!$process.WaitForExit(20000)) { throw 'NW check timed out' }
        $result = [IO.File]::ReadAllText("$dir/result.txt")
        if ($result -ne 'PASS') { throw $result }
        [IO.File]::Delete("$dir/result.txt")
        Write-Host "NW.js run $pass PASS"
    }
} finally {
    $item = Get-Item -LiteralPath $dir
    if ($item.Parent.FullName -eq $base -and !($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -and
        (!$process -or $process.HasExited)) { Remove-Item -LiteralPath $dir -Recurse -Force }
}
