@echo off
setlocal
pushd "%~dp0" || exit /b 1
docker compose -p fefu-guides-local down
if errorlevel 1 goto failed
popd
exit /b 0
:failed
pause
popd
exit /b 1
