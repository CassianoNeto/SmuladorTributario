@echo off
REM ============================================================================
REM  Simulador Tributario Di Blasi - build de producao
REM
REM  Uso:  scripts\build.cmd
REM  Gera os arquivos estaticos em app\dist\simulador-tributario\
REM ============================================================================

setlocal

set "RAIZ=%~dp0.."

echo.
echo ============================================================================
echo  Build de producao
echo ============================================================================
echo.

pushd "%RAIZ%\app"

call npm run build
if errorlevel 1 (
  popd
  echo.
  echo [ERRO] Build falhou.
  pause
  exit /b 1
)

popd

echo.
echo ============================================================================
echo  Build concluido com sucesso.
echo.
echo  Arquivos gerados em: app\dist\simulador-tributario
echo ============================================================================
echo.

pause
endlocal
