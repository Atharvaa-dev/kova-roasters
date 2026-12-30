# Local Windows development only. The server, credentials and data belong to this Windows user.
[CmdletBinding()]
param(
    [ValidateSet('Start', 'Stop', 'Restart', 'Status', 'Backup')]
    [string]$Action = 'Start',
    [string]$MySqlBin = "$env:ProgramFiles\MySQL\MySQL Server 8.0\bin"
)

$ErrorActionPreference = 'Stop'
$store = Join-Path $env:LOCALAPPDATA 'KovaRoasters\mysql8'
$data = Join-Path $store 'data'
$credentials = Join-Path $store 'credentials.xml'
$appJar = Join-Path $store 'kova-local.jar'
$sourceJar = Join-Path $PSScriptRoot '..\target\kova-roasters-cafe-1.0.0.jar'
$mysqld = Join-Path $MySqlBin 'mysqld.exe'
$url = 'http://127.0.0.1:8085'

function New-KovaSecret {
    $bytes = New-Object byte[] 32
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
    ConvertTo-SecureString ([Convert]::ToBase64String($bytes)) -AsPlainText -Force
}

function Read-KovaSecret([securestring]$Value) {
    [Net.NetworkCredential]::new('', $Value).Password
}

function Get-KovaProcess([string]$Name, [string]$Marker) {
    Get-CimInstance Win32_Process -Filter "Name='$Name'" | Where-Object {
        $_.CommandLine -and $_.CommandLine.Contains($Marker)
    }
}

