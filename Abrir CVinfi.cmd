@echo off
setlocal
cd /d "%~dp0"
set "WRANGLER_SEND_METRICS=false"
where pnpm.cmd >nul 2>&1 && where node.exe >nul 2>&1 && goto ready
for /f "delims=" %%D in ('powershell.exe -NoProfile -Command "Get-AppxPackage 'OpenAI.CodexPrimaryRuntime*' | Sort-Object Version -Descending | Select-Object -First 1 -ExpandProperty InstallLocation"') do set "CV_RUNTIME=%%D\dependencies"
if not exist "%CV_RUNTIME%\bin\fallback\pnpm.cmd" goto missing
set "PATH=%CV_RUNTIME%\node\bin;%CV_RUNTIME%\bin\fallback;%PATH%"
:ready
set "CV_PROVIDER=groq"
if "%~1"=="--astra" set "CV_PROVIDER=astra"
if "%~1"=="--astra" goto groq
if "%~1"=="--groq" goto groq
if "%~1"=="--check" (
  node --version
  call pnpm.cmd --version
  exit /b
)
if not exist "node_modules\.bin\vite.cmd" goto missing
powershell.exe -NoProfile -Command "try { if ((Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 'http://127.0.0.1:5173/').Content.Contains('CVinfi')) {exit 0} } catch {} ; exit 1"
if not errorlevel 1 (
  start "" "http://127.0.0.1:5173/"
  exit /b
)
echo Abriendo CVinfi. Manten esta ventana abierta mientras uses la aplicacion.
call pnpm.cmd dev --open
if errorlevel 1 pause
exit /b
:missing
echo Faltan Node.js, pnpm o las dependencias. Consulta README.md.
pause
exit /b 1
:groq
if "%~2"=="remove" (
  node scripts/windows.ts remove %CV_PROVIDER%
  exit /b
)
if "%~2"=="replace" (
  node scripts/windows.ts replace %CV_PROVIDER%
) else (
  node scripts/windows.ts setup %CV_PROVIDER%
)
if errorlevel 1 exit /b 1
echo Vuelve a CVinfi en tu navegador. Si no esta abierto, usa Abrir CVinfi.cmd.
exit /b 0
