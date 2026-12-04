@echo off
setlocal
pushd "%~dp0" || exit /b 1
docker info >nul 2>&1
if errorlevel 1 (
  echo Start Docker Desktop in Linux containers mode, wait until it is ready, then try again.
  goto failed
)
docker compose -p fefu-guides-local up --build --detach --wait
if errorlevel 1 goto failed
start "" "http://127.0.0.1:18474/"
popd
exit /b 0
:failed
pause
popd
exit /b 1
