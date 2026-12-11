@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo [모아테이블] 음식점 예약 시연 프로그램을 시작합니다.
if not exist "node_modules\express" (
  echo 필요한 모듈이 없습니다. 인터넷이 된다면 npm.cmd install을 실행하세요.
  pause
  exit /b 1
)
start "" "http://localhost:3000"
node server.js
pause
