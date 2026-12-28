$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location (Join-Path $root 'spring-server')
if (-not $env:JAVA_HOME -and (Test-Path 'C:\Program Files\Microsoft\jdk-25.0.5.103-hotspot')) {
    $env:JAVA_HOME = 'C:\Program Files\Microsoft\jdk-25.0.5.103-hotspot'
}
cmd /c "mvnw.cmd -DskipTests spring-boot:run"