function Assert-KovaPortFree([int]$Port) {
    if ([Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners().Port -contains $Port) {
        throw "Local port $Port is already in use by another process."
    }
}

function Initialize-KovaStore {
    if (Test-Path -LiteralPath $data) {
        if (!(Test-Path -LiteralPath $credentials)) {
            throw 'The existing data directory has no credentials file. Restore the credentials before starting.'
        }
        return
    }
    # Never reinitialize a partially created or moved store.
    if (Test-Path -LiteralPath $store) { throw "Inspect existing Kova storage at $store before initialization." }
    $null = New-Item -ItemType Directory -Path $store
    $sid = [Security.Principal.WindowsIdentity]::GetCurrent().User.Value
    & icacls.exe $store /inheritance:r /grant:r "*${sid}:(OI)(CI)F" | Out-Null
    if ($LASTEXITCODE) { throw 'Failed to restrict access to local database files.' }
    $keys = @{ Root = New-KovaSecret; App = New-KovaSecret; Jwt = New-KovaSecret }
    # A failed initialization must never be mistaken for a ready database.
    $pending = Join-Path $store 'credentials.pending.xml'
    $keys | Export-Clixml -LiteralPath $pending
    $initFile = Join-Path $store 'initialize.sql'
    try {
        # MySQL runs this file during offline initialization, before opening a TCP listener.
        @"
ALTER USER 'root'@'localhost' IDENTIFIED BY '$(Read-KovaSecret $keys.Root)';
CREATE DATABASE kova_roasters CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'kova'@'127.0.0.1' IDENTIFIED BY '$(Read-KovaSecret $keys.App)';
GRANT ALL PRIVILEGES ON kova_roasters.* TO 'kova'@'127.0.0.1';
"@ | Set-Content -LiteralPath $initFile -Encoding ascii
        & $mysqld --no-defaults --initialize-insecure "--datadir=$data" "--init-file=$initFile" --skip-log-bin "--log-error=$store\initialize.log"
        if ($LASTEXITCODE) { throw "MySQL initialization failed. See $store\initialize.log" }
        Rename-Item -LiteralPath $pending -NewName 'credentials.xml'
    } finally {
        if (Test-Path -LiteralPath $initFile) { Remove-Item -LiteralPath $initFile }
    }
}

function Invoke-KovaClient([string]$Tool, [string[]]$Arguments, [switch]$AsRoot) {
    $options = Join-Path $store ("client-" + [guid]::NewGuid() + ".cnf")
    $user = if ($AsRoot) { 'root' } else { 'kova' }
    $password = if ($AsRoot) { $keys.Root } else { $keys.App }
    try {
        @('[client]', "user=$user", "password=$(Read-KovaSecret $password)") |
            Set-Content -LiteralPath $options -Encoding ascii
        & (Join-Path $MySqlBin $Tool) "--defaults-file=$options" --protocol=TCP --host=127.0.0.1 --port=3317 @Arguments
        if ($LASTEXITCODE) { throw "$Tool failed." }
    } finally {
        if (Test-Path -LiteralPath $options) { Remove-Item -LiteralPath $options }
    }
}

function Start-KovaDatabase {
    Assert-KovaPortFree 3317
    $proc = Start-Process -WindowStyle Hidden -FilePath $mysqld -PassThru -ArgumentList @(
        '--no-defaults', "--datadir=`"$data`"", '--bind-address=127.0.0.1', '--port=3317',
        '--mysqlx=OFF', '--secure-file-priv=NULL', '--innodb-buffer-pool-size=64M', '--skip-log-bin',
        "--log-error=`"$store\mysql.log`""
    )
    for ($attempt = 0; $attempt -lt 60; $attempt++) {
        if ($proc.HasExited) { throw "MySQL exited. See $store\mysql.log" }
        $tcp = [Net.Sockets.TcpClient]::new()
        try { $tcp.Connect('127.0.0.1', 3317); break } catch { Start-Sleep -Milliseconds 500 }
        finally { $tcp.Dispose() }
    }
    Invoke-KovaClient 'mysql.exe' @('--database=kova_roasters', '--execute=SELECT VERSION() AS mysql_version')
}

function Start-KovaWebsite {
    Assert-KovaPortFree 8085
    $java = if ($env:JAVA_HOME) { Join-Path $env:JAVA_HOME 'bin\java.exe' } else { (Get-Command java.exe).Source }
    Copy-Item -LiteralPath $sourceJar -Destination $appJar -Force
    $settings = @{
        DB_USERNAME = 'kova'
        DB_PASSWORD = Read-KovaSecret $keys.App
        JWT_SECRET = Read-KovaSecret $keys.Jwt
        DB_URL = 'jdbc:mysql://127.0.0.1:3317/kova_roasters?sslMode=REQUIRED&connectionTimeZone=UTC&forceConnectionTimeZoneToSession=true'
        SEED_ENABLED = 'true'
        COOKIE_SECURE = 'false'
        CORS_ALLOWED_ORIGINS = $url
    }
    # Redis is optional. An unavailable cache must not prevent a database-backed start.
    $cacheScript = Join-Path $PSScriptRoot 'kova-redis.ps1'
    if (!$env:REDIS_ENABLED -and (& $cacheScript Status).Installed) {
        try {
            & $cacheScript Start
            $settings.REDIS_ENABLED = 'true'
            $settings.REDIS_HOST = '127.0.0.1'
            $settings.REDIS_PORT = '6385'
            $settings.REDIS_NAMESPACE = 'kova-local-mysql'
        } catch {
            Write-Warning "Starting without Redis. $($_.Exception.Message)"
        }
    }
    $old = @{}
    try {
        foreach ($name in $settings.Keys) {
            $old[$name] = [Environment]::GetEnvironmentVariable($name)
            [Environment]::SetEnvironmentVariable($name, $settings[$name])
        }
        $proc = Start-Process -WindowStyle Hidden -FilePath $java -PassThru -WorkingDirectory $store -ArgumentList @(
            '-Xmx384m', '-jar', "`"$appJar`"", '--spring.profiles.active=mysql',
            '--server.address=127.0.0.1', '--server.port=8085'
        ) -RedirectStandardOutput "$store\app.log" -RedirectStandardError "$store\errors.log"
    } finally {
        foreach ($name in $old.Keys) { [Environment]::SetEnvironmentVariable($name, $old[$name]) }
    }
    for ($attempt = 0; $attempt -lt 100; $attempt++) {
        if ($proc.HasExited) { throw "Kova exited. See $store\app.log and errors.log" }
        if (Select-String -LiteralPath "$store\app.log" -Pattern 'Database already seeded|Seeded \d+ menu items' -Quiet) {
            try {
                $health = Invoke-RestMethod "$url/api/v1/health" -TimeoutSec 5
                if ($health.status -eq 'UP') { Write-Output "Kova is running at $url"; return }
            } catch { Write-Verbose "Waiting for Spring Boot to accept requests." }
        }
        Start-Sleep -Seconds 1
    }
    throw "Kova did not finish starting. See $store\app.log"
}

$database = Get-KovaProcess 'mysqld.exe' $data
$website = Get-KovaProcess 'java.exe' $appJar
if ($Action -eq 'Status') {
    [pscustomobject]@{ DatabaseRunning = [bool]$database; WebsiteRunning = [bool]$website; Storage = $store; URL = $url }
    return
}
if (!(Test-Path -LiteralPath $mysqld)) { throw 'Pass the MySQL Server 8 bin folder using -MySqlBin.' }
if ($Action -in 'Start','Restart') {
    if (!(Test-Path -LiteralPath $sourceJar)) { throw 'Build the bundled Spring Boot JAR first.' }
    Initialize-KovaStore
}
$keys = Import-Clixml -LiteralPath $credentials
if ($Action -eq 'Backup') {
    if (!$database) { throw 'Start Kova before taking a backup.' }
    $dump = Join-Path $store ("backup-" + (Get-Date -Format 'yyyyMMdd-HHmmss-fff') + ".sql")
    Invoke-KovaClient 'mysqldump.exe' @('--single-transaction','--no-tablespaces','--set-gtid-purged=OFF',"--result-file=$dump.partial",'kova_roasters')
    Rename-Item -LiteralPath "$dump.partial" -NewName ([IO.Path]::GetFileName($dump))
    Write-Output "Backup saved to $dump"
    return
}
if ($Action -in 'Stop','Restart') {
    if ($website) {
        $process = Get-Process -Id $website.ProcessId
        Stop-Process -InputObject $process -ErrorAction Stop
        if (!$process.WaitForExit(15000)) { throw 'Kova is still shutting down.' }
        $website = $null
    }
    if ($database) {
        $process = Get-Process -Id $database.ProcessId
        Invoke-KovaClient 'mysqladmin.exe' @('shutdown') -AsRoot
        if (!$process.WaitForExit(30000)) { throw 'MySQL is still shutting down.' }
        $database = $null
    }
    if ($Action -eq 'Stop') {
        & "$PSScriptRoot\kova-redis.ps1" Stop
        return
    }
}
if (!$database) { Start-KovaDatabase }
if (!$website) { Start-KovaWebsite } else { Write-Output "Kova is already running at $url" }
