# UNIVERSO CHAT

Chat em planetas com avatares, sistema VIP, baús, autoridade, **Boliche** e **Canhão**.
Precisa do Node 18+ e de `npm install` (instala só o `three`, usado no visual 3D). Se o `three` não estiver instalado, o servidor usa a CDN jsDelivr e o app continua abrindo.

## Rodar
    npm install
    node server.js        # abre em http://localhost:3000

Capacidade: cada planeta aceita até 50 jogadores online (staff Moderador+ entra mesmo lotado).

Variáveis: `DISCORD_URL`, `DEV_NAME`, `DEV_PASS`, `PIX_KEY`, `DATA_FILE`, `GITHUB_TOKEN` e `GITHUB_REPO`.
No Render, defina `DEV_PASS` no painel. Contas ficam em `data.json`; para manter os dados no plano grátis entre deploys, configure o backup privado no GitHub conforme a seção abaixo.

## Contas (sem senha) e fotos
Ao criar a conta o jogador recebe um **código** (ex.: `K7QX-M3PA`). Para entrar de novo (por exemplo depois de apagar os dados do APK) basta digitar o código em "Já tenho conta". O código fica em Menu → Código da conta. Contas antigas com senha ainda entram por nome + senha (em "Conta antiga com senha").
Fotos: Menu → Fotos do perfil (1 foto de perfil + 4 na galeria). Ficam dentro da própria conta no `data.json` (entram no backup do GitHub) e aparecem na ficha de informações.

## Modo invisível (autoridades)
Menu → Código da conta → 🕶️ Modo invisível (só cargo Sentinela ou maior). 1 hora = R$ 0,90 (0,9 UG), 24 horas = R$ 9,00 (9 UG); o Dono usa de graça. Quem tem cargo igual ou menor não vê a pessoa na sala e ela aparece offline; cargo maior ainda enxerga. Comprar de novo soma o tempo (máx. 48h). Os preços ficam em `GHOST_PLANS` no `server.js`.

## Aura de autoridade
Cada cargo (Sentinela a Dono) tem uma aura de chamas/fumaça animada atrás do personagem, com cor e tamanho próprios e brasas subindo. Menu → Autoridade → Ocultar/Mostrar aura. Viajante não tem aura. Os temas ficam em `FLAME_THEMES` no `avatar3d.js`.

## Virar Desenvolvedor
Entre no app e digite `/dev SUASENHA` no chat. Você vira Desenvolvedor e seu nome passa a ser DEV_NAME.

## Comandos (/ajuda mostra os do seu cargo)
- Moderador+: `/prender nome [motivo]`, `/soltar nome`, `/expulsar nome` (também pelo ✋: toque no avatar na sala) (Imperador+ não pode ser preso)
- Imperador+: `/rebaixar nome`
- Soberano+: `/vip nome [off]`, `/autoridade nome cargo`, `/bau nome [qtd]`
- Desenvolvedor: `/criarplaneta nome [chat|prison|vip|bowling|cannon]`, `/prisoes` (Prisão 1–10), `/novatos` (Novato 1–4), `/apagarplaneta nome`, `/dar nome valor`

## APK
Publique no Render e gere o APK em https://www.pwabuilder.com com a URL do app (o manifest e os ícones já estão prontos).

## Correio com voz
Na aba ✉️ Correio dá para enviar texto e/ou áudio (🎤 Gravar → ⏹ Parar → Enviar) para outro jogador pelo nome. O chat das salas é só texto.
Máx. 30s por áudio e 1 envio a cada 3s. Cada pessoa guarda os 5 áudios mais recentes (os antigos viram "áudio expirado"). Só o destinatário consegue ouvir.
Os áudios ficam na pasta `voices/` ao lado do `DATA_FILE` (use um Disk no Render para não perder). Precisa de HTTPS e permissão do microfone.

## Derrubar os Zumbis (planeta "Zumbis")
Jogo por turnos: toque num zumbi para atirar; quando é derrubado, toca uma animação curta de queda com brilho e partículas (sem detalhes gráficos); a cada tiro todos avançam 1 casa e, se chegarem na 🏠, você perde ❤️ (3 vidas). Vença ondas para ganhar 3U.co; a cada 5 ondas há um chefe 👹 que dá estrela. Armas melhores (espingarda 40, metralhadora 100) na loja do Menu. Tudo é calculado no servidor. Recorde = maior onda vencida. Crie outro com `/criarplaneta nome zombie`.

