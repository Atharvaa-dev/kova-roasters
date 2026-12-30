# Local monitoring only. Keeps binaries, data and encrypted credentials outside the repository.
[CmdletBinding()]
param([ValidateSet('Setup','Start','Restart','Stop','Status','Credentials')][string]$Action='Status')

$ErrorActionPreference = 'Stop'
$root = Join-Path $env:LOCALAPPDATA 'KovaRoasters\monitoring'
$prom = Join-Path $root 'prometheus-3.17.0'
$graf = Join-Path $root 'grafana-13.4.1'
$config = (Resolve-Path "$PSScriptRoot\..\monitoring").Path
$credentialFile = Join-Path $root 'grafana-admin.xml'

function Install-KovaMonitor([string]$Url, [string]$Digest, [string]$Folder) {
    $archive=Join-Path $root ($Url.Split('/')[-1])
    if (!(Test-Path -LiteralPath $archive)) {
        Invoke-WebRequest -UseBasicParsing -Uri $Url -OutFile "$archive.partial" -TimeoutSec 360
        if ((Get-FileHash -LiteralPath "$archive.partial").Hash -ne $Digest) { throw "Checksum mismatch for $Folder" }
        Move-Item -LiteralPath "$archive.partial" -Destination $archive
    } elseif ((Get-FileHash -LiteralPath $archive).Hash -ne $Digest) {throw "Checksum mismatch for $Folder"}
    $dest=Join-Path $root $Folder
    $null=New-Item -ItemType Directory -Path $dest -Force
    tar.exe -xf $archive -C $dest --strip-components 1
    if ($LASTEXITCODE) {throw "Could not unpack $Folder"}

}

function Get-KovaMonitorProcess([string]$Executable) {
    Get-Process -Name ([IO.Path]::GetFileNameWithoutExtension($Executable)) -ErrorAction SilentlyContinue |
        Where-Object { $_.Path -eq $Executable }
}

function Wait-KovaMonitor($Process, [string]$Url) {
    for ($i=0; $i -lt 90; $i++) {
        if ($Process.HasExited) { break }
        try {
            $null = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 3
            return
        } catch { Start-Sleep -Seconds 1 }
    }
    throw "Monitor failed to start at $Url. Check the logs under $root."
}

