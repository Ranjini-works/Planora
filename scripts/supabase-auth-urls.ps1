# Sets Supabase Auth site URL and allowed redirect URLs via the Management API.
# Usage: powershell -ExecutionPolicy Bypass -File scripts/supabase-auth-urls.ps1 -SiteUrl http://localhost:3000 -Extra "http://192.168.1.10:3000"
param([string]$SiteUrl = "http://localhost:3000", [string[]]$Extra = @())
$root = Split-Path -Parent $PSScriptRoot
$token = ((Get-Content -LiteralPath (Join-Path $root "keys.txt"))[0]).Trim()
$urls = @("http://localhost:3000/**") + ($Extra | ForEach-Object { "$_/**" }) + @("bloom://**")
$body = @{ site_url = $SiteUrl; uri_allow_list = ($urls -join ",") } | ConvertTo-Json
$res = Invoke-RestMethod -Method Patch -Uri "https://api.supabase.com/v1/projects/tjqqblzdrgumbvdkkmlm/config/auth" -Headers @{ Authorization = "Bearer $token" } -ContentType "application/json" -Body $body
"site_url=$($res.site_url)" | Set-Content "$env:TEMP\auth-urls.txt"
"allow=$($res.uri_allow_list)" | Add-Content "$env:TEMP\auth-urls.txt"
