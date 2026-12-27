# Push using Git Credential Manager's device-code flow (no pop-up window needed).
$root = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $root
$git = "$env:LOCALAPPDATA\MinGit\cmd\git.exe"
if (Test-Path "C:\Program Files\Git\cmd\git.exe") { $git = "C:\Program Files\Git\cmd\git.exe" }
$env:GCM_INTERACTIVE = "always"
$env:GCM_GUI_PROMPT = "false"
& $git config --global credential.helper manager
& $git config --global credential.guiPrompt false
& $git config --global credential.gitHubAuthModes device
& $git add -A
& $git commit -q -m "Update Planora" 2>$null
& $git push -u origin main 2>&1 | ForEach-Object { $_.ToString() }
"PUSH_EXIT $LASTEXITCODE"
