$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location (Join-Path $root 'nextjs-front')
# Node가 PATH에 없다면 아래 경로를 본인 환경에 맞게 수정하세요 (예: C:\workspace\.tools\node)
if (-not (Get-Command node -ErrorAction SilentlyContinue) -and (Test-Path 'C:\workspace\.tools\node\node.exe')) {
    $env:Path = 'C:\workspace\.tools\node;' + $env:Path
}
cmd /c "npm run dev"
