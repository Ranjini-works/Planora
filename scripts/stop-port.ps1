# Stops whatever process is listening on a TCP port (default 3000).
param([int]$Port = 3000)
$conns = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
foreach ($c in $conns) { Stop-Process -Id $c.OwningProcess -Force -ErrorAction SilentlyContinue }
"stopped $($conns.Count) listener(s) on $Port" | Set-Content "$env:TEMP\stop-port.txt"
