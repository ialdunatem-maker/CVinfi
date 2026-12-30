@echo off
setlocal
cd /d "%~dp0"
echo.
echo CVinfi - Acceso privado a OpenAI con Astra y Sol
echo La clave se cifra con tu usuario de Windows y queda fuera del proyecto.
echo Nunca pegues la clave en el chat ni en el navegador de CVinfi.
echo.
set "CV_ACTION=setup"
if not exist "%LOCALAPPDATA%\CVinfi\openai.dpapi" goto setup
echo 1. Obtener un codigo nuevo con la clave guardada
echo 2. Reemplazar mi clave de OpenAI
echo 3. Eliminar la clave de este computador
echo 4. Salir
choice /C 1234 /N /M "Elige una opcion: "
if errorlevel 4 exit /b
if errorlevel 3 goto remove
if errorlevel 2 set "CV_ACTION=replace"
goto setup
:remove
choice /C SN /N /M "Eliminar la copia cifrada de tu clave de OpenAI de este equipo? (S/N) "
if errorlevel 2 exit /b
set "CV_ACTION=remove"
:setup
call "Abrir CVinfi.cmd" --astra %CV_ACTION%
echo.
pause
