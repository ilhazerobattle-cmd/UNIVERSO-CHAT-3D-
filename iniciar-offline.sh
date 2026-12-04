#!/bin/sh
cd "$(dirname "$0")"
[ -d node_modules/three ] || echo 'Falta node_modules/three: rode "npm install three" uma vez com internet (sem ela o 3D nao carrega).'
echo "Abrindo em http://localhost:3000"
node server.js
