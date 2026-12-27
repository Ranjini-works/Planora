# Downloads portable MinGit (no admin rights needed) into %LOCALAPPDATA%\MinGit.
$d = "$env:LOCALAPPDATA\MinGit"
$log = "$env:TEMP\get-git.txt"
New-Item -ItemType Directory -Force $d | Out-Null
"start $(Get-Date)" | Set-Content $log
curl.exe -L --retry 3 -s -o "$env:TEMP\mingit.zip" "https://github.com/git-for-windows/git/releases/download/v2.56.1.windows.2/MinGit-2.56.1.2-64-bit.zip"
"downloaded $((Get-Item "$env:TEMP\mingit.zip").Length) bytes" | Add-Content $log
Expand-Archive -Force "$env:TEMP\mingit.zip" $d
& "$d\cmd\git.exe" --version 2>&1 | Add-Content $log
"done $(Get-Date)" | Add-Content $log
