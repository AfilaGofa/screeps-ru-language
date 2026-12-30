function Find-Screeps {
    param([string[]]$SteamRoots)
    if (!$SteamRoots) {
        $SteamRoots = @(
            (Get-ItemProperty 'HKCU:\Software\Valve\Steam' -ErrorAction SilentlyContinue).SteamPath
            (Get-ItemProperty 'HKLM:\SOFTWARE\WOW6432Node\Valve\Steam' -ErrorAction SilentlyContinue).InstallPath
        )
    }
    $libraries = foreach ($root in $SteamRoots) {
        if (!$root) { continue }
        $root
        $list = Join-Path $root 'steamapps\libraryfolders.vdf'
        if (Test-Path -LiteralPath $list -PathType Leaf) {
            foreach ($line in [IO.File]::ReadLines($list)) {
                if ($line -match '^\s*"(?:path|\d+)"\s+"([^"]+)"') {
                    $Matches[1].Replace('\\','\')
                }
            }
        }
    }
    foreach ($library in ($libraries | Select-Object -Unique)) {
        if (![IO.Directory]::Exists($library)) { continue }
        $apps = Join-Path $library 'steamapps'
        $manifest = Join-Path $apps 'appmanifest_464350.acf'
        if (![IO.File]::Exists($manifest)) { continue }
        $data = [IO.File]::ReadAllText($manifest)
        if ($data -match '"appid"\s+"464350"' -and $data -match '"installdir"\s+"([^"\\/]+)"') {
            $folder = Join-Path $apps ('common\' + $Matches[1])
            if ([IO.File]::Exists((Join-Path $folder 'package.nw'))) { return $folder }
        }
    }
}