## Recarga de UC via Pix (R$ 1,00 = 1 UC; recarga pequena: 0,30 UC por R$ 0,50)
No Menu, o jogador escolhe 1, 2, 3, 5, 10 ou 20 UC. O app mostra a chave Pix e o "Pix copia e cola" já com o valor. Você confere se o Pix caiu e credita:
- `/pixchave SUA_CHAVE` e `/pixnome Seu Nome` (Desenvolvedor): definem a chave e o nome do recebedor. Telefone no formato `+5511999999999`. Também dá para usar as variáveis `PIX_KEY`, `PIX_NAME`, `PIX_CITY`.
- `/pedidos`: lista as recargas pendentes (você também recebe um aviso no Correio a cada pedido novo).
- `/dar nome 5`: credita 5 UC, avisa o jogador no Correio e conclui o pedido. Valor negativo remove UC.
- `/recusar nº`: recusa um pedido. `/darmoedas nome valor`: dá 3U.co (o antigo `/dar`).
Os pedidos e saldos ficam no `data.json` (use um Disk no Render, senão o plano grátis apaga tudo a cada deploy).

## Ferramentas de manutenção

- No menu da conta, use **Desbugar** para reinicializar o estado local do personagem/sala e reconectar à sala atual.
- No menu da conta, use **Atualizar APK** para limpar o cache do aplicativo e recarregar a versão publicada.
- Desenvolvedor: `/desbugar nome` corrige o estado de um jogador online; `/desbugar todos` envia o comando a todos os jogadores online.
- Desenvolvedor: `/atualizarapk 3.1.0 [nota]` avisa os jogadores online que há uma nova versão. O aviso aparece no aplicativo e cada jogador pode tocar em **Atualizar**.

A atualização do APK/instalador Android em si ainda precisa ser publicada e disponibilizada pelo responsável pelo app. O comando acima atualiza o aplicativo web/PWA hospedado e mostra o aviso; ele não compila nem instala um APK Android automaticamente.


## GitHub
Nunca envie senhas ou chaves: use variáveis de ambiente (veja `.env.example`). `data.json`, `voices/` e `node_modules/` já estão no `.gitignore`.

## Editor de código dentro do jogo (só Dono)
Menu → **🛠️ Editor de Código**. Precisa da variável `DEV_PASS` (mín. 6 caracteres) no servidor; ao abrir, digite essa senha (libera por 30 min).
- Edita `index.html`, `app.js`, os `*3d.js`, `music.js`, `style.css`, `sw.js` e `manifest.webmanifest`. `server.js`, `package.json` e `README.md` aparecem só para leitura (estudo).
- Só salva se não houver erro de sintaxe (mostra a linha do erro). Cada salvamento cria backup (guarda os 15 últimos) — botões **🕘 Versões** e **♻️ Voltar ao original**.
- As edições ficam na pasta `codeedits/` ao lado do `DATA_FILE` e têm prioridade sobre os arquivos do GitHub. No plano grátis do Render o disco é apagado em deploy/reinício: baixe o `.zip` (já sai com suas edições) e copie para o GitHub para não perder.
- Se o jogo quebrar depois de uma edição, abra `/recuperar` no navegador (não depende do `app.js`) e volte a uma versão que funcionava.

## Recuperar senha por e-mail
- No Menu, cada jogador cadastra e **confirma** um e-mail (recebe um código de 6 dígitos).
- No login: **Esqueci minha senha** → nome da conta → código no e-mail → nova senha. Códigos valem 10 min, no máx. 5 tentativas, 1 pedido por minuto.
- O Render grátis bloqueia SMTP, então o envio é por API HTTPS. Configure `MAIL_FROM` (e-mail remetente) e **uma** chave: `BREVO_API_KEY` (recomendado: permite verificar só um e-mail remetente, sem domínio) ou `RESEND_API_KEY` (exige domínio próprio verificado). `MAIL_FROM_NAME` é opcional.


## Minijogo Caverna do Guardião

O planeta **Caverna do Guardião** oferece um jogo de fuga: explorar, achar chave ou relicário, abrir o portão, escapar do guardião e ganhar recompensas virtuais. A vitória pode conceder Cosmos, estrela de autoridade, UniGema, chave/baú, item para o Canhão e um código individual de resgate. O código individual é resgatado no Menu e não pode ser usado por outra conta.

## Caverna do Guardião 3D
Planeta "Caverna do Guardião": túnel 3D (`cave3d.js`) com tochas, portão, saída e o Guardião que se aproxima a cada ação.
Procure a chave ou o relicário, abra o portão e corra para a saída. Arraste para girar a câmera.

