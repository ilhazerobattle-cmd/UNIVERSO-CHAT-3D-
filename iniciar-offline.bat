@echo off
cd /d "%~dp0"
set PORT=3000
if not exist node_modules\three (
  echo A pasta node_modules\three nao existe. Rode "npm install three" uma vez com internet.
  echo Sem ela o jogo abre, mas o visual 3D nao carrega.
)
echo Abrindo em http://localhost:3000
node server.js
pause
