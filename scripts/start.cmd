@echo off
REM ============================================================================
REM  Simulador Tributario Di Blasi - sobe o app localmente
REM
REM  Uso:  scripts\start.cmd [porta]
REM  Ex.:  scripts\start.cmd          (porta 4200, padrao)
REM        scripts\start.cmd 4300     (porta especifica)
REM ============================================================================

setlocal

set "RAIZ=%~dp0.."
set "PORTA=%~1"
if "%PORTA%"=="" set "PORTA=4200"

REM --- Node satisfatorio? ---
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo [ERRO] Node.js nao encontrado no PATH.
  echo        Instale o Node.js 20+ e execute novamente.
  echo.
  pause
  exit /b 1
)

REM --- Dependencias instaladas? ---
if not exist "%RAIZ%\app\node_modules" (
  echo.
  echo [INFO] Instalando dependencias... ^(primeira execucao^)
  echo.
  pushd "%RAIZ%\app"
  call npm install
  if errorlevel 1 (
    popd
    echo.
    echo [ERRO] Falha ao instalar as dependencias.
    pause
    exit /b 1
  )
  popd
)

echo.
echo ============================================================================
echo  Simulador Tributario Di Blasi
echo ============================================================================
echo.
echo  Iniciando servidor de desenvolvimento na porta %PORTA%...
echo  URL: http://localhost:%PORTA%
echo.
echo  Para encerrar: pressione Ctrl+C
echo ============================================================================
echo.

pushd "%RAIZ%\app"
call npx ng serve --port %PORTA%
popd

endlocal
