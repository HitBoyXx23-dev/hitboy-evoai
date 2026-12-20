@echo off
setlocal
cd /d "%~dp0"
title HitBoy EvoAI
where node >nul 2>&1
if errorlevel 1 goto missing
where npm >nul 2>&1
if errorlevel 1 goto missing
node -e "if(Math.max(22,Number(process.versions.node.split('.')[0])) !== Number(process.versions.node.split('.')[0])) process.exit(1)"
if errorlevel 1 goto missing
if /i "%~1"=="screen" goto screen
if /i "%~1"=="compatibility" goto compatibility
if /i "%~1"=="bank" goto bank
if /i "%~1"=="image-setup" goto imagesetup
if /i "%~1"=="image-test" goto imagetest
if /i "%~1"=="media" goto media
if /i not "%~1"=="research" goto chat
node src-nodejs/selective-cli.js "%~2"
if errorlevel 1 goto failed
pause
exit /b 0
:screen
node src-nodejs/sight-cli.js
exit /b %errorlevel%
:compatibility
node src-nodejs/compatibility-cli.js
if errorlevel 1 goto failed
exit /b 0
:bank
node src-nodejs/weight-bank-cli.js
if errorlevel 1 goto failed
exit /b 0
:imagesetup
node src-nodejs/image-setup-cli.js setup "%~2" "%~3"
if errorlevel 1 goto failed
exit /b 0
:imagetest
node src-nodejs/image-setup-cli.js test "%~2"
if errorlevel 1 goto failed
exit /b 0
:media
node src-nodejs/media-prepare-cli.js "%~2"
if errorlevel 1 goto failed
pause
exit /b 0
:chat
if not exist node_modules\node-llama-cpp\package.json (call npm ci || goto failed)
if /i "%~1"=="30b" set "NAVURYX_BACKBONE=30b"
if /i "%~1"=="cpu" set "NAVURYX_DEVICE=cpu"
if /i "%~1"=="gpu" set "NAVURYX_DEVICE=gpu"
if /i "%~1"=="hybrid" set "NAVURYX_DEVICE=hybrid"
node src-nodejs/index.js
if errorlevel 1 goto failed
pause
exit /b 0
:missing
echo Node.js 22 or newer with npm is required: https://nodejs.org/
pause
exit /b 1
:failed
echo HitBoy EvoAI failed. Review the error above and retry.
pause
exit /b 1
