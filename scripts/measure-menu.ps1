# Quick local comparison using one HTTP connection and the public API.
[CmdletBinding()]
param([ValidateRange(1,65535)][int]$Port = 8085)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Net.Http
$client = [System.Net.Http.HttpClient]::new()
$client.Timeout = [TimeSpan]::FromSeconds(10)
try {
    foreach ($endpoint in 'menu?size=30','menu/sea-salt-mocha','categories','menu/featured') {
        $url = "http://127.0.0.1:$Port/api/v1/$endpoint"
        $samples = foreach ($i in 1..14) {
            $timer = [Diagnostics.Stopwatch]::StartNew()
            $body = $client.GetStringAsync($url).GetAwaiter().GetResult()
            $timer.Stop()
            if ($i -gt 4) { $timer.Elapsed.TotalMilliseconds }
        }
        $times = $samples | Sort-Object
        $request = [System.Net.Http.HttpRequestMessage]::new([System.Net.Http.HttpMethod]::Get, $url)
        $request.Headers.Add('Accept-Encoding','gzip')
        $response = $client.SendAsync($request).GetAwaiter().GetResult()
        try {
            $null = $response.EnsureSuccessStatusCode()
            $bytes = $response.Content.ReadAsByteArrayAsync().GetAwaiter().GetResult()
            [pscustomobject]@{
                Endpoint = $endpoint
                MedianMs = [math]::Round(($times[4] + $times[5]) / 2, 2)
                JsonBytes = [Text.Encoding]::UTF8.GetByteCount($body)
                WireBytes = $bytes.Length
                Encoding = $response.Content.Headers.ContentEncoding -join ','
            }
        } finally {
            $response.Dispose()
            $request.Dispose()
        }
    }
} finally {
    $client.Dispose()
}
