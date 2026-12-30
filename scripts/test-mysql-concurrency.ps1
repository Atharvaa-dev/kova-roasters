# Run against an empty database with an account that cannot access the storefront schema.
param([string]$Maven = (Join-Path $PSScriptRoot '..\mvnw.cmd'))

$ErrorActionPreference = 'Stop'
$null = . "$PSScriptRoot\kova-mysql.ps1" -Action Status
if (!$database) { throw 'Start the local Kova MySQL instance first.' }
$keys = Import-Clixml -LiteralPath $credentials
$suffix = [guid]::NewGuid().ToString('N')
$schema = 'kova_race_' + $suffix
$account = 'race_' + $suffix.Substring(0, 20)
$old = @{}
foreach ($name in 'DB_USERNAME','DB_PASSWORD','JWT_SECRET','KOVA_RACE_DATABASE') {
    $old[$name] = [Environment]::GetEnvironmentVariable($name)
}
Push-Location (Join-Path $PSScriptRoot '..')
try {
    Invoke-KovaClient 'mysql.exe' @("--execute=CREATE DATABASE $schema CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci") -AsRoot
    $created = $true
    $row = Invoke-KovaClient 'mysql.exe' @('--batch','--raw','--skip-column-names',
        "--execute=CREATE USER '$account'@'127.0.0.1' IDENTIFIED BY RANDOM PASSWORD") -AsRoot
    $createdAccount = $true
    Invoke-KovaClient 'mysql.exe' @("--execute=GRANT ALL PRIVILEGES ON $schema.* TO '$account'@'127.0.0.1'") -AsRoot
    $env:KOVA_RACE_DATABASE = $schema
    $env:DB_USERNAME = $account
    $env:DB_PASSWORD = ($row -split "`t")[2]
    $env:JWT_SECRET = [guid]::NewGuid().ToString('N')
    & $Maven -B -ntp '-Dtest=MySqlConcurrencyIT' test
    if ($LASTEXITCODE) { throw 'MySQL concurrency tests failed.' }
} finally {
    foreach ($name in $old.Keys) { [Environment]::SetEnvironmentVariable($name, $old[$name]) }
    Pop-Location
    if ($createdAccount -and $account -match '^race_[0-9a-f]{20}$') {
        Invoke-KovaClient 'mysql.exe' @("--execute=DROP USER '$account'@'127.0.0.1'") -AsRoot
    }
    if ($created -and $schema -match '^kova_race_[0-9a-f]{32}$') {
        Invoke-KovaClient 'mysql.exe' @("--execute=DROP DATABASE $schema") -AsRoot
    }
}