## Loja de UniGemas (aba 💎 UniGemas)
- Pets super épicos: Alien Cristalino, Pavão Aurora, Lobo Lunar, Kraken Estelar, Rex Nebuloso, Dragão Cósmico.
- Planetas pessoais (até 3 por jogador): Cristal, Gelo e Vulcão — criam um planeta de chat só seu na lista de Planetas.
- Preços em `UG_SHOP` (server.js e app.js); mantenha os dois iguais.


## Ativar e-mail sem mexer no Render
Como Desenvolvedor, no chat: `/emailchave CHAVE_API_BREVO`, `/emailde remetente@email.com` e `/emailteste`. A config fica no `data.json` (use um Disk no Render ou prefira as variáveis `BREVO_API_KEY` e `MAIL_FROM`, que têm menos risco de se perder).

## Salvar as contas no GitHub (sem Firebase)

O Render grátis apaga o disco em deploys/reinícios, então o backup remoto é necessário para preservar as contas. Este projeto não usa Firebase; use o GitHub:

1. No GitHub, crie um repositório **privado** chamado `universo-dados` (marque "Add a README file").
2. Vá em Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token.
3. Em "Repository access", escolha **Only select repositories** e marque só o `universo-dados`.
4. Em "Permissions → Repository permissions", coloque **Contents: Read and write**. Gere e copie o token.
5. No Render, abra o serviço → Environment e crie duas variáveis: `GITHUB_TOKEN` (o token) e `GITHUB_REPO` (`seu-usuario/universo-dados`).
6. Salve (o Render faz novo deploy). Nos logs deve aparecer `[GitHub] conexão OK` (ou `restaurado: N conta(s)`) e logo depois `[GitHub] backup salvo.`
7. Para conferir a qualquer momento, abra `https://SEU-APP.onrender.com/backup-status`: `ready: true` e `lastError` vazio significam que está funcionando. Esse endereço não mostra token nem contas.

O branch é detectado sozinho (main, master ou outro); só defina `GITHUB_BRANCH` se quiser um branch específico. Se algo estiver errado, o log diz o motivo: token inválido (401), repositório/permissão errados (404) ou token só com leitura. Se a leitura inicial falhar, o servidor tenta de novo a cada 60 s e não envia nada antes disso, para nunca sobrescrever o backup.

O servidor junta os salvamentos e envia no máximo uma vez a cada 90 s (15 s quando uma conta é criada ou muda de senha), e envia tudo ao desligar. Ao ligar, ele restaura as contas sozinho. O projeto usa somente o GitHub para backup remoto; não usa Firebase.


## Item novo da Loja

O traje **Fantasma Noel** foi adicionado à Loja → UniGemas por **300 UG**. Após a compra ele é equipado automaticamente e pode ser removido/vestido na Mochila → Trajes.

## Caverna do Guardião 3D e Futebol 3D
- `cave3d.js`: cena 3D da caverna (herói com lanterna, Guardião de pedra que se aproxima conforme a ameaça, portão e saída). Antes esse arquivo não existia e a caverna ficava vazia/preta.
- `soccer3d.js` + planeta **Futebol**: disputa de pênaltis (5 chutes). Toque no gol para mirar, ajuste a força e chute. Resultado calculado no servidor. Crie outro com `/criarplaneta nome soccer`.


## Atualização v29 — menu e proprietários de planetas
- Música e efeitos sonoros reunidos no menu superior de três pontos.
- Donos de planetas pessoais podem adicionar/remover uma estrela, prender e soltar jogadores presentes no próprio planeta.
- Novos planetas sociais: Lar Feliz, Raio de Sol e Bate-papo Universo.
- Ações de dono são validadas no servidor e só funcionam no planeta pertencente à conta.

## Progresso de autoridade (0% → 100%) e libertação de presos

- Na aba 👑 Autoridade aparece a **próxima autoridade com a porcentagem** (ex.: Sentinela — 0%). Chega a 100% e sobe sozinho.
- Ganho de progresso: 1 estrela = 10%; cada ação de jogo (boliche, zumbi, pesca, canhão, futebol, caverna e fugas) = 1 ponto, com no máximo 1 ponto a cada 2 s por jogador.
- Configuração no `server.js` (topo, junto de `R`): `AUTO_CARGO_MAX` (padrão `R.GUARD` = só Viajante → Sentinela, porque cargos de Comandante+ dão poderes de moderação), `AUTO_NEED` (pontos por nível), `STAR_POINTS`, `PLAY_POINTS`, `PLAY_POINT_GAP_MS`.
- **Libertar**: `/libertar nome` (ou o botão 🔓 Libertar no perfil do preso) funciona se a sua autoridade for **maior** que a de quem prendeu. O Dono sempre pode. Quem prende guarda o próprio cargo em `prison.byCargo`.


