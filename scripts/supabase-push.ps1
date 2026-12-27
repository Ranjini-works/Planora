# Applies supabase/migrations to the linked hosted project.
# Usage: powershell -ExecutionPolicy Bypass -File scripts/supabase-push.ps1 [-Apply]
# Without -Apply it only shows what would run. Needs $env:SUPABASE_DB_PASSWORD and keys.txt (access token on line 1).
param([switch]$Apply)
$root = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $root
$env:Path = "C:\Program Files\nodejs;$env:Path"
$log = "$env:TEMP\bloom-supabase.txt"
"" | Set-Content $log -Encoding utf8
$env:SUPABASE_ACCESS_TOKEN = ((Get-Content -LiteralPath (Join-Path $root "keys.txt"))[0]).Trim()
$cmdArgs = @("supabase", "db", "push", "--remote")
if (-not $Apply) { $cmdArgs += "--dry-run" } else { $cmdArgs += "--yes" }
$out = & npx.cmd @cmdArgs 2>&1 | Out-String
$out | Add-Content $log -Encoding utf8
"EXIT $LASTEXITCODE" | Add-Content $log -Encoding utf8
