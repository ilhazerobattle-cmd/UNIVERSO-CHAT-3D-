# Backup das contas no GitHub: passo a passo

## 1. Subir o projeto
Envie todos os arquivos desta pasta para o repositório do app no GitHub (sem node_modules, sem .env, sem data.json).

## 2. Criar o repositório de dados (privado)
1. github.com/new → nome `universo-dados` → **Private** → marque "Add a README file" → Create.

## 3. Criar o token
1. GitHub → Settings → Developer settings → Personal access tokens → **Fine-grained tokens** → Generate new token.
2. Repository access: **Only select repositories** → só `universo-dados`.
3. Permissions → Repository permissions → **Contents: Read and write**.
4. Gere e copie o token (sem espaços). Não o mostre a ninguém.

## 4. Render → Environment
- `GITHUB_TOKEN` = o token
- `GITHUB_REPO` = `seu-usuario/universo-dados`
- `DEV_PASS` = uma senha sua (mín. 6 caracteres)
- Build Command: `npm install` | Start Command: `node server.js`
- Não use nenhuma variável do Firebase: esta versão só usa o GitHub.

## 5. Conferir
- Logs: `[GitHub] conexão OK` (ou `restaurado: N conta(s)`) e depois `[GitHub] backup salvo.`
- Abra `https://SEU-APP.onrender.com/backup-status`: precisa mostrar `"ready":true` e `"lastError":""`.
- Teste: crie uma conta, espere 20 s, faça Manual Deploy e veja se a conta continua.

## Erros comuns (aparecem no log)
- 401: token inválido/expirado/com espaço → gere outro.
- 404 "Repositório não encontrado": nome errado em GITHUB_REPO, ou o token não tem acesso a esse repositório.
- "token só tem leitura": marque Contents → Read and write.
- "NÃO foi possível ler o backup": o servidor tenta de novo a cada 60 s e não envia nada até conseguir (protege o backup).

## Segurança
Nunca coloque token, senha ou JSON de chaves no GitHub nem no chat.
