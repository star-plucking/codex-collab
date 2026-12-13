# Cross-platform PowerShell shim -> delegates to codex_run.mjs (Node.js >= 18)
$ErrorActionPreference = 'Stop'
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$nodeBin = if ($env:CODEX_COLLAB_NODE) { $env:CODEX_COLLAB_NODE } else { 'node' }
& $nodeBin (Join-Path $scriptDir 'codex_run.mjs') @args
exit $LASTEXITCODE
