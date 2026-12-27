# Pushes main to GitHub using Git Credential Manager (opens a browser sign-in the first time).
$root = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $root
$git = "$env:LOCALAPPDATA\MinGit\cmd\git.exe"
if (Test-Path "C:\Program Files\Git\cmd\git.exe") { $git = "C:\Program Files\Git\cmd\git.exe" }
$log = "$env:TEMP\git-push-only.txt"
& $git config --global credential.helper manager
& $git add -A
& $git commit -q -m "Update" 2>$null
& $git push -u origin main *> $log
"PUSH_EXIT $LASTEXITCODE" | Add-Content $log
