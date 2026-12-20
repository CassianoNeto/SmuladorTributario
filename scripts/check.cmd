@echo off
REM ============================================================================
REM  Simulador Tributario Di Blasi - verificacao de qualidade
REM
REM  Uso:  scripts\check.cmd
REM  Executa: typecheck + testes + build
REM ============================================================================

setlocal

set "RAIZ=%~dp0.."

echo.
echo ============================================================================
echo  1/3  Verificacao de tipos
echo ============================================================================
echo.

pushd "%RAIZ%\app"
call npm run typecheck
if errorlevel 1 (
  popd
  echo.
  echo [ERRO] Falha na verificacao de tipos.
  pause
  exit /b 1
)
popd

echo.
echo ============================================================================
echo  2/3  Testes
echo ============================================================================
echo.

pushd "%RAIZ%\app"
call npm run test:ci
if errorlevel 1 (
  popd
  echo.
  echo [ERRO] Falha nos testes.
  pause
  exit /b 1
)
popd

echo.
echo ============================================================================
echo  3/3  Build de producao
echo ============================================================================
echo.

pushd "%RAIZ%\app"
call npm run build
if errorlevel 1 (
  popd
  echo.
  echo [ERRO] Falha no build.
  pause
  exit /b 1
)
popd

echo.
echo ============================================================================
echo  Tudo certo: tipos, testes e build passaram.
echo ============================================================================
echo.

pause
endlocal
