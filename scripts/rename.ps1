# One-off: rename user-visible "Bloom" to "Planora" and delete the dog module.
$root = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $root
$files = @(
  "src\config\branding.ts", "public\manifest.webmanifest", "public\sw.js", "src\app\(app)\error.tsx",
  "src\app\api\push\test\route.ts", "src\app\offline\page.tsx", "src\components\health\health-view.tsx",
  "src\components\settings\settings-view.tsx", "src\app\icons\[file]\route.tsx"
)
foreach ($f in $files) {
  $c = [IO.File]::ReadAllText((Join-Path $root $f))
  $c = $c.Replace('"Bloom Planner"', '"Planora"').Replace('Bloom', 'Planora').Replace('bloom-backup', 'planora-backup').Replace('`bloom-${t}', '`planora-${t}')
  [IO.File]::WriteAllText((Join-Path $root $f), $c)
}
Remove-Item -LiteralPath (Join-Path $root "src\app\(app)\dog") -Recurse -Force
Remove-Item -LiteralPath (Join-Path $root "src\components\dog") -Recurse -Force
"done" | Set-Content "$env:TEMP\rename.txt"