## Economia dos minijogos (v30)
Todas as recompensas dos minijogos (boliche, zumbi, pesca, canhão, futebol e caverna) passam pela configuração `GAME_ECON` no topo do `server.js`:
- `coins`: multiplica os Cosmos (0.5 = metade). Arredondamento justo, então a média bate com o valor.
- `unigema`: multiplica a chance de UniGema de minijogo.
- `keys`: multiplica a chance de chave de baú dada pelos minijogos.
A abertura de baús não muda, e as estrelas e fugas de ferramenta também seguem iguais. O código de resgate da Caverna (`CAVERNA-…`) continua com a recompensa original.

## Patch notes visíveis e animados (v30)
- Lista `PATCH_NOTES` no topo do `app.js`. Para lançar um patch, adicione uma entrada no topo com `ver` maior.
- Ao entrar, o jogador vê o patch novo uma vez (com estrelas, brilho e itens que entram em sequência). Fica salvo no navegador (`uc_patch_seen`).
- Revisão a qualquer momento: Menu → 📋 Patch notes (com selo NOVO enquanto houver patch não visto). Versões anteriores ficam recolhidas.
- Respeita "reduzir animações" do sistema.

## Guilda oficial "Moderadores" (líder: Dono)
- O servidor cria sozinho a guilda **Moderadores** [MOD], só por convite, com o Dono (IIBERTOX) como líder. Função: `ensureOwnerGuild()` no `server.js`.
- Roda quando o Dono ativa `/dev` e a cada minuto, então funciona mesmo se o backup do GitHub chegar depois do boot.
- Se o Dono já estiver em outra guilda, ela não é mexida: o servidor avisa no log e você precisa sair dela (`/guildmanage` ou pelo app) para a Moderadores ser criada.

## Donos fictícios das prisões (Batata Cósmica)
- Prisão 1, 2 e 3 mostram **Batata Cósmica** como dono no cartão do planeta (`PRISON_OWNERS` no `server.js`). É só exibição: não dá poderes de dono.
- Avatar: coloque a imagem na raiz do projeto com o nome `batata-cosmica.png`. Enquanto ela não existir, aparece o emoji 🥔.
- Para trocar o nome ou o avatar de uma prisão, edite `PRISON_OWNERS`.

## Planetas: favoritos, informações, cenário e decoração (v30)
- **Favoritos**: ⭐ no cartão do planeta (ou na ficha). Os favoritos aparecem primeiro na lista. Até 30, salvos na conta (`favPlanets`).
- **Informações (ℹ️)**: tipo, dono (real ou fictício), supervisores e online. Aparece no cartão do planeta e no botão ℹ️ dentro da sala.
- **Cenário**: na ficha do planeta, escolha o visual (Automático, Espaço padrão, Lago das Auroras, Caurion, Lar Feliz, etc.). A escolha é **só do seu aparelho** (`localStorage`), para ninguém mudar o cenário dos outros. Constantes em `SCENERY_OPTIONS` (app.js).
- **Loja de Decoração** (Menu → 🌿 Loja): 🌳 Árvore (30 Cosmos), ⚽ Bola (15), 🚗 Carro (120). Compra vai para o inventário.
- **Colocar**: dentro do planeta, 🌿 Decorar → 📍 Colocar, depois toque no chão. Itens ficam salvos no planeta e aparecem para todos. Limite de 40 itens e 4 carros por planeta. Não se decora prisão.
- **Remover**: quem colocou, o dono do planeta ou a moderação (cargo Moderador+). O item volta ao inventário de quem colocou.
- **Dirigir carro**: 🚗 Dirigir no painel 🌿 Decorar. Enquanto dirige, o joystick move o carro junto. Um carro dirigido por uma pessoa não pode ser dirigido por outra. Sair do planeta ou desconectar solta o carro.
- Configuração: `DECOR` e os limites `DECOR_MAX` / `DECOR_CARS_MAX` / `FAV_MAX` no `server.js`; a cena 3D dos objetos fica em `makeDecorMesh` no `avatar3d.js`.
