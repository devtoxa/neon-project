# Starts python-ai (:8001), spring-server (:8080), nextjs-front (:3000) in separate PowerShell windows.
# Prerequisite: MySQL80 service and Ollama must already be running.
param([switch]$IncludeInfra)

$ErrorActionPreference = 'Stop'

if ($IncludeInfra) {
    $svc = Get-Service -Name 'MySQL80' -ErrorAction SilentlyContinue
    if ($svc -and $svc.Status -ne 'Running') { Start-Service MySQL80 }
    if (-not (Get-Process -Name 'ollama' -ErrorAction SilentlyContinue)) {
        $ollama = Get-Command ollama -ErrorAction SilentlyContinue
        if ($ollama) { Start-Process -FilePath $ollama.Source -ArgumentList 'serve' -WindowStyle Hidden }
    }
    Start-Sleep -Seconds 3
}

$scripts = @('start-python-ai.ps1', 'start-spring.ps1', 'start-next.ps1')
foreach ($name in $scripts) {
    $path = Join-Path $PSScriptRoot $name
    Start-Process -FilePath 'powershell' -ArgumentList @('-NoExit', '-ExecutionPolicy', 'Bypass', '-File', $path)
}
Write-Host 'Started: python-ai :8001 / spring-server :8080 / nextjs-front :3000'
Write-Host 'Open http://localhost:3000/user/home  (admin: http://localhost:3000/admin/home)'