$promProcess = Get-KovaMonitorProcess "$prom\prometheus.exe"
$grafProcess = Get-KovaMonitorProcess "$graf\bin\grafana.exe"
if ($Action -eq 'Status') {
    [pscustomobject]@{ PrometheusRunning=[bool]$promProcess; GrafanaRunning=[bool]$grafProcess; Dashboard='http://127.0.0.1:3000/d/kova-overview' }
    return
}
if ($Action -eq 'Credentials') {
    $login = Import-Clixml -LiteralPath $credentialFile
    [pscustomobject]@{ Username=$login.UserName; Password=$login.GetNetworkCredential().Password }
    return
}
if ($Action -in 'Stop','Restart') {
    foreach ($proc in $grafProcess,$promProcess) {
        if ($proc) {
            Stop-Process -InputObject $proc
            if (!$proc.WaitForExit(15000)) { throw 'A monitoring process is still shutting down.' }
        }
    }
    $promProcess = $null
    $grafProcess = $null
    if ($Action -eq 'Stop') { return }
}
if ($Action -eq 'Setup') {
    $null=New-Item -ItemType Directory -Path $root -Force
    if (!(Test-Path "$prom\promtool.exe")) {
        Install-KovaMonitor 'https://github.com/prometheus/prometheus/releases/download/v3.17.0/prometheus-3.17.0.windows-amd64.zip' '855e5b8faef5b332da9ee49dd18cb14eaa8e215cdccf0a7e54c3f24cec39f3d9' 'prometheus-3.17.0'
    }
    if (!(Test-Path "$graf\bin\grafana.exe")) {
        Install-KovaMonitor 'https://dl.grafana.com/grafana/release/13.4.1/grafana_13.4.1_50820429376_windows_amd64.tar.gz' '01e7d5df278d1da4d50d26c22dc32d384723cdde177685500e3e2d8fe56a5dbc' 'grafana-13.4.1'
    }
    if (!(Test-Path -LiteralPath $credentialFile)) {
        $bytes = New-Object byte[] 32
        $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
        try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
        $secret = ConvertTo-SecureString ([Convert]::ToBase64String($bytes)) -AsPlainText -Force
        [PSCredential]::new('admin', $secret) | Export-Clixml -LiteralPath $credentialFile
    }
}
if (!(Test-Path -LiteralPath $credentialFile)) { throw 'Run scripts\kova-monitoring.ps1 Setup first.' }
$busy = [Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners().Port
if ((!$promProcess -and $busy -contains 9090) -or (!$grafProcess -and $busy -contains 3000)) {
    throw 'Another program is using port 9090 or 3000. No process was stopped.'
}
if (!$promProcess) {
    (Get-Content "$config\prometheus\prometheus.yml" -Raw).Replace('app:9085','127.0.0.1:9085') |
        Set-Content -LiteralPath "$root\prometheus.yml" -Encoding ascii
    Copy-Item -LiteralPath "$config\prometheus\alerts.yml" -Destination "$root\alerts.yml" -Force
    & "$prom\promtool.exe" check config "$root\prometheus.yml"
    if ($LASTEXITCODE) { throw 'Invalid Prometheus configuration.' }
    $promProcess = Start-Process -WindowStyle Hidden -FilePath "$prom\prometheus.exe" -WorkingDirectory $root -PassThru -ArgumentList @(
        '--web.listen-address=127.0.0.1:9090', '--config.file=prometheus.yml', '--storage.tsdb.path=metrics',
        '--storage.tsdb.retention.time=7d', '--storage.tsdb.retention.size=1GB'
    ) -RedirectStandardOutput "$root\prometheus.log" -RedirectStandardError "$root\prometheus-errors.log"
}
Wait-KovaMonitor $promProcess 'http://127.0.0.1:9090/-/ready'
if (!$grafProcess) {
    $null = New-Item -ItemType Directory -Path "$root\grafana-data" -Force
    $login = Import-Clixml -LiteralPath $credentialFile
    $settings = @{
        GF_SERVER_HTTP_ADDR='127.0.0.1'
        GF_SERVER_HTTP_PORT='3000'
        GF_SECURITY_ADMIN_PASSWORD=$login.GetNetworkCredential().Password
        GF_AUTH_ANONYMOUS_ENABLED='false'
        GF_USERS_ALLOW_SIGN_UP='false'
        GF_ANALYTICS_REPORTING_ENABLED='false'
        GF_ANALYTICS_CHECK_FOR_UPDATES='false'
        GF_PLUGINS_PREINSTALL_DISABLED='true'
        GF_PATHS_DATA="$root\grafana-data"
        GF_PATHS_PROVISIONING="$config\grafana\provisioning"
        GF_DASHBOARDS_DEFAULT_HOME_DASHBOARD_PATH="$config\grafana\dashboards\kova.json"
        KOVA_DASHBOARDS_PATH="$config\grafana\dashboards"
        KOVA_PROMETHEUS_URL='http://127.0.0.1:9090'
    }
    $old = @{}
    try {
        foreach ($key in $settings.Keys) {
            $old[$key] = [Environment]::GetEnvironmentVariable($key)
            [Environment]::SetEnvironmentVariable($key,$settings[$key])
        }
        $grafProcess = Start-Process -WindowStyle Hidden -FilePath "$graf\bin\grafana.exe" -WorkingDirectory $graf -PassThru -ArgumentList 'server' `
            -RedirectStandardOutput "$root\grafana.log" -RedirectStandardError "$root\grafana-errors.log"
    } finally {
        foreach ($key in $old.Keys) { [Environment]::SetEnvironmentVariable($key,$old[$key]) }
    }
}
Wait-KovaMonitor $grafProcess 'http://127.0.0.1:3000/api/health'
Write-Output 'Dashboard available at http://127.0.0.1:3000/d/kova-overview'
