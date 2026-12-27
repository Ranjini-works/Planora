# Helper used during development: runs a command in the project root and writes output to a log file.
param([Parameter(Mandatory = $true)][string]$Cmd, [string]$Log = "$env:TEMP\bloom-run.txt", [string]$Dir = "")
$root = Split-Path -Parent $PSScriptRoot
if ($Dir) { $root = Join-Path $root $Dir }
Set-Location -LiteralPath $root
$env:Path = "C:\Program Files\nodejs;$env:APPDATA\npm;$env:Path"
"" | Set-Content $Log
try {
  Invoke-Expression "$Cmd *>> `"$Log`""
  "EXIT $LASTEXITCODE" | Add-Content $Log
} catch {
  "ERROR $_" | Add-Content $Log
}
