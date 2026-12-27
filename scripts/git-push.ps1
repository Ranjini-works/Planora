# Initialises the repo (if needed), commits everything not git-ignored, and pushes to GitHub.
$root = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $root
$git = "$env:LOCALAPPDATA\MinGit\cmd\git.exe"
if (Test-Path "C:\Program Files\Git\cmd\git.exe") { $git = "C:\Program Files\Git\cmd\git.exe" }
$log = "$env:TEMP\git-push.txt"
"" | Set-Content $log
function Run([string[]]$a) { $out = & $git @a 2>&1 | Out-String; "> git $($a -join ' ')`n$out" | Add-Content $log }
if (-not (Test-Path ".git")) { Run @("init", "-b", "main") }
Run @("config", "user.name", "Ranjini-works")
Run @("config", "user.email", "ranjini.k1208@gmail.com")
Run @("add", "-A")
# Safety net: never commit secrets even if .gitignore changes.
foreach ($s in @("keys.txt", ".env.local", ".env", "scripts/.test-user.json")) { Run @("rm", "--cached", "--ignore-unmatch", "-q", $s) }
Run @("commit", "-m", "Planora: personal life planner (Next.js + Supabase PWA)")
$remotes = & $git remote 2>$null
if ($remotes -notcontains "origin") { Run @("remote", "add", "origin", "https://github.com/Ranjini-works/Planora.git") }
Run @("push", "-u", "origin", "main")
"PUSH_EXIT $LASTEXITCODE" | Add-Content $log
