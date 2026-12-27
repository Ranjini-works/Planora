# Quick smoke test against the local server.
$o = "$env:TEMP\check.txt"
"IPs: " + ((Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.InterfaceAlias -notmatch 'Loopback|vEthernet' }).IPAddress -join ", ") | Set-Content $o
foreach ($p in '/sign-in', '/sign-up', '/icons/apple-touch-icon.png', '/icons/icon-512.png', '/manifest.webmanifest', '/sw.js', '/today', '/calendar') {
  try {
    $r = Invoke-WebRequest "http://localhost:3000$p" -UseBasicParsing -MaximumRedirection 0 -TimeoutSec 20 -ErrorAction Stop
    "$p -> $($r.StatusCode) $($r.Headers['Content-Type'])" | Add-Content $o
  } catch {
    $resp = $_.Exception.Response
    if ($resp) { "$p -> $([int]$resp.StatusCode) $($resp.Headers['Location'])" | Add-Content $o } else { "$p -> ERR $($_.Exception.Message)" | Add-Content $o }
  }
}
"done" | Add-Content $o
