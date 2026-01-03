@echo off
setlocal
REM Launch the PSRS E2E flow (headed) from the project root using npm script
REM This script works when double-clicked from Windows Explorer

pushd "%~dp0.."
npm run psrs:run
set ERR=%ERRORLEVEL%
popd
exit /b %ERR%
