@echo off
setlocal
set "SCRIPT_DIR=%~dp0"
if defined CODEX_COLLAB_NODE (
  "%CODEX_COLLAB_NODE%" "%SCRIPT_DIR%codex_run.mjs" %*
) else (
  node "%SCRIPT_DIR%codex_run.mjs" %*
)
exit /b %ERRORLEVEL%
