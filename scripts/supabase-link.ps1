# Links this repo to the Supabase project and shows pending migrations (dry run).
# Reads the access token from keys.txt (git-ignored) and the DB password from $env:SUPABASE_DB_PASSWORD.
$root = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $root
$env:Path = "C:\Program Files\nodejs;$env:Path"
$log = "$env:TEMP\bloom-supabase.txt"
"" | Set-Content $log
$env:SUPABASE_ACCESS_TOKEN = ((Get-Content -LiteralPath (Join-Path $root "keys.txt"))[0]).Trim()
if (-not (Test-Path -LiteralPath (Join-Path $root "supabase\config.toml"))) {
  "--- init" | Add-Content $log
  npx.cmd supabase init --force *>> $log
}
"--- link" | Add-Content $log
npx.cmd supabase link --project-ref tjqqblzdrgumbvdkkmlm *>> $log
"LINK EXIT $LASTEXITCODE" | Add-Content $log
"--- dry run" | Add-Content $log
npx.cmd supabase db push --dry-run *>> $log
"DRY EXIT $LASTEXITCODE" | Add-Content $log
