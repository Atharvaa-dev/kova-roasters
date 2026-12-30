# Optional, local Windows cache. No Windows service or persistent Redis data.
[CmdletBinding()]
param([ValidateSet('Setup','Start','Stop','Status')][string]$Action = 'Status')

$ErrorActionPreference = 'Stop'
$root = Join-Path $env:LOCALAPPDATA 'KovaRoasters\redis'
$release = 'Redis-8.12.2-Windows-x64-msys2'
$bin = Join-Path $root "8.12.2\$release"
$server = Join-Path $bin 'redis-server.exe'
$cli = Join-Path $bin 'redis-cli.exe'
if ($Action -eq 'Setup' -and !(Test-Path -LiteralPath $server)) {
    $null = New-Item -ItemType Directory -Path $root -Force
    $archive = Join-Path $root "$release.zip"
    Invoke-WebRequest -UseBasicParsing -Uri "https://github.com/redis-windows/redis-windows/releases/download/8.12.2/$release.zip" -OutFile $archive
    if ((Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash -ne '885bbe7c561448d65b7330a74b173a215a9003ef6299eaf765d6e0f9f775c16a') {
        throw 'Redis archive checksum mismatch.'
    }
    Expand-Archive -LiteralPath $archive -DestinationPath "$root\8.12.2"
}
$installed = Test-Path -LiteralPath $server
$running = Get-Process -Name redis-server -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $server }
if ($Action -eq 'Status') {
    [pscustomobject]@{ Installed = $installed; Running = [bool]$running; Port = 6385 }
    return
}
if ($Action -eq 'Stop') {
    if ($running) {
        & $cli -h 127.0.0.1 -p 6385 shutdown nosave
        if (!$running.WaitForExit(5000)) { throw 'Kova Redis did not stop.' }
    }
    return
}
if (!$installed) { throw 'Run scripts\kova-redis.ps1 Setup first.' }
if (!$running) {
    if ([Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners().Port -contains 6385) {
        throw 'Port 6385 is already in use.'
    }
    @(
        'bind 127.0.0.1', 'port 6385', 'protected-mode yes', 'save ""', 'appendonly no',
        'maxmemory 64mb', 'maxmemory-policy allkeys-lru'
    ) | Set-Content -LiteralPath "$root\kova.conf" -Encoding ascii
    $running = Start-Process -WindowStyle Hidden -FilePath $server -WorkingDirectory $root -ArgumentList 'kova.conf' -PassThru `
        -RedirectStandardOutput "$root\redis.log" -RedirectStandardError "$root\errors.log"
}
for ($i = 0; $i -lt 20; $i++) {
    Start-Sleep -Milliseconds 250
    if ($running.HasExited) { break }
    if ((& $cli -h 127.0.0.1 -p 6385 ping 2>$null) -eq 'PONG') {
        Write-Output 'Kova Redis is running on 127.0.0.1:6385'
        return
    }
}
throw "Check Redis logs in $root"
