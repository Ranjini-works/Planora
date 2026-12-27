# Runs a read-only diagnostic SQL query on the hosted project through the Management API.
param([Parameter(Mandatory = $true)][string]$Query)
$root = Split-Path -Parent $PSScriptRoot
$token = ((Get-Content -LiteralPath (Join-Path $root "keys.txt"))[0]).Trim()
$body = @{ query = $Query } | ConvertTo-Json
try {
  $res = Invoke-RestMethod -Method Post -Uri "https://api.supabase.com/v1/projects/tjqqblzdrgumbvdkkmlm/database/query" -Headers @{ Authorization = "Bearer $token" } -ContentType "application/json" -Body $body
  $res | ConvertTo-Json -Depth 6 | Set-Content "$env:TEMP\sql.txt"
} catch {
  "ERROR: $($_.Exception.Message) $($_.ErrorDetails.Message)" | Set-Content "$env:TEMP\sql.txt"
}
