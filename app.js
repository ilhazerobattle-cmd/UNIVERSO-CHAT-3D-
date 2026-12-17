window.__ok = 1;

// Os módulos 3D dependem da biblioteca "three". Se ela falhar ao carregar (sem internet,
// node_modules ausente etc.), o app continua funcionando — só sem o visual 3D.
const load3D = async (file) => {
  try { return await import(file); } catch (err) { console.error('Falha ao carregar ' + file + ':', err); window.__3dErr = (window.__3dErr || '') + file + ': ' + String(err && err.message || err) + ' | '; return null; }
};
import { BUILTIN_SONGS, musicPlayer, renderSongToWav } from '/music.js';
// Sem top-level await (navegadores/WebViews antigos dão "Unexpected reserved word").
// Áudio 3D depende de "three": carregado de forma segura (se falhar, usa um substituto mudo).
let spatialAudio = { isMuted: () => true, toggleMute: () => true, playUi: () => {} };
let avatarMod = null, zombieMod = null, bowlingMod = null, cannonMod = null, fishingMod = null, caveMod = null, soccerMod = null, ratoMod = null;
const no3D = () => { throw new Error('Módulo 3D indisponível'); };
const mountStage = (...a) => (avatarMod && avatarMod.mountStage || no3D)(...a);
const mountPreview = (...a) => (avatarMod && avatarMod.mountPreview || no3D)(...a);
const mountZombie3D = (...a) => (zombieMod && zombieMod.mountZombie3D || no3D)(...a);
const mountBowling3D = (...a) => (bowlingMod && bowlingMod.mountBowling3D || no3D)(...a);
const mountCannon3D = (...a) => (cannonMod && cannonMod.mountCannon3D || no3D)(...a);
const mountFishing3D = (...a) => (fishingMod && fishingMod.mountFishing3D || no3D)(...a);
const mountCave3D = (...a) => (caveMod && caveMod.mountCave3D || no3D)(...a);
const mountSoccer3D = (...a) => (soccerMod && soccerMod.mountSoccer3D || no3D)(...a);
const mountRat3D = (...a) => (ratoMod && ratoMod.mountRat3D || no3D)(...a);
const load3DAll = () => Promise.all([
  load3D('/audio3d.js').then((m) => { if (m && m.spatialAudio) spatialAudio = m.spatialAudio; }),
  load3D('/avatar3d.js'), load3D('/zombie3d.js'), load3D('/bowling3d.js'), load3D('/cannon3d.js'), load3D('/fishing3d.js'), load3D('/cave3d.js'), load3D('/soccer3d.js'), load3D('/rato3d.js'), load3D('/chest3d.js'),
]).then(([, a, z, b, c, f, cv, sc, rt]) => { soccerMod = sc; ratoMod = rt; avatarMod = a; zombieMod = z; bowlingMod = b; cannonMod = c; fishingMod = f; caveMod = cv; });

const $ = (s) => document.querySelector(s);
const COR = ['#94a3b8', '#22c55e', '#06b6d4', '#a855f7', '#f59e0b', '#ec4899', '#ef4444', '#ffffff', '#d4d4d8', '#3b82f6', '#ea580c', '#a855f7', '#f97316', '#7dd3fc', '#fb923c', '#0ea5e9', '#ef4444', '#e879f9', '#22ffcc'];
// TODAS as autoridades: nome em gradiente/efeito próprio, cada uma diferente.
const AUTH_GRAD = {
  0: 'linear-gradient(90deg,#94a3b8,#e2e8f0,#a5b4fc)', // Viajante: cinza-azulado→prata
  1: 'linear-gradient(90deg,#22c55e,#4ade80,#a7f3d0)', // Sentinela: verde→menta
  2: 'linear-gradient(90deg,#22d3ee,#67e8f9,#bae6fd)', // Comandante: ciano→azul claro
  3: 'linear-gradient(90deg,#c084fc,#e879f9,#f5d0fe)', // Arconte: roxo→lilás
  4: 'linear-gradient(90deg,#fbbf24,#fde047,#fef08a)', // Celestial: âmbar→dourado claro
  5: 'linear-gradient(90deg,#f472b6,#fb7185,#fbcfe8)', // Arquiteto: rosa→magenta
  6: 'linear-gradient(90deg,#f87171,#fbbf24,#fef08a)', // Dono: vermelho→ouro real
  7: 'linear-gradient(90deg,#e2e8f0,#ffffff,#cbd5e1)', // Branca: branco→prata cintilante
  8: 'linear-gradient(90deg,#d4d4d8,#ffffff,#a1a1aa)', // Preta: preto→cinza fumê (legível)
  9: 'linear-gradient(90deg,#60a5fa,#93c5fd,#dbeafe)', // Azul Escuro: azul→noite profunda
  10: 'linear-gradient(90deg,#fb923c,#fbbf24,#fde68a)', // Laranja Escura: queimado→âmbar escuro
  11: 'linear-gradient(90deg,#a855f7,#3b82f6,#ec4899)', // Galáxia Cósmica
  12: 'linear-gradient(90deg,#ef4444,#f97316,#facc15)', // Fogo Vivo
  13: 'linear-gradient(90deg,#38bdf8,#bae6fd,#ffffff)', // Gelo Cristal
  14: 'linear-gradient(90deg,#ec4899,#fb923c,#a855f7)', // Pôr do Sol
  15: 'linear-gradient(90deg,#0369a1,#0ea5e9,#34d399)', // Oceano Profundo
  16: 'linear-gradient(90deg,#f87171,#fb923c,#fde047)', // Lava Vulcânica
  17: 'linear-gradient(90deg,#ef4444,#f97316,#facc15,#22c55e,#38bdf8,#a855f7,#ec4899)', // Holográfico
  18: 'linear-gradient(90deg,#22ffcc,#ff2fb3,#22d3ee)', // Neon Pulsante
};
const authGradStyle = (cargo) => AUTH_GRAD[cargo]
  ? `background:${AUTH_GRAD[cargo]};-webkit-background-clip:text;background-clip:text;color:transparent;font-weight:800;filter:drop-shadow(0 1px 1px #000) drop-shadow(0 0 5px ${COR[cargo]}aa)${cargo === 18 ? ';animation:authPulse 1.6s ease-in-out infinite' : ''}`
  : `color:${COR[cargo || 0] || COR[0]};font-weight:700`;
const authBg = (cargo) => AUTH_GRAD[cargo] || COR[cargo || 0] || COR[0];
// Selo-moldura da autoridade (oval ornamentado, coroa, faixa e gema, personagem
// no meio) — SÓ na Informação/Minha info, pedido do Gilberto igual da imagem dele.
const AUTH_SELO_ICON = ['🧭','🍃','🎖️','🔮','☀️','💎','👑','🤍','🖤','🌙','🔥','🌌','🔥','❄️','🌅','🌊','🌋','💿','⚡'];
function authSeloHtml(p, authName) {
  const cargo = Math.min(18, Math.max(0, Number(p.cargo) || 0));
  const inner = p.photo?.avatar
    ? `<img class="auth-selo-foto" src="${photoSrc(p.name, 'avatar', p.photo.v)}" alt="Personagem de ${esc(p.name)}">`
    : `<div class="auth-selo-personagem">${AUTH_SELO_ICON[cargo]}</div>`;
  return `<div class="auth-selo" style="--selo-grad:${AUTH_GRAD[cargo]};--selo-cor:${COR[cargo]}" aria-label="Selo da autoridade ${esc(authName)}">
    <div class="auth-selo-coroa">👑</div>
    <div class="auth-selo-oval"><div class="auth-selo-energia"></div>${inner}</div>
    <div class="auth-selo-faixa">${AUTH_SELO_ICON[cargo]} ${esc(authName)}</div>
    <div class="auth-selo-gema"></div>
  </div>`;
}
const CARGOS = ['Viajante', 'Sentinela', 'Comandante', 'Arconte', 'Celestial', 'Arquiteto', 'Dono', 'Branca', 'Preta', 'Azul Escuro', 'Laranja Escura', 'Galáxia Cósmica', 'Fogo Vivo', 'Gelo Cristal', 'Pôr do Sol', 'Oceano Profundo', 'Lava Vulcânica', 'Holográfico', 'Neon Pulsante'];
const BOLAS = { verde: ['🟢', 0], vermelha: ['🔴', 0], eletrica: ['⚡', 30], branca: ['⚪', 50], amarela: ['🟡', 120], fogo: ['🔥', 200], cosmica: ['🌌', 0] };
// Bola preta removida; prata → branca, gold → amarela, fire → fogo; 🌌 Cósmica é exclusiva do 4º lugar (não vendida).
const ARMAS = { pistola: ['🔫', 1, 0], espingarda: ['🧨', 2, 40], metralhadora: ['⚡', 3, 100] };
const VARAS = { vara_bambu: ['🎋', 'Bambu', 0, 0], vara_titanio: ['🪝', 'Titânio', 16, 60], vara_estelar: ['🌟', 'Estelar', 32, 140] };
const ICON = { chat: '🪐', prison: '🔒', vip: '👑', bowling: '🎳', cannon: '💥', zombie: '🧟', fishing: '🎣', cave: '🕯️', soccer: '⚽', rato: '🐭' };
const LS = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} }, del: (k) => { try { localStorage.removeItem(k); } catch {} } };
const initialSongCache = Object.fromEntries(BUILTIN_SONGS.map((s) => [s.id, s]));
// ---------- Patch notes (visível e animado) ----------
// Para lançar um patch novo: coloque uma entrada no topo de PATCH_NOTES com "ver" maior.
// Ao entrar, o jogador vê o patch mais novo uma vez; depois revê em Menu → 📋 Patch notes.
const PATCH_NOTES = [
  { ver: '52', date: '17/12/2026', tag: 'Novidades', title: 'Baús sem repetir + 76 itens novos', items: [
    ['🎁', 'Nenhum baú repete presente: comum, Raro, Místico, Lendário, Saco de Árvore, Furacão e VIP só entregam item que você ainda não tem. Já tem todos daquele baú? Vira Cosmos, sem repetir.'],
    ['✨', '76 itens novos: 12 no baú comum, 10 no Raro, 10 no Místico, 10 no Lendário, 10 no Saco de Árvore, 12 exclusivos no Baú Furacão e 12 no Baú VIP — roupas, acessórios, auras do elemento, pets fofinhos e penteados!'],
    ['🧩', 'Peça de coleção também não repete mais nos baús: só cai peça que falta, e coleção completa vira Cosmos.'],
  ] },
  { ver: '51', date: '16/12/2026', tag: 'Visual', title: 'Autoridade ao redor igual Dragon Ball', items: [
    ['🔥', 'Agora a autoridade fica AO REDOR do personagem, em volta dele igual Dragon Ball: energia subindo em volta do corpo inteiro, pontas dos lados e filetes de energia girando ao redor.'],
    ['✨', 'Personagem bem visível no meio, um pouquinho na frente, saturação baixa e suave igual Galáxia, sem atrapalhar a vista.'],
    ['⭐', 'Cada autoridade na sua cor e no seu tema, ninguém perde nada!'],
  ] },
  { ver: '50', date: '16/12/2026', tag: 'Visual', title: 'Personagem um pouquinho mais na frente', items: [
    ['🔥', 'Ajuste fino da autoridade: o personagem ficou um pouquinho mais na frente da chama — véu da frente bem menor, mais baixo e mais transparente, pernas e corpo mais livres.'],
    ['✨', 'A chama animada continua envolvendo atrás e dos lados, saturação baixa e suave igual Galáxia, sem atrapalhar a vista.'],
    ['⭐', 'Cada autoridade na sua cor e no seu tema, ninguém perde nada!'],
  ] },
  { ver: '49', date: '16/12/2026', tag: 'Visual', title: 'Personagem dentro da autoridade', items: [
    ['🔥', 'Do mesmo jeito do print da versão antiga: agora o personagem fica DENTRO da chama da autoridade — labareda animada atrás, pontas dos lados envolvendo o corpo e chama transparente na frente embaixo.'],
    ['✨', 'Saturação baixa e suave igual Galáxia, sem atrapalhar a vista: rosto, roupa e nome bem visíveis dentro da chama.'],
    ['⭐', 'Cada autoridade na sua cor e no seu tema, ninguém perde nada!'],
  ] },
  { ver: '48', date: '16/12/2026', tag: 'Visual', title: 'Autoridade animada igual da versão antiga', items: [
    ['🔥', 'A autoridade voltou a ser a labareda animada atrás do personagem, igual da versão antiga: chama subindo e balançando, com o personagem bem visível na frente.'],
    ['✨', 'Saturação baixa e suave igual Galáxia, sem atrapalhar a vista — cada autoridade na sua cor e no seu tema.'],
    ['⭐', 'Ninguém perde nada: estrelas, selo da Informação e auras de item continuam iguais!'],
  ] },
  { ver: '47', date: '16/12/2026', tag: 'Visual', title: 'Aura da autoridade suave, saturação baixa', items: [
    ['✨', 'A aura da autoridade ficou igual das fotos: envolta do personagem, mas suave, transparente e com saturação baixa, sem atrapalhar a vista.'],
    ['👀', 'Personagem, roupa, rosto e nome bem visíveis dentro da aura, em planeta claro ou escuro.'],
    ['⭐', 'Cada autoridade continua com seu tema e sua cor, ninguém perde nada!'],
  ] },
  { ver: '46', date: '16/12/2026', tag: 'Novidades', title: 'Notificação de códigos de volta no Correio', items: [
    ['🔔', 'A conversa Notificações voltou no Correio, mas SÓ com códigos e avisos importantes: código da Caverna do Guardião, código VIP, presente e recuperação.'],
    ['🎟️', 'Cada código aparece uma vez só, com botão de copiar e de resgatar. Aviso repetido de coleção não volta!'],
    ['⚙️', 'Os códigos continuam guardados também em Menu → Configuração → Códigos e avisos importantes.'],
  ] },
  { ver: '45', date: '16/12/2026', tag: 'Correção', title: 'Nome bem visível no planeta', items: [
    ['👀', 'Arrumado o nome apagado: a plaquinha acima do personagem voltou com fundo escuro forte, letras maiores e contorno, pra ler a autoridade e o nick em qualquer planeta, claro ou escuro.'],
    ['✨', 'As cores das autoridades ficaram mais vivas e com sombra, no planeta, no chat, no perfil, no ranking e na faixa do selo da Informação.'],
  ] },
  { ver: '44', date: '16/12/2026', tag: 'Novidades', title: 'Autoridade envolta do personagem + selo na Informação', items: [
    ['🔥', 'Agora a autoridade envolve o personagem inteiro no planeta, igual energia de transformação: chama/efeito atrás, dos lados e na frente, com faíscas subindo em volta do corpo — cada autoridade com seu tema!'],
    ['🏅', 'Na Informação ganhou o selo-moldura da sua autoridade: oval ornamentado, coroa em cima, faixa com o nome, gema brilhando e seu personagem no meio.'],
    ['⭐', 'Ninguém perde nada: estrelas, autoridades e auras de item continuam iguais!'],
  ] },
  { ver: '43', date: '16/12/2026', tag: 'Novidades', title: 'Todas as autoridades com efeito e aura própria', items: [
    ['✨', 'Agora TODAS as autoridades têm nome em gradiente e aura própria, cada uma diferente: Viajante com poeira estelar, Sentinela com folhas, Comandante com anéis, Arconte com névoa arcana, Celestial com raios de sol e Arquiteto com cristais.'],
    ['👑', 'O Dono ganhou o efeito mais imponente: vermelho→ouro real com coroa. Branca cintila, Preta tem fumaça escura, Azul Escuro chamas da noite e Laranja Escura brasas.'],
    ['⭐', 'Ninguém perde nada: estrelas e autoridades continuam iguais, só o visual ficou especial pra todo mundo!'],
  ] },
  { ver: '42', date: '16/12/2026', tag: 'Novidades', title: '8 autoridades especiais com efeito e aura própria', items: [
    ['🌌', 'Novas autoridades acima da Laranja Escura, com nome em gradiente: Galáxia Cósmica (1.800⭐), Fogo Vivo (2.400⭐), Gelo Cristal (3.200⭐), Pôr do Sol (4.200⭐) e Oceano Profundo (5.500⭐).'],
    ['🌋', 'E mais: Lava Vulcânica (7.200⭐), Holográfico arco-íris (9.500⭐) e Neon Pulsante (12.500⭐), a autoridade máxima nova.'],
    ['✨', 'Cada autoridade especial tem aura própria do elemento atrás do personagem no planeta: estrelas girando, chamas vivas, cristais de gelo, raios do pôr do sol, ondas do oceano, lava, anéis arco-íris e anel neon pulsante. Quem já tem estrela suficiente sobe sozinho, ninguém perde nada!'],
  ] },
  { ver: '41', date: '16/12/2026', tag: 'Novidades', title: 'Salão VIP: Palácio nas Nuvens', items: [
    ['👑', 'O Salão VIP virou o Palácio nas Nuvens: salão de mármore branco e ouro, colunas e arcos altos, lustres de cristal brilhando e cortinas brancas.'],
    ['🌌', 'No fundo tem uma varanda aberta pro espaço, com nuvens embaixo e um planeta azul no céu estrelado. O tapete vermelho leva até o trono dourado.'],
    ['🪽', 'Os comandos VIP continuam os mesmos: /vip voar, /vip trono, /vip fogos, /vip chuvaouro, /vip dança, /vip foto e /vip tapete. Digita /vip ajuda para ver a lista.'],
  ] },
  { ver: '40', date: '16/12/2026', tag: 'Novidades', title: 'Salão VIP novo e comandos VIP', items: [
    ['👑', 'O Salão VIP ganhou cenário novo bonito: ilha flutuante dourada, palácio branco e ouro, tapete vermelho, trono dourado, pontes de cristal, cachoeira nas nuvens e piscina turquesa.'],
    ['🪽', 'Comandos VIP novos no chat do planeta: /vip voar, /vip trono, /vip fogos, /vip chuvaouro, /vip dança, /vip foto e /vip tapete. Digita /vip ajuda para ver a lista.'],
    ['✨', 'Os efeitos aparecem para todo mundo que está no planeta. Quem não é VIP recebe aviso e nada acontece.'],
  ] },
  { ver: '39', date: '15/12/2026', tag: 'Correção', title: 'Ninguém mais invisível nos planetas', items: [
    ['👀', 'Arrumamos o bug dos usuários invisíveis: quem entra no planeta nasce pertinho do centro, na frente de todo mundo, com o nome aparecendo.'],
    ['🪐', 'Trocou de planeta, trocou de traje, penteado, pet ou aura: o personagem continua aparecendo para os outros.'],
    ['📱', 'O visual 3D agora carrega do próprio jogo, sem depender de site de fora — menos chance de o planeta abrir sem ninguém.'],
  ] },
  { ver: '38', date: '15/12/2026', tag: 'Novidades', title: 'Minha info com foto no meio e álbum de fotos', items: [
    ['📸', 'A Minha info ficou tipo o design: amigos de um lado, foto redonda grande no meio e fotos do outro.'],
    ['🖼️', 'Logo embaixo de Proteger a conta tem o álbum de fotos, com as fotos aparecendo de verdade.'],
    ['👀', 'Rolando pra baixo: contadores de amigos, pets, itens, visitas e fotos, e atalhos para Visitantes, Favoritos, Comentários, Jogos, Casamentos e mais.'],
  ] },
  { ver: '37', date: '15/12/2026', tag: 'Novidades', title: 'Minha info nova e baú sem repetir', items: [
    ['👤', 'A Minha info ficou nova, igual ao design: foto, autoridade, amigos, fotos, Editar e Proteger a conta.'],
    ['🎁', 'Rolando a Minha info pra baixo você vê só os itens dos baús, com ✓ no que já tem — item de loja não entra.'],
    ['🎁', '24 itens novos no baú comum (48 no total) e agora toda abertura entrega item que você ainda não tem — sem repetir presente!'],
  ] },
  { ver: '36', date: '15/12/2026', tag: 'Correção', title: 'Pets com olhos e macaco de verdade', items: [
    ['👀', 'Arrumamos os pets que estavam sem olhos: agora todos os pets têm olhinhos grandes e brilhantes bem na frente do rosto.'],
    ['🐵', 'O Macaco Esperto foi refeito igualzinho ao real: rosto bege, orelhas redondas, braços longos e rabo enrolado.'],
  ] },
  { ver: '35', date: '15/12/2026', tag: 'Novidades', title: 'Pets fofinhos e 8 pets novos', items: [
    ['🐾', 'Todos os pets do jogo ganharam visual novo fofinho: cabeção, olhinhos grandes brilhantes e bochecha rosada. Quem já tinha pet continua com ele, só mais bonito!'],
    ['🐲', '8 pets novos na Loja de Pets: Dragão Bebê, Axolote Rosa, Capivara Fofa, Raposa Estelar, Coruja Cósmica, Pinguim Gelinho, Gato Astronauta e Robôzinho Pet.'],
    ['💎', 'Cada pet novo custa 0,99 UniGema, igual aos outros pets da loja. Comprar já equipa e ele te segue nos planetas.'],
  ] },
  { ver: '34', date: '15/12/2026', tag: 'Novidades', title: 'Trajes, acessórios e penteados novos', items: [
    ['🎭', '6 trajes novos na Loja → Trajes: Astronauta Galáctico, Pirata do Espaço, Ninja Neon, Rei Cósmico, Rainha das Estrelas e Jogador do Brasil.'],
    ['✨', '6 acessórios novos na Loja → Acessórios: Asas de Anjo, Asas de Dragão, Óculos Neon, Chapéu de Bruxo, Fone Gamer RGB e Mochila Foguete.'],
    ['💇', 'Novo: penteados! Moicano Neon, Rosa Longo, Cacheado Black, Azul Degradê, Loiro Ondulado e Roxo Chanel, na Loja → Penteados e em Menu → Roupas → Penteados.'],
  ] },
  { ver: '33', date: '13/12/2026', tag: 'Natal', title: 'Calendário de Natal', items: [
    ['🎄', 'De 14 a 25 de dezembro tem um presente por dia no Calendário de Natal, no topo da aba Eventos (e botão grande na Principal).'],
    ['🎁', 'Perdeu um dia? Dá para recuperar os dias passados dentro do período. Cada presente é uma vez por conta.'],
    ['👑', 'No dia 25 o presente é a Coroa Estrela de Natal, item exclusivo equipável, mais 5 UniGemas.'],
  ] },
  { ver: '32', date: '06/12/2026', tag: 'Social', title: 'Família e Casamento', items: [
    ['🏠', 'Na ficha de qualquer jogador: Adotar ou Pedir para ser adotado. O outro lado aceita ou recusa.'],
    ['💔', 'Dá para Desadotar um filho ou Sair da família quando quiser.'],
    ['💍', 'Também dá para Pedir em casamento e Encerrar o casamento.'],
    ['👨‍👩‍👧', 'A ficha mostra cônjuge, pais e filhos. Pedidos recebidos aparecem na sua própria ficha.'],
    ['🔒', 'Novo: Prender no menu 🕺 Ações (3 min, intervalo de 10 min).'],
  ] },
  { ver: '31', date: '06/12/2026', tag: 'Natal', title: 'Saco de Árvore', items: [
    ['🎄', 'Nova ação "Sacudir árvore" (botão acima do chat ou /sacudir), a cada 20 min: Cosmos, peças de coleção, itens de Natal, estrelas e UniGemas.'],
    ['🌲', 'Planetas com Árvore de Natal na decoração dão prêmios melhores ao sacudir.'],
    ['🎒', 'Novo Saco de Árvore: pode cair ao sacudir ou abrir baús e traz 2 peças de coleção.'],
    ['🧩', 'Abra em Menu → Coleção (botão Abrir) para receber os itens de coleção.'],
    ['🎁', 'Você também pode presentear o Saco de Árvore para outros jogadores.'],
  ] },
  { ver: '30', date: '02/12/2026', tag: 'Balanceamento', title: 'Minijogos mais equilibrados', items: [
    ['🪙', 'Cosmos dos minijogos reduzidos pela metade: boliche, zumbi, pesca, canhão, futebol e caverna.'],
    ['💎', 'UniGemas ganhas nos minijogos ficaram bem mais raras.'],
    ['🗝️', 'Chaves de baú ficaram mais raras nos jogos. A abertura de baús não mudou.'],
    ['📋', 'Novo sistema de patch notes: as novidades aparecem ao entrar e ficam em Menu → Patch notes.'],
  ] },
  { ver: '29', date: '', tag: 'Atualização', title: 'Menu e donos de planetas', items: [
    ['🎵', 'Música e efeitos sonoros reunidos no menu superior de três pontos.'],
    ['🪐', 'Donos de planetas pessoais podem adicionar ou remover uma estrela e prender ou soltar jogadores no próprio planeta.'],
    ['🌟', 'Novos planetas sociais: Lar Feliz, Raio de Sol e Bate-papo Universo.'],
  ] },
];
const patchLatest = () => PATCH_NOTES[0];
const patchIsNew = () => LS.get('uc_patch_seen') !== patchLatest().ver;
const patchNewTag = () => (patchIsNew() ? '<em class="patch-new">NOVO</em>' : '');
const PATCH_STARS = Array.from({ length: 14 }, (_, i) => ({ x: (i * 37) % 97, y: (i * 53) % 91, d: ((i * 0.37) % 3).toFixed(2) }));
let patchAutoDone = false;
const patchItemsHtml = (items) => items.map(([ic, tx], i) => `<li style="--i:${i}"><span class="patch-ic">${ic}</span><span>${esc(tx)}</span></li>`).join('');
function patchModalHtml() {
  const p = patchLatest(), older = PATCH_NOTES.slice(1);
  const stars = PATCH_STARS.map((s) => `<i style="left:${s.x}%;top:${s.y}%;animation-delay:${s.d}s"></i>`).join('');
  return `<div class="umodal patch-modal" role="dialog" aria-modal="true" aria-label="Patch notes">
    <div class="patch-stars" aria-hidden="true">${stars}</div>
    <div class="umodal-handle"></div>
    <div class="umodal-head"><span class="umodal-kicker">Novidades do jogo</span><button type="button" class="umodal-close" data-a="patchclose" aria-label="Fechar">✕</button></div>
    <div class="patch-kicker">📋 PATCH NOTES</div>
    <h2 class="patch-title">Patch ${esc(p.ver)}</h2>
    <div class="patch-meta"><span class="patch-badge">${esc(p.tag)}</span>${p.date ? `<span>${esc(p.date)}</span>` : ''}</div>
    <div class="patch-sub">${esc(p.title)}</div>
    <ul class="patch-list">${patchItemsHtml(p.items)}</ul>
    <button type="button" class="w patch-ok" data-a="patchclose">Entendi! 🚀</button>
    ${older.length ? `<details class="patch-old"><summary>Versões anteriores (${older.length})</summary>${older.map((o) => `<div class="patch-old-item"><b>Patch ${esc(o.ver)} · ${esc(o.title)}</b>${o.date ? `<span class="muted"> · ${esc(o.date)}</span>` : ''}<ul class="patch-list small">${patchItemsHtml(o.items)}</ul></div>`).join('')}</details>` : ''}
  </div>`;
}
function openPatch() {
  let ov = $('#patchmodal');
  if (!ov) { ov = document.createElement('div'); ov.id = 'patchmodal'; ov.className = 'umodal-ov patch-ov'; document.body.append(ov); }
  ov.classList.remove('patch-out');
  ov.innerHTML = patchModalHtml(); ov.hidden = false;
  LS.set('uc_patch_seen', patchLatest().ver);
  document.querySelectorAll('.patch-new').forEach((n) => n.remove());
  document.querySelectorAll('.patch-card-new').forEach((n) => n.classList.remove('patch-card-new'));
}
function closePatch() {
  const ov = $('#patchmodal');
  if (!ov || ov.hidden || ov.classList.contains('patch-out')) return;
  ov.classList.add('patch-out');
  setTimeout(() => { ov.hidden = true; ov.innerHTML = ''; ov.classList.remove('patch-out'); }, 230);
}
// Abre sozinho, uma vez por carregamento, quando há patch novo para este navegador.
function maybeAutoPatch() {
  if (patchAutoDone) return;
  patchAutoDone = true;
  if (patchIsNew() && S.me && S.key) openPatch();
}
const S = {
  discord: 'https://discord.gg/V28vGAvy', logs: [], key: LS.get('uc_key'), me: null, planets: [], room: null, planet: null,
  members: [], typing: [], tab: 'planets', menuView: null, socialTab: 'friends', guildSearch: '', guildList: null, unreadGuild: 0,
  userSearch: '', userResults: null, userSearchBusy: false,
  topics: [], expandedTopicId: 1, showNewTopic: false, hideRoomTopic: false, posts: [], expandedPostId: null, showNewPost: false, postPhoto: null,
  feedbacks: [], fbCat: 'sugestao', fbRating: 5, fbFilter: 'all', fbSort: 'recent', fbBusy: false,
  confirmDisband: false, passPrompt: null, apk: null, apkUpdate: null, mailPrefill: '', mailThread: null, mailThreadName: '', mailCompose: false, mailRead: (() => { try { return JSON.parse(LS.get('uc_mail_read') || '{}'); } catch { return {}; } })(),
  calendario: null, calendarioBusy: false,
  showTopOptions: false, showReportPick: false, repFilter: 'pendente', verFilter: 'pending', verifyDraft: null, profileModal: null,
  songCache: initialSongCache, aiSongs: [], activeSong: BUILTIN_SONGS[0], activeWavUrl: '',
  aiMusicStyle: 'Synthwave Espacial', aiMusicPrompt: '', aiMusicBusy: false, aiMusicErr: '',
  game: null, showGame: false, rulesOpen: false, authMode: LS.get('uc_login_notice') ? 'login' : 'create', step: 1, g: 'm', char: 'piloto',
  bagTab: 'chars', genderFilter: 'all', activeEmote: 'idle', showActions: false,
  ball: 'verde', ammo: 'fogo', arma: 'pistola', vara: 'vara_bambu', fishStage: 'idle', fishTimer: null, fishMissTimer: null,
  ratLevel: 'baixo', ratSession: null, ratScore: 0, ratTimer: null, ratBusy: false, ratResult: '',
  traj: true, ang: 45, pow: 25, busy: false, tries: 0, unreadRoom: 0, mailSeen: Number(LS.get('uc_mail_seen')) || 0,
};
S.giftSel = { menu: [], profile: [], pv: [] };
S.pvGiftOpen = false;
S.pvMsgMenu = null;
S.mailMenu = null; // ⋮ da conversa aberta no Correio (deletar/silenciar/bloquear)
S.pvReportBusy = false;
S.giftBusy = false;
S.infoFavChain = Promise.resolve();
S.giftName = '';
S.code = { open: false, enabled: null, unlocked: false, files: [], file: 'app.js', orig: '', draft: '', readonly: false, modified: false, busy: false, err: '', errLine: null, backups: null, loaded: false };
S.reset = { stage: 'ask', name: '', token: '', busy: false, kind: 'pass', newCode: '' };
S.emailStage = 'idle';
const NAME_COLORS = [
  { hex: '', name: 'Padrão' },
  { hex: '#38bdf8', name: 'Azul Estelar' },
  { hex: '#22d3ee', name: 'Ciano Neon' },
  { hex: '#34d399', name: 'Esmeralda' },
  { hex: '#a78bfa', name: 'Violeta' },
  { hex: '#f472b6', name: 'Rosa Lunar' },
  { hex: '#fbbf24', name: 'Ouro Solar' },
  { hex: '#fb923c', name: 'Laranja Fênix' },
  { hex: '#f87171', name: 'Rubi' },
  { hex: '#f8fafc', name: 'Branco Estelar' },
];
const UG_SHOP = {
  pet: {
    pet_alien: { name: 'Alien Cristalino', emoji: '👾', price: 0.99 }, pet_pavao: { name: 'Pavão Aurora', emoji: '🦚', price: 0.99 },
    pet_lobo: { name: 'Lobo Lunar', emoji: '🐺', price: 0.99 }, pet_kraken: { name: 'Kraken Estelar', emoji: '🐙', price: 0.99 },
    pet_rex: { name: 'Rex Nebuloso', emoji: '🦖', price: 0.99 },     pet_dragao: { name: 'Dragão Cósmico', emoji: '🐲', price: 0.99 },
    pet_pinguim_gelido: { name: 'Pinguim Gélido', emoji: '🐧', price: 0.99 }, pet_dragao_glacial: { name: 'Dragão Glacial', emoji: '🐉', price: 0.99 }, pet_corgi_estelar: { name: 'Corgi Estelar', emoji: '🐕', price: 0.99 },
    pet_lobo_gelo: { name: 'Lobo de Gelo', emoji: '🐺❄️', price: 0.99 }, pet_lobo_fogo: { name: 'Lobo de Fogo', emoji: '🐺🔥', price: 0.99 },
    pet_cavalo_fogo: { name: 'Cavalo de Fogo', emoji: '🐎🔥', price: 0.99 }, pet_cavalo_estelar: { name: 'Cavalo Estelar', emoji: '🐎✨', price: 0.99 },
    pet_coruja_lunar: { name: 'Coruja Lunar', emoji: '🦉🌙', price: 0.99 }, pet_duendinho: { name: 'Duendinho Pelúcia', emoji: '🧶', price: 0.99 },
    pet_dragao_fogo: { name: 'Dragão de Fogo', emoji: '🐲🔥', price: 0.99 },
    pet_fenix: { name: 'Fênix Estelar', emoji: '🪶✨', price: 0.99 },
    pet_leao: { name: 'Leão Dourado', emoji: '🦁', price: 0.99 },
    pet_tigre: { name: 'Tigre Real', emoji: '🐯', price: 0.99 },
    pet_macaco: { name: 'Macaco Esperto', emoji: '🐵', price: 0.99 },
    // Pets novos 15/12 (design fofinho aprovado pelo Gilberto)
    pet_dragao_bebe: { name: 'Dragão Bebê', emoji: '🐲💜', price: 0.99 },
    pet_axolote_rosa: { name: 'Axolote Rosa', emoji: '🦎🌸', price: 0.99 },
    pet_capivara_fofa: { name: 'Capivara Fofa', emoji: '🦫🍊', price: 0.99 },
    pet_raposa_estelar: { name: 'Raposa Estelar', emoji: '🦊✨', price: 0.99 },
    pet_coruja_cosmica: { name: 'Coruja Cósmica', emoji: '🦉🌌', price: 0.99 },
    pet_pinguim_gelinho: { name: 'Pinguim Gelinho', emoji: '🐧🧣', price: 0.99 },
    pet_gato_astronauta: { name: 'Gato Astronauta', emoji: '🐱🚀', price: 0.99 },
    pet_robozinho: { name: 'Robôzinho Pet', emoji: '🤖💙', price: 0.99 },
    // Montarias/companheiros exclusivos do Baú VIP (não aparecem na Loja).
    pet_vip_dragao_estelar: { name: 'Dragão Estelar', emoji: '🐲⭐', price: 0, exclusive: true },
    pet_vip_fenix_cosmica: { name: 'Fênix Cósmica', emoji: '🪶🌌', price: 0, exclusive: true },
    pet_vip_unicornio_galactico: { name: 'Unicórnio Galáctico', emoji: '🦄🌌', price: 0, exclusive: true },
    pet_vip_tigre_energia: { name: 'Tigre de Energia', emoji: '🐯⚡', price: 0, exclusive: true },
    pet_vip_lobo_nebuloso: { name: 'Lobo Nebuloso', emoji: '🐺🌌', price: 0, exclusive: true },
    pet_vip_robo_assistente_vip: { name: 'Robô Assistente VIP', emoji: '🤖👑', price: 0, exclusive: true },
    pet_vip_mascote_estelar: { name: 'Mascote Estelar', emoji: '🌟🐾', price: 0, exclusive: true },
    pet_vip_fantasma_cosmico_vip: { name: 'Fantasma Cósmico', emoji: '👻🌌', price: 0, exclusive: true },
    pet_vip_dragao_infinito: { name: 'Dragão do Infinito', emoji: '🐉♾️', price: 0, exclusive: true },
    // Pets novos do baú comum e do Baú VIP (não aparecem na Loja).
    pet_bau_gatinho_lua: { name: 'Gatinho da Lua', emoji: '🐱🌙', price: 0, exclusive: true },
    pet_bau_cachorrinho_sol: { name: 'Cachorrinho do Sol', emoji: '🐶☀️', price: 0, exclusive: true },
    pet_bau_coelhinho_neve: { name: 'Coelhinho de Neve', emoji: '🐰❄️', price: 0, exclusive: true },
    pet_bau_raposinha_folha: { name: 'Raposinha da Folha', emoji: '🦊🍃', price: 0, exclusive: true },
    pet_bau_pandinha_bambu: { name: 'Pandinha do Bambu', emoji: '🐼🎋', price: 0, exclusive: true },
    pet_bau2_tartaruga_estrela: { name: 'Tartaruga Estrela', emoji: '🐢✨', price: 0, exclusive: true },
    pet_bau2_esquilo_nebulosa: { name: 'Esquilo Nebulosa', emoji: '🐿️🌌', price: 0, exclusive: true },
    pet_bau2_coala_lua: { name: 'Coala da Lua', emoji: '🐨🌙', price: 0, exclusive: true },
    pet_bau2_ourico_brilhante: { name: 'Ouriço Brilhante', emoji: '🦔✨', price: 0, exclusive: true },
    pet_bau2_guaxinim_cometa: { name: 'Guaxinim Cometa', emoji: '🦝☄️', price: 0, exclusive: true },
    pet_bau2_cervo_floresta: { name: 'Cervo da Floresta', emoji: '🦌🍃', price: 0, exclusive: true },
    pet_vip_unicornio_aurora: { name: 'Unicórnio Aurora', emoji: '🦄🌈', price: 0, exclusive: true },
    pet_vip_lobo_aurora: { name: 'Lobo Aurora', emoji: '🐺🌈', price: 0, exclusive: true },
    pet_vip_dragao_cristal: { name: 'Dragão Cristal', emoji: '🐉💎', price: 0, exclusive: true },
    pet_vip_gato_cosmico: { name: 'Gato Cósmico', emoji: '🐱🌌', price: 0, exclusive: true },
    pet_vip_cervo_estelar: { name: 'Cervo Estelar', emoji: '🦌✨', price: 0, exclusive: true },
    pet_bau3_patinho_lagoa: { name: 'Patinho da Lagoa', emoji: '🦆💧', price: 0, exclusive: true },
    pet_bau3_ovelhinha_nuvem: { name: 'Ovelhinha Nuvem', emoji: '🐑☁️', price: 0, exclusive: true },
    pet_bau3_sapinho_lago: { name: 'Sapinho do Lago', emoji: '🐸🍃', price: 0, exclusive: true },
    pet_raro_lobinho_brisa: { name: 'Lobinho da Brisa', emoji: '🐺🍃', price: 0, exclusive: true },
    pet_raro_coruja_vento: { name: 'Coruja do Vento', emoji: '🦉💨', price: 0, exclusive: true },
    pet_mistico_gato_oraculo: { name: 'Gato Oráculo', emoji: '🐱🔮', price: 0, exclusive: true },
    pet_mistico_raposa_nevoa: { name: 'Raposa da Névoa', emoji: '🦊🌫️', price: 0, exclusive: true },
    pet_lendario_dragao_aurora: { name: 'Dragão Aurora Lendário', emoji: '🐲🌅', price: 0, exclusive: true },
    pet_lendario_unicornio_sol: { name: 'Unicórnio do Sol', emoji: '🦄☀️', price: 0, exclusive: true },
    pet_saco_esquilo_castanha: { name: 'Esquilo Castanha', emoji: '🐿️🌰', price: 0, exclusive: true },
    pet_saco_joaninha_sorte: { name: 'Joaninha da Sorte', emoji: '🐞🍀', price: 0, exclusive: true },
    pet_furacao_passaro_tempestade: { name: 'Pássaro da Tempestade', emoji: '🐦⛈️', price: 0, exclusive: true },
    pet_furacao_gatinho_vento: { name: 'Gatinho do Vento', emoji: '🐱💨', price: 0, exclusive: true },
    pet_vip2_dragao_supernova: { name: 'Dragão Supernova', emoji: '🐲💥', price: 0, exclusive: true },
    pet_vip2_unicornio_constelacao: { name: 'Unicórnio Constelação', emoji: '🦄✨', price: 0, exclusive: true },
    pet_vip2_fenix_aurora_real: { name: 'Fênix Aurora Real', emoji: '🪶🌈', price: 0, exclusive: true },
  },
  planeta: {
    planeta_cristal: { name: 'Planeta Cristal', emoji: '💎', price: 0.99 }, planeta_gelo: { name: 'Planeta Gelo', emoji: '🧊', price: 0.99 },
    planeta_vulcao: { name: 'Planeta Vulcão', emoji: '🌋', price: 0.99 },
  },
  traje: { fantasma_noel: { name: 'Fantasma Noel', emoji: '🎅👻', price: 300, image: '/traje-fantasma-noel.png' } },
};
const CATALOG = {
  chars: {
    piloto: { id: 'piloto', name: 'Piloto Estelar', g: 'm', price: 0, desc: 'Aventureiro clássico com óculos de aviador' },
    explorador_m: { id: 'explorador_m', name: 'Explorador Urbano', g: 'm', price: 0, desc: 'Boné espacial invertido e jaqueta esmeralda' },
    cyber: { id: 'cyber', name: 'Cyborg Órion', g: 'm', price: 90, desc: 'Cabelo platinado espetado, monóculo cyber e reator' },
    principe: { id: 'principe', name: 'Príncipe Solar', g: 'm', price: 130, desc: 'Fios dourados, diadema real e capa curta' },
    eclipse_m: { id: 'eclipse_m', name: 'Guardião Eclipse', g: 'm', price: 160, desc: 'Mechas violetas arrepiadas e cachecol sombrio' },
    samurai_m: { id: 'samurai_m', name: 'Ronin Estelar', g: 'm', price: 180, desc: 'Coque samurai, faixa rubi e ombreiras douradas' },
    lobo_m: { id: 'lobo_m', name: 'Lobo Lunar', g: 'm', price: 220, desc: 'Orelhas de lobo 3D, olhos âmbar e gola prateada' },
    explorador_neve: { id: 'explorador_neve', name: 'Explorador de Neve', g: 'm', price: 200, desc: 'Gorro de neve com pompom, protetores de orelha e gola de pelúcia' },
    santa_streetwear: { id: 'santa_streetwear', name: 'Santa Streetwear Herói', g: 'm', price: 260, desc: 'Chapéu de Papai Noel, óculos escuros e corrente dourada' },
    elf_inventor: { id: 'elf_inventor', name: 'Elf Inventor', g: 'm', price: 240, desc: 'Orelhas de elfo, gorro verde com óculos de latão e engrenagens' },
    estrela: { id: 'estrela', name: 'Viajante Estelar', g: 'f', price: 0, desc: 'Exploradora espacial com tiara dourada de estrela' },
    luna_f: { id: 'luna_f', name: 'Luna Pop', g: 'f', price: 0, desc: 'Maria-chiquinhas vibrantes com laços estelares' },
    valquiria: { id: 'valquiria', name: 'Valquíria Nebulosa', g: 'f', price: 90, desc: 'Coques espaciais lilás e presilhas aladas' },
    aurora: { id: 'aurora', name: 'Aurora Cósmica', g: 'f', price: 130, desc: 'Cabelos longos turquesa da nebulosa com broche' },
    ninja_m: { id: 'ninja_m', name: 'Ninja Estelar', g: 'm', price: 170, desc: 'Máscara escura, faixa vermelha e cinto de estrelas' },
    viking_m: { id: 'viking_m', name: 'Viking Cósmico', g: 'm', price: 210, desc: 'Trança loira, barba curta e capacete de bronze' },
    robo_m: { id: 'robo_m', name: 'Robô Pioneiro', g: 'm', price: 250, desc: 'Visor de LED azul, placas metálicas e antena' },
    sakura_f: { id: 'sakura_f', name: 'Sakura Estelar', g: 'f', price: 140, desc: 'Cabelos rosa com flores de cerejeira e kimono cósmico' },
    neon_f: { id: 'neon_f', name: 'Neon Pop', g: 'f', price: 190, desc: 'Cabelo verde neon e jaqueta holográfica' },
    fada_f: { id: 'fada_f', name: 'Fada da Aurora', g: 'f', price: 230, desc: 'Asas de luz, coroa de cristais e vestido azul-gelo' },
    dama_eclipse: { id: 'dama_eclipse', name: 'Dama Eclipse', g: 'f', price: 160, desc: 'Corte chanel moderno escuro com mechas rubi' },
    kitsune_f: { id: 'kitsune_f', name: 'Kitsune Celestial', g: 'f', price: 180, desc: 'Orelhas de raposa 3D e cauda espiritual animada' },
    imperatriz_f: { id: 'imperatriz_f', name: 'Imperatriz Galáctica', g: 'f', price: 220, desc: 'Rabo de cavalo alto, diadema imperial e manto' },
  },
  outfits: {
    roupa_azul: { id: 'roupa_azul', name: 'Jaqueta Estelar Azul', g: 'm', color: '#3b82f6', price: 60 },
    roupa_preta: { id: 'roupa_preta', name: 'Jaqueta Noturna', g: 'm', color: '#1e293b', price: 95 },
    roupa_terno: { id: 'roupa_terno', name: 'Terno Dourado Real', g: 'm', color: '#d4af37', price: 150 },
    roupa_rosa: { id: 'roupa_rosa', name: 'Vestido Rosa Lunar', g: 'f', color: '#ec4899', price: 60 },
    roupa_roxa: { id: 'roupa_roxa', name: 'Conjunto Nebulosa', g: 'f', color: '#8b5cf6', price: 95 },
    roupa_vestido_ouro: { id: 'roupa_vestido_ouro', name: 'Vestido Solar Dourado', g: 'f', color: '#eab308', price: 150 },
    roupa_galactica: { id: 'roupa_galactica', name: 'Moletom Galáctico', g: 'u', color: '#0891b2', price: 110 },
    roupa_carmesim: { id: 'roupa_carmesim', name: 'Armadura Carmesim', g: 'u', color: '#be123c', price: 180 },
    roupa_neon: { id: 'roupa_neon', name: 'Jaqueta Cyber Neon', g: 'u', color: '#06b6d4', price: 120 },
    roupa_imperial: { id: 'roupa_imperial', name: 'Manto Real Imperial', g: 'u', color: '#7c3aed', price: 170 },
    roupa_mestre_ranking: { id: 'roupa_mestre_ranking', name: 'Traje Mestre do Ranking', g: 'u', color: '#facc15', price: 300, exclusive: true },
    roupa_vip_terno_safira: { id: 'roupa_vip_terno_safira', name: 'Terno VIP Safira Imperial', g: 'u', color: '#1d4ed8', price: 300, exclusive: true, desc: 'Exclusivo do Baú VIP: terno safira com lapelas e botões dourados' },
    roupa_vip_vestido_rubi: { id: 'roupa_vip_vestido_rubi', name: 'Vestido VIP Rubi Celeste', g: 'u', color: '#be123c', price: 300, exclusive: true, desc: 'Exclusivo do Baú VIP: vestido rubi com cinto e gema dourados' },
    // Roupas dos 80 itens VIP novos (só Baú VIP).
    roupa_vip_jaqueta_cosmica: { id: 'roupa_vip_jaqueta_cosmica', name: 'Jaqueta Cósmica', g: 'u', color: '#312e81', price: 350, exclusive: true, desc: 'Exclusivo do Baú VIP: Jaqueta Cósmica (VIP)' },
    roupa_vip_calca_estelar: { id: 'roupa_vip_calca_estelar', name: 'Calça Estelar', g: 'u', color: '#1e3a8a', price: 350, exclusive: true, desc: 'Exclusivo do Baú VIP: Calça Estelar (VIP)' },
    roupa_vip_botas_gravitacionais: { id: 'roupa_vip_botas_gravitacionais', name: 'Botas Gravitacionais', g: 'u', color: '#0ea5e9', price: 350, exclusive: true, desc: 'Exclusivo do Baú VIP: Botas Gravitacionais (VIP)' },
    roupa_vip_armadura_divina: { id: 'roupa_vip_armadura_divina', name: 'Armadura Divina', g: 'u', color: '#f8fafc', price: 500, exclusive: true, desc: 'Exclusivo do Baú VIP: Armadura Divina (VIP Supremo)' },
    // Roupas de inverno e dos baús do evento (só caem no baú — fora da Loja, mas com nome na Info/mochila).
    roupa_hoodie_festivo: { id: 'roupa_hoodie_festivo', name: 'Hoodie Festivo', g: 'u', color: '#0d9488', price: 110, exclusive: true, desc: 'Traje de inverno: só cai no baú' },
    roupa_botas_inverno: { id: 'roupa_botas_inverno', name: 'Botas de Inverno', g: 'u', color: '#0e7490', price: 130, exclusive: true, desc: 'Traje de inverno: só cai no baú' },
    roupa_luvas_tricot: { id: 'roupa_luvas_tricot', name: 'Luvas de Tricô', g: 'u', color: '#f5f5f4', price: 70, exclusive: true, desc: 'Traje de inverno: só cai no baú' },
    roupa_capa_acolchoada: { id: 'roupa_capa_acolchoada', name: 'Capa Acolchoada', g: 'u', color: '#b91c1c', price: 150, exclusive: true, desc: 'Traje de inverno: só cai no baú' },
    roupa_sueter_la: { id: 'roupa_sueter_la', name: 'Suéter de Lã', g: 'u', color: '#e7e5e4', price: 120, exclusive: true, desc: 'Traje de inverno: só cai no baú' },
    roupa_cachecol_festivo: { id: 'roupa_cachecol_festivo', name: 'Cachecol Festivo', g: 'u', color: '#166534', price: 80, exclusive: true, desc: 'Traje de inverno: só cai no baú' },
    roupa_xadrez_vermelha: { id: 'roupa_xadrez_vermelha', name: 'Camisa Xadrez Vermelha', g: 'u', color: '#dc2626', price: 120, exclusive: true, desc: 'Exclusivo do baú do evento' },
    roupa_jaqueta_jeans: { id: 'roupa_jaqueta_jeans', name: 'Jaqueta Jeans Azul', g: 'u', color: '#2563eb', price: 130, exclusive: true, desc: 'Exclusivo do baú do evento' },
    roupa_vestido_lilas: { id: 'roupa_vestido_lilas', name: 'Vestido Lilás Místico', g: 'u', color: '#a78bfa', price: 140, exclusive: true, desc: 'Exclusivo do baú do evento' },
    roupa_terno_prata: { id: 'roupa_terno_prata', name: 'Terno Prata Lunar', g: 'u', color: '#cbd5e1', price: 150, exclusive: true, desc: 'Exclusivo do baú do evento' },
    roupa_armadura_dourada: { id: 'roupa_armadura_dourada', name: 'Armadura Dourada Lendária', g: 'u', color: '#f59e0b', price: 200, exclusive: true, desc: 'Exclusivo do baú do evento' },
    roupa_vestido_aurora: { id: 'roupa_vestido_aurora', name: 'Vestido Aurora Boreal', g: 'u', color: '#2dd4bf', price: 180, exclusive: true, desc: 'Exclusivo do baú do evento' },
    roupa_casaco_outono: { id: 'roupa_casaco_outono', name: 'Casaco Outono', g: 'u', color: '#b45309', price: 110, exclusive: true, desc: 'Exclusivo do baú do evento' },
    roupa_jaqueta_couro: { id: 'roupa_jaqueta_couro', name: 'Jaqueta de Couro Marrom', g: 'u', color: '#78350f', price: 120, exclusive: true, desc: 'Exclusivo do baú do evento' },
    // Roupas exclusivas do minijogo Acertar o Rato (não vendidas na Loja).
    roupa_rato_camisa_queijo: { id: 'roupa_rato_camisa_queijo', name: 'Camisa de Queijo', g: 'u', color: '#facc15', price: 80, exclusive: true, desc: 'Item comum exclusivo do Acertar o Rato (nível Baixo)' },
    roupa_rato_moletom_buraco: { id: 'roupa_rato_moletom_buraco', name: 'Moletom do Buraco', g: 'u', color: '#78716c', price: 90, exclusive: true, desc: 'Item comum exclusivo do Acertar o Rato (nível Baixo)' },
    roupa_rato_jaqueta_cacador: { id: 'roupa_rato_jaqueta_cacador', name: 'Jaqueta Caçador de Ratos', g: 'u', color: '#166534', price: 180, exclusive: true, desc: 'Item raro exclusivo do Acertar o Rato (nível Médio)' },
    roupa_rato_armadura_rei: { id: 'roupa_rato_armadura_rei', name: 'Armadura do Rei Rato', g: 'u', color: '#b45309', price: 400, exclusive: true, desc: 'Item lendário exclusivo do Acertar o Rato (nível Alto)' },
    // Roupas novas do baú comum e do Baú VIP (fora da Loja, nome na Info/mochila).
    roupa_bau_camiseta_arcoiris: { id: 'roupa_bau_camiseta_arcoiris', name: 'Camiseta Arco-Íris', g: 'u', color: '#f472b6', price: 90, exclusive: true, desc: 'Exclusivo do baú comum: só cai no baú da hora' },
    roupa_bau_jaqueta_menta: { id: 'roupa_bau_jaqueta_menta', name: 'Jaqueta Menta', g: 'u', color: '#34d399', price: 100, exclusive: true, desc: 'Exclusivo do baú comum: só cai no baú da hora' },
    roupa_bau_moletom_pipoca: { id: 'roupa_bau_moletom_pipoca', name: 'Moletom Pipoca', g: 'u', color: '#facc15', price: 95, exclusive: true, desc: 'Exclusivo do baú comum: só cai no baú da hora' },
    roupa_bau_vestido_limao: { id: 'roupa_bau_vestido_limao', name: 'Vestido Limão', g: 'u', color: '#a3e635', price: 100, exclusive: true, desc: 'Exclusivo do baú comum: só cai no baú da hora' },
    roupa_bau_calca_confete: { id: 'roupa_bau_calca_confete', name: 'Calça Confete', g: 'u', color: '#38bdf8', price: 90, exclusive: true, desc: 'Exclusivo do baú comum: só cai no baú da hora' },
    roupa_bau_botas_pocinha: { id: 'roupa_bau_botas_pocinha', name: 'Botas de Pocinha', g: 'u', color: '#0ea5e9', price: 85, exclusive: true, desc: 'Exclusivo do baú comum: só cai no baú da hora' },
    roupa_bau2_hoodie_nebulosa: { id: 'roupa_bau2_hoodie_nebulosa', name: 'Hoodie Nebulosa', g: 'u', color: '#7c3aed', price: 110, exclusive: true, desc: 'NOVO do baú comum: só cai no baú da hora, sem repetir' },
    roupa_bau2_camiseta_planeta: { id: 'roupa_bau2_camiseta_planeta', name: 'Camiseta Planeta', g: 'u', color: '#06b6d4', price: 95, exclusive: true, desc: 'NOVO do baú comum: só cai no baú da hora, sem repetir' },
    roupa_bau2_jaqueta_cometa: { id: 'roupa_bau2_jaqueta_cometa', name: 'Jaqueta Cometa', g: 'u', color: '#f97316', price: 115, exclusive: true, desc: 'NOVO do baú comum: só cai no baú da hora, sem repetir' },
    roupa_bau2_vestido_estrela: { id: 'roupa_bau2_vestido_estrela', name: 'Vestido Estrela', g: 'u', color: '#facc15', price: 115, exclusive: true, desc: 'NOVO do baú comum: só cai no baú da hora, sem repetir' },
    roupa_bau2_conjunto_praia: { id: 'roupa_bau2_conjunto_praia', name: 'Conjunto Praia Cósmica', g: 'u', color: '#2dd4bf', price: 100, exclusive: true, desc: 'NOVO do baú comum: só cai no baú da hora, sem repetir' },
    roupa_bau2_pijama_lua: { id: 'roupa_bau2_pijama_lua', name: 'Pijama da Lua', g: 'u', color: '#818cf8', price: 90, exclusive: true, desc: 'NOVO do baú comum: só cai no baú da hora, sem repetir' },
    roupa_vip_manto_aurora_imperial: { id: 'roupa_vip_manto_aurora_imperial', name: 'Manto Aurora Imperial', g: 'u', color: '#0f766e', price: 350, exclusive: true, desc: 'Exclusivo do Baú VIP' },
    roupa_vip_armadura_cristal_lunar: { id: 'roupa_vip_armadura_cristal_lunar', name: 'Armadura Cristal Lunar', g: 'u', color: '#a5f3fc', price: 400, exclusive: true, desc: 'Exclusivo do Baú VIP' },
    roupa_vip_vestido_cometa: { id: 'roupa_vip_vestido_cometa', name: 'Vestido Cometa', g: 'u', color: '#6366f1', price: 350, exclusive: true, desc: 'Exclusivo do Baú VIP' },
    roupa_vip_jaqueta_ouro_negro: { id: 'roupa_vip_jaqueta_ouro_negro', name: 'Jaqueta Ouro Negro', g: 'u', color: '#111827', price: 350, exclusive: true, desc: 'Exclusivo do Baú VIP' },
    roupa_bau3_camiseta_foguete: { id: 'roupa_bau3_camiseta_foguete', name: 'Camiseta Foguete', g: 'u', color: '#ef4444', price: 95, exclusive: true, desc: 'NOVO do baú comum: só cai no baú da hora, sem repetir' },
    roupa_bau3_moletom_morango: { id: 'roupa_bau3_moletom_morango', name: 'Moletom Morango', g: 'u', color: '#fb7185', price: 100, exclusive: true, desc: 'NOVO do baú comum: só cai no baú da hora, sem repetir' },
    roupa_bau3_conjunto_oceano: { id: 'roupa_bau3_conjunto_oceano', name: 'Conjunto Oceano', g: 'u', color: '#0284c7', price: 105, exclusive: true, desc: 'NOVO do baú comum: só cai no baú da hora, sem repetir' },
    roupa_raro_casaco_trovao: { id: 'roupa_raro_casaco_trovao', name: 'Casaco Trovão', g: 'u', color: '#334155', price: 160, exclusive: true, desc: 'NOVO exclusivo deste baú, sem repetir presente' },
    roupa_raro_vestido_brisa: { id: 'roupa_raro_vestido_brisa', name: 'Vestido Brisa', g: 'u', color: '#5eead4', price: 160, exclusive: true, desc: 'NOVO exclusivo deste baú, sem repetir presente' },
    roupa_mistico_manto_nevoa: { id: 'roupa_mistico_manto_nevoa', name: 'Manto da Névoa', g: 'u', color: '#64748b', price: 210, exclusive: true, desc: 'NOVO exclusivo deste baú, sem repetir presente' },
    roupa_mistico_vestido_oraculo: { id: 'roupa_mistico_vestido_oraculo', name: 'Vestido Oráculo', g: 'u', color: '#7c3aed', price: 220, exclusive: true, desc: 'NOVO exclusivo deste baú, sem repetir presente' },
    roupa_lendario_armadura_sol_nascente: { id: 'roupa_lendario_armadura_sol_nascente', name: 'Armadura Sol Nascente', g: 'u', color: '#f97316', price: 300, exclusive: true, desc: 'NOVO exclusivo deste baú, sem repetir presente' },
    roupa_lendario_vestido_rainha_cometa: { id: 'roupa_lendario_vestido_rainha_cometa', name: 'Vestido Rainha Cometa', g: 'u', color: '#6366f1', price: 300, exclusive: true, desc: 'NOVO exclusivo deste baú, sem repetir presente' },
    roupa_saco_sueter_girassol: { id: 'roupa_saco_sueter_girassol', name: 'Suéter Girassol', g: 'u', color: '#eab308', price: 140, exclusive: true, desc: 'NOVO exclusivo deste baú, sem repetir presente' },
    roupa_saco_jardineira_floresta: { id: 'roupa_saco_jardineira_floresta', name: 'Jardineira Floresta', g: 'u', color: '#166534', price: 140, exclusive: true, desc: 'NOVO exclusivo deste baú, sem repetir presente' },
    roupa_furacao_jaqueta_vento: { id: 'roupa_furacao_jaqueta_vento', name: 'Jaqueta do Vento', g: 'u', color: '#0ea5e9', price: 200, exclusive: true, desc: 'NOVO exclusivo deste baú, sem repetir presente' },
    roupa_furacao_conjunto_tempestade: { id: 'roupa_furacao_conjunto_tempestade', name: 'Conjunto Tempestade', g: 'u', color: '#334155', price: 210, exclusive: true, desc: 'NOVO exclusivo deste baú, sem repetir presente' },
    roupa_vip2_armadura_estrela_suprema: { id: 'roupa_vip2_armadura_estrela_suprema', name: 'Armadura Estrela Suprema', g: 'u', color: '#facc15', price: 450, exclusive: true, desc: 'NOVO exclusivo do Baú VIP, sem repetir' },
    roupa_vip2_vestido_galaxia_real: { id: 'roupa_vip2_vestido_galaxia_real', name: 'Vestido Galáxia Real', g: 'u', color: '#7c3aed', price: 450, exclusive: true, desc: 'NOVO exclusivo do Baú VIP, sem repetir' },
  },
  trajes: {
    coelho_estelar: { id: 'coelho_estelar', name: 'Traje Coelho Estelar', price: 180, img: '/traje-coelho-estelar.png', featured: true, desc: 'Kigurumi bicolor preto e branco com patinhas rosa, estrela dourada, máscara preta, pantufas de coelho e coelhinho no ombro!' },
    astronauta: { id: 'astronauta', name: 'Traje Astronauta Órion', price: 150, desc: 'Capacete espacial espelhado, mochila orbital e macacão pressurizado.' },
    cyber_ninja: { id: 'cyber_ninja', name: 'Traje Ninja Cibernético', price: 190, desc: 'Armadura furtiva com visor neon e lâminas energéticas nas costas.' },
    dragao_rubi: { id: 'dragao_rubi', name: 'Traje Cavaleiro Dragão', price: 240, desc: 'Elmo com chifres dourados, ombreiras reais e cauda dracônica.' },
    guardiao_celestial: { id: 'guardiao_celestial', name: 'Traje Guardião Celestial', price: 220, desc: 'Armadura branca e dourada com núcleo estelar e manto celestial.' },
    fantasma_cosmico: { id: 'fantasma_cosmico', name: 'Traje Espectro Cósmico', price: 200, desc: 'Manto espectral translúcido com capuz sombrio e olhos ciano.' },
    papai_noel: { id: 'papai_noel', name: 'Traje Papai Noel', price: 250, emoji: '🎅', desc: '🎄 Natal: gorro com pompom e estrela dourada, barba branca, casaco vermelho de pelo branco, cinto de fivela dourada e mochila de presentes!' },
    mamae_noel: { id: 'mamae_noel', name: 'Traje Mamãe Noel', price: 250, emoji: '🤶', desc: '🎄 Natal: coque grisalho com laço vermelho, óculos redondos, vestido vermelho com flocos de neve e botas vermelhas!' },
    fantasma_noel: { id: 'fantasma_noel', name: 'Fantasma Noel', price: 300, exclusive: true, desc: 'Traje especial de Natal: máscara e capuz (Loja de UniGemas)' },
    astronauta_galactico: { id: 'astronauta_galactico', name: 'Traje Astronauta Galáctico', price: 250, emoji: '🚀', desc: 'NOVO: roupa espacial branca e ciano, capacete de vidro com estrelas e mochila orbital!' },
    pirata_espaco: { id: 'pirata_espaco', name: 'Traje Pirata do Espaço', price: 250, emoji: '🏴‍☠️', desc: 'NOVO: chapéu de pirata com caveira, tapa-olho, casaco escuro com dourado, cinto vermelho e botas!' },
    ninja_neon: { id: 'ninja_neon', name: 'Traje Ninja Neon', price: 250, emoji: '🥷', desc: 'NOVO: preto e roxo, capuz e máscara com X neon roxo brilhante!' },
    rei_cosmico: { id: 'rei_cosmico', name: 'Traje Rei Cósmico', price: 250, emoji: '👑', desc: 'NOVO: coroa dourada, capa roxa real e cetro com orbe brilhante!' },
    rainha_estrelas: { id: 'rainha_estrelas', name: 'Traje Rainha das Estrelas', price: 250, emoji: '✨', desc: 'NOVO: coroa dourada com joias e vestido galáxia brilhante cheio de estrelas!' },
    jogador_brasil: { id: 'jogador_brasil', name: 'Traje Jogador do Brasil', price: 250, emoji: '🇧🇷', desc: 'NOVO: camisa amarela número 10, shorts verde e chuteira — pronto pro jogo!' },
  },
  accessories: {
    oculos_cyber: { id: 'oculos_cyber', name: 'Óculos Visor Cyber', price: 55, emoji: '🕶️', desc: 'Visor luminoso ciano futurista' },
    fones_pulsar: { id: 'fones_pulsar', name: 'Fones Pulsar Neon', price: 65, emoji: '🎧', desc: 'Headset espacial com arco brilhante' },
    cartola_estelar: { id: 'cartola_estelar', name: 'Cartola Estelar', price: 80, emoji: '🎩', desc: 'Cartola cósmica com faixa dourada' },
    orelhas_gatinho: { id: 'orelhas_gatinho', name: 'Tiara Orelhas Cósmicas', price: 85, emoji: '🐱', desc: 'Tiara com orelhinhas neon brilhantes' },
    aura_borboletas: { id: 'aura_borboletas', name: 'Borboletas Azuis', price: 120, emoji: '🦋', desc: 'Borboletas azuis luminosas voando ao redor' },
    mochila_foguete: { id: 'mochila_foguete', name: 'Jetpack Cometa', price: 150, emoji: '🚀', desc: 'Propulsor duplo com chamas azuis' },
    asas_luz: { id: 'asas_luz', name: 'Asas Celestiais', price: 180, emoji: '🪽', desc: 'Asas translúcidas de luz estelar' },
    coroa_real: { id: 'coroa_real', name: 'Coroa Estelar Real', price: 160, emoji: '👑', desc: 'Coroa dourada pontiaguda de alto prestígio' },
    mascara_oni: { id: 'mascara_oni', name: 'Máscara Oni Neon', price: 110, emoji: '👹', desc: 'Máscara rubi com presas douradas' },
    capa_heroi: { id: 'capa_heroi', name: 'Capa Galáctica', price: 140, emoji: '🦸', desc: 'Capa escarlate esvoaçante nos ombros' },
    chapeu_noel: { id: 'chapeu_noel', name: 'Chapéu de Papai Noel', price: 90, emoji: '🎅', desc: 'Chapéu vermelho com pompom de pelúcia' },
    chifres_rena: { id: 'chifres_rena', name: 'Chifres de Rena', price: 110, emoji: '🦌', desc: 'Chifres com guizos dourados' },
    fones_floco: { id: 'fones_floco', name: 'Fones Floco Gelado', price: 100, emoji: '🎧', desc: 'Fones com flocos de neve' },
    mochila_estelar: { id: 'mochila_estelar', name: 'Mochila Estelar', price: 140, emoji: '🎒', desc: 'Mochila cósmica de inverno' },
    manoplas: { id: 'manoplas', name: 'Manoplas', price: 75, emoji: '🧤', desc: 'Manoplas quentinhas de tricô' },
    oculos_festivos: { id: 'oculos_festivos', name: 'Óculos Festivos', price: 95, emoji: '🥽', desc: 'Óculos de festa com brilho dourado' },
    asas_anjo: { id: 'asas_anjo', name: 'Asas de Anjo', price: 200, emoji: '🪽', desc: 'NOVO: asas brancas brilhantes de anjo nas costas' },
    asas_dragao: { id: 'asas_dragao', name: 'Asas de Dragão', price: 200, emoji: '🐲', desc: 'NOVO: asas roxas de dragão com garras nas pontas' },
    oculos_neon: { id: 'oculos_neon', name: 'Óculos Neon', price: 150, emoji: '🕶️', desc: 'NOVO: óculos com armação neon ciano e rosa brilhante' },
    chapeu_bruxo: { id: 'chapeu_bruxo', name: 'Chapéu de Bruxo', price: 170, emoji: '🧙', desc: 'NOVO: chapéu roxo pontudo com estrelas e lua douradas' },
    fone_gamer_rgb: { id: 'fone_gamer_rgb', name: 'Fone Gamer RGB', price: 160, emoji: '🎧', desc: 'NOVO: headset gamer com luzes RGB coloridas e microfone' },
    mochila_foguete_laranja: { id: 'mochila_foguete_laranja', name: 'Mochila Foguete', price: 190, emoji: '🚀', desc: 'NOVO: dois foguetinhos nas costas soltando fogo' },
    coroa_mestre_ranking: { id: 'coroa_mestre_ranking', name: 'Coroa Mestre do Ranking', price: 300, emoji: '👑', desc: 'Prêmio exclusivo de 1.000 pontos (100 ⭐) no ranking', exclusive: true },
    cetro_vip_estrela_real: { id: 'cetro_vip_estrela_real', name: 'Cetro VIP Estrela Real', price: 300, emoji: '🪄', desc: 'Exclusivo do Baú VIP: cetro dourado com estrela real brilhante', exclusive: true },
    asas_vip_fenix_dourada: { id: 'asas_vip_fenix_dourada', name: 'Asas VIP Fênix Dourada', price: 300, emoji: '🪽', desc: 'Exclusivo do Baú VIP: asas de fênix em penas douradas e rubi', exclusive: true },
    // Acessórios dos baús do evento (só caem no baú — fora da Loja, mas com nome na Info/mochila).
    bone_estelar: { id: 'bone_estelar', name: 'Boné Estelar', price: 90, emoji: '🧢', exclusive: true, desc: 'Exclusivo do baú do evento' },
    pingente_lua: { id: 'pingente_lua', name: 'Pingente de Lua', price: 95, emoji: '🌙', exclusive: true, desc: 'Exclusivo do baú do evento' },
    mascara_raposa: { id: 'mascara_raposa', name: 'Máscara de Raposa', price: 120, emoji: '🦊', exclusive: true, desc: 'Exclusivo do baú do evento' },
    asas_morcego: { id: 'asas_morcego', name: 'Asas de Morcego', price: 150, emoji: '🦇', exclusive: true, desc: 'Exclusivo do baú do evento' },
    coroa_cristal: { id: 'coroa_cristal', name: 'Coroa de Cristal', price: 170, emoji: '💠', exclusive: true, desc: 'Exclusivo do baú do evento' },
    espada_costas: { id: 'espada_costas', name: 'Espada nas Costas', price: 160, emoji: '⚔️', exclusive: true, desc: 'Exclusivo do baú do evento' },
    chapeu_palha: { id: 'chapeu_palha', name: 'Chapéu de Palha', price: 85, emoji: '👒', exclusive: true, desc: 'Exclusivo do baú do evento' },
    cesta_flores: { id: 'cesta_flores', name: 'Cesta de Flores', price: 100, emoji: '💐', exclusive: true, desc: 'Exclusivo do baú do evento' },
    // Acessórios dos 80 itens VIP novos (só Baú VIP).
    coroa_imperial_dourada_vip: { id: 'coroa_imperial_dourada_vip', name: 'Coroa Imperial Dourada', price: 350, emoji: '👑', desc: 'Exclusivo do Baú VIP: Coroa Imperial Dourada (VIP)', exclusive: true },
    mascara_galactica_vip: { id: 'mascara_galactica_vip', name: 'Máscara Galáctica', price: 350, emoji: '🎭', desc: 'Exclusivo do Baú VIP: Máscara Galáctica (VIP)', exclusive: true },
    asas_cristal_vip: { id: 'asas_cristal_vip', name: 'Asas de Cristal', price: 350, emoji: '🪽', desc: 'Exclusivo do Baú VIP: Asas de Cristal (VIP)', exclusive: true },
    capacete_nebulosa_vip: { id: 'capacete_nebulosa_vip', name: 'Capacete Nebulosa', price: 350, emoji: '🪖', desc: 'Exclusivo do Baú VIP: Capacete Nebulosa (VIP)', exclusive: true },
    oculos_cyber_vip_vip: { id: 'oculos_cyber_vip_vip', name: 'Óculos Cyber VIP', price: 350, emoji: '🕶️', desc: 'Exclusivo do Baú VIP: Óculos Cyber VIP (VIP)', exclusive: true },
    capa_infinito_vip: { id: 'capa_infinito_vip', name: 'Capa do Infinito', price: 350, emoji: '🦸', desc: 'Exclusivo do Baú VIP: Capa do Infinito (VIP)', exclusive: true },
    mascara_eclipse_vip: { id: 'mascara_eclipse_vip', name: 'Máscara Eclipse', price: 350, emoji: '🌘', desc: 'Exclusivo do Baú VIP: Máscara Eclipse (VIP)', exclusive: true },
    asas_anjo_douradas_vip: { id: 'asas_anjo_douradas_vip', name: 'Asas de Anjo Douradas', price: 350, emoji: '🪽', desc: 'Exclusivo do Baú VIP: Asas de Anjo Douradas (VIP)', exclusive: true },
    asas_demoniacas_roxas_vip: { id: 'asas_demoniacas_roxas_vip', name: 'Asas Demoníacas Roxas', price: 350, emoji: '🦇', desc: 'Exclusivo do Baú VIP: Asas Demoníacas Roxas (VIP)', exclusive: true },
    asas_energia_azul_vip: { id: 'asas_energia_azul_vip', name: 'Asas de Energia Azul', price: 350, emoji: '🪽', desc: 'Exclusivo do Baú VIP: Asas de Energia Azul (VIP)', exclusive: true },
    asas_cristal_rosa_vip: { id: 'asas_cristal_rosa_vip', name: 'Asas de Cristal Rosa', price: 350, emoji: '🪽', desc: 'Exclusivo do Baú VIP: Asas de Cristal Rosa (VIP)', exclusive: true },
    asas_universo_vip: { id: 'asas_universo_vip', name: 'Asas do Universo', price: 350, emoji: '🌌', desc: 'Exclusivo do Baú VIP: Asas do Universo (VIP)', exclusive: true },
    asas_solares_vip: { id: 'asas_solares_vip', name: 'Asas Solares', price: 350, emoji: '☀️', desc: 'Exclusivo do Baú VIP: Asas Solares (VIP)', exclusive: true },
    asas_lunares_vip: { id: 'asas_lunares_vip', name: 'Asas Lunares', price: 350, emoji: '🌙', desc: 'Exclusivo do Baú VIP: Asas Lunares (VIP)', exclusive: true },
    asas_dragao_cosmico_vip: { id: 'asas_dragao_cosmico_vip', name: 'Asas de Dragão Cósmico', price: 350, emoji: '🐲', desc: 'Exclusivo do Baú VIP: Asas de Dragão Cósmico (VIP)', exclusive: true },
    asas_holograficas_vip: { id: 'asas_holograficas_vip', name: 'Asas Holográficas', price: 350, emoji: '🪽', desc: 'Exclusivo do Baú VIP: Asas Holográficas (VIP)', exclusive: true },
    asas_infinito_vip: { id: 'asas_infinito_vip', name: 'Asas do Infinito', price: 350, emoji: '♾️', desc: 'Exclusivo do Baú VIP: Asas do Infinito (VIP)', exclusive: true },
    cajado_supremo_vip: { id: 'cajado_supremo_vip', name: 'Cajado Supremo', price: 400, emoji: '🪄', desc: 'Exclusivo do Baú VIP: Cajado Supremo (VIP Lendário)', exclusive: true },
    espada_estelar_vip: { id: 'espada_estelar_vip', name: 'Espada Estelar', price: 400, emoji: '⚔️', desc: 'Exclusivo do Baú VIP: Espada Estelar (VIP Lendário)', exclusive: true },
    orbe_poder_vip: { id: 'orbe_poder_vip', name: 'Orbe do Poder', price: 400, emoji: '🔮', desc: 'Exclusivo do Baú VIP: Orbe do Poder (VIP Lendário)', exclusive: true },
    cristal_infinito_vip: { id: 'cristal_infinito_vip', name: 'Cristal do Infinito', price: 400, emoji: '💎', desc: 'Exclusivo do Baú VIP: Cristal do Infinito (VIP Lendário)', exclusive: true },
    relogio_dimensional_vip: { id: 'relogio_dimensional_vip', name: 'Relógio Dimensional', price: 400, emoji: '⏰', desc: 'Exclusivo do Baú VIP: Relógio Dimensional (VIP Lendário)', exclusive: true },
    livro_universos_vip: { id: 'livro_universos_vip', name: 'Livro dos Universos', price: 400, emoji: '📖', desc: 'Exclusivo do Baú VIP: Livro dos Universos (VIP Lendário)', exclusive: true },
    cetro_imperial_vip: { id: 'cetro_imperial_vip', name: 'Cetro Imperial', price: 400, emoji: '👑', desc: 'Exclusivo do Baú VIP: Cetro Imperial (VIP Lendário)', exclusive: true },
    diamante_cosmico_vip: { id: 'diamante_cosmico_vip', name: 'Diamante Cósmico', price: 400, emoji: '💎', desc: 'Exclusivo do Baú VIP: Diamante Cósmico (VIP Lendário)', exclusive: true },
    cubo_realidade_vip: { id: 'cubo_realidade_vip', name: 'Cubo da Realidade', price: 400, emoji: '🧊', desc: 'Exclusivo do Baú VIP: Cubo da Realidade (VIP Lendário)', exclusive: true },
    reliquia_celestial_vip: { id: 'reliquia_celestial_vip', name: 'Relíquia Celestial', price: 400, emoji: '✨', desc: 'Exclusivo do Baú VIP: Relíquia Celestial (VIP Lendário)', exclusive: true },
    hoverboard_neon_vip: { id: 'hoverboard_neon_vip', name: 'Hoverboard Neon', price: 350, emoji: '🛹', desc: 'Exclusivo do Baú VIP: Hoverboard Neon (VIP)', exclusive: true },
    prancha_galactica_vip: { id: 'prancha_galactica_vip', name: 'Prancha Galáctica', price: 350, emoji: '🏄', desc: 'Exclusivo do Baú VIP: Prancha Galáctica (VIP)', exclusive: true },
    nave_pessoal_vip_vip: { id: 'nave_pessoal_vip_vip', name: 'Nave Pessoal VIP', price: 350, emoji: '🚀', desc: 'Exclusivo do Baú VIP: Nave Pessoal VIP (VIP)', exclusive: true },
    disco_voador_dourado_vip: { id: 'disco_voador_dourado_vip', name: 'Disco Voador Dourado', price: 350, emoji: '🛸', desc: 'Exclusivo do Baú VIP: Disco Voador Dourado (VIP)', exclusive: true },
    moto_holografica_vip: { id: 'moto_holografica_vip', name: 'Moto Holográfica', price: 350, emoji: '🏍️', desc: 'Exclusivo do Baú VIP: Moto Holográfica (VIP)', exclusive: true },
    trono_imperial_vip: { id: 'trono_imperial_vip', name: 'Trono Imperial', price: 350, emoji: '🪑', desc: 'Exclusivo do Baú VIP: Trono Imperial (VIP)', exclusive: true },
    sofa_flutuante_vip: { id: 'sofa_flutuante_vip', name: 'Sofá Flutuante', price: 350, emoji: '🛋️', desc: 'Exclusivo do Baú VIP: Sofá Flutuante (VIP)', exclusive: true },
    poltrona_diamante_vip: { id: 'poltrona_diamante_vip', name: 'Poltrona Diamante', price: 350, emoji: '💎', desc: 'Exclusivo do Baú VIP: Poltrona Diamante (VIP)', exclusive: true },
    cadeira_holografica_vip: { id: 'cadeira_holografica_vip', name: 'Cadeira Holográfica', price: 350, emoji: '🪑', desc: 'Exclusivo do Baú VIP: Cadeira Holográfica (VIP)', exclusive: true },
    tapete_voador_vip: { id: 'tapete_voador_vip', name: 'Tapete Voador', price: 350, emoji: '✨', desc: 'Exclusivo do Baú VIP: Tapete Voador (VIP)', exclusive: true },
    coroa_universo_vip: { id: 'coroa_universo_vip', name: 'Coroa do Universo', price: 350, emoji: '👑', desc: 'Exclusivo do Baú VIP: Coroa do Universo (VIP)', exclusive: true },
    anel_infinito_vip: { id: 'anel_infinito_vip', name: 'Anel do Infinito', price: 350, emoji: '💍', desc: 'Exclusivo do Baú VIP: Anel do Infinito (VIP)', exclusive: true },
    colar_estrelas_vip: { id: 'colar_estrelas_vip', name: 'Colar de Estrelas', price: 350, emoji: '📿', desc: 'Exclusivo do Baú VIP: Colar de Estrelas (VIP)', exclusive: true },
    pulseira_cosmica_vip: { id: 'pulseira_cosmica_vip', name: 'Pulseira Cósmica', price: 350, emoji: '💫', desc: 'Exclusivo do Baú VIP: Pulseira Cósmica (VIP)', exclusive: true },
    mochila_galactica_vip: { id: 'mochila_galactica_vip', name: 'Mochila Galáctica', price: 350, emoji: '🎒', desc: 'Exclusivo do Baú VIP: Mochila Galáctica (VIP)', exclusive: true },
    portal_particular_vip: { id: 'portal_particular_vip', name: 'Portal Particular', price: 350, emoji: '🌀', desc: 'Exclusivo do Baú VIP: Portal Particular (VIP Raro)', exclusive: true },
    mini_planeta_pessoal_vip: { id: 'mini_planeta_pessoal_vip', name: 'Mini Planeta Pessoal', price: 350, emoji: '🪐', desc: 'Exclusivo do Baú VIP: Mini Planeta Pessoal (VIP Raro)', exclusive: true },
    satelite_companheiro_vip: { id: 'satelite_companheiro_vip', name: 'Satélite Companheiro', price: 350, emoji: '🛰️', desc: 'Exclusivo do Baú VIP: Satélite Companheiro (VIP Raro)', exclusive: true },
    escudo_holografico_vip: { id: 'escudo_holografico_vip', name: 'Escudo Holográfico', price: 350, emoji: '🛡️', desc: 'Exclusivo do Baú VIP: Escudo Holográfico (VIP Raro)', exclusive: true },
    coroa_deuses_vip: { id: 'coroa_deuses_vip', name: 'Coroa dos Deuses', price: 500, emoji: '👑', desc: 'Exclusivo do Baú VIP: Coroa dos Deuses (VIP Supremo)', exclusive: true },
    asas_supremo_vip: { id: 'asas_supremo_vip', name: 'Asas do Supremo', price: 500, emoji: '🪽', desc: 'Exclusivo do Baú VIP: Asas do Supremo (VIP Supremo)', exclusive: true },
    trono_eternidade_vip: { id: 'trono_eternidade_vip', name: 'Trono da Eternidade', price: 500, emoji: '👑', desc: 'Exclusivo do Baú VIP: Trono da Eternidade (VIP Supremo)', exclusive: true },
    portal_multiversal_vip: { id: 'portal_multiversal_vip', name: 'Portal Multiversal', price: 500, emoji: '🌀', desc: 'Exclusivo do Baú VIP: Portal Multiversal (VIP Supremo)', exclusive: true },
    coracao_galaxia_vip: { id: 'coracao_galaxia_vip', name: 'Coração da Galáxia', price: 500, emoji: '💖', desc: 'Exclusivo do Baú VIP: Coração da Galáxia (VIP Supremo)', exclusive: true },
    // Acessórios exclusivos do minijogo Acertar o Rato (não vendidos na Loja).
    bone_rato_buraco: { id: 'bone_rato_buraco', name: 'Boné do Buraco', price: 80, emoji: '🧢', exclusive: true, desc: 'Item comum exclusivo do Acertar o Rato (nível Baixo)' },
    mochila_rato_queijo: { id: 'mochila_rato_queijo', name: 'Mochila de Queijo', price: 90, emoji: '🎒', exclusive: true, desc: 'Item comum exclusivo do Acertar o Rato (nível Baixo)' },
    oculos_rato_esperto: { id: 'oculos_rato_esperto', name: 'Óculos do Rato Esperto', price: 85, emoji: '🕶️', exclusive: true, desc: 'Item comum exclusivo do Acertar o Rato (nível Baixo)' },
    mascara_rato_lunar: { id: 'mascara_rato_lunar', name: 'Máscara Rato Lunar', price: 180, emoji: '🐭', exclusive: true, desc: 'Item raro exclusivo do Acertar o Rato (nível Médio)' },
    asas_rato_voador: { id: 'asas_rato_voador', name: 'Asas de Rato Voador', price: 200, emoji: '🦇', exclusive: true, desc: 'Item raro exclusivo do Acertar o Rato (nível Médio)' },
    cajado_rato_queijo_cristal: { id: 'cajado_rato_queijo_cristal', name: 'Cajado Queijo Cristal', price: 190, emoji: '🪄', exclusive: true, desc: 'Item raro exclusivo do Acertar o Rato (nível Médio)' },
    escudo_rato_tampa_queijo: { id: 'escudo_rato_tampa_queijo', name: 'Escudo Tampa de Queijo', price: 185, emoji: '🛡️', exclusive: true, desc: 'Item raro exclusivo do Acertar o Rato (nível Médio)' },
    coroa_rato_rei: { id: 'coroa_rato_rei', name: 'Coroa do Rei Rato', price: 400, emoji: '👑', exclusive: true, desc: 'Item lendário exclusivo do Acertar o Rato (nível Alto)' },
    asas_rato_dourado: { id: 'asas_rato_dourado', name: 'Asas do Rato Dourado', price: 420, emoji: '🪽', exclusive: true, desc: 'Item lendário exclusivo do Acertar o Rato (nível Alto)' },
    espada_rato_queijo_lendaria: { id: 'espada_rato_queijo_lendaria', name: 'Espada Queijo Lendária', price: 430, emoji: '⚔️', exclusive: true, desc: 'Item lendário exclusivo do Acertar o Rato (nível Alto)' },
    portal_rato_buraco_dourado: { id: 'portal_rato_buraco_dourado', name: 'Portal Buraco Dourado', price: 450, emoji: '🌀', exclusive: true, desc: 'Item lendário exclusivo do Acertar o Rato (nível Alto)' },
    // Acessórios novos do baú comum e do Baú VIP (fora da Loja, nome na Info/mochila).
    bone_bau_sol: { id: 'bone_bau_sol', name: 'Boné do Sol', price: 80, emoji: '🧢', exclusive: true, desc: 'Exclusivo do baú comum: só cai no baú da hora' },
    chapeu_bau_cogumelo: { id: 'chapeu_bau_cogumelo', name: 'Chapéu Cogumelo', price: 90, emoji: '🍄', exclusive: true, desc: 'Exclusivo do baú comum: só cai no baú da hora' },
    oculos_bau_coracao: { id: 'oculos_bau_coracao', name: 'Óculos Coração', price: 85, emoji: '🕶️', exclusive: true, desc: 'Exclusivo do baú comum: só cai no baú da hora' },
    mochila_bau_melancia: { id: 'mochila_bau_melancia', name: 'Mochila Melancia', price: 100, emoji: '🎒', exclusive: true, desc: 'Exclusivo do baú comum: só cai no baú da hora' },
    capa_bau_pipa: { id: 'capa_bau_pipa', name: 'Capa de Pipa', price: 110, emoji: '🪁', exclusive: true, desc: 'Exclusivo do baú comum: só cai no baú da hora' },
    asas_bau_borboleta: { id: 'asas_bau_borboleta', name: 'Asas de Borboleta', price: 130, emoji: '🦋', exclusive: true, desc: 'Exclusivo do baú comum: só cai no baú da hora' },
    mascara_bau_gatinho: { id: 'mascara_bau_gatinho', name: 'Máscara Gatinho', price: 90, emoji: '🐱', exclusive: true, desc: 'Exclusivo do baú comum: só cai no baú da hora' },
    pingente_bau_estrela: { id: 'pingente_bau_estrela', name: 'Pingente Estrela', price: 95, emoji: '📿', exclusive: true, desc: 'Exclusivo do baú comum: só cai no baú da hora' },
    chapeu_bau2_sorvete: { id: 'chapeu_bau2_sorvete', name: 'Chapéu Sorvete', price: 95, emoji: '🍦', exclusive: true, desc: 'NOVO do baú comum: só cai no baú da hora, sem repetir' },
    oculos_bau2_estrela: { id: 'oculos_bau2_estrela', name: 'Óculos Estrela', price: 90, emoji: '⭐', exclusive: true, desc: 'NOVO do baú comum: só cai no baú da hora, sem repetir' },
    mochila_bau2_nave: { id: 'mochila_bau2_nave', name: 'Mochila Nave', price: 120, emoji: '🚀', exclusive: true, desc: 'NOVO do baú comum: só cai no baú da hora, sem repetir' },
    asas_bau2_abelha: { id: 'asas_bau2_abelha', name: 'Asas de Abelha', price: 140, emoji: '🐝', exclusive: true, desc: 'NOVO do baú comum: só cai no baú da hora, sem repetir' },
    mascara_bau2_panda: { id: 'mascara_bau2_panda', name: 'Máscara Panda', price: 95, emoji: '🐼', exclusive: true, desc: 'NOVO do baú comum: só cai no baú da hora, sem repetir' },
    coroa_bau2_flores: { id: 'coroa_bau2_flores', name: 'Coroa de Flores', price: 120, emoji: '🌸', exclusive: true, desc: 'NOVO do baú comum: só cai no baú da hora, sem repetir' },
    coroa_vip_safira_real: { id: 'coroa_vip_safira_real', name: 'Coroa Safira Real', price: 350, emoji: '👑', exclusive: true, desc: 'Exclusivo do Baú VIP' },
    asas_vip_aurora_boreal: { id: 'asas_vip_aurora_boreal', name: 'Asas Aurora Boreal', price: 350, emoji: '🪽', exclusive: true, desc: 'Exclusivo do Baú VIP' },
    asas_vip_fenix_azul: { id: 'asas_vip_fenix_azul', name: 'Asas Fênix Azul', price: 350, emoji: '🪽', exclusive: true, desc: 'Exclusivo do Baú VIP' },
    mascara_vip_estrela_negra: { id: 'mascara_vip_estrela_negra', name: 'Máscara Estrela Negra', price: 350, emoji: '🎭', exclusive: true, desc: 'Exclusivo do Baú VIP' },
    capacete_vip_cometa: { id: 'capacete_vip_cometa', name: 'Capacete Cometa', price: 350, emoji: '🪖', exclusive: true, desc: 'Exclusivo do Baú VIP' },
    capa_vip_galaxia_real: { id: 'capa_vip_galaxia_real', name: 'Capa Galáxia Real', price: 350, emoji: '🦸', exclusive: true, desc: 'Exclusivo do Baú VIP' },
    cajado_vip_lua_cheia: { id: 'cajado_vip_lua_cheia', name: 'Cajado Lua Cheia', price: 400, emoji: '🪄', exclusive: true, desc: 'Exclusivo do Baú VIP' },
    espada_vip_aurora: { id: 'espada_vip_aurora', name: 'Espada Aurora', price: 400, emoji: '⚔️', exclusive: true, desc: 'Exclusivo do Baú VIP' },
    portal_vip_arco_iris: { id: 'portal_vip_arco_iris', name: 'Portal Arco-Íris', price: 350, emoji: '🌀', exclusive: true, desc: 'Exclusivo do Baú VIP' },
    mochila_vip_ouro_estelar: { id: 'mochila_vip_ouro_estelar', name: 'Mochila Ouro Estelar', price: 350, emoji: '🎒', exclusive: true, desc: 'Exclusivo do Baú VIP' },
    chapeu_bau3_abacaxi: { id: 'chapeu_bau3_abacaxi', name: 'Chapéu Abacaxi', price: 95, emoji: '🍍', color: '#facc15', exclusive: true, desc: 'NOVO do baú comum: só cai no baú da hora, sem repetir' },
    mochila_bau3_dinossauro: { id: 'mochila_bau3_dinossauro', name: 'Mochila Dinossauro', price: 120, emoji: '🦖', color: '#22c55e', exclusive: true, desc: 'NOVO do baú comum: só cai no baú da hora, sem repetir' },
    asas_bau3_passarinho: { id: 'asas_bau3_passarinho', name: 'Asas de Passarinho', price: 135, emoji: '🐦', color: '#38bdf8', exclusive: true, desc: 'NOVO do baú comum: só cai no baú da hora, sem repetir' },
    chapeu_raro_cacador_estrelas: { id: 'chapeu_raro_cacador_estrelas', name: 'Chapéu Caçador de Estrelas', price: 150, emoji: '🎩', color: '#1e3a8a', exclusive: true, desc: 'NOVO exclusivo deste baú, sem repetir presente' },
    asas_raro_falcao: { id: 'asas_raro_falcao', name: 'Asas de Falcão', price: 180, emoji: '🦅', color: '#92400e', exclusive: true, desc: 'NOVO exclusivo deste baú, sem repetir presente' },
    mochila_raro_bussola: { id: 'mochila_raro_bussola', name: 'Mochila Bússola', price: 155, emoji: '🧭', color: '#b45309', exclusive: true, desc: 'NOVO exclusivo deste baú, sem repetir presente' },
    mascara_mistico_lua_crescente: { id: 'mascara_mistico_lua_crescente', name: 'Máscara Lua Crescente', price: 200, emoji: '🌙', color: '#312e81', exclusive: true, desc: 'NOVO exclusivo deste baú, sem repetir presente' },
    cajado_mistico_runa: { id: 'cajado_mistico_runa', name: 'Cajado Runa Viva', price: 230, emoji: '🪄', color: '#a855f7', exclusive: true, desc: 'NOVO exclusivo deste baú, sem repetir presente' },
    asas_mistico_mariposa_lunar: { id: 'asas_mistico_mariposa_lunar', name: 'Asas Mariposa Lunar', price: 235, emoji: '🦋', color: '#c084fc', exclusive: true, desc: 'NOVO exclusivo deste baú, sem repetir presente' },
    coroa_lendario_chamas_eternas: { id: 'coroa_lendario_chamas_eternas', name: 'Coroa Chamas Eternas', price: 320, emoji: '👑', color: '#f59e0b', exclusive: true, desc: 'NOVO exclusivo deste baú, sem repetir presente' },
    asas_lendario_dragao_ouro: { id: 'asas_lendario_dragao_ouro', name: 'Asas Dragão de Ouro', price: 340, emoji: '🐉', color: '#facc15', exclusive: true, desc: 'NOVO exclusivo deste baú, sem repetir presente' },
    espada_lendario_aurora_real: { id: 'espada_lendario_aurora_real', name: 'Espada Aurora Real', price: 320, emoji: '⚔️', color: '#2dd4bf', exclusive: true, desc: 'NOVO exclusivo deste baú, sem repetir presente' },
    chapeu_saco_folha_grande: { id: 'chapeu_saco_folha_grande', name: 'Chapéu Folha Grande', price: 130, emoji: '🍃', color: '#22c55e', exclusive: true, desc: 'NOVO exclusivo deste baú, sem repetir presente' },
    mochila_saco_cogumelos: { id: 'mochila_saco_cogumelos', name: 'Mochila Cogumelos', price: 145, emoji: '🍄', color: '#dc2626', exclusive: true, desc: 'NOVO exclusivo deste baú, sem repetir presente' },
    asas_saco_libelula: { id: 'asas_saco_libelula', name: 'Asas de Libélula', price: 165, emoji: '🪰', color: '#2dd4bf', exclusive: true, desc: 'NOVO exclusivo deste baú, sem repetir presente' },
    oculos_furacao_vento: { id: 'oculos_furacao_vento', name: 'Óculos do Vento', price: 170, emoji: '🥽', color: '#38bdf8', exclusive: true, desc: 'NOVO exclusivo deste baú, sem repetir presente' },
    capa_furacao_redemoinho: { id: 'capa_furacao_redemoinho', name: 'Capa Redemoinho', price: 200, emoji: '🌀', color: '#06b6d4', exclusive: true, desc: 'NOVO exclusivo deste baú, sem repetir presente' },
    asas_furacao_aguia_tempestade: { id: 'asas_furacao_aguia_tempestade', name: 'Asas Águia da Tempestade', price: 230, emoji: '🦅', color: '#64748b', exclusive: true, desc: 'NOVO exclusivo deste baú, sem repetir presente' },
    chapeu_furacao_nuvem_preta: { id: 'chapeu_furacao_nuvem_preta', name: 'Chapéu Nuvem Preta', price: 180, emoji: '🌩️', color: '#1e293b', exclusive: true, desc: 'NOVO exclusivo deste baú, sem repetir presente' },
    coroa_vip2_universo_infinito: { id: 'coroa_vip2_universo_infinito', name: 'Coroa Universo Infinito', price: 480, emoji: '👑', color: '#a855f7', exclusive: true, desc: 'NOVO exclusivo do Baú VIP, sem repetir' },
    asas_vip2_constelacao_viva: { id: 'asas_vip2_constelacao_viva', name: 'Asas Constelação Viva', price: 480, emoji: '🪽', color: '#818cf8', exclusive: true, desc: 'NOVO exclusivo do Baú VIP, sem repetir' },
    cajado_vip2_criador_estrelas: { id: 'cajado_vip2_criador_estrelas', name: 'Cajado Criador de Estrelas', price: 470, emoji: '🪄', color: '#fbbf24', exclusive: true, desc: 'NOVO exclusivo do Baú VIP, sem repetir' },
  },
  penteados: {
    cabelo_moicano_neon: { id: 'cabelo_moicano_neon', name: 'Cabelo Moicano Neon', price: 120, emoji: '💙', color: '#0ea5e9', desc: 'NOVO: moicano azul neon espetado bem alto' },
    cabelo_rosa_longo: { id: 'cabelo_rosa_longo', name: 'Cabelo Rosa Longo', price: 140, emoji: '🎀', color: '#f9a8d4', desc: 'NOVO: cabelo rosa bem longo com laço rosa' },
    cabelo_cacheado_black: { id: 'cabelo_cacheado_black', name: 'Cabelo Cacheado Black', price: 120, emoji: '🖤', color: '#18181b', desc: 'NOVO: black power cacheado bem volumoso' },
    cabelo_azul_degrade: { id: 'cabelo_azul_degrade', name: 'Cabelo Azul Degradê', price: 130, emoji: '💎', color: '#2563eb', desc: 'NOVO: espetado azul degradê, claro nas pontas' },
    cabelo_loiro_ondulado: { id: 'cabelo_loiro_ondulado', name: 'Cabelo Loiro Ondulado', price: 130, emoji: '⭐', color: '#fde68a', desc: 'NOVO: loiro ondulado com presilha de estrela' },
    cabelo_roxo_chanel: { id: 'cabelo_roxo_chanel', name: 'Cabelo Roxo Chanel', price: 140, emoji: '💜', color: '#a855f7', desc: 'NOVO: chanel roxo com brilhos de galáxia' },
    cabelo_raro_onda_marinha: { id: 'cabelo_raro_onda_marinha', name: 'Cabelo Onda Marinha', price: 150, emoji: '🌊', color: '#0ea5e9', exclusive: true, desc: 'NOVO exclusivo deste baú, sem repetir presente' },
    cabelo_mistico_prata_lunar: { id: 'cabelo_mistico_prata_lunar', name: 'Cabelo Prata Lunar', price: 190, emoji: '🌙', color: '#e2e8f0', exclusive: true, desc: 'NOVO exclusivo deste baú, sem repetir presente' },
    cabelo_lendario_chama_dourada: { id: 'cabelo_lendario_chama_dourada', name: 'Cabelo Chama Dourada', price: 260, emoji: '🔥', color: '#f59e0b', exclusive: true, desc: 'NOVO exclusivo deste baú, sem repetir presente' },
    cabelo_saco_tranca_flores: { id: 'cabelo_saco_tranca_flores', name: 'Cabelo Trança de Flores', price: 140, emoji: '🌸', color: '#92400e', exclusive: true, desc: 'NOVO exclusivo deste baú, sem repetir presente' },
    cabelo_furacao_vento_espetado: { id: 'cabelo_furacao_vento_espetado', name: 'Cabelo Vento Espetado', price: 180, emoji: '💨', color: '#38bdf8', exclusive: true, desc: 'NOVO exclusivo deste baú, sem repetir presente' },
    cabelo_vip2_galaxia_dourada: { id: 'cabelo_vip2_galaxia_dourada', name: 'Cabelo Galáxia Dourada', price: 400, emoji: '🌌', color: '#f59e0b', exclusive: true, desc: 'NOVO exclusivo do Baú VIP, sem repetir' },
  },
  colecao: {
    colecao_patch_coroa_neve: { id: 'colecao_patch_coroa_neve', name: 'Coroa de Neve Lendária', price: 300, emoji: '❄️', desc: 'Patch lendário com coroa de flocos' },
    colecao_patch_estrela_chat: { id: 'colecao_patch_estrela_chat', name: 'Estrela Chat Épica', price: 220, emoji: '⭐', desc: 'Patch épico de estrela no balão de chat' },
    colecao_patch_gorro_natal: { id: 'colecao_patch_gorro_natal', name: 'Gorro de Natal Estelar', price: 260, emoji: '🎅', desc: 'Patch com gorro de Natal brilhante' },
    colecao_patch_laco_presente: { id: 'colecao_patch_laco_presente', name: 'Laço de Presente Cósmico', price: 240, emoji: '🎀', desc: 'Patch com laço dourado de presente' },
  },
  auras: {
    aura_fogo: { id: 'aura_fogo', name: 'Aura Chama Solar', emoji: '🔥', color: '#f97316', price: 140, desc: 'Brasas solares orbitando com anéis de fogo' },
    aura_raio: { id: 'aura_raio', name: 'Aura Tempestade Raios', emoji: '⚡', color: '#38bdf8', price: 150, desc: 'Anéis elétricos e fragmentos ciano em alta velocidade' },
    aura_sombria: { id: 'aura_sombria', name: 'Aura Eclipse Sombrio', emoji: '🌑', color: '#a855f7', price: 160, desc: 'Vórtice violeta com orbes de matéria escura' },
    aura_sakura: { id: 'aura_sakura', name: 'Aura Pétalas Estelares', emoji: '🌸', color: '#f472b6', price: 155, desc: 'Pétalas rosadas luminosas flutuando em espiral' },
    aura_arcana: { id: 'aura_arcana', name: 'Aura Círculo Arcano', emoji: '🔮', color: '#22d3ee', price: 185, desc: 'Selo geométrico hexagonal e runas em rotação' },
    aura_celestial: { id: 'aura_celestial', name: 'Aura Chama Divina', emoji: '✨', color: '#fbbf24', price: 220, desc: 'Hélice dourada celestial com estrelas ascendentes' },
    aura_fogo_azul: { id: 'aura_fogo_azul', name: 'Aura Fogo Azul', emoji: '🔵', color: '#3b82f6', price: 200, desc: 'Chamas azuis e ciano subindo com brasas azuis flutuando' },
    aura_magma: { id: 'aura_magma', name: 'Aura Magma', emoji: '🌋', color: '#ea580c', price: 210, desc: 'Brilho laranja de lava com rachaduras incandescentes e brasas subindo' },
    aura_estrelas: { id: 'aura_estrelas', name: 'Aura Chuva de Estrelas', emoji: '🌟', color: '#facc15', price: 190, desc: 'Estrelinhas douradas e brancas caindo e piscando com poeira dourada' },
    aura_petalas_sakura: { id: 'aura_petalas_sakura', name: 'Aura Pétalas de Sakura', emoji: '🌸', color: '#ff8fb3', price: 180, desc: 'Pétalas cor-de-rosa caindo e girando devagar com brilho suave' },
    aura_neon_cyber: { id: 'aura_neon_cyber', name: 'Aura Neon Cyber', emoji: '👾', color: '#ec4899', price: 200, desc: 'Anéis neon ciano e magenta girando, estilo cyberpunk bem visível' },
    aura_veneno: { id: 'aura_veneno', name: 'Aura Veneno Ácido', emoji: '🧪', color: '#84cc16', price: 210, desc: 'Bolhas verde-limão subindo com fumaça tóxica verde ao redor' },
    // Auras dos baús do evento (só caem no baú — fora da Loja, mas com nome na Info/mochila).
    aura_aurora_boreal: { id: 'aura_aurora_boreal', name: 'Aura Aurora Boreal', emoji: '🌌', color: '#34d399', price: 200, exclusive: true, desc: 'Exclusivo do baú do evento: luzes verdes e violetas dançando' },
    aura_eclipse: { id: 'aura_eclipse', name: 'Aura Eclipse', emoji: '🌘', color: '#fbbf24', price: 210, exclusive: true, desc: 'Exclusivo do baú do evento: sombra do eclipse com coroa dourada' },
    aura_luz_divina: { id: 'aura_luz_divina', name: 'Aura Luz Divina', emoji: '🕊️', color: '#fef9c3', price: 220, exclusive: true, desc: 'Exclusivo do baú do evento: luz branca e dourada descendo' },
    aura_ciclone: { id: 'aura_ciclone', name: 'Aura Ciclone', emoji: '🌪️', color: '#22d3ee', price: 190, exclusive: true, desc: 'Exclusivo do baú do evento: vento girando ao redor' },
    aura_mestre_ranking: { id: 'aura_mestre_ranking', name: 'Aura Mestre do Ranking', emoji: '🏆', color: '#facc15', price: 300, desc: 'Prêmio exclusivo de 1.000 pontos (100 ⭐) no ranking: estrelas douradas bem visíveis', exclusive: true },
    aura_lendaria_crepusculo: { id: 'aura_lendaria_crepusculo', name: 'Aura Lendária do Crepúsculo', emoji: '🌇', color: '#c026d3', price: 300, desc: 'Item lendário exclusivo da troca da coleção completa Relíquias do Crepúsculo', exclusive: true },
    aura_vip_coroa_solar: { id: 'aura_vip_coroa_solar', name: 'Aura VIP Coroa Solar', emoji: '👑', color: '#fbbf24', price: 300, desc: 'Exclusiva do Baú VIP: coroa solar dourada com raios e estrelas ao redor', exclusive: true },
    // Auras/efeitos dos 80 itens VIP novos (só Baú VIP).
    aura_vip_celestial_vip: { id: 'aura_vip_celestial_vip', name: 'Aura Celestial', emoji: '✨', color: '#fde68a', price: 350, desc: 'Exclusivo do Baú VIP: Aura Celestial (VIP)', exclusive: true },
    aura_vip_fogo_azul_vip: { id: 'aura_vip_fogo_azul_vip', name: 'Aura de Fogo Azul', emoji: '🔵', color: '#2563eb', price: 350, desc: 'Exclusivo do Baú VIP: Aura de Fogo Azul (VIP)', exclusive: true },
    aura_vip_roxa_lendaria: { id: 'aura_vip_roxa_lendaria', name: 'Aura Roxa Lendária', emoji: '💜', color: '#a855f7', price: 350, desc: 'Exclusivo do Baú VIP: Aura Roxa Lendária (VIP)', exclusive: true },
    aura_vip_dourada_imperial: { id: 'aura_vip_dourada_imperial', name: 'Aura Dourada Imperial', emoji: '👑', color: '#f59e0b', price: 350, desc: 'Exclusivo do Baú VIP: Aura Dourada Imperial (VIP)', exclusive: true },
    aura_vip_chuva_estrelas_vip: { id: 'aura_vip_chuva_estrelas_vip', name: 'Chuva de Estrelas', emoji: '🌠', color: '#facc15', price: 350, desc: 'Exclusivo do Baú VIP: Chuva de Estrelas (VIP)', exclusive: true },
    aura_vip_rastro_galaxia: { id: 'aura_vip_rastro_galaxia', name: 'Rastro de Galáxia', emoji: '🌌', color: '#6366f1', price: 350, desc: 'Exclusivo do Baú VIP: Rastro de Galáxia (VIP)', exclusive: true },
    aura_vip_energia_cosmica: { id: 'aura_vip_energia_cosmica', name: 'Energia Cósmica', emoji: '⚡', color: '#22d3ee', price: 350, desc: 'Exclusivo do Baú VIP: Energia Cósmica (VIP)', exclusive: true },
    aura_vip_particulas_diamante: { id: 'aura_vip_particulas_diamante', name: 'Partículas de Diamante', emoji: '💎', color: '#a5f3fc', price: 350, desc: 'Exclusivo do Baú VIP: Partículas de Diamante (VIP)', exclusive: true },
    aura_vip_brilho_nebulosa: { id: 'aura_vip_brilho_nebulosa', name: 'Brilho de Nebulosa', emoji: '🔮', color: '#c084fc', price: 350, desc: 'Exclusivo do Baú VIP: Brilho de Nebulosa (VIP)', exclusive: true },
    aura_vip_explosao_estrelas: { id: 'aura_vip_explosao_estrelas', name: 'Explosão de Estrelas', emoji: '💥', color: '#fb923c', price: 350, desc: 'Exclusivo do Baú VIP: Explosão de Estrelas (VIP)', exclusive: true },
    aura_vip_chuva_meteoros: { id: 'aura_vip_chuva_meteoros', name: 'Chuva de Meteoros', emoji: '☄️', color: '#fb923c', price: 350, desc: 'Exclusivo do Baú VIP: Chuva de Meteoros (VIP Raro)', exclusive: true },
    aura_vip_campo_gravidade: { id: 'aura_vip_campo_gravidade', name: 'Campo de Gravidade', emoji: '🧲', color: '#6366f1', price: 350, desc: 'Exclusivo do Baú VIP: Campo de Gravidade (VIP Raro)', exclusive: true },
    aura_vip_teletransporte_dourado: { id: 'aura_vip_teletransporte_dourado', name: 'Teletransporte Dourado', emoji: '✨', color: '#facc15', price: 350, desc: 'Exclusivo do Baú VIP: Teletransporte Dourado (VIP Raro)', exclusive: true },
    aura_vip_criador: { id: 'aura_vip_criador', name: 'Aura do Criador', emoji: '🌟', color: '#ffffff', price: 500, desc: 'Exclusivo do Baú VIP: Aura do Criador (VIP Supremo)', exclusive: true },
    aura_vip_constelacao_viva: { id: 'aura_vip_constelacao_viva', name: 'Constelação Viva', emoji: '✨', color: '#818cf8', price: 500, desc: 'Exclusivo do Baú VIP: Constelação Viva (VIP Supremo)', exclusive: true },
    aura_vip_poder_universo: { id: 'aura_vip_poder_universo', name: 'Poder do Universo', emoji: '🌌', color: '#a855f7', price: 500, desc: 'Exclusivo do Baú VIP: Poder do Universo (VIP Supremo)', exclusive: true },
    // Auras exclusivas do minijogo Acertar o Rato (não vendidas na Loja).
    aura_rato_poeira_queijo: { id: 'aura_rato_poeira_queijo', name: 'Aura Poeira de Queijo', emoji: '🧀', color: '#facc15', price: 100, exclusive: true, desc: 'Item comum exclusivo do Acertar o Rato (nível Baixo)' },
    aura_rato_queijo_estelar: { id: 'aura_rato_queijo_estelar', name: 'Aura Queijo Estelar', emoji: '🌟', color: '#f59e0b', price: 220, exclusive: true, desc: 'Item raro exclusivo do Acertar o Rato (nível Médio)' },
    aura_rato_rei_dourada: { id: 'aura_rato_rei_dourada', name: 'Aura Rei Rato Dourada', emoji: '👑', color: '#facc15', price: 450, exclusive: true, desc: 'Item lendário exclusivo do Acertar o Rato (nível Alto)' },
    // Auras novas do baú comum e do Baú VIP (fora da Loja, nome na Info/mochila).
    aura_bau_bolhas: { id: 'aura_bau_bolhas', name: 'Aura Bolhas de Sabão', emoji: '🫧', color: '#7dd3fc', price: 110, exclusive: true, desc: 'Exclusivo do baú comum: só cai no baú da hora' },
    aura_bau_confete: { id: 'aura_bau_confete', name: 'Aura Confete', emoji: '🎉', color: '#f472b6', price: 115, exclusive: true, desc: 'Exclusivo do baú comum: só cai no baú da hora' },
    aura_bau_vagalumes: { id: 'aura_bau_vagalumes', name: 'Aura Vagalumes', emoji: '✨', color: '#a3e635', price: 110, exclusive: true, desc: 'Exclusivo do baú comum: só cai no baú da hora' },
    aura_bau_nuvem: { id: 'aura_bau_nuvem', name: 'Aura Nuvem Fofa', emoji: '☁️', color: '#e0f2fe', price: 105, exclusive: true, desc: 'Exclusivo do baú comum: só cai no baú da hora' },
    aura_bau_arcoiris: { id: 'aura_bau_arcoiris', name: 'Aura Arco-Íris', emoji: '🌈', color: '#fb7185', price: 120, exclusive: true, desc: 'Exclusivo do baú comum: só cai no baú da hora' },
    aura_bau2_coracoes: { id: 'aura_bau2_coracoes', name: 'Aura Corações', emoji: '💖', color: '#ec4899', price: 120, exclusive: true, desc: 'NOVO do baú comum: só cai no baú da hora, sem repetir' },
    aura_bau2_folhas: { id: 'aura_bau2_folhas', name: 'Aura Folhas do Vento', emoji: '🍃', color: '#4ade80', price: 110, exclusive: true, desc: 'NOVO do baú comum: só cai no baú da hora, sem repetir' },
    aura_bau2_neve_dourada: { id: 'aura_bau2_neve_dourada', name: 'Aura Neve Dourada', emoji: '❄️', color: '#fbbf24', price: 125, exclusive: true, desc: 'NOVO do baú comum: só cai no baú da hora, sem repetir' },
    aura_bau2_borboletas: { id: 'aura_bau2_borboletas', name: 'Aura Borboletas Lilás', emoji: '🦋', color: '#c084fc', price: 125, exclusive: true, desc: 'NOVO do baú comum: só cai no baú da hora, sem repetir' },
    aura_bau2_brilhos: { id: 'aura_bau2_brilhos', name: 'Aura Brilhos Ciano', emoji: '✨', color: '#22d3ee', price: 115, exclusive: true, desc: 'NOVO do baú comum: só cai no baú da hora, sem repetir' },
    aura_bau2_arcoiris_vivo: { id: 'aura_bau2_arcoiris_vivo', name: 'Aura Arco-Íris Vivo', emoji: '🌈', color: '#fb7185', price: 130, exclusive: true, desc: 'NOVO do baú comum: só cai no baú da hora, sem repetir' },
    aura_vip_borboletas_douradas: { id: 'aura_vip_borboletas_douradas', name: 'Aura Borboletas Douradas', emoji: '🦋', color: '#facc15', price: 350, exclusive: true, desc: 'Exclusivo do Baú VIP' },
    aura_vip_oceano_celestial: { id: 'aura_vip_oceano_celestial', name: 'Aura Oceano Celestial', emoji: '🌊', color: '#0ea5e9', price: 350, exclusive: true, desc: 'Exclusivo do Baú VIP' },
    aura_vip_fenix_renascida: { id: 'aura_vip_fenix_renascida', name: 'Aura Fênix Renascida', emoji: '🔥', color: '#f97316', price: 350, exclusive: true, desc: 'Exclusivo do Baú VIP' },
    aura_vip_jardim_estelar: { id: 'aura_vip_jardim_estelar', name: 'Aura Jardim Estelar', emoji: '🌸', color: '#4ade80', price: 350, exclusive: true, desc: 'Exclusivo do Baú VIP' },
    aura_vip_eclipse_dourado: { id: 'aura_vip_eclipse_dourado', name: 'Aura Eclipse Dourado', emoji: '🌘', color: '#fbbf24', price: 400, exclusive: true, desc: 'Exclusivo do Baú VIP' },
    aura_bau3_girassois: { id: 'aura_bau3_girassois', name: 'Aura Girassóis', emoji: '🌻', color: '#facc15', price: 120, exclusive: true, desc: 'NOVO do baú comum: só cai no baú da hora, sem repetir' },
    aura_bau3_pipocas: { id: 'aura_bau3_pipocas', name: 'Aura Pipocas', emoji: '🍿', color: '#fde68a', price: 115, exclusive: true, desc: 'NOVO do baú comum: só cai no baú da hora, sem repetir' },
    aura_bau3_ondinhas: { id: 'aura_bau3_ondinhas', name: 'Aura Ondinhas', emoji: '🌊', color: '#38bdf8', price: 120, exclusive: true, desc: 'NOVO do baú comum: só cai no baú da hora, sem repetir' },
    aura_raro_faiscas_azuis: { id: 'aura_raro_faiscas_azuis', name: 'Aura Faíscas Azuis', emoji: '⚡', color: '#38bdf8', price: 190, exclusive: true, desc: 'NOVO exclusivo deste baú, sem repetir presente' },
    aura_raro_petalas_vento: { id: 'aura_raro_petalas_vento', name: 'Aura Pétalas do Vento', emoji: '🌸', color: '#f9a8d4', price: 185, exclusive: true, desc: 'NOVO exclusivo deste baú, sem repetir presente' },
    aura_mistico_runas_girando: { id: 'aura_mistico_runas_girando', name: 'Aura Runas Girando', emoji: '🔮', color: '#a855f7', price: 240, exclusive: true, desc: 'NOVO exclusivo deste baú, sem repetir presente' },
    aura_mistico_nevoa_roxa: { id: 'aura_mistico_nevoa_roxa', name: 'Aura Névoa Roxa', emoji: '🌫️', color: '#8b5cf6', price: 235, exclusive: true, desc: 'NOVO exclusivo deste baú, sem repetir presente' },
    aura_lendario_chamas_reais: { id: 'aura_lendario_chamas_reais', name: 'Aura Chamas Reais', emoji: '🔥', color: '#f97316', price: 330, exclusive: true, desc: 'NOVO exclusivo deste baú, sem repetir presente' },
    aura_lendario_meteoros_ouro: { id: 'aura_lendario_meteoros_ouro', name: 'Aura Meteoros de Ouro', emoji: '☄️', color: '#fbbf24', price: 330, exclusive: true, desc: 'NOVO exclusivo deste baú, sem repetir presente' },
    aura_saco_vagalumes_floresta: { id: 'aura_saco_vagalumes_floresta', name: 'Aura Vagalumes da Floresta', emoji: '✨', color: '#a3e635', price: 170, exclusive: true, desc: 'NOVO exclusivo deste baú, sem repetir presente' },
    aura_saco_folhas_outono: { id: 'aura_saco_folhas_outono', name: 'Aura Folhas de Outono', emoji: '🍂', color: '#f97316', price: 165, exclusive: true, desc: 'NOVO exclusivo deste baú, sem repetir presente' },
    aura_furacao_redemoinho: { id: 'aura_furacao_redemoinho', name: 'Aura Redemoinho', emoji: '🌀', color: '#22d3ee', price: 240, exclusive: true, desc: 'NOVO exclusivo deste baú, sem repetir presente' },
    aura_furacao_raios_circulares: { id: 'aura_furacao_raios_circulares', name: 'Aura Raios Circulares', emoji: '⚡', color: '#facc15', price: 240, exclusive: true, desc: 'NOVO exclusivo deste baú, sem repetir presente' },
    aura_furacao_folhas_voando: { id: 'aura_furacao_folhas_voando', name: 'Aura Folhas Voando', emoji: '🍃', color: '#4ade80', price: 220, exclusive: true, desc: 'NOVO exclusivo deste baú, sem repetir presente' },
    aura_vip2_supernova: { id: 'aura_vip2_supernova', name: 'Aura Supernova', emoji: '💥', color: '#fb923c', price: 460, exclusive: true, desc: 'NOVO exclusivo do Baú VIP, sem repetir' },
    aura_vip2_jardim_celestial: { id: 'aura_vip2_jardim_celestial', name: 'Aura Jardim Celestial', emoji: '🌸', color: '#f9a8d4', price: 450, exclusive: true, desc: 'NOVO exclusivo do Baú VIP, sem repetir' },
    aura_vip2_dragao_energia: { id: 'aura_vip2_dragao_energia', name: 'Aura Dragão de Energia', emoji: '🐉', color: '#22d3ee', price: 470, exclusive: true, desc: 'NOVO exclusivo do Baú VIP, sem repetir' },
  },
};
let toastT;
let stage3d = null, stageElRef = null;
let preview3d = null, previewElRef = null;
let modal3d = null, modalElRef = null;
let zombie3d = null, zombieElRef = null;
let bowling3d = null, bowlingElRef = null;
let cannon3d = null, cannonElRef = null;
let fishing3d = null, fishingElRef = null, cave3d = null, caveElRef = null, soccer3d = null, soccerElRef = null, rato3d = null, ratoElRef = null;
let lastTypingSent = 0, typingStopTimer = null, typingActive = false;

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeColor = (c, fb = '#e2e8f0') => (/^#[0-9a-fA-F]{6}$/.test(c || '') ? c : fb);
const nameStyleAttr = (color, cargo = 0) => {
  if (!color && AUTH_GRAD[cargo]) return authGradStyle(cargo); // gradiente da autoridade (cor personalizada continua mandando)
  const c = safeColor(color, COR[cargo || 0]);
  return color ? `color:${c};text-shadow:0 0 8px ${c}55` : `color:${c}`;
};
const verBadgeHtml = (v, full = false) => v === 'real'
  ? `<span class="ver-badge real" title="Pessoa Real Verificada (UNIVERSO no papel)">${full ? '✅ Real' : '✅'}</span>`
  : v === 'fake'
    ? `<span class="ver-badge fake" title="Perfil marcado como Fake pela moderação">${full ? '🚫 Fake' : '🚫FAKE'}</span>`
    : '';
const toast = (t) => { const e = $('#toast'); e.textContent = t; e.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (e.hidden = true), 3500); };
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch {}
  try {
    const a = document.createElement('textarea'); a.value = t; a.style.position = 'fixed'; a.style.opacity = '0';
    document.body.appendChild(a); a.select(); const ok = document.execCommand('copy'); document.body.removeChild(a);
    return ok;
  } catch { return false; }
}
const setNet = (ok) => ($('#net').hidden = ok);
async function api(body) {
  try {
    const r = await fetch('/api', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: S.key, ...body }) });
    const d = await r.json();
    if (d.reset) { if (d.error) LS.set('uc_login_notice', d.error); LS.del('uc_key'); location.reload(); }
    return d;
  } catch { const ob = $('#offbtn'); if (ob) ob.hidden = false; return { error: 'Sem internet.' }; }
}

async function postJson(url, body) {
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return await r.json();
  } catch { return { error: 'Sem internet.' }; }
}
const resetApi = (body) => postJson('/api/reset', body);
const emailApi = (body) => postJson('/api/email', { key: S.key, ...body });
const codeApi = (body) => postJson('/api/code', { key: S.key, ...body });

async function purgeApkCacheAndReload() {
  try {
    if ('caches' in window) {
      // Apaga o app em cache, mas mantém o three.js (universo-vendor) para o 3D continuar funcionando offline.
      const ks = await caches.keys();
      await Promise.all(ks.filter((k) => k !== 'universo-vendor').map((k) => caches.delete(k)));
    }
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.update().catch(() => {})));
    }
  } catch {}
  location.reload();
}
// ---------- Planetas: favoritos, informações, cenário e decoração ----------
const SCENERY_OPTIONS = [
  ['auto', 'Automático'], ['chat', 'Espaço padrão'], ['aurora', 'Lago das Auroras'], ['novato', 'Cenário Novato'],
  ['caurion', 'Caurion'], ['larfeliz', 'Lar Feliz'], ['universe', 'Universo'], ['solsticio', 'Solstício'],
  ['batepapo', 'Bate-papo'], ['voidx', 'Voidx'], ['raiodesol', 'Raio de Sol'], ['vip', 'Salão VIP'],
];
const TYPE_LABEL = { chat: 'Planeta de chat', bowling: 'Boliche', cannon: 'Canhão', zombie: 'Zumbis', fishing: 'Pesca', cave: 'Caverna do Guardião', soccer: 'Futebol', rato: 'Acertar o Rato', prison: 'Prisão', vip: 'Salão VIP' };
const sceneKeyFor = (name) => LS.get('uc_scene:' + name) || 'auto';
const favList = () => S.me?.favPlanets || [];
const isFav = (name) => favList().includes(name);
function orderedPlanets() { return [...S.planets].sort((a, b) => (isFav(b.n) ? 1 : 0) - (isFav(a.n) ? 1 : 0)); }
function stageToolsHtml() {
  return `<div class="stage-tools"><button class="sec" data-a="planetinfo" data-r="${esc(S.room || '')}">ℹ️ Informações</button><button class="sec" data-a="decoropen">🌿 Decorar</button><button class="sec" data-a="shaketree">🎄 Sacudir árvore</button></div>`;
}
const fmtPrecoUG = (v) => (Number(v ?? 0.5) || 0.5).toFixed(2).replace('.', ',');
function ownerLineHtml(p) {
  if (p.forSale && p.saleByOwner && p.ownerName) return `👑 <b>${esc(p.ownerName)}</b> <span class="muted">· colocou à venda</span>`;
  if (p.forSale && p.ownerName) return `👑 <b>${esc(p.ownerName)}</b> <span class="muted">· conta deletada</span>`;
  if (p.forSale) return '<span class="muted">Conta deletada · planeta sem dono</span>';
  if (!p.ownerName) return '<span class="muted">Sem dono</span>';
  if (p.ownerDeleted) return `👑 <b>${esc(p.ownerName)}</b> <span class="muted">· conta apagada (30 dias para restaurar)</span>`;
  if (p.npcOwner) return `<span class="pown-av">🥔${p.ownerAvatar ? `<img src="${esc(p.ownerAvatar)}" alt="" onerror="this.remove()">` : ''}</span> <b>${esc(p.ownerName)}</b> <span class="muted">· dono fictício</span>`;
  return `👑 <b>${esc(p.ownerName)}</b>`;
}
function planetInfoHtml(name) {
  const p = S.planets.find((x) => x.n === name);
  const head = `<div class="umodal-handle"></div><div class="umodal-head"><span class="umodal-kicker">Informações do planeta</span><button type="button" class="umodal-close" data-a="infoclose" aria-label="Fechar">✕</button></div>`;
  if (!p) return `<div class="umodal" role="dialog" aria-modal="true" aria-label="Informações do planeta">${head}<div class="muted">Planeta não encontrado.</div></div>`;
  const fav = isFav(p.n), cur = sceneKeyFor(p.n);
  const sup = (p.supervisors || []).length ? p.supervisors.map((x) => esc(x)).join(', ') : 'Nenhum';
  const scen = SCENERY_OPTIONS.map(([k, label]) => `<button class="scen${k === cur ? ' on' : ''}" data-a="scenepick" data-k="${k}" data-r="${esc(p.n)}">${label}</button>`).join('');
  const isMine = !!p.ownerName && p.ownerName === S.me?.name && !p.ownerDeleted && !p.npcOwner;
  const saleBoxStyle = 'background:linear-gradient(135deg,rgba(34,197,94,.22),rgba(168,85,247,.22));border:1px solid rgba(34,197,94,.65);border-radius:18px;padding:14px;margin:10px 0';
  const saleBtnStyle = 'background:#22c55e;color:#fff;border:0;border-radius:14px;padding:14px 10px;font-size:17px;font-weight:800;cursor:pointer';
  let saleHtml = '';
  if (p.forSale && isMine && p.saleByOwner) {
    saleHtml = `<div style="${saleBoxStyle}">
      <b style="font-size:18px">🏷️ SEU PLANETA ESTÁ À VENDA</b>
      <div class="muted" style="margin:6px 0 10px">Preço atual: <b>${fmtPrecoUG(p.salePrice)} UniGemas</b>. Quem comprar vira o novo dono e você recebe as UniGemas.</div>
      <label class="muted" for="planetsaleprice">Novo preço em UniGemas (mínimo 0,50)</label>
      <input id="planetsaleprice" type="text" inputmode="decimal" value="${fmtPrecoUG(p.salePrice)}" style="margin:6px 0 10px" aria-label="Preço do planeta em UniGemas">
      <button class="w" data-a="sellplanet" data-r="${esc(p.n)}" style="${saleBtnStyle}">🏷️ Atualizar preço</button>
      <button class="sec w mt" data-a="cancelplanetsale" data-r="${esc(p.n)}">Cancelar venda</button>
    </div>`;
  } else if (p.forSale) {
    saleHtml = `<div style="${saleBoxStyle}">
      <b style="font-size:18px">🏷️ PLANETA À VENDA</b>
      <div class="muted" style="margin:6px 0 10px">${p.saleByOwner ? `O dono <b>${esc(p.ownerName || '')}</b> colocou este planeta à venda por <b>${fmtPrecoUG(p.salePrice)} UniGemas</b>.` : `A conta do dono foi <b>deletada</b> e este planeta está à venda por <b>${fmtPrecoUG(p.salePrice)} UniGemas</b>.`} Compre e vire o novo dono dele!</div>
      <button class="w" data-a="buyplanetforsale" data-r="${esc(p.n)}" style="${saleBtnStyle}">🏷️ Comprar por ${fmtPrecoUG(p.salePrice)} UniGemas</button>
    </div>`;
  } else if (isMine) {
    saleHtml = `<div style="${saleBoxStyle}">
      <b style="font-size:18px">🏷️ VENDER MEU PLANETA</b>
      <div class="muted" style="margin:6px 0 10px">Coloque seu planeta à venda pelo preço que quiser. Quem comprar vira o novo dono e você recebe as UniGemas.</div>
      <label class="muted" for="planetsaleprice">Preço em UniGemas (mínimo 0,50)</label>
      <input id="planetsaleprice" type="text" inputmode="decimal" placeholder="Ex.: 5,00" style="margin:6px 0 10px" aria-label="Preço do planeta em UniGemas">
      <button class="w" data-a="sellplanet" data-r="${esc(p.n)}" style="${saleBtnStyle}">🏷️ Colocar à venda</button>
    </div>`;
  }
  return `<div class="umodal planet-info" role="dialog" aria-modal="true" aria-label="Informações do planeta">${head}
    <h2 class="pinfo-title">${esc(p.n)}</h2>
    ${saleHtml}
    <div class="umodal-kv-list">
      <div class="umodal-kv"><span>Tipo</span><b>${esc(TYPE_LABEL[p.t] || p.t)}</b></div>
      <div class="umodal-kv"><span>Dono</span><b>${ownerLineHtml(p)}</b></div>
      <div class="umodal-kv"><span>Supervisores</span><b>${sup}</b></div>
      <div class="umodal-kv"><span>Online</span><b>${p.count || 0}/${p.cap || 50}</b></div>
    </div>
    <div class="row mt"><button class="${fav ? '' : 'sec'} w" style="flex:1" data-a="planetfav" data-r="${esc(p.n)}">${fav ? '⭐ Remover dos favoritos' : '☆ Adicionar aos favoritos'}</button></div>
    <div class="umodal-stitle mt">Cenário do planeta <span class="muted">(só para você)</span></div>
    <div class="scen-grid">${scen}</div>
    <button class="w mt" data-a="infojoin" data-r="${esc(p.n)}">Entrar no planeta</button>
  </div>`;
}
function openPlanetInfo(name) {
  let ov = $('#planetinfo');
  if (!ov) { ov = document.createElement('div'); ov.id = 'planetinfo'; ov.className = 'umodal-ov'; document.body.append(ov); }
  S.infoRoom = name; ov.innerHTML = planetInfoHtml(name); ov.hidden = false;
}
function refreshPlanetInfo() { const ov = $('#planetinfo'); if (S.infoRoom && ov && !ov.hidden) ov.innerHTML = planetInfoHtml(S.infoRoom); }
function closePlanetInfo() { const ov = $('#planetinfo'); if (ov) { ov.hidden = true; ov.innerHTML = ''; } S.infoRoom = null; }

function decorPanelHtml() {
  const shop = S.decorShop || {}, inv = S.me?.decorInv || {}, myName = S.me?.name;
  const here = S.planets.find((x) => x.n === S.room) || {};
  const isOwnerHere = !!here.ownerName && here.ownerName === myName;
  const isMod = (S.me?.cargo || 0) >= 2;
  const invRows = Object.entries(shop).map(([k, s]) => `<div class="drow"><span>${s.emoji} <b>${esc(s.name)}</b> <span class="muted">· ${inv[k] || 0} no inventário</span></span><button class="sec" data-a="decorstart" data-kind="${k}" ${(inv[k] || 0) > 0 ? '' : 'disabled'}>📍 Colocar</button></div>`).join('');
  const items = S.planet?.decor || [];
  const placed = items.length ? items.map((it) => {
    const s = shop[it.kind] || { emoji: '🧩', name: it.kind };
    const driveBtn = it.kind === 'carro'
      ? (it.driverMine ? `<button class="sec" data-a="decordrive" data-id="${it.id}">⏹ Sair do carro</button>` : it.driver ? `<span class="muted">🚗 em uso</span>` : `<button class="sec" data-a="decordrive" data-id="${it.id}">🚗 Dirigir</button>`)
      : '';
    const canRemove = it.byMine || isOwnerHere || isMod;
    return `<div class="drow"><span>${s.emoji} <b>${esc(s.name)}</b> <span class="muted">· por ${esc(it.byName || '?')}</span></span><span class="row">${driveBtn}${canRemove ? `<button class="sec" data-a="decorremove" data-id="${it.id}">🗑️</button>` : ''}</span></div>`;
  }).join('') : '<div class="muted">Ainda não há itens neste planeta.</div>';
  return `<div class="umodal decor-panel" role="dialog" aria-modal="true" aria-label="Decoração do planeta">
    <div class="umodal-handle"></div>
    <div class="umodal-head"><span class="umodal-kicker">🌿 Decoração · ${esc(S.room || '')}</span><button type="button" class="umodal-close" data-a="decorclose" aria-label="Fechar">✕</button></div>
    <div class="umodal-stitle">Seu inventário</div>${invRows}
    <div class="umodal-stitle mt">No planeta</div>${placed}
    <div class="muted mt">Compre mais itens no Menu → 🌿 Loja de Decoração.</div>
  </div>`;
}
function openDecorPanel() {
  if (!S.room) return toast('Entre em um planeta para decorar.');
  let ov = $('#decorpanel');
  if (!ov) { ov = document.createElement('div'); ov.id = 'decorpanel'; ov.className = 'umodal-ov'; document.body.append(ov); }
  ov.innerHTML = decorPanelHtml(); ov.hidden = false;
}
function refreshDecorPanel() { const ov = $('#decorpanel'); if (ov && !ov.hidden) ov.innerHTML = decorPanelHtml(); }
function closeDecorPanel() { const ov = $('#decorpanel'); if (ov) { ov.hidden = true; ov.innerHTML = ''; } }
function startPlacing(kind) {
  S.decorPlace = kind; closeDecorPanel();
  let bar = $('#placebar');
  if (!bar) { bar = document.createElement('div'); bar.id = 'placebar'; document.body.append(bar); }
  bar.innerHTML = `<span>📍 Toque no chão para colocar <b>${esc((S.decorShop || {})[kind]?.name || kind)}</b></span><button class="sec" data-a="placecancel">Cancelar</button>`;
  bar.hidden = false;
}
function stopPlacing() { S.decorPlace = null; const bar = $('#placebar'); if (bar) bar.hidden = true; }
async function placeDecorAt(x, z) {
  const kind = S.decorPlace; if (!kind) return;
  const r = await api({ type: 'decorplace', kind, x, z });
  if (r.error) return toast(r.error);
  stopPlacing(); toast(`🌿 ${r.name} colocado!`);
}
function menuDecorShopHtml() {
  const shop = S.decorShop || {}, inv = S.me?.decorInv || {};
  return `<b>🌿 Loja de Decoração</b><div class="muted mt">Compre com Cosmos e coloque nos planetas pelo botão 🌿 Decorar.</div><div class="cgrid mt">${Object.entries(shop).map(([k, s]) => `<div class="citem"><b>${s.emoji} ${esc(s.name)}</b><span class="muted">🪙 ${s.price} Cosmos · no inventário: ${inv[k] || 0}</span><button class="w mt" data-a="decorbuy" data-kind="${k}">Comprar — 🪙 ${s.price}</button></div>`).join('')}</div>`;
}
function renderApkBanner() {
  const b = $('#updbanner');
  if (!b) return;
  if (!S.apkUpdate) { b.hidden = true; b.innerHTML = ''; return; }
  b.hidden = false;
  b.innerHTML = `<span>📲 Nova versão ${esc(S.apkUpdate.ver)}${S.apkUpdate.note ? ` · ${esc(S.apkUpdate.note)}` : ''}</span><div class="row"><button data-a="doapkupdate">Atualizar</button><button class="sec" data-a="dismissapk" style="padding:5px 9px;background:rgba(0,0,0,.28);color:#fff;border:0">✕</button></div>`;
}
async function loadGuildList() {
  const r = await api({ type: 'guildlist', q: S.guildSearch });
  if (r.ok) {
    S.guildList = r.guilds || [];
    if (S.tab === 'social' && S.socialTab === 'guild' && !S.me?.guild) {
      const el = $('#guildlistwrap');
      if (el) el.innerHTML = guildListHtml();
    }
  }
}
let userSearchSeq = 0, userSearchTimer = null;
async function runUserSearch(q) {
  const clean = String(q || '').trim();
  S.userSearch = clean;
  const clr = $('#usearchclr');
  if (clr) clr.hidden = !clean;
  const seq = ++userSearchSeq;
  if (!clean) {
    S.userResults = null;
    S.userSearchBusy = false;
    const w = $('#usearchlist');
    if (w) w.innerHTML = userSearchResultsHtml();
    return;
  }
  S.userSearchBusy = true;
  const wBusy = $('#usearchlist');
  if (wBusy) wBusy.innerHTML = userSearchResultsHtml();
  const r = await api({ type: 'usersearch', q: clean });
  if (seq !== userSearchSeq) return;
  S.userSearchBusy = false;
  S.userResults = r.ok ? (r.users || []) : [];
  const w = $('#usearchlist');
  if (w) w.innerHTML = userSearchResultsHtml();
}

// ---------- conexão em tempo real (reconecta sozinha) ----------
function connect() {
  if (S.es) S.es.close();
  const es = (S.es = new EventSource('/events?key=' + encodeURIComponent(S.key)));
  es.addEventListener('hello', async (e) => {
    const d = JSON.parse(e.data); S.me = d.me; S.planets = d.planets; S.tries = 0;
    if (d.discord) S.discord = d.discord;
    if (d.apk) S.apk = d.apk;
    if (d.decorShop) S.decorShop = d.decorShop;
    if (Array.isArray(d.cargos)) CARGOS.splice(0, CARGOS.length, ...d.cargos);
    if (d.catalog) Object.assign(CATALOG, d.catalog);
    if (Array.isArray(d.topics)) S.topics = d.topics;
    if (Array.isArray(d.feed)) S.posts = d.feed;
    if (Array.isArray(d.feedbacks)) S.feedbacks = d.feedbacks;
    if (Array.isArray(d.aiSongs)) {
      S.aiSongs = d.aiSongs;
      for (const sg of d.aiSongs) if (sg?.id) S.songCache[sg.id] = sg;
    }
    setNet(true);
    if (S.room) {
      const r = await api({ type: 'join', room: S.room });
      if (r.ok) { S.planet = r.planet; S.game = r.game; S.members = r.members || []; S.typing = r.typing || []; }
      else {
        if (r.needPass) S.passPrompt = { room: S.room, err: r.error };
        S.room = null; S.tab = 'planets'; S.typing = [];
      }
    }
    render();
    setTimeout(maybeAutoPatch, 1200);
  });
  es.addEventListener('me', (e) => {
    const prevGuild = S.me?.guild?.id || null;
    S.me = JSON.parse(e.data);
    if (!S.me?.guild || S.me.guild.id !== prevGuild) S.confirmDisband = false;
    topbar();
    if (S.tab === 'mail') { markMailSeen(); if ($('#maillist')) mailRefresh(); else render(); }
    else if (S.tab === 'menu' || S.tab === 'loja') { updateMenuParts(); }
    else if (S.tab === 'social') { updateSocialParts(); }
    else if (S.tab === 'room') {
      if (stage3d) stage3d.setMembers(S.members, S.me?.name, S.me?.cargo);
      if (S.modT) { const b = $('#modbox'); if (b) b.innerHTML = modBox(); }
      if (S.showGame && !S.busy) drawGame();
    }
    updateBadges();
  });
  es.addEventListener('planets', (e) => {
    S.planets = JSON.parse(e.data);
    refreshPlanetInfo();
    if (S.tab === 'planets') render();
    else if (S.tab === 'room') { const op = $('#ownerpanelwrap'); if (op && !$('#pjailed')?.innerHTML) op.innerHTML = ownerPlanetHtml(); }
  });
  es.addEventListener('members', (e) => {
    S.members = JSON.parse(e.data);
    if (stage3d && S.tab === 'room') stage3d.setMembers(S.members, S.me?.name, S.me?.cargo);
    const op = $('#ownerpanelwrap');
    if (op && S.tab === 'room' && !$('#pjailed')?.innerHTML) op.innerHTML = ownerPlanetHtml();
  });
  es.addEventListener('decor', (e) => {
    const list = JSON.parse(e.data);
    if (S.planet) S.planet.decor = list;
    if (stage3d && S.tab === 'room') stage3d.setDecor(list);
    refreshDecorPanel();
  });
  es.addEventListener('typing', (e) => {
    const d = JSON.parse(e.data);
    if (!d.room || d.room === S.room) {
      S.typing = Array.isArray(d.users) ? d.users : [];
      renderTyping();
    }
  });
  es.addEventListener('move', (e) => {
    const d = JSON.parse(e.data);
    if (d.room && d.room !== S.room) return;
    const m = S.members.find((x) => x.name === d.name);
    if (m) m.pos = { x: d.x, z: d.z, ry: d.ry };
    if (stage3d && S.tab === 'room') stage3d.setMemberPos(d.name, d.x, d.z, d.ry);
  });
  es.addEventListener('emote', (e) => {
    const d = JSON.parse(e.data);
    if (stage3d && S.tab === 'room' && d?.name) {
      stage3d.triggerEmote(d.name, d.emote, !!d.persistent);
      if (d.name === S.me?.name) {
        S.activeEmote = d.persistent ? d.emote : 'idle';
        syncEmoteBar();
      }
    }
  });
  es.addEventListener('vipfx', (e) => {
    const d = JSON.parse(e.data);
    if (stage3d && S.tab === 'room' && d?.name && stage3d.vipFx) stage3d.vipFx(d.name, d.action, !!d.on);
  });
  es.addEventListener('discord', (e) => { S.discord = JSON.parse(e.data).url; });
  es.addEventListener('topics', (e) => {
    const list = JSON.parse(e.data);
    if (!Array.isArray(list)) return;
    S.topics = list;
    const activeId = document.activeElement?.id || '';
    if (S.tab === 'planets') {
      const tb = $('#topicbanner');
      if (tb) tb.outerHTML = welcomeTopicBannerHtml();
    } else if (S.tab === 'room') {
      const rt = $('#roomtopic');
      if (rt) rt.outerHTML = roomTopicBarHtml();
    } else if (S.tab === 'social' && S.socialTab === 'topics') {
      if (['nttitle', 'ntbody', 'usearch'].includes(activeId) || activeId.startsWith('treply-')) return;
      const sb = $('#socialbody');
      if (sb && S.me) sb.innerHTML = topicsBodyHtml(S.me);
    }
  });
  es.addEventListener('feed', (e) => {
    const list = JSON.parse(e.data);
    if (!Array.isArray(list)) return;
    S.posts = list;
    if (S.tab !== 'social' || S.socialTab !== 'feed') return;
    const activeId = document.activeElement?.id || '';
    if (activeId === 'postcaption' || activeId.startsWith('pcomment-')) return;
    const fl = $('#feedlist');
    if (fl && S.me) fl.innerHTML = feedListHtml(S.me);
  });
  es.addEventListener('feedbacks', (e) => {
    const list = JSON.parse(e.data);
    if (!Array.isArray(list)) return;
    S.feedbacks = list;
    updateBadges();
    if (S.tab === 'feedback') {
      const activeId = document.activeElement?.id || '';
      if (activeId.startsWith('fbreply-') || activeId.startsWith('fbstatus-')) return;
      const sum = $('#fbsummary');
      if (sum) sum.innerHTML = feedbackSummaryHtml();
      const fl = $('#feedbacklist');
      if (fl) fl.innerHTML = feedbackListHtml();
    }
  });
  es.addEventListener('chat', (e) => addChat(JSON.parse(e.data)));
  es.addEventListener('clearchat', (e) => {
    const d = JSON.parse(e.data);
    if (!d?.room || d.room === S.room) {
      S.logs = [];
      const l = $('#log');
      if (l) l.innerHTML = '';
    }
  });
  es.addEventListener('guildchat', (e) => {
    const d = JSON.parse(e.data);
    if (!d?.msg || !S.me?.guild || S.me.guild.id !== d.guildId) return;
    if (!S.me.guild.chat) S.me.guild.chat = [];
    S.me.guild.chat.push(d.msg);
    if (S.me.guild.chat.length > 60) S.me.guild.chat = S.me.guild.chat.slice(-60);
    const gl = $('#glog');
    if (S.tab === 'social' && S.socialTab === 'guild' && gl) {
      if (gl.dataset.empty === '1') { gl.innerHTML = ''; gl.dataset.empty = '0'; }
      gl.insertAdjacentHTML('beforeend', guildChatLine(d.msg));
      gl.scrollTop = gl.scrollHeight;
    } else {
      S.unreadGuild++;
      updateBadges();
    }
  });
  es.addEventListener('unbug', async (e) => {
    const d = JSON.parse(e.data);
    S.busy = false; S.modT = null; S.passPrompt = null;
    clearFishTimers(); S.fishStage = 'idle';
    if (d.room) {
      const r = await api({ type: 'join', room: d.room });
      if (r.ok) {
        S.room = d.room; S.planet = r.planet; S.game = r.game;
        S.members = r.members || []; S.typing = r.typing || [];
      }
    }
    render();
    toast('🛠️ Personagem e jogo desbugados!');
  });
  es.addEventListener('appupdate', (e) => {
    const d = JSON.parse(e.data);
    S.apk = { ver: d.ver, note: d.note, ts: d.ts };
    if (!d.global) {
      toast('📲 Atualizando APK/App…');
      setTimeout(() => purgeApkCacheAndReload(), 350);
      return;
    }
    S.apkUpdate = d;
    renderApkBanner();
    toast(`📲 Atualização ${d.ver} disponível!`);
  });
  es.addEventListener('restarting', (e) => {
    const d = JSON.parse(e.data);
    S.busy = false;
    clearFishTimers();
    S.fishStage = 'idle';
    toast(`🔄 Servidor reiniciado${d.by ? ` por ${d.by}` : ''} — contas e guildas salvas!`);
  });
  es.addEventListener('plugkick', (e) => {
    const d = JSON.parse(e.data);
    toast(`🔌 Plugin Novatos: ${d.cargo || 'Autoridade'} não pode permanecer em ${d.from}. Movido(a) para ${d.to}.`);
  });
  es.addEventListener('staffalert', (e) => {
    const d = JSON.parse(e.data);
    if (d?.msg) toast(d.msg);
  });
  es.addEventListener('moved', async (e) => {
    const { room } = JSON.parse(e.data); const r = await api({ type: 'join', room });
    if (r.ok) {
      clearTimeout(typingStopTimer); typingActive = false; lastTypingSent = 0;
      S.room = room; S.planet = r.planet; S.game = r.game; S.members = r.members || S.members; S.typing = r.typing || []; S.showGame = false; S.unreadRoom = 0; S.tab = 'room'; render();
    }
  });
  es.onerror = async () => {
    setNet(false);
    if (es.readyState !== 2 || S.es !== es) return;
    S.tries++; if (!S.me) render(); // mostra "acordando o servidor"
    await api({ type: 'ping' }); // se a conta não existe mais, api() limpa a chave e recarrega
    setTimeout(() => { if (S.es === es) connect(); }, Math.min(8000, 2000 + S.tries * 1000));
  };
}
addEventListener('offline', () => setNet(false));
addEventListener('online', () => { if (S.key) connect(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.key && (!S.es || S.es.readyState === 2)) connect(); });

// ---------- telas ----------
function topbar() {
  const t = $('#top'); if (!t) return;
  if (!S.key || !S.me) { t.hidden = true; return; }
  t.hidden = false;
  const mState = musicPlayer.state();
  t.style.gap = '4px';
  t.innerHTML = `<span class="logo">UNIVERSO CHAT</span><span class="sp"></span><span class="chip">🪙 ${S.me.coins} CS</span><span class="chip">💎 ${S.me.uc || 0} UG</span><button class="sec" data-a="menucfg" data-v="recarga" title="Recarregar" style="padding:2px 9px;font-size:15px">+</button>`;
}
function disposeStage3D() {
  if (stage3d) { stage3d.dispose(); stage3d = null; stageElRef = null; }
}
function disposePreview3D() {
  if (preview3d) { preview3d.dispose(); preview3d = null; previewElRef = null; }
}
function disposeModal3D() {
  if (modal3d) { modal3d.dispose(); modal3d = null; modalElRef = null; }
}
function disposeZombie3D() {
  if (zombie3d) { zombie3d.dispose(); zombie3d = null; zombieElRef = null; }
}
function disposeBowling3D() {
  if (bowling3d) { bowling3d.dispose(); bowling3d = null; bowlingElRef = null; }
}
function disposeCannon3D() {
  if (cannon3d) { cannon3d.dispose(); cannon3d = null; cannonElRef = null; }
}
function clearFishTimers() {
  clearTimeout(S.fishTimer); S.fishTimer = null;
  clearTimeout(S.fishMissTimer); S.fishMissTimer = null;
}
function disposeSoccer3D() {
  if (soccer3d) { soccer3d.dispose(); soccer3d = null; soccerElRef = null; }
}
function disposeCave3D() {
  if (cave3d) { cave3d.dispose(); cave3d = null; caveElRef = null; }
}
function disposeFishing3D() {
  clearFishTimers();
  S.fishStage = 'idle';
  if (fishing3d) { fishing3d.dispose(); fishing3d = null; fishingElRef = null; }
}
function clearRatTimer() {
  if (S.ratTimer) { clearInterval(S.ratTimer); S.ratTimer = null; }
}
function disposeRat3D() {
  clearRatTimer();
  if (rato3d) { rato3d.dispose(); rato3d = null; ratoElRef = null; }
}
function disposeGames3D() {
  disposeZombie3D(); disposeBowling3D(); disposeCannon3D(); disposeFishing3D(); disposeCave3D(); disposeSoccer3D(); disposeRat3D();
}
let last3DRetry = 0;
function sync3D() {
  const st = $('#stage');
  // Se o módulo 3D falhou ao carregar uma vez (rede), tenta de novo em vez
  // de ficar sem avatar nenhum no planeta até recarregar a página.
  if (!avatarMod && Date.now() - last3DRetry > 4000) {
    last3DRetry = Date.now();
    load3DAll().catch(() => {}).then(() => { if (avatarMod) sync3D(); });
  }
  if (S.key && S.me && S.tab === 'room' && S.room && !S.showGame && st) {
    disposePreview3D();
    if (!stage3d || stageElRef !== st) {
      disposeStage3D();
      stageElRef = st;
      try {
        stage3d = mountStage(st, {
          planetType: S.planet?.t || 'chat',
          planetName: S.planet?.n || S.room || '',
          sceneKey: sceneKeyFor(S.planet?.n || S.room || ''),
          decor: S.planet?.decor || [],
          isPlacing: () => !!S.decorPlace,
          onFloorTap: (x, z) => placeDecorAt(x, z),
          members: S.members,
          myName: S.me.name,
          myCargo: S.me.cargo,
          onSelectMember: (m) => {
            S.showReportPick = false;
            S.modT = { n: m.name, j: !!m.jail, cargo: m.cargo || 0, stars: m.stars || 0, guildTag: m.guildTag || null, bio: m.bio || '', nameColor: m.nameColor || null, verified: m.verified || null };
            const b = $('#modbox'); if (b) b.innerHTML = modBox();
          },
          onMove: (x, z, ry) => {
            if (S.activeEmote !== 'idle') { S.activeEmote = 'idle'; syncEmoteBar(); }
            api({ type: 'move', x, z, ry });
          },
        });
      } catch (err) {
        console.error('stage3d:', err);
        stage3d = null; stageElRef = null;
        const why = window.__3dErr
          ? 'A biblioteca 3D (three.js) não carregou. Abra o app uma vez com internet, ou rode "npm install three" na pasta do servidor.'
          : String((err && err.message) || err || '');
        st.innerHTML = `<div class="muted" style="padding:18px;text-align:center">Visual 3D indisponível no momento.<br><small style="opacity:.75;word-break:break-word">${esc(why)}</small></div>`;
      }
    } else {
      stage3d.setPlanet(S.planet?.t || 'chat', S.planet?.n || S.room || '');
      stage3d.setMembers(S.members, S.me.name, S.me.cargo);
    }
    return;
  }
  disposeStage3D();

  const pv = $('#preview3d');
  if (pv && (!S.key || ((S.tab === 'menu' || S.tab === 'loja') && S.me))) {
    const member = !S.key ? { name: 'Você', g: S.g, char: S.char || (S.g === 'f' ? 'estrela' : 'piloto'), cargo: 0, vip: false } : S.me;
    if (!preview3d || previewElRef !== pv) {
      disposePreview3D();
      previewElRef = pv;
      try {
        preview3d = mountPreview(pv, member);
      } catch (err) {
        console.error('preview3d:', err);
        preview3d = null; previewElRef = null;
        pv.innerHTML = '<div class="muted" style="padding:18px;text-align:center">Prévia 3D indisponível no momento.</div>';
      }
    } else {
      preview3d.update(member);
    }
    return;
  }
  disposePreview3D();
}
function markMailSeen() {
  const maxTs = (S.me?.mail || []).reduce((mx, m) => Math.max(mx, m.ts || 0), S.mailSeen || 0);
  if (maxTs > S.mailSeen) { S.mailSeen = maxTs; LS.set('uc_mail_seen', String(maxTs)); }
}

// 🔔 Notificações só de códigos (voltou em 16/12 a pedido do Gilberto):
// código da Caverna/VIP/presente/conta e aviso importante de verdade.
// Aviso comum do sistema (coleção etc.) continua fora — era o que repetia.
const CODE_MAIL_RE = /código|VIP-|GIFT-|CAVERNA-|Pedido #|foi vendido|Feedback #|pedido de recarga #\d+ foi recusado/i;
function isCodeMail(m) { return !!m && !m.from && !m.to && !m.mine && (m.sys === true || CODE_MAIL_RE.test(m.txt || '')); }
function mailCodeOf(m) {
  if (m?.code) return String(m.code).toUpperCase();
  const t = String(m?.txt || '');
  const mm = t.match(/\b(?:VIP|GIFT|CAVERNA)-[A-Z0-9]+\b/i);
  if (mm) return mm[0].toUpperCase();
  const acc = t.match(/código da conta[^:]*:\s*([A-Za-z0-9-]{4,})/i);
  return acc ? acc[1].toUpperCase() : '';
}
function codeMailItems(mail) {
  const seen = new Set(), out = [];
  for (const m of (Array.isArray(mail) ? mail : [])) {
    if (!isCodeMail(m)) continue;
    const k = mailCodeOf(m) || String(m.txt || '').trim();
    if (seen.has(k)) continue; // mesmo código nunca aparece duas vezes
    seen.add(k); out.push(m);
  }
  return out.sort((p, q) => (p.ts || 0) - (q.ts || 0));
}
function unreadMailCount() {
  if (!S.me?.mail) return 0;
  // Mensagem de pessoa + código novo na 🔔 Notificações contam no selo.
  // Aviso comum do sistema não conta (era o que repetia) e silenciado não avisa.
  const pessoas = S.me.mail.filter((m) => m.from && !m.mine && (m.ts || 0) > S.mailSeen && !mailMutedName(m.from)).length;
  const codigos = codeMailItems(S.me.mail).filter((m) => (m.ts || 0) > S.mailSeen).length;
  return pessoas + codigos;
}
function updateBadges() {
  const setB = (name, count) => {
    const el = $(`#nav [data-b="${name}"]`);
    if (!el) return;
    el.hidden = count <= 0;
    el.textContent = count > 99 ? '99+' : String(count);
  };
  const staffCount = (S.me?.cargo || 0) >= 2 ? ((S.me?.staff?.pendingCount || 0) + (S.me?.staff?.pendingVerifyCount || 0)) : 0;
  const socialCount = (S.me?.friendReqs?.length || 0) + (S.me?.guildInvites?.length || 0) + (S.tab === 'social' && S.socialTab === 'guild' && S.me?.guild ? 0 : S.unreadGuild || 0) + staffCount;
  const newFbCount = (S.me?.cargo || 0) >= 2 ? (S.feedbacks || []).filter((f) => f.status === 'novo').length : 0;
  setB('menu', socialCount + newFbCount);
  setB('mail', S.tab === 'mail' ? 0 : unreadMailCount());
  setB('room', S.tab === 'room' && !S.showGame ? 0 : S.unreadRoom);
}
function renderTyping() {
  const names = (S.typing || []).filter((n) => n && n !== S.me?.name);
  if (stage3d && S.tab === 'room') stage3d.setTyping(names);
  const tb = $('#typingbar');
  if (!tb) return;
  if (!names.length) { tb.innerHTML = ''; return; }
  const txt = names.length === 1
    ? `${esc(names[0])} está digitando`
    : names.length === 2
      ? `${esc(names[0])} e ${esc(names[1])} estão digitando`
      : `${esc(names[0])}, ${esc(names[1])} e +${names.length - 2} estão digitando`;
  tb.innerHTML = `<span class="tdots"><i></i><i></i><i></i></span><span>${txt}</span>`;
}
function setMyTyping(on) {
  if (!S.key || !S.me || !S.room) return;
  clearTimeout(typingStopTimer);
  if (on) {
    typingStopTimer = setTimeout(() => setMyTyping(false), 2500);
    if (!typingActive || Date.now() - lastTypingSent >= 1500) {
      typingActive = true;
      lastTypingSent = Date.now();
      api({ type: 'typing', on: true });
    }
  } else if (typingActive) {
    typingActive = false;
    lastTypingSent = 0;
    api({ type: 'typing', on: false });
  }
}
function render() {
  const m = $('#main');
  try {
    topbar();
    renderApkBanner();
    if (!S.key) {
      $('#nav').hidden = true;
      disposeGames3D();
      m.innerHTML = createHtml();
      sync3D();
      return;
    }
    if (!S.me) {
      $('#nav').hidden = true;
      disposeStage3D(); disposePreview3D(); disposeGames3D();
      const semNet = navigator.onLine === false || S.tries > 4;
      return (m.innerHTML = `<div id="boot"><div style="font-size:54px">${semNet ? '📡' : '🌌'}</div><b>UNIVERSO CHAT</b><span class="muted">${semNet ? 'Sem conexão com o servidor. Verifique a internet.' : S.tries > 1 ? 'Acordando o servidor… pode levar até 1 minuto.' : 'Conectando…'}</span>${S.tries > 1 || navigator.onLine === false ? `<div class="row" style="margin-top:14px;justify-content:center;gap:8px"><button data-a="retryconn">🔄 Tentar de novo</button><button class="sec" data-a="offlinedemo">🧪 Testar offline</button></div>` : ''}</div>`);
    }
    if (S.tab === 'mail') markMailSeen();
    if (S.tab === 'social' && S.socialTab === 'guild' && S.me?.guild) S.unreadGuild = 0;
    if (S.tab === 'room' && !S.showGame) S.unreadRoom = 0;
    if (S.tab !== 'room' || !S.room || S.showGame) disposeStage3D();
    if (S.tab !== 'menu') disposePreview3D();
    if (S.tab !== 'room' || !S.showGame || S.planet?.t !== 'zombie') disposeZombie3D();
    if (S.tab !== 'room' || !S.showGame || S.planet?.t !== 'bowling') disposeBowling3D();
    if (S.tab !== 'room' || !S.showGame || S.planet?.t !== 'cannon') disposeCannon3D();
    if (S.tab !== 'room' || !S.showGame || S.planet?.t !== 'fishing') disposeFishing3D();
    if (S.tab !== 'room' || !S.showGame || S.planet?.t !== 'cave') disposeCave3D();
    if (S.tab !== 'room' || !S.showGame || S.planet?.t !== 'soccer') disposeSoccer3D();
    if (S.tab !== 'room' || !S.showGame || S.planet?.t !== 'rato') disposeRat3D();
    if (S.tab !== 'room' || S.showGame) setMyTyping(false);
    $('#nav').hidden = false;
    if (S.tab === 'ownercode' && (S.me?.cargo || 0) !== 6) S.tab = 'menu';
    const navTab = ['social', 'loja', 'feedback', 'ownercode'].includes(S.tab) ? 'menu' : S.tab;
    document.querySelectorAll('#nav button').forEach((b) => b.classList.toggle('on', b.dataset.t === navTab));
    const v = { planets: planetsHtml, social: socialHtml, mail: mailHtml, menu: menuHtml, loja: lojaHtml, events: eventsHtml, feedback: feedbackHtml, room: roomHtml, ownercode: ownerCodeHtml }[S.tab] || planetsHtml;
    m.innerHTML = v();
    if (S.tab === 'ownercode') refreshTrash();
    sync3D();
    renderTyping();
    updateBadges();
    if (S.tab === 'room') { const l = $('#log'); if (l) l.scrollTop = l.scrollHeight; if (S.showGame) drawGame(); }
    if (S.tab === 'social') {
      const gl = $('#glog'); if (gl) gl.scrollTop = gl.scrollHeight;
      if (S.socialTab === 'guild' && !S.me?.guild && S.guildList === null) loadGuildList();
    }
    if (S.tab === 'mail' && S.mailPrefill) { const mt = $('#mto'); if (mt) mt.value = S.mailPrefill; S.mailPrefill = ''; }
    if (S.tab === 'events') loadTop();
    if (S.tab === 'menu') { const b = $('#pixbox'); if (b) b.innerHTML = pixBox(); loadPix(); }
  } catch (err) { showFatal(err); }
}
function showFatal(err) {
  console.error(err);
  disposeStage3D(); disposePreview3D(); disposeGames3D();
  const m = $('#main'); if (!m) return;
  m.innerHTML = '<div id="boot"><div style="font-size:54px">😵</div><b>Algo deu errado</b><small style="opacity:.7;max-width:300px;word-break:break-word;display:block;margin-top:8px">' + String((err && err.message) || err || '').replace(/[<>&]/g, '').slice(0, 160) + '</small><button data-a="reload" style="margin-top:12px">Recarregar</button></div>';
}
addEventListener('error', (e) => { if (!$('#main')?.firstElementChild) showFatal(e.error || e.message); });
addEventListener('unhandledrejection', (e) => { if (!$('#main')?.firstElementChild) showFatal(e.reason); });

function resetHtml() {
  const rs = S.reset;
  const acc = rs.kind === 'account';
  let body;
  if (rs.stage === 'done') {
    body = `<b>🔑 Código da conta novo</b>
      <div class="muted" style="margin:6px 0 10px">Pronto! Este é o novo código da conta <b>${esc(rs.name)}</b>. Guarde bem: o código antigo não funciona mais.</div>
      <div class="code-box">${esc(rs.newCode)}</div>
      <button data-a="resetcopy" class="w mt">📋 Copiar código novo</button>`;
  } else if (rs.stage === 'code') {
    body = `<b>📨 Digite o código do e-mail</b>
      <div class="muted" style="margin:6px 0 10px">Se a conta tiver e-mail confirmado, enviamos um código de 6 dígitos para ele (veja também o spam). Ele vale 15 minutos.${acc ? ' Ao confirmar, geramos um <b>código da conta novo</b> e o antigo para de funcionar.' : ''}</div>
      <input type="text" id="rcode" inputmode="numeric" maxlength="6" placeholder="000000" autocomplete="one-time-code" style="letter-spacing:8px;text-align:center;font-size:22px">
      <button data-a="resetverify" class="w mt">✅ Confirmar código</button>
      <button data-a="resetrequest" class="sec w mt">📧 Reenviar código</button>`;
  } else if (rs.stage === 'newpass') {
    body = `<b>🔐 Redefinir senha</b>
      <div class="muted" style="margin:6px 0 10px">Código confirmado! Escolha a nova senha da conta <b>${esc(rs.name)}</b>.</div>
      <input type="password" id="rpass" maxlength="64" placeholder="Nova senha (mín. 4 caracteres)" autocomplete="new-password" style="margin-bottom:8px">
      <input type="password" id="rpass2" maxlength="64" placeholder="Repita a nova senha" autocomplete="new-password">
      <button data-a="resetset" class="w mt">💾 Salvar nova senha</button>`;
  } else {
    body = `<b>${acc ? '🔑 Esqueci meu código' : '🔓 Esqueci minha senha'}</b>
      <div class="muted" style="margin:6px 0 10px">Digite o nome da sua conta ou o e-mail cadastrado. Se a conta tiver um e-mail confirmado (Menu → Configuração → E-mail de recuperação), enviamos um código de 6 dígitos para ele${acc ? ' e você recebe um <b>código da conta novo</b> (o antigo para de funcionar)' : ''}.</div>
      <input type="text" id="rname" maxlength="120" value="${esc(rs.name)}" placeholder="Nome da conta ou e-mail" autocomplete="username">
      <button data-a="resetrequest" class="w mt" ${rs.busy ? 'disabled' : ''}>${rs.busy ? '⏳ Enviando…' : '📧 Enviar código por e-mail'}</button>`;
  }
  return `<div style="text-align:center;margin:16px 0 12px"><h2 style="margin:2px 0;font-size:24px;letter-spacing:2px">🌌 UNIVERSO CHAT</h2><div class="muted">Recuperar acesso à conta</div></div>
  <div class="card">${body}</div>
  <button data-a="authmode" data-m="login" class="sec w">← Voltar ao login</button>`;
}
function createHtml() {
  if (S.authMode === 'reset') return resetHtml();
  const isLogin = S.authMode === 'login';
  const loginNotice = LS.get('uc_login_notice');
  return `<div style="text-align:center;margin:16px 0 12px"><h2 style="margin:2px 0;font-size:24px;letter-spacing:2px">🌌 UNIVERSO CHAT</h2><div class="muted">${isLogin ? 'Entre na sua conta salva' : 'Crie seu avatar 3D e entre no universo'}</div></div>
  ${loginNotice ? `<div class="card" style="border:2px solid #facc15;margin-bottom:10px"><b>${esc(loginNotice)}</b></div>` : ''}
  <div id="preview3d" class="preview3d"></div>
  <button id="offbtn" data-a="offlinedemo" class="sec w" style="margin-bottom:10px" ${navigator.onLine === false ? '' : 'hidden'}>🧪 Sem internet? Testar offline</button>
  <div class="grid" style="margin-bottom:10px"><button data-a="authmode" data-m="create" class="${!isLogin ? '' : 'sec'}">🆕 Criar conta</button><button data-a="authmode" data-m="login" class="${isLogin ? '' : 'sec'}">🔑 Já tenho conta</button></div>
  ${isLogin
    ? `<div class="card"><b>🔑 Entrar com o código da conta</b>
        <div class="muted" style="margin:4px 0 10px">Digite o código que apareceu quando você criou a conta. Sem senha. Ele também fica no Menu → Configuração.</div>
        <input type="text" id="lcode" maxlength="12" placeholder="XXXX-XXXX" autocomplete="off" autocapitalize="characters" spellcheck="false" style="text-transform:uppercase;letter-spacing:3px;text-align:center;font-size:20px;font-weight:700">
        <button data-a="login" class="w mt">🔑 Entrar na conta</button>
        <button data-a="authmode" data-m="resetcode" class="sec w mt">📧 Esqueci meu código</button>
        <details class="mt"><summary class="muted" style="cursor:pointer">Conta antiga com senha</summary>
          <input type="text" id="lname" maxlength="16" placeholder="Nome de usuário" autocomplete="username" style="margin:10px 0 8px">
          <input type="password" id="lpw" maxlength="64" placeholder="Sua senha" autocomplete="current-password" style="margin-bottom:10px">
          <button data-a="login" class="sec w">Entrar com nome e senha</button>
          <button data-a="authmode" data-m="reset" class="sec w mt">🔓 Esqueci minha senha</button></details></div>`
    : `<div class="card"><div class="muted">Passo ${S.step} de 2</div>
        ${S.step === 1 ? (() => {
          const starters = Object.values(CATALOG.chars).filter((c) => c.price === 0 && c.g === S.g);
          const curChar = starters.some((c) => c.id === S.char) ? S.char : starters[0]?.id;
          return `<div class="grid mt"><button data-a="gender" data-g="m" class="sec ${S.g === 'm' ? 'sel' : ''}">👦 Masculino</button><button data-a="gender" data-g="f" class="sec ${S.g === 'f' ? 'sel' : ''}">👧 Feminino</button></div>
          <div class="muted mt" style="font-size:12px">Escolha seu personagem inicial (${S.g === 'f' ? 'Feminino' : 'Masculino'}):</div>
          <div class="grid mt">${starters.map((c) => `<button data-a="pickchar" data-c="${c.id}" class="sec ${curChar === c.id ? 'sel' : ''}">${c.g === 'f' ? '👧' : '👦'} ${esc(c.name)}</button>`).join('')}</div>
          <div class="muted mt" style="text-align:center">Desbloqueie mais 10 personagens Masculinos e Femininos na Loja!</div><button data-a="next" class="w mt">Continuar</button>`;
        })()
          : `<p class="mt" style="margin-bottom:8px">Nome de usuário</p><input type="text" id="nm" maxlength="16" placeholder="3 a 16 letras ou números" autocomplete="username"><div class="muted mt">Sem senha: você vai receber um <b>código da conta</b>. Guarde ele para entrar de novo se apagar os dados do app.</div><button data-a="create" class="w mt">Criar conta e entrar</button>`}</div>`}`;
}
const discordCard = () => `<a class="discord" href="${esc(S.discord)}" target="_blank" rel="noopener noreferrer"><i>💬</i><div><b>Entre no nosso Discord</b><span>Toque para entrar na comunidade</span></div></a>`;
const divulgarCard = () => `<div class="card"><b>📣 Divulgação</b><div class="muted" style="margin:4px 0 10px">Convide seus amigos para o nosso Discord!</div>
  <div class="grid3"><a class="dbtn" href="${esc(S.discord)}" target="_blank" rel="noopener noreferrer"><i>💬</i>Entrar</a><button class="dbtn" data-a="dcopy"><i>📋</i>Copiar link</button><button class="dbtn" data-a="dshare"><i>📤</i>Compartilhar</button></div></div>`;
function primaryTopic() {
  return (S.topics || []).find((t) => t.pinned) || (S.topics || [])[0] || {
    id: 1,
    title: 'Olá! Sejam bem-vindos ao Universo Chat 3D!',
    body: 'Olá, sejam bem-vindos ao Universo Chat 3D! Se divirtam e respeitem os players.',
    authorName: 'Universo Chat 3D',
    authorCargo: 6,
    pinned: true,
    likesCount: 0,
    liked: false,
    replies: [],
  };
}
function welcomeTopicBannerHtml() {
  const tp = primaryTopic();
  const rCount = (tp.replies || []).length;
  return `<div id="topicbanner" class="topic-banner">
    <div class="row between">
      <b>📌 ${esc(tp.title)}</b>
      <span class="st-pill pin">Boas-vindas</span>
    </div>
    <div class="topic-banner-body">${esc(tp.body)}</div>
    <div class="row mt">
      <button class="${tp.liked ? '' : 'sec'}" data-a="topiclike" data-id="${tp.id}">${tp.liked ? '❤️' : '🤍'} Curtir (${tp.likesCount || 0})</button>
      <button class="sec" data-a="opentopics" data-id="${tp.id}">💬 Tópicos & Comentários (${rCount})</button>
    </div>
  </div>`;
}
function roomTopicBarHtml() {
  if (S.hideRoomTopic || S.showGame) return '';
  if (!(S.topics || []).length) return '';
  const tp = primaryTopic();
  return `<div id="roomtopic" class="room-topic">
    <div class="room-topic-txt">📌 <b>${esc(tp.title)}</b> — ${esc(tp.body)}</div>
  </div>`;
}
function planetsHtml() {
  const passBox = S.passPrompt ? `<div class="card"><b>🔐 Planeta protegido: ${esc(S.passPrompt.room)}</b>
    <div class="muted" style="margin:4px 0 8px">${esc(S.passPrompt.err || 'Digite a senha de entrada do planeta.')}</div>
    <div class="row"><input type="password" id="ppass" maxlength="24" placeholder="Senha do planeta" autocomplete="off" style="flex:1"><button data-a="joinpass">🔓 Entrar</button><button class="sec" data-a="cancelpass">Cancelar</button></div></div>` : '';
  return `<h2>Escolha um planeta</h2><button type="button" class="card" data-a="gocalendario" style="width:100%;text-align:left;background:linear-gradient(135deg,#14532d,#7f1d1d);border:2px solid #facc15;color:#fff;cursor:pointer"><b style="font-size:18px">🎄 Calendário de Natal — presente todo dia!</b><div style="opacity:.92;margin-top:4px">De 14 a 25 de dezembro: toque aqui para abrir e resgatar o presente do dia 🎁</div></button>${welcomeTopicBannerHtml()}${discordCard()}${passBox}<div class="grid">${orderedPlanets().map((p) => `<button class="planet t-${p.t}${p.locked ? ' locked' : ''}" data-a="join" data-r="${esc(p.n)}">${p.locked ? '<span class="plock" title="Protegido por senha">🔐</span>' : ''}<span class="pi">${p.icon || ICON[p.t] || '🪐'}</span><b>${esc(p.n)}</b><span class="pinfo-btn" data-a="planetinfo" data-r="${esc(p.n)}" title="Informações">ℹ️</span><span class="pinfo-btn" data-a="planetfav" data-r="${esc(p.n)}" title="Favoritar">${isFav(p.n) ? '⭐' : '☆'}</span>${p.forSale ? `<span class="muted">🏷️ À venda · ${fmtPrecoUG(p.salePrice)} UG</span>` : ''}${p.ownerName === S.me?.name && !p.ownerDeleted ? '<span class="muted">👑 Meu planeta</span>' : ''}${p.npcOwner ? `<span class="pown"><span class="pown-av">🥔${p.ownerAvatar ? `<img src="${esc(p.ownerAvatar)}" alt="" onerror="this.remove()">` : ''}</span><span class="muted">Dono: ${esc(p.ownerName)}</span></span>` : ''}<span class="on"><span class="dot ${p.count ? '' : 'z'}"></span>${p.count}/${p.cap || 50} online</span></button>`).join('')}</div>${(S.me?.cargo || 0) === 6 ? `<div class="card mt"><div class="row between"><div><b>📦 Baixar o jogo (.zip)</b><div class="muted">Área exclusiva do Dono</div></div><button data-a="dlzip">⬇️ .zip</button></div></div>` : ''}`;
}
// Tempo da prisão/expulsão: o servidor aceita minutos (até 30 dias).
const DUR_OPTS = [[5, '5 minutos'], [15, '15 minutos'], [30, '30 minutos'], [60, '1 hora'], [360, '6 horas'], [1440, '1 dia'], [4320, '3 dias'], [10080, '7 dias'], [43200, '30 dias']];
function durSelect() {
  return `<select id="mdur" style="flex:1;min-width:130px" aria-label="Tempo">${DUR_OPTS.map(([v, l]) => `<option value="${v}"${v === 30 ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
}
function modBox() {
  if (!S.modT) return '';
  const t = S.modT;
  const isSelf = t.n.toLowerCase() === (S.me?.name || '').toLowerCase();
  const isFriend = (S.me?.friends || []).some((f) => f.name.toLowerCase() === t.n.toLowerCase());
  const g = S.me?.guild;
  const myRole = (g?.members || []).find((m) => m.name === S.me?.name)?.role || '';
  const inGuild = !!g && (g.members || []).some((m) => m.name.toLowerCase() === t.n.toLowerCase());
  const canInvGuild = !!myRole && !inGuild && !isSelf;
  const canModAct = (S.me?.cargo || 0) >= 2 && (t.cargo || 0) < (S.me?.cargo || 0);
  const here = S.planets.find((x) => x.n === S.room) || {};
  const sups = here.supervisors || [];
  const isPlanetOwner = !!here.ownerName && here.ownerName === S.me?.name;
  const isPlanetSup = !isPlanetOwner && sups.includes(S.me?.name);
  const canPlanetJail = (isPlanetOwner || isPlanetSup) && !canModAct && !isSelf && !t.j && (t.cargo || 0) < 2 && t.n !== here.ownerName && (isPlanetOwner || !sups.includes(t.n));
  const canNovatoKick = (S.me?.cargo || 0) >= 2 && /^novato\b/i.test(S.room || '') && (t.cargo || 0) >= 1 && ((t.cargo || 0) < (S.me?.cargo || 0) || (S.me?.cargo || 0) === 6);
  const verPill = t.verified === 'real'
    ? '<span class="ver-badge real">✅ Pessoa Real (UNIVERSO)</span>'
    : t.verified === 'fake'
      ? '<span class="ver-badge fake">🚫 Conta Fake</span>'
      : '<span class="ver-badge none">⏳ Não verificado</span>';
  return `<div class="card">
    <div class="row between"><div><b>${canModAct ? '✋' : '👤'} ${t.guildTag ? `<span class="gtag">[${esc(t.guildTag)}]</span>` : ''}<button type="button" class="name-btn" data-a="viewuser" data-n="${esc(t.n)}" style="${nameStyleAttr(t.nameColor, t.cargo)}">${esc(t.n)}</button> <span class="muted">(${CARGOS[t.cargo || 0] || 'Viajante'})</span></b>${verPill}</div><button class="sec" data-a="modx" style="padding:4px 10px">✕</button></div>
    ${t.bio ? `<div class="bio-box">📝 ${esc(t.bio)}</div>` : ''}
    <div class="row mt">
      <button data-a="viewuser" data-n="${esc(t.n)}">🪪 Ver Perfil</button>
      ${!isSelf ? (isFriend ? '<span class="muted">🤝 Já é amigo</span>' : `<button class="sec" data-a="friendaddpick" data-n="${esc(t.n)}">👥 + Amigo</button>`) : ''}
      ${canInvGuild ? `<button class="sec" data-a="guildinvpick" data-n="${esc(t.n)}">🛡️ Convidar Guilda</button>` : ''}
      ${!isSelf ? `<button class="sec" data-a="mailpick" data-n="${esc(t.n)}">✉️ Correio</button>` : ''}
      ${!isSelf ? `<button class="sec" data-a="togglereportpick">🚨 Denunciar</button>` : ''}
    </div>
    ${S.showReportPick && !isSelf ? `<div class="row mt"><input type="text" id="repreason" maxlength="180" placeholder="Motivo da denúncia" autocomplete="off" style="flex:1;min-width:130px"><button data-a="sendreportpick">Enviar</button></div>` : ''}
    ${canModAct ? `<div class="row mt">${t.j ? '<button data-a="modgo" data-k="soltar">🔓 Soltar</button>' : durSelect() + '<input type="text" id="mreason" maxlength="60" placeholder="Motivo (opcional)" style="flex:1;min-width:120px"><button data-a="modgo" data-k="prender">🔒 Prender</button><button class="sec" data-a="modgo" data-k="expulsar">🚪 Expulsar</button>'}</div>` : ''}
    ${canPlanetJail ? `<div class="row mt">${durSelect()}</div><div class="action-list mt"><button type="button" class="action-row danger" data-a="planetjail" data-n="${esc(t.n)}"><span class="action-ico">#</span><span>Colocar na prisão</span></button></div>` : ''}
    ${canNovatoKick ? `<div class="row mt"><button class="danger" data-a="novatokickpick" data-n="${esc(t.n)}">🔌 Expulsar do Novato (tem autoridade)</button></div>` : ''}
  </div>`;
}
const ROOM_ACTIONS = [
  { id: 'wave', icon: '👋', label: 'Acenar', persistent: false, quick: true },
  { id: 'clap', icon: '👏', label: 'Aplaudir', persistent: false, quick: true },
  { id: 'dance', icon: '💃', label: 'Dançar', persistent: true, quick: true },
  { id: 'sit', icon: '🪑', label: 'Sentar', persistent: true, quick: true },
  { id: 'float', icon: '🧘', label: 'Meditar', persistent: true, quick: true },
  { id: 'sleep', icon: '😴', label: 'Deitar', persistent: true, quick: false },
  { id: 'cheer', icon: '🎉', label: 'Comemorar', persistent: false, quick: false },
  { id: 'bow', icon: '🙇', label: 'Reverência', persistent: false, quick: false },
  { id: 'laugh', icon: '😂', label: 'Rir', persistent: false, quick: false },
  { id: 'spin', icon: '🌀', label: 'Girar', persistent: false, quick: false },
];
const CHAT_EMOJIS = ['😀', '😂', '😍', '😘', '😜', '🤪', '😎', '🥰', '😭', '😡', '😴', '🤔', '😱', '😈', '👻', '👽', '🤖', '💀', '👀', '🙏', '👏', '👍', '👎', '🙌', '💪', '🤝', '💋', '❤️', '💔', '🔥', '⭐', '🌟', '🎉', '🥳', '🦄', '🌈', '☀️', '🌙', '⚡', '💎', '🍕', '🎮', '⚽'];
function roomActionsHtml() {
  const cur = S.activeEmote || 'idle';
  const quickBtns = ROOM_ACTIONS.filter((a) => a.quick).map((a) => `<button type="button" class="sec ${cur === a.id ? 'on' : ''}" data-a="emote" data-e="${a.id}">${a.icon} ${a.label}</button>`).join('');
  const stopBtn = cur !== 'idle' ? `<button type="button" class="danger" data-a="emote" data-e="idle">🛑 Parar</button>` : '';
  const tray = S.showActions ? `<div class="actions-tray">${ROOM_ACTIONS.map((a) => `<button type="button" class="sec ${cur === a.id ? 'on' : ''}" data-a="emote" data-e="${a.id}">${a.icon} ${a.label}</button>`).join('')}${stopBtn}</div>` : '';
  return `<div id="emotebar" class="emote-wrap">
    <div class="emote-bar">${quickBtns}<button type="button" class="sec ${S.showActions ? 'on' : ''}" data-a="toggleactions">🎭 ${S.showActions ? 'Menos' : 'Ações'}</button>${stopBtn}</div>
    ${tray}
  </div>`;
}
function syncEmoteBar() {
  const el = $('#emotebar');
  if (el) el.outerHTML = roomActionsHtml();
}

/* ---------- menu ⋮ da sala: reúne todas as opções (ações, desbugar, jogo, tópicos, minijogo) ---------- */
function roomMenuHtml() {
  const mState = musicPlayer.state();
  const t = S.planet?.t, game = t === 'bowling' || t === 'cannon' || t === 'zombie' || t === 'fishing' || t === 'cave' || t === 'soccer' || t === 'rato';
  const cur = S.activeEmote || 'idle', tp = primaryTopic();
  const emotes = ROOM_ACTIONS.map((a) => `<button type="button" class="sec ${cur === a.id ? 'on' : ''}" data-a="rm" data-go="emote" data-e="${a.id}"><span style="font-size:22px">${a.icon}</span>${a.label}</button>`).join('');
  const stop = cur !== 'idle' ? `<button type="button" class="danger w mt" data-a="rm" data-go="emote" data-e="idle">🛑 Parar ação</button>` : '';
  return `<div class="umodal" role="dialog" aria-modal="true" aria-label="Opções da sala">
    <div class="umodal-handle"></div>
    <div class="umodal-head"><span class="umodal-kicker">Opções · ${esc(S.room || '')}</span><button type="button" class="umodal-close" data-a="rmclose" aria-label="Fechar">✕</button></div>
    ${game ? `<div class="rm-sec" style="margin-top:0">Minijogo</div>
    <div class="rm-list">
      <button type="button" data-a="rm" data-go="togglegame" style="font-size:16px;font-weight:700">${S.showGame ? '💬 Voltar ao chat' : '🎮 Jogar'}</button>
    </div>` : ''}
    <div class="rm-sec">Música e som</div>
    <div class="rm-list">
      <button type="button" class="sec" data-a="togglemusic">${mState.playing ? '⏸️ Pausar música' : '🎵 Música do jogo'}</button>
      <button type="button" class="sec" data-a="toggleaudio">${spatialAudio.isMuted() ? '🔇 Ativar efeitos sonoros' : '🔊 Desativar efeitos sonoros'}</button>
    </div>
    <div class="rm-sec">Sala</div>
    <div class="rm-list">
      ${S.me?.prison ? '<button type="button" class="sec" data-a="rm" data-go="escape">🏃 Fugir</button>' : ''}
      <button type="button" class="sec" data-a="rm" data-go="opentopics" data-id="${tp.id}">💬 Tópicos & Comentários</button>
      <button type="button" class="sec" data-a="rm" data-go="toggleroomtopic">${S.hideRoomTopic ? '📌 Mostrar aviso da sala' : '📌 Ocultar aviso da sala'}</button>
      <button type="button" class="sec" data-a="rm" data-go="unbug">🛠️ Desbugar personagem e jogo</button>
    </div>
  </div>`;
}
function openRoomMenu() {
  let html;
  try { html = roomMenuHtml(); } catch (err) { console.error('Menu da sala:', err); toast('Não foi possível abrir o menu. Tente de novo.'); return; }
  let ov = $('#rmenu');
  if (!ov) { ov = document.createElement('div'); ov.id = 'rmenu'; ov.className = 'umodal-ov'; document.body.append(ov); }
  ov.innerHTML = html; ov.hidden = false;
}
function actionsMenuHtml() {
  const cur = S.activeEmote || 'idle';
  const emotes = ROOM_ACTIONS.map((a) => `<button type="button" class="sec ${cur === a.id ? 'on' : ''}" data-a="rm" data-go="emote" data-e="${a.id}"><span style="font-size:22px">${a.icon}</span>${a.label}</button>`).join('');
  const stop = cur !== 'idle' ? `<button type="button" class="danger w mt" data-a="rm" data-go="emote" data-e="idle">🛑 Parar ação</button>` : '';
  const others = (S.members || []).filter((m) => m.name !== S.me?.name && (m.cargo || 0) < 1);
  const jail = `<div class="umodal-stitle mt">🔒 Prender</div>` + (others.length
    ? `<div class="rm-grid">${others.map((m) => `<button type="button" class="danger" data-a="jailplayer" data-n="${esc(m.name)}">🔒 ${esc(m.name)}</button>`).join('')}</div>`
    : `<div class="muted">Ninguém para prender nesta sala.</div>`);
  return `<div class="umodal" role="dialog" aria-modal="true" aria-label="Ações do personagem">
    <div class="umodal-head"><span class="umodal-kicker">Ações do personagem</span><button type="button" class="umodal-close" data-a="rmclose" aria-label="Fechar">✕</button></div>
    <div class="rm-grid">${emotes}</div>${stop}${jail}
  </div>`;
}
function openActionsMenu() {
  let html;
  try { html = actionsMenuHtml(); } catch (err) { console.error('Ações:', err); toast('Não foi possível abrir as ações.'); return; }
  let ov = $('#rmenu');
  if (!ov) { ov = document.createElement('div'); ov.id = 'rmenu'; ov.className = 'umodal-ov'; document.body.append(ov); }
  ov.innerHTML = html; ov.hidden = false;
}
function closeRoomMenu() { const ov = $('#rmenu'); if (ov) { ov.hidden = true; ov.innerHTML = ''; } }
function ownerPlanetHtml() {
  return ''; // Painel do dono do planeta removido a pedido do Dono.
  const p = S.planets.find((x) => x.n === S.room);
  const myName = S.me?.name;
  const isOwner = !!p && p.ownerName === myName;
  const isSup = !!p && (p.supervisors || []).includes(myName);
  if (!isOwner && !isSup) return '';
  const rows = (S.members || []).filter((m) => m.name !== myName && m.name !== p.ownerName).map((m) => {
    const staff = (m.cargo || 0) >= 2;
    const btns = [];
    if (isOwner) {
      btns.push(`<button class="sec" data-a="planetplayer" data-n="${esc(m.name)}" data-k="star">⭐ +1</button><button class="sec" data-a="planetplayer" data-n="${esc(m.name)}" data-k="unstar">−⭐</button>`);
      btns.push(m.sup ? `<button class="sec" data-a="planetplayer" data-n="${esc(m.name)}" data-k="unsup">🌟 Tirar supervisor</button>` : `<button class="sec" data-a="planetplayer" data-n="${esc(m.name)}" data-k="sup">🌟 Supervisor</button>`);
    }
    if (!staff && !(m.sup && !isOwner)) btns.push(`<button class="danger" data-a="planetplayer" data-n="${esc(m.name)}" data-k="kick">🚪 Expulsar</button><button class="danger" data-a="planetplayer" data-n="${esc(m.name)}" data-k="jail">🔒 Prender</button>`);
    return `<div class="sitem"><div><b>${m.sup ? '🌟 ' : ''}${esc(m.name)}</b><div class="muted">⭐ ${m.stars || 0} estrelas${m.sup ? ' · Supervisor' : ''}</div></div><div class="row" style="flex-wrap:wrap">${btns.join('')}</div></div>`;
  }).join('');
  return `<div class="card owner-planet-panel"><b>${isOwner ? '👑 Painel do dono do planeta' : '🌟 Painel do supervisor'}</b><div class="muted mt">${isOwner ? 'Nomeie supervisores (estrela sobre a cabeça), expulse e prenda jogadores deste planeta.' : 'Você pode expulsar e prender jogadores deste planeta.'}</div><div class="row mt">${durSelect()}</div>${rows || '<div class="muted mt">Nenhum outro jogador neste planeta.</div>'}<div class="row mt"><button class="sec" data-a="planetjailed">🔓 Presos por este planeta</button></div><div id="pjailed"></div></div>`;
}
function roomHtml() {
  if (!S.room) return `<h2>Chat</h2><div class="card muted">Entre em um planeta na aba Principal.</div>`;
  const t = S.planet?.t, game = t === 'bowling' || t === 'cannon' || t === 'zombie' || t === 'fishing' || t === 'cave' || t === 'soccer' || t === 'rato';
  return `<div class="row between"><h2>${ICON[t] || '🪐'} ${esc(S.room)}</h2>${game ? `<button type="button" class="sec" data-a="togglegame">${S.showGame ? '💬 Voltar ao chat' : '🎮 Jogar'}</button>` : ''}</div>
  ${(S.me?.ghostUntil || 0) > Date.now() ? `<div class="muted" style="margin-bottom:6px">🕶️ Você está invisível até ${new Date(S.me.ghostUntil).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</div>` : ''}
  ${S.showGame ? `<div id="game" class="card"></div>` : `${roomTopicBarHtml()}${stageToolsHtml()}<div class="stage ${t}" id="stage"></div><div id="modbox">${modBox()}</div><div id="log">${S.logs.map(chatLine).join('')}</div><div id="typingbar" class="typingbar"></div><div id="mentionsug" class="mention-sug" hidden></div><div id="emojipanel" style="display:none;flex-wrap:wrap;gap:2px;padding:6px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);border-radius:12px;margin-bottom:6px;max-height:132px;overflow-y:auto">${CHAT_EMOJIS.map((e) => `<button type="button" data-a="emoji" data-e="${e}" style="font-size:22px;line-height:1.2;padding:4px 6px;background:transparent;border:none;cursor:pointer">${e}</button>`).join('')}</div><div class="row"><input type="text" id="msg" maxlength="200" placeholder="Mensagem, /ajuda, /sentar ou /dono" style="flex:1"><button type="button" class="sec" data-a="emojipanel" aria-label="Emojis" title="Emojis">😀</button><button data-a="send">Enviar</button><button type="button" class="sec" data-a="actions" aria-label="Ações" title="Ações do personagem">🕺</button><button type="button" class="sec kebab" data-a="roommenu" aria-label="Opções" title="Opções">⋮</button></div>`}`;
}
const mentionHtml = (t) => esc(t).replace(/@([\p{L}\p{N}_.-]{2,16})/gu, '<span class="mention">@$1</span>');
const chatLine = (c) => {
  if (c.sys) return `<div class="sys">${esc(c.text).replace(/https:\/\/(?:discord\.gg|discord\.com\/invite)\/[A-Za-z0-9-]+/gi, (u) => `<a href="${u}" target="_blank" rel="noopener noreferrer">${u}</a>`)}</div>`;
  const musicBtn = c.music?.id ? ` <button type="button" class="sec" style="padding:2px 8px;font-size:11.5px;border-radius:8px;vertical-align:middle" data-a="playsong" data-sid="${esc(c.music.id)}">▶️ Ouvir</button>` : '';
  return `<div>${c.from.guildTag ? `<span class="gtag">[${esc(c.from.guildTag)}]</span>` : ''}<button type="button" class="name-btn" data-a="viewuser" data-n="${esc(c.from.name)}" style="${nameStyleAttr(c.from.nameColor, c.from.cargo)}">${c.from.vip ? '👑' : ''}${esc(c.from.name)}</button>${verBadgeHtml(c.from.verified)}: ${mentionHtml(c.text)}${musicBtn}</div>`;
};
function addChat(c) {
  if (c?.music?.id) S.songCache[c.music.id] = c.music;
  S.logs.push(c); if (S.logs.length > 80) S.logs.shift();
  if (!c.sys && c.from?.name && stage3d) stage3d.triggerChat(c.from.name, c.text);
  if (S.tab !== 'room' || S.showGame) { S.unreadRoom++; updateBadges(); }
  const l = $('#log'); if (!l) return; l.insertAdjacentHTML('beforeend', chatLine(c)); while (l.children.length > 80) l.firstElementChild.remove(); l.scrollTop = l.scrollHeight;
}
const guildChatLine = (m) => m.sys ? `<div class="sys">${esc(m.text)}</div>` : `<div><button type="button" class="name-btn" data-a="viewuser" data-n="${esc(m.from || '')}" style="${nameStyleAttr(m.nameColor, m.cargo)}">${m.role === 'leader' ? '👑 ' : m.role === 'officer' ? '⚔️ ' : ''}${esc(m.from || '')}</button>${verBadgeHtml(m.verified)}: ${esc(m.text)}</div>`;
function guildListHtml() {
  if (S.guildList === null) return '<div class="muted mt">Carregando guildas…</div>';
  if (!S.guildList.length) return '<div class="muted mt">Nenhuma guilda encontrada. Crie a primeira acima!</div>';
  return S.guildList.map((g) => `<div class="sitem">
    <div style="min-width:0"><b><span class="gtag">[${esc(g.tag)}]</span> ${esc(g.name)}</b><div class="muted">${g.desc ? esc(g.desc) + ' · ' : ''}${g.membersCount} membro(s) · 🟢 ${g.onlineCount} online</div></div>
    ${g.open ? `<button data-a="guildjoin" data-id="${esc(g.id)}">Entrar</button>` : '<span class="muted">🔒 Convite</span>'}
  </div>`).join('');
}
function friendsBodyHtml(u) {
  const reqs = u.friendReqs || [];
  const friends = u.friends || [];
  const reqHtml = reqs.length ? `<div class="card"><b>📨 Pedidos recebidos (${reqs.length})</b>${reqs.map((r) => `<div class="sitem">
    <div>${r.guildTag ? `<span class="gtag">[${esc(r.guildTag)}]</span>` : ''}<button type="button" class="name-btn" data-a="viewuser" data-n="${esc(r.name)}" style="${nameStyleAttr(r.nameColor, r.cargo)}">${r.vip ? '👑' : ''}${esc(r.name)}</button>${verBadgeHtml(r.verified)}</div>
    <div class="row"><button data-a="friendaccept" data-k="${esc(r.name)}">✅ Aceitar</button><button class="sec" data-a="friendreject" data-k="${esc(r.name)}">✕</button></div>
  </div>`).join('')}</div>` : '';
  const listHtml = `<div class="card"><b>👥 Meus amigos (${friends.length})</b>${friends.length ? friends.map((f) => `<div class="sitem">
    <div style="min-width:0">${f.guildTag ? `<span class="gtag">[${esc(f.guildTag)}]</span>` : ''}<button type="button" class="name-btn" data-a="viewuser" data-n="${esc(f.name)}" style="${nameStyleAttr(f.nameColor, f.cargo)}">${f.vip ? '👑' : ''}${esc(f.name)}</button>${verBadgeHtml(f.verified)}<div class="muted">${f.online ? `🟢 Online (${esc(f.room || 'Menu')})` : `⚪ Offline · visto ${ago(f.lastSeen)}`}</div>${f.bio ? `<div class="muted" style="font-size:12px;margin-top:2px">📝 ${esc(f.bio)}</div>` : ''}</div>
    <div class="row">
      <button class="sec" data-a="viewuser" data-n="${esc(f.name)}" title="Ver informações">🪪</button>
      ${f.online && f.room ? `<button data-a="friendjoin" data-r="${esc(f.room)}">🚀 Ir até</button>` : ''}
      <button class="sec" data-a="mailpick" data-n="${esc(f.name)}">✉️</button>
      <button class="sec" data-a="friendremove" data-k="${esc(f.name)}">✕</button>
    </div>
  </div>`).join('') : '<div class="muted mt">Nenhum amigo ainda. Adicione pelo nome acima ou toque em um avatar no chat 3D!</div>'}</div>`;
  return `<div class="card"><b>➕ Adicionar amigo</b>
    <div class="muted" style="margin:4px 0 8px">Digite o nome do jogador ou use /amigo &lt;nome&gt; no chat.</div>
    <div class="row"><input type="text" id="faddname" maxlength="16" placeholder="Nome do jogador" autocomplete="off" style="flex:1"><button data-a="friendadd">Adicionar</button></div>
  </div>${reqHtml}${listHtml}
  <div class="card"><b>🚨 Denunciar jogador</b>
    <div class="muted" style="margin:4px 0 8px">Envie para análise de Moderadores e Dono (ou use /denunciar &lt;nome&gt; &lt;motivo&gt;).</div>
    <input type="text" id="repuser" maxlength="16" placeholder="Nome do jogador" autocomplete="off" style="margin-bottom:8px">
    <div class="row"><input type="text" id="repwhy" maxlength="180" placeholder="Motivo da denúncia" autocomplete="off" style="flex:1"><button data-a="sendreport">🚨 Enviar</button></div>
  </div>`;
}
function guildBodyHtml(u) {
  const g = u.guild;
  if (!g) {
    const invs = u.guildInvites || [];
    const invHtml = invs.length ? `<div class="card"><b>📩 Convites de guilda (${invs.length})</b>${invs.map((iv) => `<div class="sitem">
      <div><span class="gtag">[${esc(iv.tag)}]</span> <b>${esc(iv.name)}</b><div class="muted">${iv.memberCount || 1} membro(s)</div></div>
      <div class="row"><button data-a="guildaccept" data-id="${esc(iv.id)}">✅ Entrar</button><button class="sec" data-a="guildreject" data-id="${esc(iv.id)}">✕</button></div>
    </div>`).join('')}</div>` : '';
    return `${invHtml}<div class="card"><b>🛡️ Criar nova guilda</b>
      <div class="muted" style="margin:4px 0 8px">Una jogadores com nome, tag exclusiva e chat privado em tempo real!</div>
      <input type="text" id="gname" maxlength="20" placeholder="Nome da guilda (3 a 20 caracteres)" autocomplete="off" style="margin-bottom:8px">
      <input type="text" id="gtag" maxlength="5" placeholder="Tag (2 a 5 letras/números, ex: UNI)" autocomplete="off" style="margin-bottom:8px;text-transform:uppercase">
      <input type="text" id="gdesc" maxlength="120" placeholder="Descrição da guilda (opcional)" autocomplete="off" style="margin-bottom:8px">
      <label class="chkrow"><input type="checkbox" id="gopen" checked> Guilda aberta (qualquer jogador pode entrar)</label>
      <button data-a="guildcreate" class="w mt">🛡️ Criar Guilda · 💎 ${ugf('guild', 0.5)} UG</button>
    </div>
    <div class="card"><b>🌐 Explorar guildas</b>
      <div class="row mt"><input type="text" id="gsearch" maxlength="20" value="${esc(S.guildSearch)}" placeholder="Buscar por nome ou tag" autocomplete="off" style="flex:1"><button class="sec" data-a="guildsearch">🔍 Buscar</button></div>
      <div id="guildlistwrap">${guildListHtml()}</div>
    </div>`;
  }
  const myName = u.name;
  const myGuildRole = (g.members || []).find((m) => m.name === myName)?.role || '';
  const isLeader = myGuildRole === 'leader';
  const isOfficer = isLeader || myGuildRole === 'officer';
  const chatLines = (g.chat || []).length ? g.chat.map(guildChatLine).join('') : '<div class="muted">Nenhuma mensagem no chat da guilda ainda. Diga oi!</div>';
  return `<div class="card">
    <div class="row between"><div><span class="gtag">[${esc(g.tag)}]</span> <b style="font-size:17px">${esc(g.name)}</b></div><span class="muted">${g.open ? '🌐 Aberta' : '🔒 Só convite'}</span></div>
    ${g.desc ? `<div class="muted mt">${esc(g.desc)}</div>` : ''}
    <div class="muted mt">👥 ${g.members.length} membro(s) · 🟢 ${g.members.filter((m) => m.online).length} online</div>
    <div class="row mt">
      <button class="sec" data-a="guildmanage" data-act="leave">🚪 Sair da guilda</button>
      ${isLeader ? `<button class="danger" data-a="guilddisband">${S.confirmDisband ? '⚠️ Confirmar Dissolver' : '💥 Dissolver Guilda'}</button>` : ''}
    </div>
  </div>
  <div class="card"><b>🔒 Chat Privado da Guilda</b> <span class="muted">(ou use /g msg)</span>
    <div id="glog" data-empty="${(g.chat || []).length ? '0' : '1'}">${chatLines}</div>
    <div class="row"><input type="text" id="gmsg" maxlength="220" placeholder="Mensagem privada para a guilda…" autocomplete="off" style="flex:1"><button data-a="guildsend">Enviar</button></div>
  </div>
  ${isOfficer ? `<div class="card"><b>📩 Convidar jogador</b>
    <div class="row mt"><input type="text" id="ginvname" maxlength="16" placeholder="Nome do jogador" autocomplete="off" style="flex:1"><button data-a="guildinvite">Convidar</button></div>
  </div>` : ''}
  <div class="card"><b>👥 Membros (${g.members.length})</b>${g.members.map((m) => {
    const roleBadge = m.role === 'leader' ? '<span class="role-badge leader">👑 Líder</span>' : m.role === 'officer' ? '<span class="role-badge officer">⚔️ Oficial</span>' : '<span class="role-badge">Membro</span>';
    const canKick = isOfficer && m.name !== myName && m.role !== 'leader' && (isLeader || m.role !== 'officer');
    return `<div class="sitem">
      <div style="min-width:0"><button type="button" class="name-btn" data-a="viewuser" data-n="${esc(m.name)}" style="${nameStyleAttr(m.nameColor, m.cargo)}">${m.vip ? '👑' : ''}${esc(m.name)}</button>${verBadgeHtml(m.verified)}${roleBadge}<div class="muted">${m.online ? `🟢 Online (${esc(m.room || 'Menu')})` : '⚪ Offline'}</div></div>
      <div class="row">
        ${isLeader && m.name !== myName && m.role === 'member' ? `<button class="sec" data-a="guildmanage" data-act="promote" data-k="${esc(m.name)}" title="Promover a Oficial">⬆️ Oficial</button>` : ''}
        ${isLeader && m.name !== myName && m.role === 'officer' ? `<button class="sec" data-a="guildmanage" data-act="demote" data-k="${esc(m.name)}" title="Rebaixar a Membro">⬇️</button>` : ''}
        ${isLeader && m.name !== myName ? `<button class="sec" data-a="guildmanage" data-act="transfer" data-k="${esc(m.name)}" title="Transferir liderança">👑</button>` : ''}
        ${canKick ? `<button class="sec" data-a="guildmanage" data-act="kick" data-k="${esc(m.name)}" title="Expulsar da guilda">🚪</button>` : ''}
      </div>
    </div>`;
  }).join('')}</div>
  ${isOfficer ? `<div class="card"><b>⚙️ Configurações da Guilda</b>
    <input type="text" id="geditdesc" maxlength="120" value="${esc(g.desc || '')}" placeholder="Descrição da guilda" autocomplete="off" style="margin:8px 0">
    <label class="chkrow"><input type="checkbox" id="geditopen" ${g.open ? 'checked' : ''}> Guilda aberta (entrada livre)</label>
    <button class="sec w mt" data-a="guildedit">💾 Salvar alterações</button>
  </div>` : ''}`;
}
function staffBodyHtml(u) {
  const st = u.staff || { reports: [], pendingCount: 0, novatoKick: { enabled: true, exemptOwner: true, exemptMods: false, kickedCount: 0 } };
  const plug = st.novatoKick || { enabled: true, exemptOwner: true, exemptMods: false, kickedCount: 0 };
  const all = st.reports || [];
  const list = S.repFilter === 'all' ? all : all.filter((r) => r.status === 'pendente');
  const repCards = list.length ? list.map((r) => {
    const canAct = (u.cargo || 0) > (r.targetLiveCargo || 0) || (u.cargo || 0) === 6;
    const canPrison = (r.targetLiveCargo || 0) < 5 && (r.targetLiveCargo || 0) < (u.cargo || 0);
    const canKick = (r.targetLiveCargo || 0) < (u.cargo || 0);
    const inNovato = /^novato\b/i.test(r.targetRoom || '');
    const evHtml = (r.evidence || []).length ? `<div class="rep-ev">${r.evidence.map((m) => `<div><b>${esc(m.from)}:</b> ${esc(m.text)}</div>`).join('')}</div>` : '';
    const actHtml = r.status === 'pendente'
      ? `<input type="text" id="repnote-${r.id}" maxlength="140" placeholder="Observação da análise (opcional)" autocomplete="off" style="margin-top:8px">
         <div class="row mt">
           ${canPrison ? `<button data-a="reportreview" data-id="${r.id}" data-act="prender">🔒 Prender</button>` : ''}
           ${canKick ? `<button class="sec" data-a="reportreview" data-id="${r.id}" data-act="expulsar">🚪 Expulsar</button>` : ''}
           ${inNovato && canAct ? `<button class="danger" data-a="reportreview" data-id="${r.id}" data-act="expulsar_novato">🔌 Expulsar Novato</button>` : ''}
           <button class="sec" data-a="reportreview" data-id="${r.id}" data-act="advertir">⚠️ Advertir</button>
           <button class="sec" data-a="reportreview" data-id="${r.id}" data-act="descartar">🗑️ Descartar</button>
         </div>`
      : `<div class="muted mt">📋 Analisada por <b>${esc(r.reviewedBy || 'Staff')}</b> (${CARGOS[r.reviewedCargo || 0] || 'Staff'}) · Ação: <b>${esc(r.action || r.status)}</b>${r.reviewNote ? ` · Obs: "${esc(r.reviewNote)}"` : ''}</div>`;
    return `<div class="sitem" style="flex-direction:column;align-items:stretch">
      <div class="row between">
        <b>#${r.id} · ${esc(r.targetName)} <span class="muted">(${CARGOS[r.targetLiveCargo || 0] || 'Viajante'} · ⭐ ${r.targetStars || 0})</span></b>
        <span class="st-pill ${esc(r.status)}">${esc(r.status)}</span>
      </div>
      <div class="rep-meta">Denunciante: <b>${esc(r.reporterName)}</b> · ${r.source === 'pv' ? '💬 Mensagem do PV' : `Sala: <b>${esc(r.room)}</b>`} · ${r.targetOnline ? `🟢 Online (${esc(r.targetRoom || 'Menu')})` : '⚪ Offline'}${r.targetPrison ? ' · 🔒 Preso' : ''} · ${new Date(r.ts).toLocaleString('pt-BR')}${r.messageTs ? ` · Mensagem de ${new Date(r.messageTs).toLocaleString('pt-BR')}` : ''}</div>
      <div style="margin-top:6px"><b>Motivo:</b> ${esc(r.reason)}</div>
      ${evHtml}
      ${actHtml}
    </div>`;
  }).join('') : `<div class="muted mt">${S.repFilter === 'pendente' ? 'Nenhuma denúncia pendente no momento.' : 'Nenhuma denúncia registrada.'}</div>`;

  const allVer = st.verifications || [];
  const pendVer = st.pendingVerifyCount || 0;
  const verList = S.verFilter === 'all' ? allVer : allVer.filter((v) => v.status === 'pending');
  const verStatusLabel = { pending: 'Pendente', real: '✅ Pessoa Real', fake: '🚫 Fake', rejected: '🔄 Nova foto' };
  const verCards = verList.length ? verList.map((v) => {
    const canMarkFake = (u.cargo || 0) > (v.cargo || 0) || (u.cargo || 0) === 6;
    const pUrl = v.photoUrl ? `${v.photoUrl}${v.photoUrl.includes('?') ? '&' : '?'}key=${encodeURIComponent(S.key || '')}` : '';
    return `<div class="sitem" style="flex-direction:column;align-items:stretch">
      <div class="row between">
        <span><b style="${nameStyleAttr(v.nameColor, v.cargo)}">${v.vip ? '👑' : ''}${esc(v.name)}</b> <span class="muted">(${CARGOS[v.cargo || 0] || 'Viajante'} · ⭐ ${v.stars || 0})</span></span>
        <span class="ver-badge ${esc(v.status)}">${verStatusLabel[v.status] || esc(v.status)}</span>
      </div>
      <div class="rep-meta">Papel esperado: <b>"UNIVERSO"</b> · ${v.online ? `🟢 Online (${esc(v.room || 'Menu')})` : '⚪ Offline'}${v.submittedAt ? ` · Enviado ${new Date(v.submittedAt).toLocaleString('pt-BR')}` : ''}</div>
      ${v.bio ? `<div class="muted" style="font-size:12px;margin-top:4px">📝 Bio: ${esc(v.bio)}</div>` : ''}
      ${pUrl ? `<img class="verify-photo" src="${esc(pUrl)}" alt="Foto de verificação de ${esc(v.name)}">` : '<div class="muted mt">Sem foto anexada.</div>'}
      ${v.reviewedBy ? `<div class="muted mt">📋 Analisado por <b>${esc(v.reviewedBy)}</b>${v.note ? ` · Obs: "${esc(v.note)}"` : ''}</div>` : ''}
      <input type="text" id="vnote-${esc(v.name)}" maxlength="140" placeholder="Observação (ex.: papel UNIVERSO legível)" autocomplete="off" style="margin-top:8px">
      <div class="row mt">
        <button data-a="verifyreview" data-k="${esc(v.name)}" data-dec="real">✅ Pessoa Real</button>
        ${canMarkFake ? `<button class="danger" data-a="verifyreview" data-k="${esc(v.name)}" data-dec="fake">🚫 Fake</button>` : ''}
        <button class="sec" data-a="verifyreview" data-k="${esc(v.name)}" data-dec="rejected">🔄 Pedir nova foto</button>
      </div>
    </div>`;
  }).join('') : `<div class="muted mt">${S.verFilter === 'pending' ? 'Nenhuma verificação pendente no momento.' : 'Nenhuma verificação registrada.'}</div>`;

  return `<div class="card">
    <div class="row between"><b>🔌 Plugin: Expulsar Autoridade dos Novatos</b><span class="st-pill ${plug.enabled ? 'on' : 'off'}">${plug.enabled ? 'ATIVO' : 'DESATIVADO'}</span></div>
    <div class="muted mt">Impede e expulsa automaticamente jogadores com autoridade (Sentinela+) dos planetas Novato · Expulsões registradas: <b>${plug.kickedCount || 0}</b></div>
    <div class="row mt">
      <button class="${plug.enabled ? 'sec' : ''}" data-a="plugnovato" data-act="toggle">${plug.enabled ? '⏸️ Desativar Plugin' : '▶️ Ativar Plugin'}</button>
      <button class="danger" data-a="plugnovato" data-act="sweep">⚡ Expulsar Autoridades Agora</button>
    </div>
    <div class="mt" style="display:flex;flex-direction:column;gap:8px">
      <label class="chkrow"><input type="checkbox" data-a="plugnovato" data-act="exemptMods" ${plug.exemptMods ? 'checked' : ''}> Isentar Moderadores/Arcontes/Arquitetos do bloqueio</label>
      ${(u.cargo || 0) === 6 ? `<label class="chkrow"><input type="checkbox" data-a="plugnovato" data-act="exemptOwner" ${plug.exemptOwner ? 'checked' : ''}> Isentar Dono do bloqueio nos Novatos</label>` : ''}
    </div>
  </div>
  <div class="card">
    <div class="row between"><b>🪪 Verificar Contas (Real ou Fake · UNIVERSO no papel)</b><span class="muted">${pendVer} pendente(s)</span></div>
    <div class="segbar mt">
      <button class="seg ${S.verFilter === 'pending' ? 'on' : ''}" data-a="verfilter" data-f="pending">Pendentes (${pendVer})</button>
      <button class="seg ${S.verFilter === 'all' ? 'on' : ''}" data-a="verfilter" data-f="all">Todas (${allVer.length})</button>
    </div>
    <div>${verCards}</div>
  </div>
  <div class="card">
    <div class="row between"><b>🚨 Analisar Denúncias</b><span class="muted">${st.pendingCount || 0} pendente(s)</span></div>
    <div class="segbar mt">
      <button class="seg ${S.repFilter === 'pendente' ? 'on' : ''}" data-a="repfilter" data-f="pendente">Pendentes (${st.pendingCount || 0})</button>
      <button class="seg ${S.repFilter === 'all' ? 'on' : ''}" data-a="repfilter" data-f="all">Todas (${all.length})</button>
    </div>
    <div>${repCards}</div>
  </div>`;
}
function userSearchResultsHtml() {
  if (!S.userSearch) return '';
  if (S.userSearchBusy && S.userResults === null) return '<div class="muted mt">Buscando jogadores…</div>';
  const list = S.userResults || [];
  if (!list.length) return `<div class="muted mt">Nenhum jogador encontrado com "${esc(S.userSearch)}".</div>`;
  const u = S.me;
  const g = u?.guild;
  const isOfficer = !!g && ['leader', 'officer'].includes((g.members || []).find((m) => m.name === u?.name)?.role || '');
  return list.map((x) => {
    const friendBtn = x.isFriend
      ? '<span class="muted">🤝 Amigo</span>'
      : x.reqReceived
        ? `<button data-a="friendaddpick" data-n="${esc(x.name)}">✅ Aceitar</button>`
        : x.reqSent
          ? '<span class="muted">⏳ Enviado</span>'
          : `<button class="sec" data-a="friendaddpick" data-n="${esc(x.name)}">👥 + Amigo</button>`;
    return `<div class="sitem">
      <div style="min-width:0">
        <div>${x.guildTag ? `<span class="gtag">[${esc(x.guildTag)}]</span>` : ''}<button type="button" class="name-btn" data-a="viewuser" data-n="${esc(x.name)}" style="${nameStyleAttr(x.nameColor, x.cargo)}">${x.vip ? '👑' : ''}${esc(x.name)}</button>${verBadgeHtml(x.verified, true)} <span class="muted">(${CARGOS[x.cargo || 0] || 'Viajante'} · ⭐ ${x.stars || 0})</span></div>
        <div class="muted">${x.online ? `🟢 Online (${esc(x.room || 'Menu')})` : '⚪ Offline'}${x.prison ? ' · 🔒 Preso' : ''}</div>
        ${x.bio ? `<div class="muted" style="font-size:12px;margin-top:2px">📝 ${esc(x.bio)}</div>` : ''}
      </div>
      <div class="row">
        <button class="sec" data-a="viewuser" data-n="${esc(x.name)}" title="Ver perfil completo">🪪 Perfil</button>
        ${x.online && x.room ? `<button data-a="friendjoin" data-r="${esc(x.room)}">🚀 Ir até</button>` : ''}
        ${friendBtn}
        ${isOfficer && !x.sameGuild ? `<button class="sec" data-a="guildinvpick" data-n="${esc(x.name)}" title="Convidar para guilda">🛡️</button>` : ''}
        <button class="sec" data-a="mailpick" data-n="${esc(x.name)}" title="Enviar correio">✉️</button>
      </div>
    </div>`;
  }).join('');
}
function topicsBodyHtml(u) {
  const isStaff = (u?.cargo || 0) >= 2;
  const list = (S.topics && S.topics.length) ? S.topics : [primaryTopic()];
  const formHtml = S.showNewTopic ? `<div id="newtopicform" class="mt">
    <input type="text" id="nttitle" maxlength="60" placeholder="Título do tópico (ex.: Regras ou Boas-vindas)" autocomplete="off" style="margin-bottom:8px">
    <textarea id="ntbody" class="topic-textarea" maxlength="320" placeholder="Escreva a mensagem do tópico…"></textarea>
    ${isStaff ? `<label class="chkrow mt"><input type="checkbox" id="ntpin"> 📌 Fixar tópico no topo</label>` : ''}
    <div class="row mt">
      <button data-a="topiccreate" style="flex:1">📌 Publicar Tópico</button>
      <button class="sec" data-a="togglenewtopic">Cancelar</button>
    </div>
  </div>` : '';

  const cardsHtml = list.map((tp) => {
    const replies = tp.replies || [];
    const expanded = S.expandedTopicId === tp.id || (S.expandedTopicId === null && tp.id === list[0]?.id);
    const repliesHtml = expanded ? `<div class="topic-replies">
      ${replies.length ? replies.map((rp) => `<div class="topic-reply">
        <div class="row between">
          <span>${rp.guildTag ? `<span class="gtag">[${esc(rp.guildTag)}]</span>` : ''}<button type="button" class="name-btn" data-a="viewuser" data-n="${esc(rp.authorName)}" style="${nameStyleAttr(rp.nameColor, rp.authorCargo)}">${esc(rp.authorName)}</button>${verBadgeHtml(rp.verified)}</span>
          <div class="row">
            <span class="muted" style="font-size:11px">${new Date(rp.ts).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
            ${rp.canDelete ? `<button class="sec" data-a="topicdelreply" data-id="${tp.id}" data-rid="${esc(rp.id)}" style="padding:2px 7px;font-size:11px">✕</button>` : ''}
          </div>
        </div>
        <div style="margin-top:3px">${esc(rp.text)}</div>
      </div>`).join('') : '<div class="muted">Nenhum comentário ainda. Deixe seu olá!</div>'}
      ${(!tp.locked || isStaff) ? `<div class="row mt">
        <input type="text" id="treply-${tp.id}" maxlength="200" placeholder="Comentar neste tópico…" autocomplete="off" style="flex:1">
        <button data-a="topicreply" data-id="${tp.id}">Enviar</button>
      </div>` : '<div class="muted mt">🔒 Comentários trancados pela moderação.</div>'}
    </div>` : '';

    return `<div class="topic-card ${tp.pinned ? 'pinned' : ''}">
      <div class="row between">
        <b style="font-size:15.5px">${tp.pinned ? '📌 ' : '💬 '}${esc(tp.title)}</b>
        <div class="row">
          ${tp.pinned ? '<span class="st-pill pin">Fixado</span>' : ''}
          ${tp.locked ? '<span class="st-pill lock">Trancado</span>' : ''}
        </div>
      </div>
      <div class="rep-meta">Por ${tp.authorGuildTag ? `<span class="gtag">[${esc(tp.authorGuildTag)}]</span>` : ''}<button type="button" class="name-btn" data-a="viewuser" data-n="${esc(tp.authorName)}" style="${nameStyleAttr(tp.authorNameColor, tp.authorCargo)}">${esc(tp.authorName)}</button>${verBadgeHtml(tp.authorVerified)} (${CARGOS[tp.authorCargo || 0] || 'Viajante'}) · ${new Date(tp.ts).toLocaleString('pt-BR')}</div>
      <div class="topic-body">${esc(tp.body)}</div>
      <div class="row mt">
        <button class="${tp.liked ? '' : 'sec'}" data-a="topiclike" data-id="${tp.id}">${tp.liked ? '❤️' : '🤍'} ${tp.likesCount || 0}</button>
        <button class="sec" data-a="toggletopic" data-id="${tp.id}">💬 ${replies.length} ${expanded ? '▲' : '▼'}</button>
        ${isStaff ? `<button class="sec" data-a="topicmanage" data-act="pin" data-id="${tp.id}" title="${tp.pinned ? 'Desafixar' : 'Fixar'}">${tp.pinned ? '📍 Desafixar' : '📌 Fixar'}</button>` : ''}
        ${isStaff ? `<button class="sec" data-a="topicmanage" data-act="lock" data-id="${tp.id}" title="${tp.locked ? 'Destrancar' : 'Trancar'}">${tp.locked ? '🔓' : '🔒'}</button>` : ''}
        ${tp.canDelete && !(tp.official && (u?.cargo || 0) !== 6) ? `<button class="danger" data-a="topicmanage" data-act="delete" data-id="${tp.id}" title="Apagar tópico">🗑️</button>` : ''}
      </div>
      ${repliesHtml}
    </div>`;
  }).join('');

  return `<div class="card">
    <div class="row between">
      <div><b>📌 Tópicos da Comunidade</b><div class="muted">Boas-vindas, avisos e conversas com todos os players</div></div>
      <button data-a="togglenewtopic">${S.showNewTopic ? 'Fechar' : '✍️ Novo Tópico'}</button>
    </div>
    ${formHtml}
  </div>${cardsHtml}`;
}
// ---------- feed de fotos (estilo Instagram, só fotos) ----------
const postPhotoSrc = (id) => `/postphoto?id=${id}&key=${encodeURIComponent(S.key || '')}`;
function postPhotoInput() {
  let inp = document.getElementById('postfile');
  if (!inp) {
    inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.id = 'postfile'; inp.hidden = true;
    inp.onchange = async () => {
      const f = inp.files?.[0]; inp.value = ''; if (!f) return;
      try {
        toast('📷 Preparando foto…');
        S.postPhoto = await photoBlobToJpeg(f, 'gallery');
        render();
      } catch (e) { toast(e.message || 'Erro ao abrir a foto.'); }
    };
    document.body.appendChild(inp);
  }
  return inp;
}
function feedListHtml(u) {
  const list = S.posts || [];
  if (!list.length) return '<div class="card muted">Nenhuma postagem ainda. Seja o primeiro a postar um momento! 📸</div>';
  return list.map((p) => {
    const comments = p.comments || [];
    const expanded = S.expandedPostId === p.id || (S.expandedPostId === null && p.id === list[0]?.id);
    const commentsHtml = expanded ? `<div class="topic-replies">
      ${comments.length ? comments.map((c) => `<div class="topic-reply">
        <div class="row between">
          <span>${c.guildTag ? `<span class="gtag">[${esc(c.guildTag)}]</span>` : ''}<button type="button" class="name-btn" data-a="viewuser" data-n="${esc(c.authorName)}" style="${nameStyleAttr(c.authorNameColor, c.authorCargo)}">${esc(c.authorName)}</button>${verBadgeHtml(c.verified)}</span>
          <div class="row">
            <span class="muted" style="font-size:11px">${new Date(c.ts).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
            ${c.canDelete ? `<button class="sec" data-a="postdelcomment" data-id="${p.id}" data-cid="${esc(c.id)}" style="padding:2px 7px;font-size:11px">✕</button>` : ''}
          </div>
        </div>
        <div style="margin-top:3px">${esc(c.text)}</div>
      </div>`).join('') : '<div class="muted">Nenhum comentário ainda. Seja o primeiro!</div>'}
      <div class="row mt">
        <input type="text" id="pcomment-${p.id}" maxlength="200" placeholder="Comentar…" autocomplete="off" style="flex:1">
        <button data-a="postcomment" data-id="${p.id}">Enviar</button>
      </div>
    </div>` : '';
    return `<div class="topic-card">
      <div class="row between">
        <span>${p.authorGuildTag ? `<span class="gtag">[${esc(p.authorGuildTag)}]</span>` : ''}<button type="button" class="name-btn" data-a="viewuser" data-n="${esc(p.authorName)}" style="${nameStyleAttr(p.authorNameColor, p.authorCargo)}">${esc(p.authorName)}</button>${verBadgeHtml(p.authorVerified)} <span class="muted">(${CARGOS[p.authorCargo || 0] || 'Viajante'})</span></span>
        <span class="muted" style="font-size:11px">${new Date(p.ts).toLocaleString('pt-BR')}</span>
      </div>
      <div class="mt"><img src="${postPhotoSrc(p.id)}" data-a="postview" data-id="${p.id}" style="width:100%;border-radius:12px;display:block" alt="Foto de ${esc(p.authorName)}"></div>
      ${p.caption ? `<div class="mt"><b>${esc(p.authorName)}</b> ${esc(p.caption)}</div>` : ''}
      <div class="row mt">
        <button class="${p.liked ? '' : 'sec'}" data-a="postlike" data-id="${p.id}">${p.liked ? '❤️' : '🤍'} ${p.likesCount || 0}</button>
        <button class="sec" data-a="togglepost" data-id="${p.id}">💬 ${comments.length} ${expanded ? '▲' : '▼'}</button>
        ${p.canDelete ? `<button class="danger" data-a="postmanage" data-act="delete" data-id="${p.id}" title="Apagar postagem">🗑️</button>` : ''}
      </div>
      ${commentsHtml}
    </div>`;
  }).join('');
}
function feedBodyHtml(u) {
  const composer = S.showNewPost ? `<div class="mt">
    ${S.postPhoto ? `<img src="data:image/jpeg;base64,${S.postPhoto}" style="max-width:100%;border-radius:12px">` : ''}
    <div class="row mt"><button class="sec" data-a="postpick" style="flex:1">🖼️ ${S.postPhoto ? 'Trocar foto' : 'Escolher foto da galeria'}</button></div>
    <textarea id="postcaption" class="topic-textarea" maxlength="200" placeholder="Escreva uma legenda… (opcional)"></textarea>
    <div class="row mt">
      <button data-a="postcreate" style="flex:1">📸 Postar momento</button>
      <button class="sec" data-a="togglenewpost">Cancelar</button>
    </div>
  </div>` : '';
  return `<div class="card">
    <div class="row between">
      <div><b>🖼️ Galeria</b><div class="muted">Poste uma foto e veja as fotos de todo mundo — curta e comente.</div></div>
      <button data-a="togglenewpost">${S.showNewPost ? 'Fechar' : '➕ Nova postagem'}</button>
    </div>
    ${composer}
  </div>
  <div id="feedlist">${feedListHtml(S.me)}</div>`;
}
function socialHtml() {
  const u = S.me;
  const isStaff = (u?.cargo || 0) >= 2;
  if (!isStaff && S.socialTab === 'staff') S.socialTab = 'friends';
  const fCount = u?.friendReqs?.length || 0;
  const gCount = (u?.guildInvites?.length || 0) + (S.unreadGuild || 0);
  const sCount = isStaff ? ((u?.staff?.pendingCount || 0) + (u?.staff?.pendingVerifyCount || 0)) : 0;
  const tCount = (S.topics || []).length;
  return `<h2>👥 Social</h2>
  <div class="card"><b>🔍 Buscar usuários</b>
    <div class="row mt">
      <input type="text" id="usearch" maxlength="16" value="${esc(S.userSearch)}" placeholder="Digite o nome do jogador…" autocomplete="off" style="flex:1">
      <button id="usearchclr" class="sec" data-a="usersearchclear" title="Limpar busca" ${S.userSearch ? '' : 'hidden'}>✕</button>
      <button data-a="usersearch">Buscar</button>
    </div>
    <div id="usearchlist">${userSearchResultsHtml()}</div>
  </div>
  <div class="segbar" style="margin-bottom:12px">
    <button class="seg ${S.socialTab === 'friends' ? 'on' : ''}" data-a="socialtab" data-t="friends">🤝 Amigos${fCount ? ` (${fCount})` : ''}</button>
    <button class="seg ${S.socialTab === 'guild' ? 'on' : ''}" data-a="socialtab" data-t="guild">🛡️ Guilda${gCount ? ` (${gCount})` : ''}</button>
    <button class="seg ${S.socialTab === 'topics' ? 'on' : ''}" data-a="socialtab" data-t="topics">📌 Tópicos${tCount ? ` (${tCount})` : ''}</button>
    <button class="seg ${S.socialTab === 'feed' ? 'on' : ''}" data-a="socialtab" data-t="feed">🖼️ Galeria${(S.posts || []).length ? ` (${(S.posts || []).length})` : ''}</button>
    ${isStaff ? `<button class="seg ${S.socialTab === 'staff' ? 'on' : ''}" data-a="socialtab" data-t="staff">🛡️ Staff${sCount ? ` (${sCount})` : ''}</button>` : ''}
  </div>
  <div id="socialbody">${S.socialTab === 'guild' ? guildBodyHtml(u) : S.socialTab === 'topics' ? topicsBodyHtml(u) : S.socialTab === 'feed' ? feedBodyHtml(u) : (S.socialTab === 'staff' && isStaff) ? staffBodyHtml(u) : friendsBodyHtml(u)}</div>`;
}
function updateSocialParts() {
  if (S.tab !== 'social' || !S.me) return;
  const activeId = document.activeElement?.id || '';
  if (['usearch', 'nttitle', 'ntbody', 'gname', 'gtag', 'gdesc', 'gmsg', 'faddname', 'ginvname', 'geditdesc', 'gsearch', 'repuser', 'repwhy', 'repreason'].includes(activeId) || activeId.startsWith('repnote-') || activeId.startsWith('vnote-') || activeId.startsWith('treply-') || activeId === 'postcaption' || activeId.startsWith('pcomment-')) return;
  render();
}
const mailUid = (x, idx = 0) => String(x?.id ?? `${x?.ts ?? 0}_${idx}`);
// ---- Correio no estilo de conversas (uma linha por pessoa) ----
const mailKey = (name) => (name ? String(name).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase() : '__sys');
const MAIL_BASE = (() => { let b = Number(LS.get('uc_mail_base')); if (!b) { b = Date.now(); LS.set('uc_mail_base', String(b)); } return b; })();
const mailReadTs = (k) => S.mailRead[k] ?? MAIL_BASE;
function mailMarkRead(k, ts) {
  if ((S.mailRead[k] || 0) >= ts) return;
  S.mailRead[k] = ts; LS.set('uc_mail_read', JSON.stringify(S.mailRead));
}
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
function mailDay(ts) {
  const d = new Date(ts), n = new Date();
  const same = (x, y) => x.getFullYear() === y.getFullYear() && x.getMonth() === y.getMonth() && x.getDate() === y.getDate();
  if (same(d, n)) return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const ontem = new Date(n); ontem.setDate(n.getDate() - 1);
  if (same(d, ontem)) return 'Ontem';
  return `${d.getDate()} ${MESES[d.getMonth()]}${d.getFullYear() !== n.getFullYear() ? ' ' + d.getFullYear() : ''}`;
}
const mailMutedName = (name) => (S.me?.mailMuted || []).some((n) => mailKey(n) === mailKey(name));
const mailBlockedName = (name) => (S.me?.mailBlocked || []).some((n) => mailKey(n) === mailKey(name));
// ⋮ de cada conversa do Correio: deletar, silenciar/dessilenciar, bloquear/desbloquear.
const mailMenuHtml = (name) => {
  if (S.mailMenu !== mailKey(name)) return '';
  const sil = mailMutedName(name), bloq = mailBlockedName(name);
  return `<div class="pv-menu">
    <button type="button" class="danger" data-a="maildelete" data-n="${esc(name)}">🗑️ Deletar conversa</button>
    <button type="button" class="sec" data-a="mailmute" data-n="${esc(name)}" data-on="${sil ? '' : '1'}">${sil ? '🔊 Dessilenciar' : '🔇 Silenciar'}</button>
    <button type="button" class="sec" data-a="mailblock" data-n="${esc(name)}" data-on="${bloq ? '' : '1'}">${bloq ? '✅ Desbloquear' : '🚫 Bloquear'}</button>
    <button type="button" class="sec" data-a="mailmenuclose">Fechar</button>
  </div>`;
};
const mailAvatar = (name) => {
  let h = 0; for (const c of String(name)) h = (h * 31 + c.charCodeAt(0)) % 360;
  return `<div class="pv-av" style="background:hsl(${h} 55% 38%)">${esc(String(name).trim().charAt(0).toUpperCase() || '?')}</div>`;
};
const mailPreview = (x) => {
  const body = x.voice || x.audioDur ? `🎤 Áudio${x.txt ? ' · ' + x.txt : ''}` : x.photo ? `📷 Foto${x.txt ? ' · ' + x.txt : ''}` : (x.txt || '');
  return (x.mine ? 'Você: ' : '') + body;
};
const ugf = (k, d) => String(S.me?.fees?.[k] ?? d).replace('.', ',');
const FAM_REQ_TXT = {
  marry: (n) => `💍 ${n} pediu você em casamento!`,
  adopt: (n) => `🏠 ${n} quer te adotar como filho(a)!`,
  beadopted: (n) => `🧒 ${n} quer ser adotado(a) por você!`,
};
// Botões ✔ (verde) e ✖ (vermelho) do pedido, só enquanto ele estiver pendente
function mailFamButtons(fr) {
  if (!fr) return '';
  const pend = (S.me?.famReqs || []).some((r) => r.name === fr.from && r.type === fr.type);
  if (!pend) return '<div class="fam-done muted">Pedido já respondido</div>';
  return `<div class="fam-pv"><button type="button" class="fam-ok" title="Aceitar" aria-label="Aceitar" data-a="famrespond" data-f="${esc(fr.from)}" data-t="${esc(fr.type)}" data-y="1">✔</button><button type="button" class="fam-no" title="Recusar" aria-label="Recusar" data-a="famrespond" data-f="${esc(fr.from)}" data-t="${esc(fr.type)}" data-y="0">✖</button></div>`;
}
// Barra de família no PV: sair da família, desadotar, encerrar casamento
function mailFamBar() {
  const f = S.me?.family; if (!f || (!f.spouse && !f.parents?.length && !f.children?.length)) return '';
  return `<div class="card fam-bar"><b>👨‍👩‍👧 Minha família</b>
    ${f.spouse ? `<div class="fam-line"><span>💍 ${esc(f.spouse.name)}</span><button type="button" class="danger" data-a="famdivorce">💔 Encerrar casamento</button></div>` : ''}
    ${(f.parents || []).map((p) => `<div class="fam-line"><span>🏠 Pai/Mãe: ${esc(p.name)}</span><button type="button" class="danger" data-a="famleave" data-k2="${esc(p.name)}" data-n="${esc(p.name)}">👋 Sair da família</button></div>`).join('')}
    ${(f.children || []).map((c) => `<div class="fam-line"><span>🧒 Filho(a): ${esc(c.name)}</span><button type="button" class="sec" data-a="famunadopt" data-k2="${esc(c.name)}" data-n="${esc(c.name)}">💔 Desadotar</button></div>`).join('')}
  </div>`;
}
function mailConvos() {
  const map = new Map();
  // 🔔 Notificações: só códigos/avisos importantes (antigos de Configuração entram também, sem duplicar)
  const codigos = codeMailItems(S.me?.mail);
  if (codigos.length) {
    map.set('__sys', { k: '__sys', name: '🔔 Notificações', sys: true, msgs: codigos,
      unread: codigos.filter((m) => (m.ts || 0) > mailReadTs('__sys')).length });
  }
  for (const x of (Array.isArray(S.me?.mail) ? S.me.mail : [])) {
    const name = x.from || x.to || '';
    if (!name) continue; // aviso comum do sistema não vira conversa (só código, na 🔔 acima)
    const k = mailKey(name);
    let c = map.get(k);
    if (!c) { c = { k, name, sys: false, msgs: [], unread: 0 }; map.set(k, c); }
    c.msgs.push(x);
    if (!x.mine && (x.ts || 0) > mailReadTs(k) && !mailMutedName(name)) c.unread++;
  }
  // Pedidos de família/casamento antigos (sem mensagem no PV) também aparecem na conversa de quem pediu
  for (const r of (Array.isArray(S.me?.famReqs) ? S.me.famReqs : [])) {
    const covered = (S.me.mail || []).some((m) => m.famReq && m.famReq.from === r.name && m.famReq.type === r.type);
    if (covered) continue;
    const k = mailKey(r.name);
    let c = map.get(k);
    if (!c) { c = { k, name: r.name, sys: false, msgs: [], unread: 0 }; map.set(k, c); }
    const ts = r.at || Date.now();
    c.msgs.push({ from: r.name, txt: FAM_REQ_TXT[r.type]?.(r.name) || 'Pedido de família', ts, famReq: { type: r.type, from: r.name } });
    c.msgs.sort((p, q) => (p.ts || 0) - (q.ts || 0));
    if (ts > mailReadTs(k) && !mailMutedName(r.name)) c.unread++;
  }
  return [...map.values()].sort((p, q) => (q.sys ? 1 : 0) - (p.sys ? 1 : 0) || (q.msgs.at(-1).ts || 0) - (p.msgs.at(-1).ts || 0));
}
// Opções da mensagem do PV, abertas tocando no horário dela:
// enviar presente para a pessoa da conversa e denunciar a mensagem.
function pvMsgOptionsHtml(x, idx) {
  const menu = S.pvMsgMenu;
  if (!menu || menu.idx !== idx || menu.ts !== x.ts) return '';
  return `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;padding-top:8px;border-top:1px solid rgba(148,163,184,.35)">
    <button type="button" class="sec" data-a="pvtogglegift">🎁 Enviar presente</button>
    ${x.mine ? '<span class="muted" style="align-self:center">Você não pode denunciar a própria mensagem.</span>' : `<button type="button" class="danger" data-a="pvreportmsg" data-idx="${idx}">🚨 Denunciar mensagem</button>`}
    <button type="button" class="sec" data-a="pvmsgmenuclose">Fechar</button>
  </div>`;
}
const mailList = () => {
  if (S.mailThread === '__sys') {
    const msgs = codeMailItems(S.me?.mail);
    if (msgs.length) mailMarkRead('__sys', msgs.at(-1).ts || 0);
    if (!msgs.length) return '<div class="card muted">Nenhum código ainda. Quando você ganhar um código (Caverna do Guardião, VIP, presente), ele aparece aqui.</div>';
    let lastDay = '', out = '<div class="card muted" style="margin-bottom:8px">🔔 Só códigos e avisos importantes aparecem aqui — cada código uma vez só.</div>';
    for (const x of msgs) {
      const day = new Date(x.ts).toDateString();
      if (day !== lastDay) { lastDay = day; out += `<div class="pv-day">${esc(mailDay(x.ts).includes(':') ? 'Hoje' : mailDay(x.ts))}</div>`; }
      const code = mailCodeOf(x);
      const resgatavel = /^(VIP|GIFT|CAVERNA)-/.test(code);
      const hora = new Date(x.ts).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      out += `<div class="pv-b them"><div style="white-space:pre-wrap;word-break:break-word">${esc(x.txt || '')}</div>${code ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><button type="button" class="sec" data-a="copycodemail" data-c="${esc(code)}">📋 Copiar código</button>${resgatavel ? `<button type="button" data-a="redeemcodemail" data-c="${esc(code)}">🎁 Resgatar</button>` : ''}</div>` : ''}<div class="pv-t" style="text-align:right">${hora}</div></div>`;
    }
    return out;
  }
  if (S.mailThread) {
    const c = mailConvos().find((z) => z.k === S.mailThread);
    const msgs = c ? c.msgs : [];
    if (c) mailMarkRead(c.k, msgs.at(-1).ts || 0);
    if (!msgs.length) return '<div class="card muted">Ainda não há mensagens. Escreva a primeira abaixo.</div>';
    let lastDay = '', out = '';
    msgs.forEach((x, idx) => {
      const day = new Date(x.ts).toDateString();
      if (day !== lastDay) { lastDay = day; out += `<div class="pv-day">${esc(mailDay(x.ts).includes(':') ? 'Hoje' : mailDay(x.ts))}</div>`; }
      const audio = x.voice
        ? `<div class="pv-audio"><audio controls preload="none" src="/voice/${esc(x.voice.id)}?key=${encodeURIComponent(S.key)}"></audio> <span class="muted">${x.voice.dur}s</span></div>`
        : x.audioDur ? `<div class="pv-audio muted">🎤 Áudio enviado (${x.audioDur}s)</div>` : '';
      const photo = x.photo ? `<img class="pv-photo" data-a="pvphotoview" data-id="${esc(x.photo.id)}" src="/photo/${esc(x.photo.id)}?key=${encodeURIComponent(S.key)}" alt="foto" title="Toque para ver grande" loading="lazy" style="display:block;max-width:100%;max-height:260px;border-radius:10px;margin-top:4px;cursor:pointer">` : '';
      const hora = new Date(x.ts).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      const opcoes = `<button type="button" class="pv-t" data-a="pvmsgmenu" data-idx="${idx}" title="Opções da mensagem" aria-label="Opções da mensagem das ${hora}" style="background:none;border:0;color:inherit;font:inherit;cursor:pointer;padding:2px 0 2px 8px">${hora} ⋮</button>`;
      out += `<div class="pv-b ${x.mine ? 'me' : 'them'}">${x.txt ? `<div>${esc(x.txt)}</div>` : ''}${photo}${audio}${x.famReq ? mailFamButtons(x.famReq) : ''}${opcoes}${pvMsgOptionsHtml(x, idx)}</div>`;
    });
    return out;
  }
  const convos = mailConvos();
  if (!convos.length) return '<div class="card muted">Nenhuma conversa ainda. Toque no ✏️ para escrever para alguém.</div>';
  return convos.map((c) => {
    const last = c.msgs.at(-1);
    if (c.sys) return `<div class="pv-row" data-a="mailopensys">
      <div class="pv-av" style="background:linear-gradient(135deg,#7c3aed,#db2777)">🔔</div>
      <div class="pv-mid"><div class="pv-name">🔔 Notificações</div><div class="pv-prev${c.unread ? ' un' : ''}">${esc(mailPreview(last))}</div></div>
      <div class="pv-side"><span class="pv-time">${esc(mailDay(last.ts))}</span>${c.unread ? `<span class="pv-dot">${c.unread > 99 ? '99+' : c.unread}</span>` : ''}</div>
    </div>`;
    const marca = `${mailMutedName(c.name) ? ' 🔇' : ''}${mailBlockedName(c.name) ? ' 🚫' : ''}`;
    return `<div class="pv-row" data-a="mailopen" data-n="${esc(c.name)}">
      ${mailAvatar(c.name)}
      <div class="pv-mid"><div class="pv-name">${esc(c.name)}${marca}</div><div class="pv-prev${c.unread ? ' un' : ''}">${esc(mailPreview(last))}</div></div>
      <div class="pv-side"><span class="pv-time">${esc(mailDay(last.ts))}</span>${c.unread ? `<span class="pv-dot">${c.unread > 99 ? '99+' : c.unread}</span>` : ''}</div>
      <button type="button" class="pv-dots" data-a="mailmenu" data-n="${esc(c.name)}" title="Opções da conversa" aria-label="Opções da conversa com ${esc(c.name)}">⋮</button>
    </div>${mailMenuHtml(c.name)}`;
  }).join('');
};
function mailRefresh() {
  const l = $('#maillist'); if (!l) return;
  l.innerHTML = mailList();
  const fb = $('#fambar'); if (fb) fb.innerHTML = mailFamBar();
  if (S.mailThread) l.lastElementChild?.scrollIntoView({ block: 'end' });
}
const voiceInfo = () => { const e = $('#vinfo'); if (e) e.innerHTML = (S.voice ? `<div class="voice-prev">🎤 Prévia do áudio (${Math.round(S.voice.dur)}s) <audio controls preload="auto" src="data:${esc(S.voice.mime)};base64,${S.voice.data}"></audio> <button class="sec" data-a="delvoice">✕</button></div>` : '') + (S.photo ? ` 📷 Foto pronta <button class="sec" data-a="delphoto">✕</button>` : ''); };
// Reduz a foto no navegador (até 720 px, JPEG) para caber no limite de 200 KB.
async function shrinkPhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const k = Math.min(1, 720 / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    let q = 0.72, data = c.toDataURL('image/jpeg', q).split(',')[1];
    while (data.length > 290000 && q > 0.3) { q -= 0.12; data = c.toDataURL('image/jpeg', q).split(',')[1]; }
    return data.length > 290000 ? null : { mime: 'image/jpeg', data };
  } catch { return null; } finally { URL.revokeObjectURL(url); }
}
const mailComposer = (withTo) => `<div class="pv-compose">
    ${withTo ? '<input type="text" id="mto" maxlength="16" placeholder="Nome do jogador" autocomplete="off">' : `<input type="hidden" id="mto" value="${esc(S.mailThreadName)}">`}
    <div class="row"><input type="text" id="mtxt" maxlength="200" placeholder="Mensagem..." autocomplete="off" style="flex:1"><button class="sec" data-a="pickphoto">📷 Foto</button><button id="mic" class="${S.rec ? 'rec' : 'sec'}" data-a="mic">${S.rec ? '⏹ Parar' : '🎤 Gravar'}</button><button data-a="sendmail">Enviar</button></div>
    <div id="vinfo" class="muted">${S.voice ? `🎤 Áudio pronto (${Math.round(S.voice.dur)}s) <button class="sec" data-a="delvoice">✕</button>` : ''}</div>
  </div>`;
// Códigos e avisos importantes: aparecem na 🔔 Notificações do Correio e
// continuam guardados aqui, em Menu → Configuração (mesma lista, sem duplicar).
function importantMailHtml(u) {
  const itens = codeMailItems(u?.mail).slice(-10).reverse();
  if (!itens.length) return '';
  return `<div class="card"><b>🎟️ Códigos e avisos importantes recebidos</b><div class="muted" style="margin:4px 0 8px">Código VIP, presente, da caverna e avisos de dinheiro ficam guardados aqui e na 🔔 Notificações do Correio.</div>${itens.map((m) => `<div style="border-top:1px solid var(--line);padding:8px 0;white-space:pre-wrap;word-break:break-word">${esc(m.txt)}<div class="muted" style="font-size:12px;margin-top:2px">${esc(mailDay(m.ts))}</div></div>`).join('')}</div>`;
}
function mailHtml() {
  if (S.mailThread === '__sys') {
    return `<div class="pv-head"><button class="sec" data-a="mailback">←</button><div class="pv-av" style="background:linear-gradient(135deg,#7c3aed,#db2777)">🔔</div><b class="pv-name">🔔 Notificações</b></div>
    <div id="maillist" class="pv-thread">${mailList()}</div>`;
  }
  if (S.mailThread) {
    return `<div class="pv-head"><button class="sec" data-a="mailback">←</button>${mailAvatar(S.mailThreadName)}<b class="pv-name">${esc(S.mailThreadName)}${mailMutedName(S.mailThreadName) ? ' 🔇' : ''}${mailBlockedName(S.mailThreadName) ? ' 🚫' : ''}</b><button type="button" class="sec" data-a="pvtogglegift" style="margin-left:auto">🎁 Presente</button><button type="button" class="pv-dots" data-a="mailmenu" data-n="${esc(S.mailThreadName)}" title="Opções da conversa" aria-label="Opções da conversa">⋮</button></div>
    ${mailMenuHtml(S.mailThreadName)}
    ${S.pvGiftOpen && S.me ? `<div class="card" id="giftbox-pv">${giftHtml(S.me, S.mailThreadName, 'pv')}</div>` : ''}
    <div id="maillist" class="pv-thread">${mailList()}</div>
    ${mailComposer(false)}`;
  }
  return `<h2>✉️ Correio</h2>
  ${S.mailCompose ? `<div class="card"><b>Nova mensagem</b><div class="mt"></div>${mailComposer(true)}</div>` : ''}
  <div id="fambar">${mailFamBar()}</div>
  <div id="maillist">${mailList()}</div>
  <button class="pv-fab" data-a="mailnew" title="Nova mensagem">${S.mailCompose ? '✕' : '✏️'}</button>`;
}
const gLabel = (g) => g === 'f' ? 'Feminino' : g === 'm' ? 'Masculino' : 'Unissex';
const ownsItem = (u, kind, id) => {
  if (kind === 'char') return (u.unlockedChars || ['piloto', 'estrela']).includes(id) || CATALOG.chars[id]?.price === 0;
  if (kind === 'roupa') return u.items.some((x) => x.id === 'roupa:' + id || x.outfitId === id);
  if (kind === 'traje') return u.items.some((x) => x.id === 'traje:' + id || x.trajeId === id);
  if (kind === 'acessorio') return u.items.some((x) => x.id === 'acessorio:' + id || x.accId === id);
  if (kind === 'aura') return u.items.some((x) => x.id === 'aura:' + id || x.auraId === id);
  if (kind === 'penteado') return u.items.some((x) => x.id === 'penteado:' + id || x.penteadoId === id);
  return false;
};
const menuStatsHtml = (u) => {
  const inv = u.inv;
  const chName = CATALOG.chars[u.char]?.name || (u.g === 'f' ? 'Viajante Estelar' : 'Piloto Estelar');
  const trName = u.traje ? (CATALOG.trajes[u.traje]?.name || u.traje) : null;
  const acName = u.acc ? (CATALOG.accessories[u.acc]?.name || u.acc) : null;
  const auName = u.aura ? (CATALOG.auras[u.aura]?.name || u.aura) : null;
  return `${CARGOS[u.cargo]}${u.vip ? ' • VIP' : ''} · ${esc(chName)} (${gLabel(u.g)})<br>💎 ${u.uc || 0} UniGemas · ⭐ ${u.stars} estrelas · 🪙 ${u.coins} Cosmos${trName ? `<br>🎭 Traje: <b>${esc(trName)}</b>` : ''}${acName ? `${trName ? ' · ' : '<br>'}✨ Acessório: <b>${esc(acName)}</b>` : ''}${auName ? `<br>🌀 Aura: <b>${esc(auName)}</b>` : ''}<br>🎁 ${u.chests} baú(s) · 🗝️ ${inv.chave || 0} chave(s) · 🎳 ${u.best.bowling} · 💥 ${u.best.cannon} · 🧟 ${u.best.zumbi || 0} · 🎣 ${u.best.fishing || 0}${colecPosterHtml(u)}${u.bio ? `<div class="bio-box">📝 ${esc(u.bio)}</div>` : ''}`;
};

// ---------- coleções: Relíquias do Crepúsculo + trocas entre jogadores ----------
const COL_CUR = 'reliquias_crepusculo';
const COLEC_UI = {
  [COL_CUR]: {
    name: 'Relíquias do Crepúsculo',
    items: [
      ['rc_lanterna', 'raro', '🏮', 'Lanterna Sombria'], ['rc_bussola', 'raro', '🧭', 'Bússola Quebrada'], ['rc_moeda', 'raro', '🪙', 'Moeda Antiga'],
      ['rc_chave_ferro', 'raro', '🔑', 'Chave de Ferro'], ['rc_coruja', 'raro', '🦉', 'Coruja de Obsidiana'], ['rc_pergaminho', 'raro', '📜', 'Pergaminho Selado'],
      ['rc_musgo', 'raro', '🌿', 'Cristal Musgoso'],
      ['rc_adaga', 'diferenciado', '🗡️', 'Adaga Rúnica'], ['rc_escudo', 'diferenciado', '🛡️', 'Escudo Cintilante'], ['rc_amuleto', 'diferenciado', '📿', 'Amuleto Ancestral'],
      ['rc_corvo', 'diferenciado', '🐦‍⬛', 'Corvo Espectral'], ['rc_engrenagem', 'diferenciado', '⚙️', 'Engrenagem Estelar'], ['rc_mapa', 'diferenciado', '🗺️', 'Mapa Estilhaçado'],
      ['rc_orbe', 'mistico', '🔮', 'Orbe Vazio'], ['rc_pena_fenix', 'mistico', '🪶', 'Pena de Fênix'], ['rc_espelho', 'mistico', '🪞', 'Espelho Sussurrante'],
      ['rc_ampulheta', 'mistico', '⏳', 'Ampulheta Rúnica'],
      ['rc_coroa', 'lendario', '👑', 'Coroa Esquecida'], ['rc_ovo', 'lendario', '🥚', 'Ovo de Dragão Cósmico'], ['rc_estrela', 'lendario', '🌠', 'Estrela Caída'],
    ],
  },
};
const RAR_NOME = { raro: 'Raro', diferenciado: 'Diferenciado', mistico: 'Místico', lendario: 'Lendário' };
const BAUS_UI = [['bau_raro', '/bau-raro.png', 'Baú Raro'], ['bau_mistico', '/bau-mistico.png', 'Baú Místico'], ['bau_lendario', '/bau-lendario.png', 'Baú Lendário'], ['saco_arvore', '/saco-arvore.png', 'Saco de Árvore']];
// Itens exclusivos que podem vir em cada baú do evento (50% de chance por abertura).
const BAUS_ITENS_UI = {
  bau_raro: '15 itens exclusivos sem repetir: Camisa Xadrez, Casaco Trovão, Asas de Falcão, Aura Faíscas Azuis, Lobinho da Brisa e mais!',
  bau_mistico: '15 itens exclusivos sem repetir: Manto da Névoa, Máscara Lua Crescente, Aura Runas Girando, Gato Oráculo e mais!',
  bau_lendario: '15 itens exclusivos sem repetir: Armadura Sol Nascente, Coroa Chamas Eternas, Aura Meteoros de Ouro, Dragão Aurora e mais!',
  saco_arvore: '15 itens exclusivos sem repetir: Suéter Girassol, Asas de Libélula, Aura Vagalumes da Floresta, Joaninha da Sorte e mais!',
  bau_vip: '121 itens exclusivos VIP sem repetir: coroas, máscaras, asas, auras, lendários, montarias, luxo, raros e supremos (Coroa dos Deuses, Aura do Criador, Dragão do Infinito…)',
};
const COLEC_LENDARIO_UI = 'aura_lendaria_crepusculo';
const colecInfo = (u, cid = COL_CUR) => {
  const col = COLEC_UI[cid]; const bag = (u.colec || {})[cid] || {};
  const have = col.items.filter(([id]) => bag[id] > 0).length;
  const done = (u.colecDone || []).includes(cid);
  const trades = Number(u.colecTradeCount) || (done ? 1 : 0);
  return { col, bag, have, total: col.items.length, missing: col.items.length - have, complete: have === col.items.length, done, trades };
};
const colecPosterHtml = (u) => {
  const i = colecInfo(u);
  return i.done || i.complete ? `<br>🖼️ Pôster: <b>${esc(i.col.name)}</b>${i.trades ? ` · trocada ${i.trades}x` : ''}` : '';
};
// Bloco da troca da coleção completa: aparece na INFORMAÇÃO DO USUÁRIO (Menu)
// e em Menu → Coleções. Completa = dois botões (Rubi ou item lendário);
// incompleta = progresso com quantas peças faltam. A troca é repetível.
function colecTradeHtml(u) {
  const { col, have, total, missing, complete, trades } = colecInfo(u);
  const hist = trades ? `<div class="muted mt">✅ Você já trocou esta coleção ${trades}x — dá para completar e trocar de novo!</div>` : '';
  if (!complete) return `<div class="mt"><b>🖼️ Coleção: ${esc(col.name)}</b><div class="muted mt">🧩 ${have}/${total} peças · faltam <b>${missing}</b> para trocar por 💎 Rubi ou pelo item lendário 🌇 Aura Lendária do Crepúsculo.</div>${hist}</div>`;
  return `<div class="mt"><b>🖼️ Coleção: ${esc(col.name)} — completa! 🎉</b>
    <div class="muted mt">Escolha a troca (a coleção reseta e você coleta de novo):</div>
    ${colecTradeButtonsHtml(u)}${hist}</div>`;
}
// Arte do cartão da coleção recriada em SVG (sem PNG no repositório):
// céu cósmico roxo, lua cheia, emblema dourado com estrela roxa no pedestal
// de pedra e o título RELÍQUIAS DO CREPÚSCULO, igual à imagem do Gilberto.
const colecArtSvg = () => `<svg viewBox="0 0 400 430" role="img" aria-label="Relíquias do Crepúsculo" style="display:block;width:100%;height:auto">
  <defs>
    <linearGradient id="colSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b0533"/><stop offset=".45" stop-color="#4c1d95"/><stop offset=".75" stop-color="#7e22ce"/><stop offset="1" stop-color="#2e1065"/></linearGradient>
    <radialGradient id="colNeb"><stop offset="0" stop-color="#e879f9" stop-opacity=".55"/><stop offset="1" stop-color="#e879f9" stop-opacity="0"/></radialGradient>
    <radialGradient id="colMoon" cx=".38" cy=".35" r=".85"><stop offset="0" stop-color="#fdf4ff"/><stop offset=".55" stop-color="#e9d5ff"/><stop offset="1" stop-color="#c084fc"/></radialGradient>
    <linearGradient id="colGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fef08a"/><stop offset=".35" stop-color="#f59e0b"/><stop offset=".65" stop-color="#b45309"/><stop offset="1" stop-color="#fde68a"/></linearGradient>
    <radialGradient id="colGem" cx=".5" cy=".42" r=".75"><stop offset="0" stop-color="#f5d0fe"/><stop offset=".45" stop-color="#a855f7"/><stop offset="1" stop-color="#581c87"/></radialGradient>
    <radialGradient id="colStar" cx=".5" cy=".5" r=".55"><stop offset="0" stop-color="#ffffff"/><stop offset=".4" stop-color="#f0abfc"/><stop offset="1" stop-color="#7e22ce"/></radialGradient>
    <linearGradient id="colTitle" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0abfc"/><stop offset=".55" stop-color="#c026d3"/><stop offset="1" stop-color="#7e22ce"/></linearGradient>
    <linearGradient id="colSilver" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#cbd5e1"/><stop offset="1" stop-color="#64748b"/></linearGradient>
    <linearGradient id="colStone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#64748b"/><stop offset="1" stop-color="#1e293b"/></linearGradient>
  </defs>
  <rect width="400" height="430" fill="url(#colSky)"/>
  <ellipse cx="200" cy="120" rx="190" ry="105" fill="url(#colNeb)"/>
  <ellipse cx="70" cy="260" rx="120" ry="80" fill="url(#colNeb)" opacity=".7"/>
  <ellipse cx="345" cy="250" rx="110" ry="75" fill="url(#colNeb)" opacity=".6"/>
  <g fill="#ffffff"><circle cx="34" cy="42" r="1.8"/><circle cx="82" cy="24" r="1.3"/><circle cx="128" cy="58" r="1.6"/><circle cx="176" cy="30" r="1.2"/><circle cx="224" cy="52" r="1.7"/><circle cx="262" cy="26" r="1.2"/><circle cx="52" cy="104" r="1.4"/><circle cx="112" cy="96" r="1.1"/><circle cx="150" cy="132" r="1.5"/><circle cx="252" cy="118" r="1.3"/><circle cx="366" cy="150" r="1.6"/><circle cx="30" cy="176" r="1.2"/><circle cx="376" cy="204" r="1.3"/><circle cx="96" cy="196" r="1.1"/><circle cx="306" cy="196" r="1.2"/><circle cx="200" cy="86" r="1.4"/><circle cx="66" cy="146" r="1"/><circle cx="338" cy="36" r="1.4"/></g>
  <circle cx="324" cy="80" r="60" fill="#e879f9" opacity=".18"/>
  <circle cx="324" cy="80" r="46" fill="url(#colMoon)"/>
  <g fill="#a855f7" opacity=".22"><circle cx="308" cy="64" r="9"/><circle cx="338" cy="92" r="7"/><circle cx="318" cy="102" r="5"/><circle cx="346" cy="58" r="5"/></g>
  <path d="M292 142 L356 142 L340 158 L326 188 L314 158 Z" fill="#2e1065"/>
  <path d="M292 142 L356 142 L348 150 L300 150 Z" fill="#4c1d95"/>
  <g fill="#1e1b4b"><path d="M18 300 L18 118 L44 104 L44 300 Z"/><path d="M78 300 L78 118 L104 104 L104 300 Z"/><path d="M12 118 L110 118 L104 92 L70 78 L34 92 L18 104 Z"/></g>
  <path d="M44 300 L44 176 Q61 148 78 176 L78 300 Z" fill="#3b0764" opacity=".85"/>
  <g fill="#e879f9"><rect x="27" y="140" width="7" height="16" rx="2"/><rect x="27" y="172" width="7" height="16" rx="2"/><rect x="88" y="140" width="7" height="16" rx="2"/><rect x="88" y="172" width="7" height="16" rx="2"/></g>
  <path d="M0 430 L0 330 L46 286 L84 330 L118 300 L150 430 Z" fill="#2e1065"/>
  <path d="M400 430 L400 318 L356 272 L322 322 L288 296 L258 430 Z" fill="#2e1065"/>
  <ellipse cx="200" cy="222" rx="158" ry="36" fill="none" stroke="#f0abfc" stroke-width="3" opacity=".75" transform="rotate(-11 200 222)"/>
  <ellipse cx="200" cy="228" rx="178" ry="44" fill="none" stroke="#c026d3" stroke-width="2.5" opacity=".45" transform="rotate(-11 200 228)"/>
  <path d="M104 302 L296 302 L272 342 L128 342 Z" fill="url(#colStone)"/>
  <ellipse cx="200" cy="302" rx="96" ry="19" fill="#475569"/>
  <ellipse cx="200" cy="300" rx="72" ry="13" fill="#4c1d95" stroke="#e879f9" stroke-width="2"/>
  <ellipse cx="200" cy="300" rx="38" ry="7" fill="#f0abfc" opacity=".75"/>
  <g fill="url(#colGold)" stroke="#92400e" stroke-width="1.5">
    <path d="M200 104 L220 152 L180 152 Z"/><path d="M200 296 L180 250 L220 250 Z"/>
    <path d="M100 200 L150 182 L150 218 Z"/><path d="M300 200 L250 182 L250 218 Z"/>
    <path d="M128 128 L162 146 L140 166 Z"/><path d="M272 128 L260 166 L238 146 Z"/>
  </g>
  <circle cx="200" cy="200" r="74" fill="#2e1065" stroke="url(#colGold)" stroke-width="15"/>
  <circle cx="200" cy="200" r="61" fill="url(#colGem)" stroke="#f59e0b" stroke-width="2"/>
  <polygon points="200,152 207,184 234,166 216,193 248,200 216,207 234,234 207,216 200,248 193,216 166,234 184,207 152,200 184,193 166,166 193,184" fill="url(#colStar)" stroke="#fdf4ff" stroke-width="1.5"/>
  <circle cx="200" cy="200" r="21" fill="#f0abfc" opacity=".45"/>
  <circle cx="200" cy="200" r="10" fill="#ffffff"/>
  <g fill="#e879f9" stroke="url(#colGold)" stroke-width="2">
    <path d="M200 116 L209 128 L200 140 L191 128 Z"/><path d="M200 260 L209 272 L200 284 L191 272 Z"/>
    <path d="M116 200 L128 191 L140 200 L128 209 Z"/><path d="M260 200 L272 191 L284 200 L272 209 Z"/>
  </g>
  <text x="200" y="364" text-anchor="middle" font-family="'Arial Black',Arial,sans-serif" font-size="29" font-weight="900" letter-spacing="3" fill="url(#colSilver)" stroke="#1e293b" stroke-width="1">RELÍQUIAS DO</text>
  <text x="200" y="404" text-anchor="middle" font-family="'Arial Black',Arial,sans-serif" font-size="50" font-weight="900" fill="url(#colTitle)" stroke="#2e1065" stroke-width="2" textLength="362" lengthAdjust="spacingAndGlyphs">CREPÚSCULO</text>
  <path d="M52 418 L178 418 L188 412 L188 424 L178 418 Z M348 418 L222 418 L212 412 L212 424 L222 418 Z" fill="url(#colGold)"/>
  <path d="M200 404 L212 418 L200 432 L188 418 Z" fill="#e879f9" stroke="url(#colGold)" stroke-width="2"/>
</svg>`;
// Interruptor verde/cinza igual ao da imagem. Os dois interruptores da tela
// (o de cima "Ativar na Info" e o do cartão) controlam a mesma escolha.
const colecSwitchHtml = (on) => `<button type="button" role="switch" aria-checked="${on ? 'true' : 'false'}" aria-label="Ativar coleção na info" data-a="colecioninfo" style="flex:none;width:58px;height:34px;border-radius:999px;border:0;padding:3px;background:${on ? '#22c55e' : '#4b5563'};cursor:pointer;display:inline-flex;align-items:center;justify-content:${on ? 'flex-end' : 'flex-start'}"><span style="display:block;width:28px;height:28px;border-radius:50%;background:#fff;box-shadow:0 1px 4px rgba(0,0,0,.45)"></span></button>`;
const colecTradeButtonsHtml = (u) => {
  const jaTemLendario = ownsItem(u, 'aura', COLEC_LENDARIO_UI);
  return `<div class="row mt" style="flex-wrap:wrap;gap:8px">
      <button style="flex:1;min-width:160px;padding:14px 10px;font-size:16px;font-weight:700" data-a="colectrocar" data-id="${COL_CUR}" data-choice="rubi">💎 Trocar por Rubi de Autoridade (+10 ⭐)</button>
      <button style="flex:1;min-width:160px;padding:14px 10px;font-size:16px;font-weight:700" data-a="colectrocar" data-id="${COL_CUR}" data-choice="lendario">🌇 Trocar por item lendário${jaTemLendario ? ' (já tem: vira Rubi)' : ''}</button>
    </div>`;
};
// Cartão grande da coleção (visual da imagem). profile=true é a versão que
// aparece na informação/perfil quando "Ativar na Info" está ligado: só a
// arte e o progresso, sem interruptor nem botão de resgate de outra pessoa.
function colecCardHtml(u, profile = false) {
  const { col, have, total, missing, complete, trades } = colecInfo(u);
  const on = !!u.colecInfoOn;
  const hist = trades ? `<div class="muted mt">✅ Coleção já trocada ${trades}x — dá para completar e trocar de novo!</div>` : '';
  const progress = `<div class="mt"><div style="height:12px;background:rgba(148,163,184,.25);border-radius:999px;overflow:hidden"><div style="height:100%;width:${Math.round((have / total) * 100)}%;background:linear-gradient(90deg,#a855f7,#e879f9);border-radius:999px"></div></div>
    <div class="muted mt">🧩 <b>${have}/${total} peças</b> · faltam <b>${missing}</b> para completar e resgatar a recompensa.</div></div>`;
  const redeem = complete
    ? (profile
      ? `<div class="mt" style="background:#22c55e;color:#fff;border-radius:16px;padding:14px;text-align:center"><b style="font-size:18px">🎁 Coleção Completa!</b><div>Recompensa pronta para resgatar</div></div>`
      : `<button type="button" data-a="colecredeem" style="width:100%;margin-top:14px;background:#22c55e;color:#fff;border:0;border-radius:16px;padding:14px 10px;cursor:pointer"><span style="display:block;font-size:19px;font-weight:800">🎁 Coleção Completa!</span><span style="display:block;font-size:14px;opacity:.92">Resgate sua recompensa</span></button>
      ${S.colecRedeemOpen ? `<div class="muted mt">Escolha a troca (a coleção reseta e você coleta de novo):</div>${colecTradeButtonsHtml(u)}` : ''}`)
    : progress;
  return `<div style="background:rgba(255,255,255,.04);border:1px solid var(--line);border-radius:22px;padding:16px;margin-top:12px">
    <div class="row between" style="align-items:center;gap:10px"><b style="font-size:18px">Coleção: ${esc(col.name)}</b>${profile ? '' : '<button type="button" class="sec" data-a="colecpieces" aria-label="Ver as peças da coleção" style="flex:none;padding:4px 12px;font-size:18px;line-height:1">⋮</button>'}</div>
    <div style="border-radius:18px;overflow:hidden;margin-top:12px;border:1px solid rgba(232,121,249,.35)">${colecArtSvg()}</div>
    ${profile ? '' : `<div class="row between mt" style="align-items:center"><span style="font-size:16px">${on ? 'Ativado' : 'Desativado'}</span>${colecSwitchHtml(on)}</div>`}
    ${redeem}${hist}
  </div>`;
}

// ---------- Baú VIP + revelação animada dos itens (estilo Galaxy) ----------
// Ao abrir um baú, cada item ganho aparece animado na tela com o FORMATO/
// design dele desenhado em SVG (a forma da roupa, do acessório, da aura...),
// um de cada vez, com brilho — igual ao Galaxy. Animação leve (CSS
// transform/opacity) para celular fraco. Vale para Baú VIP, baú da hora,
// baús de evento e Baú Furacão.
function rewardArtSvg(it) {
  const kind = String(it?.kind || ''), id = String(it?.id || ''), name = String(it?.name || '');
  const color = /^#[0-9a-f]{6}$/i.test(it?.color || '') ? it.color : '#f59e0b';
  const em = esc(it?.emoji || '🎁');
  const gold = '#facc15', gold2 = '#b45309', dark = '#1e1b4b', white = '#fff7ed';
  const star = (cx, cy, r, fill) => `<polygon points="${cx},${cy - r} ${cx + r * 0.28},${cy - r * 0.28} ${cx + r},${cy} ${cx + r * 0.28},${cy + r * 0.28} ${cx},${cy + r} ${cx - r * 0.28},${cy + r * 0.28} ${cx - r},${cy} ${cx - r * 0.28},${cy - r * 0.28}" fill="${fill}"/>`;
  const crown = (cx, cy, w, fill) => `<path d="M${cx - w / 2} ${cy + w * 0.28} L${cx - w / 2} ${cy - w * 0.18} L${cx - w * 0.22} ${cy + w * 0.02} L${cx} ${cy - w * 0.38} L${cx + w * 0.22} ${cy + w * 0.02} L${cx + w / 2} ${cy - w * 0.18} L${cx + w / 2} ${cy + w * 0.28} Z" fill="${fill}" stroke="${gold2}" stroke-width="3" stroke-linejoin="round"/><rect x="${cx - w / 2}" y="${cy + w * 0.28}" width="${w}" height="${w * 0.16}" rx="4" fill="${gold2}"/>`;
  let body = '';
  if (id === 'roupa_vip_terno_safira') {
    body = `<path d="M52 34 L70 24 L80 42 L90 24 L108 34 L118 58 L104 64 L104 132 L56 132 L56 64 L42 58 Z" fill="#1d4ed8" stroke="#172554" stroke-width="4" stroke-linejoin="round"/>
      <path d="M70 24 L80 42 L90 24 L86 78 L80 92 L74 78 Z" fill="${white}"/><path d="M70 24 L80 42 L74 78 L62 42 Z" fill="#172554"/><path d="M90 24 L80 42 L86 78 L98 42 Z" fill="#172554"/>
      <path d="M62 42 L74 78 M98 42 L86 78" stroke="${gold}" stroke-width="4" fill="none"/><circle cx="80" cy="102" r="4" fill="${gold}"/><circle cx="80" cy="118" r="4" fill="${gold}"/>
      ${crown(97, 58, 26, gold)}<rect x="56" y="126" width="48" height="7" fill="${gold}"/>`;
  } else if (id === 'roupa_vip_vestido_rubi') {
    body = `<path d="M64 26 Q80 38 96 26 L92 62 L118 132 Q80 144 42 132 L68 62 Z" fill="#be123c" stroke="#4c0519" stroke-width="4" stroke-linejoin="round"/>
      <path d="M68 62 L52 132 M80 66 L80 138 M92 62 L108 132" stroke="#fb7185" stroke-width="4" fill="none" opacity=".75"/>
      <rect x="64" y="58" width="32" height="10" rx="5" fill="${gold}"/><polygon points="80,52 90,63 80,76 70,63" fill="#67e8f9" stroke="${white}" stroke-width="2"/>
      ${star(58, 104, 8, gold)}${star(102, 112, 7, gold)}${star(80, 122, 6, white)}`;
  } else if (id === 'cetro_vip_estrela_real') {
    body = `<path d="M58 138 L96 54" stroke="${gold2}" stroke-width="11" stroke-linecap="round"/><path d="M58 138 L96 54" stroke="${gold}" stroke-width="5" stroke-linecap="round"/>
      <circle cx="52" cy="144" r="9" fill="${gold}" stroke="${gold2}" stroke-width="3"/>${star(104, 42, 34, gold)}${star(104, 42, 18, '#fef08a')}
      <circle cx="104" cy="42" r="8" fill="#be123c" stroke="${white}" stroke-width="2"/>${crown(104, 16, 34, gold)}${star(48, 52, 9, white)}${star(126, 92, 8, white)}`;
  } else if (id === 'asas_vip_fenix_dourada') {
    const wing = (sx) => `<g transform="translate(80 84) scale(${sx} 1)"><path d="M4 -8 Q48 -58 72 -52 Q58 -28 66 -12 Q44 -18 48 2 Q28 -8 30 14 Q14 2 4 16 Z" fill="#f59e0b" stroke="#92400e" stroke-width="3" stroke-linejoin="round"/><path d="M8 8 Q38 -28 58 -30 Q46 -12 52 0 Q34 -4 36 12 Q20 4 8 22 Z" fill="#dc2626" opacity=".88"/><path d="M10 24 Q30 2 44 2 Q34 14 38 24 Q24 18 12 34 Z" fill="${gold}"/></g>`;
    body = `${wing(-1)}${wing(1)}<ellipse cx="80" cy="88" rx="13" ry="30" fill="#7c2d12"/>${crown(80, 48, 38, gold)}${star(80, 92, 12, white)}`;
  } else if (id === 'aura_vip_coroa_solar' || kind === 'aura') {
    const rays = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return `<path d="M${80 + Math.cos(a) * 48} ${80 + Math.sin(a) * 48} L${80 + Math.cos(a) * 66} ${80 + Math.sin(a) * 66}" stroke="${color}" stroke-width="6" stroke-linecap="round" opacity=".8"/>`; }).join('');
    body = `${rays}<ellipse cx="80" cy="84" rx="58" ry="24" fill="none" stroke="${color}" stroke-width="6" opacity=".85" transform="rotate(-14 80 84)"/>
      <ellipse cx="80" cy="84" rx="48" ry="52" fill="none" stroke="${gold}" stroke-width="4" opacity=".65"/>
      <circle cx="80" cy="80" r="34" fill="${dark}" opacity=".72" stroke="${color}" stroke-width="4"/>
      ${id === 'aura_vip_coroa_solar' ? crown(80, 76, 58, gold) + star(80, 108, 11, white) : `<text x="80" y="96" text-anchor="middle" font-size="42">${em}</text>`}
      ${star(34, 42, 9, white)}${star(126, 48, 8, gold)}${star(122, 118, 9, white)}${star(38, 120, 7, gold)}`;
  } else if (kind === 'roupa' || kind === 'traje') {
    if (/calca|calça/i.test(id + name)) {
      body = `<path d="M54 28 L106 28 L112 132 L88 132 L80 70 L72 132 L48 132 Z" fill="${color}" stroke="${dark}" stroke-width="4" stroke-linejoin="round"/><rect x="54" y="28" width="52" height="12" fill="${gold}"/>${star(64, 92, 8, white)}${star(98, 108, 7, gold)}<path d="M80 44 L80 66" stroke="${white}" stroke-width="4" opacity=".6"/>`;
    } else if (/bota/i.test(id + name)) {
      body = `<path d="M48 30 L74 30 L74 96 L104 108 L104 128 L46 128 Z M92 30 L118 30 L118 96 L146 108 L146 128 L90 128 Z" fill="${color}" stroke="${dark}" stroke-width="4" stroke-linejoin="round" transform="translate(-12 0)"/><rect x="36" y="122" width="62" height="10" fill="${gold}"/><rect x="80" y="122" width="62" height="10" fill="${gold}"/>${star(58, 66, 9, white)}${star(102, 66, 9, white)}<ellipse cx="80" cy="142" rx="52" ry="8" fill="${color}" opacity=".45"/>`;
    } else if (/armadura/i.test(id + name)) {
      body = `<path d="M50 36 L68 24 L92 24 L110 36 L122 62 L106 70 L106 132 L54 132 L54 70 L38 62 Z" fill="${color}" stroke="${gold2}" stroke-width="4" stroke-linejoin="round"/><path d="M54 70 L106 70 M54 100 L106 100" stroke="${gold}" stroke-width="5"/>${star(80, 52, 15, gold)}<circle cx="80" cy="86" r="9" fill="#38bdf8" stroke="${white}" stroke-width="2"/><path d="M62 116 L98 116" stroke="${gold}" stroke-width="6"/>`;
    } else if (/vestido|saia/i.test(name)) {
      body = `<path d="M64 26 Q80 38 96 26 L92 62 L118 132 Q80 144 42 132 L68 62 Z" fill="${color}" stroke="${dark}" stroke-width="4" stroke-linejoin="round"/><rect x="64" y="58" width="32" height="9" rx="4" fill="${gold}"/><path d="M68 66 L54 130 M92 66 L106 130" stroke="${white}" stroke-width="4" opacity=".45"/>`;
    } else {
      body = `<path d="M52 34 L70 24 L80 42 L90 24 L108 34 L118 58 L104 64 L104 132 L56 132 L56 64 L42 58 Z" fill="${color}" stroke="${dark}" stroke-width="4" stroke-linejoin="round"/><path d="M70 24 L80 42 L90 24" fill="none" stroke="${gold}" stroke-width="5"/><rect x="56" y="118" width="48" height="8" fill="${gold}" opacity=".85"/>${star(80, 82, 13, white)}`;
    }
  } else if (kind === 'acessorio') {
    if (/coroa|crown/i.test(id + name)) body = `${crown(80, 78, 96, gold)}<circle cx="52" cy="88" r="7" fill="#38bdf8"/><circle cx="80" cy="94" r="8" fill="#be123c"/><circle cx="108" cy="88" r="7" fill="#a855f7"/>${star(80, 48, 13, white)}`;
    else if (/mascara|mask/i.test(id + name)) body = `<path d="M34 58 Q80 34 126 58 L118 104 Q80 126 42 104 Z" fill="${color}" stroke="${dark}" stroke-width="4"/><ellipse cx="60" cy="76" rx="13" ry="8" fill="${dark}"/><ellipse cx="100" cy="76" rx="13" ry="8" fill="${dark}"/><path d="M52 52 L42 26 L68 42 M108 52 L118 26 L92 42" fill="${color}" stroke="${dark}" stroke-width="4" stroke-linejoin="round"/>`;
    else if (/asa|wing/i.test(id + name)) body = `<path d="M76 82 Q30 28 14 42 Q30 62 20 78 Q42 78 38 98 Q58 92 76 112 Z M84 82 Q130 28 146 42 Q130 62 140 78 Q118 78 122 98 Q102 92 84 112 Z" fill="${color}" stroke="${dark}" stroke-width="4" stroke-linejoin="round"/><ellipse cx="80" cy="92" rx="10" ry="26" fill="${dark}"/>`;
    else if (/espada|sword/i.test(id + name)) body = `<path d="M48 128 L112 42 L124 30 L118 54 L62 132 Z" fill="#e2e8f0" stroke="#64748b" stroke-width="4" stroke-linejoin="round"/><path d="M42 112 L64 134" stroke="${gold}" stroke-width="10" stroke-linecap="round"/><path d="M38 138 L54 122" stroke="#451a03" stroke-width="11" stroke-linecap="round"/>`;
    else if (/bone|chapeu|cartola|hat|cap/i.test(id + name)) body = `<path d="M42 92 Q46 42 80 40 Q114 42 118 92 Z" fill="${color}" stroke="${dark}" stroke-width="4"/><ellipse cx="80" cy="98" rx="58" ry="13" fill="${color}" stroke="${dark}" stroke-width="4"/><rect x="42" y="82" width="76" height="12" fill="${gold}"/>${star(80, 64, 13, white)}`;
    else if (/pingente|lua|moon/i.test(id + name)) body = `<path d="M52 24 Q80 62 108 24" fill="none" stroke="${gold}" stroke-width="5"/><path d="M96 62 Q62 78 72 112 Q80 136 110 128 Q82 118 84 92 Q86 70 96 62 Z" fill="${gold}" stroke="${gold2}" stroke-width="4" stroke-linejoin="round"/>${star(112, 92, 11, white)}`;
    else if (/cesta|basket/i.test(id + name)) body = `<path d="M42 76 L118 76 L108 132 L52 132 Z" fill="#92400e" stroke="#451a03" stroke-width="4" stroke-linejoin="round"/><path d="M52 76 Q80 28 108 76" fill="none" stroke="#92400e" stroke-width="8"/><circle cx="58" cy="68" r="13" fill="#f472b6"/><circle cx="80" cy="60" r="14" fill="${gold}"/><circle cx="102" cy="68" r="13" fill="#a78bfa"/>`;
    else if (/oculos|visor/i.test(id + name)) body = `<rect x="28" y="62" width="44" height="34" rx="14" fill="${dark}" stroke="${color}" stroke-width="6"/><rect x="88" y="62" width="44" height="34" rx="14" fill="${dark}" stroke="${color}" stroke-width="6"/><path d="M72 74 Q80 66 88 74" stroke="${gold}" stroke-width="6" fill="none"/>`;
    else if (/fone|headset/i.test(id + name)) body = `<path d="M42 104 L42 78 Q42 34 80 34 Q118 34 118 78 L118 104" fill="none" stroke="${color}" stroke-width="12"/><rect x="28" y="88" width="28" height="44" rx="12" fill="${dark}" stroke="${color}" stroke-width="5"/><rect x="104" y="88" width="28" height="44" rx="12" fill="${dark}" stroke="${color}" stroke-width="5"/>`;
    else if (/capacete/i.test(id + name)) body = `<path d="M34 92 Q36 34 80 32 Q124 34 126 92 L112 92 Q110 58 80 56 Q50 58 48 92 Z" fill="${color}" stroke="${dark}" stroke-width="4"/><rect x="46" y="78" width="68" height="18" rx="8" fill="${dark}"/><rect x="52" y="83" width="56" height="8" rx="4" fill="#67e8f9"/>${star(80, 46, 11, gold)}`;
    else if (/capa/i.test(id + name)) body = `<path d="M56 28 Q80 42 104 28 L124 132 Q80 118 36 132 Z" fill="${color}" stroke="${dark}" stroke-width="4" stroke-linejoin="round"/><path d="M56 28 Q80 42 104 28" fill="none" stroke="${gold}" stroke-width="7"/>${star(80, 76, 14, gold)}${star(58, 108, 8, white)}${star(102, 108, 8, white)}`;
    else if (/cajado|cetro/i.test(id + name)) body = `<path d="M58 140 L98 56" stroke="${gold2}" stroke-width="11" stroke-linecap="round"/><path d="M58 140 L98 56" stroke="${gold}" stroke-width="5" stroke-linecap="round"/>${star(106, 44, 32, color)}${star(106, 44, 17, white)}<circle cx="52" cy="146" r="9" fill="${gold}" stroke="${gold2}" stroke-width="3"/>`;
    else if (/portal/i.test(id + name)) body = `<ellipse cx="80" cy="80" rx="46" ry="62" fill="${dark}" stroke="${color}" stroke-width="9"/><ellipse cx="80" cy="80" rx="32" ry="48" fill="none" stroke="${gold}" stroke-width="4" opacity=".85"/><path d="M62 44 Q96 62 70 88 Q52 108 84 122" fill="none" stroke="${color}" stroke-width="6" stroke-linecap="round"/>${star(34, 36, 9, white)}${star(128, 52, 8, gold)}${star(122, 122, 9, white)}`;
    else if (/trono|sofa|sofá|poltrona|cadeira/i.test(id + name)) body = `<path d="M46 132 L46 44 Q46 28 62 28 L98 28 Q114 28 114 44 L114 132 L98 132 L98 96 L62 96 L62 132 Z" fill="${color}" stroke="${dark}" stroke-width="4" stroke-linejoin="round"/><rect x="38" y="88" width="84" height="18" rx="8" fill="${color}" stroke="${dark}" stroke-width="4"/><rect x="54" y="38" width="52" height="44" rx="10" fill="${dark}" opacity=".35"/>${/trono/i.test(id + name) ? crown(80, 24, 52, gold) : star(80, 60, 12, gold)}<rect x="42" y="130" width="76" height="8" fill="${gold}"/>`;
    else if (/tapete/i.test(id + name)) body = `<path d="M22 104 Q52 84 80 100 Q108 116 138 96 L132 122 Q104 140 78 126 Q50 112 28 128 Z" fill="${color}" stroke="${gold}" stroke-width="5" stroke-linejoin="round"/><path d="M34 108 Q80 92 126 104" fill="none" stroke="${gold}" stroke-width="4"/>${star(80, 66, 13, gold)}${star(44, 52, 8, white)}${star(116, 48, 9, white)}`;
    else if (/hoverboard|prancha/i.test(id + name)) body = `<path d="M20 104 Q80 84 140 104 L132 122 Q80 106 28 122 Z" fill="${color}" stroke="${dark}" stroke-width="4" stroke-linejoin="round"/><path d="M34 106 Q80 94 126 106" fill="none" stroke="${gold}" stroke-width="5"/><ellipse cx="80" cy="136" rx="46" ry="9" fill="${color}" opacity=".5"/>${star(80, 62, 13, gold)}${star(46, 44, 8, white)}${star(114, 40, 9, white)}`;
    else if (/disco_voador|disco voador/i.test(id + name)) body = `<ellipse cx="80" cy="92" rx="62" ry="24" fill="${color}" stroke="${gold2}" stroke-width="4"/><path d="M48 84 Q58 48 80 48 Q102 48 112 84 Z" fill="#a5f3fc" stroke="${dark}" stroke-width="4"/><circle cx="44" cy="98" r="6" fill="${white}"/><circle cx="80" cy="106" r="6" fill="${white}"/><circle cx="116" cy="98" r="6" fill="${white}"/><path d="M58 116 L48 142 M102 116 L112 142" stroke="${gold}" stroke-width="5" stroke-linecap="round" opacity=".7"/>`;
    else if (/nave/i.test(id + name)) body = `<path d="M80 18 Q102 52 100 96 L60 96 Q58 52 80 18 Z" fill="${color}" stroke="${dark}" stroke-width="4" stroke-linejoin="round"/><circle cx="80" cy="62" r="13" fill="#67e8f9" stroke="${dark}" stroke-width="4"/><path d="M60 92 L36 124 L62 118 M100 92 L124 124 L98 118" fill="${color}" stroke="${dark}" stroke-width="4" stroke-linejoin="round"/><path d="M68 118 Q80 148 92 118 Q80 130 68 118 Z" fill="#fb923c"/>${star(42, 44, 8, white)}${star(120, 58, 9, gold)}`;
    else if (/moto/i.test(id + name)) body = `<circle cx="46" cy="112" r="24" fill="none" stroke="${color}" stroke-width="9"/><circle cx="116" cy="112" r="24" fill="none" stroke="${color}" stroke-width="9"/><path d="M46 112 L76 74 L104 78 L116 112 M76 74 L64 112 M104 78 L112 58" fill="none" stroke="${color}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><path d="M62 66 L92 62" stroke="${gold}" stroke-width="10" stroke-linecap="round"/>${star(122, 44, 9, white)}`;
    else if (/satelite|satélite/i.test(id + name)) body = `<rect x="62" y="62" width="38" height="34" rx="7" fill="${color}" stroke="${dark}" stroke-width="4" transform="rotate(-18 80 80)"/><rect x="12" y="58" width="42" height="28" rx="5" fill="#2563eb" stroke="${dark}" stroke-width="4" transform="rotate(-18 33 72)"/><rect x="106" y="70" width="42" height="28" rx="5" fill="#2563eb" stroke="${dark}" stroke-width="4" transform="rotate(-18 127 84)"/><path d="M84 58 L104 30" stroke="${gold}" stroke-width="5" stroke-linecap="round"/>${star(110, 26, 10, gold)}`;
    else if (/planeta/i.test(id + name)) body = `<circle cx="80" cy="80" r="40" fill="${color}" stroke="${dark}" stroke-width="4"/><path d="M48 66 Q72 52 92 66 Q112 78 104 98 Q78 112 54 96 Q42 80 48 66 Z" fill="#34d399" opacity=".85"/><ellipse cx="80" cy="86" rx="64" ry="17" fill="none" stroke="${gold}" stroke-width="6" transform="rotate(-14 80 86)"/>${star(36, 36, 8, white)}${star(126, 44, 9, gold)}`;
    else if (/escudo/i.test(id + name)) body = `<path d="M80 22 L124 38 L118 92 Q108 124 80 140 Q52 124 42 92 L36 38 Z" fill="${color}" opacity=".8" stroke="${white}" stroke-width="5" stroke-linejoin="round"/><path d="M80 36 L110 47 L105 88 Q98 112 80 124 Q62 112 55 88 L50 47 Z" fill="${dark}" opacity=".35"/>${star(80, 80, 17, gold)}`;
    else if (/livro/i.test(id + name)) body = `<path d="M80 42 Q58 28 34 36 L34 126 Q58 118 80 132 Q102 118 126 126 L126 36 Q102 28 80 42 Z" fill="${color}" stroke="${dark}" stroke-width="4" stroke-linejoin="round"/><path d="M80 42 L80 132" stroke="${gold}" stroke-width="5"/><path d="M46 56 Q62 50 72 58 M46 78 Q62 72 72 80 M88 58 Q104 50 114 56 M88 80 Q104 72 114 78" stroke="${white}" stroke-width="4" fill="none" opacity=".8"/>${star(80, 30, 11, gold)}`;
    else if (/relogio|relógio/i.test(id + name)) body = `<circle cx="80" cy="84" r="48" fill="${dark}" stroke="${gold}" stroke-width="8"/><circle cx="80" cy="84" r="36" fill="${color}" opacity=".45"/><path d="M80 84 L80 56 M80 84 L102 96" stroke="${white}" stroke-width="7" stroke-linecap="round"/><circle cx="80" cy="84" r="7" fill="${gold}"/>${star(80, 24, 10, gold)}${star(34, 44, 7, white)}${star(126, 44, 7, white)}`;
    else if (/cubo/i.test(id + name)) body = `<path d="M80 28 L126 54 L126 108 L80 134 L34 108 L34 54 Z" fill="${color}" opacity=".75" stroke="${white}" stroke-width="4" stroke-linejoin="round"/><path d="M34 54 L80 80 L126 54 M80 80 L80 134" stroke="${white}" stroke-width="4" fill="none"/>${star(80, 80, 13, gold)}`;
    else if (/orbe|cristal|diamante|reliquia|relíquia|coracao|coração/i.test(id + name)) body = `<polygon points="80,22 118,62 80,140 42,62" fill="${color}" stroke="${white}" stroke-width="4" stroke-linejoin="round"/><path d="M42 62 L118 62 M80 22 L62 62 L80 140 M80 22 L98 62 L80 140" stroke="${white}" stroke-width="3" fill="none" opacity=".75"/><ellipse cx="80" cy="82" rx="58" ry="18" fill="none" stroke="${gold}" stroke-width="5" transform="rotate(-16 80 82)"/>${star(40, 38, 9, white)}${star(122, 104, 8, gold)}`;
    else if (/mochila/i.test(id + name)) body = `<rect x="46" y="42" width="68" height="88" rx="18" fill="${color}" stroke="${dark}" stroke-width="4"/><rect x="60" y="92" width="40" height="28" rx="9" fill="${dark}" opacity=".4"/><path d="M62 42 Q80 20 98 42" fill="none" stroke="${gold}" stroke-width="7"/>${star(80, 70, 14, gold)}`;
    else if (/anel|colar|pulseira/i.test(id + name)) body = `<circle cx="80" cy="92" r="38" fill="none" stroke="${gold}" stroke-width="11"/>${star(80, 42, 20, color)}${star(80, 42, 10, white)}<circle cx="48" cy="66" r="6" fill="${color}"/><circle cx="112" cy="66" r="6" fill="${color}"/>`;
    else body = `<polygon points="80,24 126,58 108,130 52,130 34,58" fill="${color}" stroke="${gold}" stroke-width="5" stroke-linejoin="round"/><text x="80" y="102" text-anchor="middle" font-size="54">${em}</text>`;
  } else if (kind === 'peca') {
    body = `<path d="M48 42 L72 42 Q72 24 88 24 Q104 24 104 42 L116 42 L116 66 Q134 66 134 82 Q134 98 116 98 L116 126 L88 126 Q88 108 72 108 Q56 108 56 126 L36 126 L36 98 Q18 98 18 82 Q18 66 36 66 L36 42 Z" fill="${color}" stroke="${dark}" stroke-width="4" stroke-linejoin="round" transform="translate(4 4) scale(.92)"/><text x="80" y="98" text-anchor="middle" font-size="46">${em}</text>`;
  } else if (kind === 'pet') {
    const asasPet = /dragao|dragão|fenix|fênix|fantasma/i.test(id + name)
      ? `<path d="M64 78 Q24 30 12 48 Q30 62 22 82 Q46 76 52 96 Z M96 78 Q136 30 148 48 Q130 62 138 82 Q114 76 108 96 Z" fill="${color}" opacity=".65" stroke="${dark}" stroke-width="3" stroke-linejoin="round"/>` : '';
    const chifrePet = /unicornio|unicórnio/i.test(id + name) ? `<path d="M104 34 L116 12 L120 40 Z" fill="${gold}" stroke="${gold2}" stroke-width="3"/>` : '';
    body = `${asasPet}<ellipse cx="76" cy="98" rx="42" ry="27" fill="${color}" stroke="${dark}" stroke-width="4"/><circle cx="112" cy="72" r="24" fill="${color}" stroke="${dark}" stroke-width="4"/><path d="M96 56 L90 34 L108 48 M122 54 L128 34 L134 56" fill="${color}" stroke="${dark}" stroke-width="3" stroke-linejoin="round"/>${chifrePet}<circle cx="118" cy="70" r="4" fill="${dark}"/><path d="M38 92 Q16 84 20 62" fill="none" stroke="${color}" stroke-width="10" stroke-linecap="round"/><path d="M54 120 L50 142 M72 122 L70 142 M94 120 L98 142" stroke="${dark}" stroke-width="9" stroke-linecap="round"/><text x="72" y="108" text-anchor="middle" font-size="30">${em}</text>${star(40, 38, 9, gold)}${star(128, 34, 8, white)}`;
  } else if (kind === 'rato') {
    body = `<ellipse cx="80" cy="128" rx="58" ry="15" fill="#120b08"/><ellipse cx="80" cy="124" rx="58" ry="15" fill="none" stroke="#92400e" stroke-width="7"/>
      <circle cx="52" cy="48" r="20" fill="#94a3b8" stroke="${dark}" stroke-width="4"/><circle cx="108" cy="48" r="20" fill="#94a3b8" stroke="${dark}" stroke-width="4"/>
      <circle cx="52" cy="48" r="10" fill="#f9a8d4"/><circle cx="108" cy="48" r="10" fill="#f9a8d4"/>
      <ellipse cx="80" cy="88" rx="42" ry="44" fill="#a8b2c4" stroke="${dark}" stroke-width="4"/>
      <circle cx="64" cy="80" r="5" fill="${dark}"/><circle cx="96" cy="80" r="5" fill="${dark}"/>
      <path d="M62 102 Q80 118 98 102 L88 124 L72 124 Z" fill="#fff7ed" stroke="${dark}" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="80" cy="104" r="7" fill="#ec4899"/><rect x="74" y="116" width="12" height="15" rx="2" fill="#ffffff" stroke="${dark}" stroke-width="2"/>
      <path d="M34 104 L58 108 M36 118 L58 114 M126 104 L102 108 M124 118 L102 114" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>
      <path d="M112 118 L142 104 L138 134 Z" fill="#facc15" stroke="#b45309" stroke-width="3" stroke-linejoin="round"/><circle cx="128" cy="118" r="5" fill="#b45309"/>`;
  } else if (kind === 'bau') {
    body = `<path d="M34 72 Q38 38 80 38 Q122 38 126 72 L126 82 L34 82 Z" fill="${id === 'bau_vip' ? '#7c2d12' : color}" stroke="${dark}" stroke-width="4"/><rect x="34" y="82" width="92" height="52" rx="8" fill="${id === 'bau_vip' ? '#92400e' : color}" stroke="${dark}" stroke-width="4"/><rect x="34" y="82" width="92" height="10" fill="${gold}"/><rect x="70" y="76" width="20" height="28" rx="5" fill="${gold}" stroke="${gold2}" stroke-width="3"/><circle cx="80" cy="90" r="5" fill="${dark}"/>${id === 'bau_vip' ? crown(80, 48, 44, gold) : `<text x="80" y="66" text-anchor="middle" font-size="30">${em}</text>`}`;
  } else if (kind === 'cosmos') {
    body = `<circle cx="58" cy="102" r="30" fill="#f59e0b" stroke="${gold2}" stroke-width="5"/><circle cx="102" cy="102" r="30" fill="${gold}" stroke="${gold2}" stroke-width="5"/><circle cx="80" cy="66" r="34" fill="#fde68a" stroke="${gold2}" stroke-width="5"/>${star(80, 66, 17, '#b45309')}<text x="58" y="112" text-anchor="middle" font-size="24" font-weight="900" fill="#92400e">C</text><text x="102" y="112" text-anchor="middle" font-size="24" font-weight="900" fill="#92400e">C</text>`;
  } else if (kind === 'unigema' || kind === 'rubi' || kind === 'fuga_diamante') {
    body = `<polygon points="80,24 122,62 80,140 38,62" fill="${kind === 'rubi' ? '#e11d48' : '#22d3ee'}" stroke="${white}" stroke-width="4" stroke-linejoin="round"/><path d="M38 62 L122 62 M80 24 L62 62 L80 140 M80 24 L98 62 L80 140" stroke="${white}" stroke-width="3" fill="none" opacity=".75"/>${star(52, 42, 9, white)}${star(116, 96, 8, white)}`;
  } else if (kind === 'star') {
    body = `${star(80, 80, 58, gold)}${star(80, 80, 36, '#fef08a')}<circle cx="80" cy="80" r="10" fill="${white}"/>`;
  } else if (kind === 'chave') {
    body = `<circle cx="58" cy="58" r="28" fill="none" stroke="${gold}" stroke-width="12"/><path d="M78 78 L126 126 M108 108 L126 96 M96 96 L112 84" stroke="${gold}" stroke-width="12" stroke-linecap="round"/>`;
  } else {
    body = `<rect x="42" y="66" width="76" height="66" rx="8" fill="${color}" stroke="${dark}" stroke-width="4"/><rect x="34" y="48" width="92" height="24" rx="8" fill="${gold}" stroke="${gold2}" stroke-width="3"/><rect x="74" y="48" width="12" height="84" fill="${gold}"/><text x="80" y="116" text-anchor="middle" font-size="38">${em}</text>`;
  }
  const ratBadge = id.includes('_rato_')
    ? `<g aria-hidden="true"><circle cx="128" cy="126" r="21" fill="#171126" stroke="#facc15" stroke-width="3"/><circle cx="119" cy="114" r="7" fill="#94a3b8"/><circle cx="137" cy="114" r="7" fill="#94a3b8"/><circle cx="119" cy="114" r="3.5" fill="#f9a8d4"/><circle cx="137" cy="114" r="3.5" fill="#f9a8d4"/><ellipse cx="128" cy="128" rx="13" ry="12" fill="#a8b2c4"/><circle cx="123" cy="126" r="2" fill="#111827"/><circle cx="133" cy="126" r="2" fill="#111827"/><circle cx="128" cy="133" r="3" fill="#ec4899"/><path d="M104 140 L122 132 L120 148 Z" fill="#facc15" stroke="#b45309" stroke-width="2"/></g>`
    : '';
  return `<svg viewBox="0 0 160 160" role="img" aria-label="${esc(name || 'Item ganho')}" style="display:block;width:100%;height:auto;filter:drop-shadow(0 8px 14px rgba(0,0,0,.45))">${body}${ratBadge}</svg>`;
}
function ensureChestRevealStyle() {
  if (document.getElementById('chestreveal-style')) return;
  const st = document.createElement('style');
  st.id = 'chestreveal-style';
  st.textContent = `
    @keyframes crvFade{from{opacity:0}to{opacity:1}}
    @keyframes crvPanel{0%{opacity:0;transform:translateY(26px) scale(.92)}100%{opacity:1;transform:none}}
    @keyframes crvRays{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}
    @keyframes crvChest{0%{transform:scale(.55) rotate(-7deg)}55%{transform:scale(1.14) rotate(4deg)}100%{transform:scale(1) rotate(0)}}
    @keyframes crvItem{0%{opacity:0;transform:translateY(34px) scale(.3) rotate(-9deg)}60%{opacity:1;transform:translateY(-7px) scale(1.1) rotate(3deg)}100%{opacity:1;transform:none}}
    @keyframes crvGlow{0%,100%{box-shadow:0 0 0 rgba(250,204,21,0)}50%{box-shadow:0 0 26px rgba(250,204,21,.75)}}
    @keyframes crvSpark{0%,100%{opacity:.15;transform:scale(.6)}50%{opacity:1;transform:scale(1.35)}}
    .crv-ov{position:fixed;inset:0;z-index:10000;background:rgba(4,3,18,.88);display:flex;align-items:center;justify-content:center;padding:14px;animation:crvFade .22s ease-out}
    .crv-panel{position:relative;width:min(560px,100%);max-height:94vh;overflow:auto;border-radius:26px;padding:20px 16px 16px;text-align:center;background:linear-gradient(165deg,#2e1065,#17112e 58%,#3b2503);border:2px solid rgba(250,204,21,.75);box-shadow:0 24px 70px rgba(0,0,0,.65);animation:crvPanel .38s cubic-bezier(.2,1.35,.35,1)}
    .crv-panel.vip{background:linear-gradient(165deg,#451a03,#1c1005 45%,#713f12);border-color:#facc15}
    .crv-panel.rato{background:linear-gradient(165deg,#365314,#171126 55%,#713f12);border-color:#facc15}
    .crv-rays{position:absolute;left:50%;top:86px;width:430px;height:430px;margin:-215px 0 0 -215px;border-radius:50%;background:repeating-conic-gradient(from 0deg,rgba(250,204,21,.20) 0 9deg,transparent 9deg 22deg);animation:crvRays 18s linear infinite;pointer-events:none}
    .crv-chest{position:relative;width:118px;margin:0 auto;animation:crvChest .62s cubic-bezier(.2,1.5,.35,1)}
    .crv-title{position:relative;margin:6px 0 2px;font-size:25px;line-height:1.15;color:#fff}
    .crv-sub{position:relative;color:#fde68a;margin-bottom:12px}
    .crv-grid{position:relative;display:grid;grid-template-columns:repeat(auto-fit,minmax(104px,1fr));gap:10px}
    .crv-item{opacity:0;border:1px solid rgba(250,204,21,.55);border-radius:18px;padding:10px 8px;background:radial-gradient(circle at 50% 34%,rgba(250,204,21,.28),rgba(255,255,255,.045) 68%);animation:crvItem .58s cubic-bezier(.2,1.45,.35,1) forwards,crvGlow 1.5s ease-in-out .65s 2}
    .crv-art{width:min(112px,100%);margin:0 auto}
    .crv-name{display:block;margin-top:5px;line-height:1.22;color:#fff}
    .crv-rarity{display:inline-block;margin-top:6px;padding:2px 8px;border-radius:999px;background:rgba(250,204,21,.2);border:1px solid rgba(250,204,21,.65);color:#fde68a;font-size:11px;font-weight:800}
    .crv-spark{position:absolute;color:#fef08a;animation:crvSpark 1.15s ease-in-out infinite;pointer-events:none}
    .crv-collect{position:relative;width:100%;margin-top:16px;padding:15px 10px;border:0;border-radius:16px;background:linear-gradient(90deg,#f59e0b,#facc15);color:#451a03;font-size:18px;font-weight:900;cursor:pointer}
    @media (prefers-reduced-motion:reduce){.crv-ov,.crv-panel,.crv-rays,.crv-chest,.crv-item,.crv-spark{animation-duration:.01s!important;animation-delay:0s!important;animation-iteration-count:1!important}}
  `;
  document.head.appendChild(st);
}
function chestRewardItems(r) {
  if (Array.isArray(r?.rewardItems) && r.rewardItems.length) return r.rewardItems;
  return (r?.rewards || []).map((txt) => {
    const parts = String(txt).trim().split(/\s+/);
    const emoji = /^[\p{Extended_Pictographic}\uFE0F]+$/u.test(parts[0] || '') ? parts.shift() : '🎁';
    return { kind: 'item', id: '', name: parts.join(' ') || String(txt), emoji, color: '#f59e0b', rarity: '' };
  });
}
function closeChestReveal() { const ov = document.getElementById('chestreveal'); if (ov) ov.remove(); }
function showChestReveal(title, r, theme = 'normal') {
  const items = chestRewardItems(r);
  if (!items.length) return toast((r?.rewards || []).join('\n') || 'Baú aberto!');
  ensureChestRevealStyle();
  closeChestReveal();
  const ov = document.createElement('div');
  ov.id = 'chestreveal';
  ov.className = 'crv-ov';
  const sparks = [[8, 12], [88, 16], [16, 82], [92, 76], [70, 8], [28, 20]].map(([x, y], i) => `<span class="crv-spark" style="left:${x}%;top:${y}%;animation-delay:${i * 0.17}s">✦</span>`).join('');
  ov.innerHTML = `<div class="crv-panel ${theme === 'vip' ? 'vip' : theme === 'rato' ? 'rato' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <div class="crv-rays" aria-hidden="true"></div>${sparks}
    <div class="crv-chest">${rewardArtSvg(theme === 'rato' ? { kind: 'rato', id: 'rato', name: title, emoji: '🐭', color: '#facc15' } : { kind: 'bau', id: theme === 'vip' ? 'bau_vip' : 'bau_comum', name: title, emoji: theme === 'vip' ? '👑' : '🎁', color: '#a855f7' })}</div>
    <h2 class="crv-title">${esc(title)}</h2>
    <div class="crv-sub">${theme === 'vip' ? '👑 Recompensas exclusivas do Baú VIP!' : theme === 'rato' ? '🐭 Você acertou os ratos e ganhou:' : 'Olha o que veio no baú!'}</div>
    <div class="crv-grid">${items.map((it, i) => `<div class="crv-item" style="animation-delay:${Math.min(0.32 + i * 0.12, 1.4).toFixed(2)}s,${Math.min(0.95 + i * 0.12, 2).toFixed(2)}s">
      <div class="crv-art">${rewardArtSvg(it)}</div>
      <b class="crv-name">${esc(it.name || 'Item')}</b>
      ${it.rarity ? `<span class="crv-rarity">${esc(it.rarity)}</span>` : ''}
    </div>`).join('')}</div>
    <button type="button" class="crv-collect" data-a="chestrevealclose">✨ Coletar</button>
  </div>`;
  ov.addEventListener('click', (e) => { if (e.target === ov) closeChestReveal(); });
  document.body.appendChild(ov);
}
function vipChestHtml(u, place = 'menu') {
  const isVip = !!(u.vip || u.vipPermanent);
  const waitMs = !u.vipChestAt || u.vipChestAt - Date.now() > 3600000 ? 0 : Math.max(0, u.vipChestAt + 3600000 - Date.now());
  const totalMin = Math.ceil(waitMs / 60000), h = Math.floor(totalMin / 60), m = totalMin % 60;
  const waitTxt = h && m ? `${h}h ${m} min` : h ? `${h}h` : `${m} min`;
  return `<div id="vipchestbox-${place}" style="margin-top:14px;border:2px solid rgba(250,204,21,.8);border-radius:20px;padding:14px;background:linear-gradient(150deg,rgba(113,63,18,.72),rgba(30,20,5,.92) 58%,rgba(69,26,3,.82));box-shadow:0 0 22px rgba(245,158,11,.28)">
    <div style="display:flex;gap:12px;align-items:center">
      <div style="flex:none;width:82px;${isVip ? '' : 'filter:grayscale(.75);opacity:.62'}">${rewardArtSvg({ kind: 'bau', id: 'bau_vip', name: 'Baú VIP', emoji: '👑', color: '#f59e0b' })}</div>
      <div style="min-width:0">
        <b style="font-size:19px;color:#fde68a">👑 Baú VIP</b>
        <div class="muted" style="margin-top:3px;line-height:1.4">Só para VIP, <b>grátis a cada 1 hora</b>: muitos Cosmos, chance de UniGema, peça da coleção e item exclusivo VIP.</div>
        <small class="muted" style="display:block;margin-top:5px;line-height:1.4">✨ Pode vir: ${esc(BAUS_ITENS_UI.bau_vip)}</small>
      </div>
    </div>
    ${!isVip
      ? `<div class="umodal-warn mt">🔒 <b>👑 Só para VIP</b> — este baú está trancado para você. Peça um código VIP ao Dono e resgate em <b>Menu → Configuração → Resgatar código</b>.</div>
         <button class="w mt" disabled style="opacity:.55">🔒 Baú VIP trancado</button>`
      : waitMs > 0
        ? `<div class="umodal-warn mt">⏳ O próximo Baú VIP grátis abre em <b>${waitTxt}</b>.</div>
           <button class="w mt" disabled style="opacity:.55">👑 Baú VIP em ${waitTxt}</button>`
        : `<button class="w mt" data-a="openvipchest" style="background:linear-gradient(90deg,#f59e0b,#facc15);color:#451a03;border:0;border-radius:14px;padding:14px 10px;font-size:17px;font-weight:900;cursor:pointer">👑 Abrir Baú VIP (grátis)</button>`}
  </div>`;
}

function colecaoHtml(u) {
  const { col, bag, have, total, missing, complete } = colecInfo(u);
  const inv = u.inv || {};
  const chestCards = BAUS_UI.map(([k, img, nm]) => { const n = inv[k] || 0; return `<div class="bau-card k-${k} ${n ? '' : 'locked'}"><img src="${img}" alt="${nm}" loading="lazy" style="width:100%;max-width:160px;aspect-ratio:1;object-fit:contain"><b>${nm}</b><small>${n ? `× ${n}` : 'Nenhum'}</small><small class="muted">✨ Pode vir: ${esc(BAUS_ITENS_UI[k] || '')}</small>${n ? `<button class="sec" data-a="openbau" data-kind="${k}">Abrir</button>` : ''}</div>`; }).join('');
  const furacaoBtn = inv.bau_furacao > 0 ? `<div class="row mt"><button class="sec" data-a="openfuracao">🌪️ Baú Furacão (${inv.bau_furacao})</button></div>` : '';
  const dots = [0, 1, 2, 3, 4].map((i) => `<span style="width:9px;height:9px;border-radius:50%;background:${i === 0 ? '#fff' : 'rgba(148,163,184,.45)'};display:inline-block"></span>`).join('');
  return `<div class="row between" style="align-items:center"><b style="font-size:18px">Ativar na Info</b>${colecSwitchHtml(!!u.colecInfoOn)}</div>
    <div class="muted mt">Você pode add até cinco páginas dos seus itens favoritos</div>
    ${colecCardHtml(u)}
    <div aria-hidden="true" style="display:flex;gap:8px;justify-content:center;margin:14px 0 4px">${dots}</div>
    <button type="button" class="w" data-a="colecminhainfo" style="background:rgba(255,255,255,.05);border:1px solid var(--line);border-radius:16px;padding:15px 10px;color:#22c55e;font-size:17px;font-weight:800;cursor:pointer">Minha info</button>
    <div id="infofavbox">${infoFavoritesHtml(u)}</div>
    <div class="muted mt">${complete ? '🎉 Coleção completa! Toque no botão verde do cartão para resgatar.' : `${have}/${total} peças · faltam ${missing} · saem de baús, da árvore e dos minijogos e podem ser trocadas com jogadores`}</div>
    <div class="colec-grid mt" id="colecgrid">${col.items.map(([id, rar, em, nm]) => {
      const got = bag[id] > 0;
      return `<div class="colec-item ${got ? 'got r-' + rar : 'miss'}" title="${got ? esc(nm) + ' · ' + RAR_NOME[rar] : 'Peça não coletada'}"><span>${got ? em : '❔'}</span><small>${got ? esc(nm) : '???'}${bag[id] > 1 ? ` ×${bag[id]}` : ''}</small></div>`;
    }).join('')}</div>
    ${vipChestHtml(u, 'colec')}
    <div class="bau-grid mt">${chestCards}</div>${furacaoBtn}
    <div class="mt" id="giftbox-menu" style="border-top:1px solid var(--line);padding-top:10px">${giftHtml(u)}</div>`;
}
const giftEquipped = (u, i) =>
  i.type === 'roupa' ? u.outfit === (i.outfitId || i.color)
  : i.type === 'traje' ? u.traje === i.trajeId
  : i.type === 'acessorio' ? u.acc === i.accId
  : i.type === 'aura' ? u.aura === i.auraId
  : i.type === 'penteado' ? u.penteado === i.penteadoId
  : i.type === 'pet' ? u.pet === i.emoji
  : false;
const INFO_FAV_MAX_UI = 30; // 5 páginas × 6 itens
const ITEM_TYPE_UI = { roupa: 'Roupa', traje: 'Traje', acessorio: 'Acessório', aura: 'Aura', pet: 'Pet', penteado: 'Penteado' };
const BAU_EMOJI_UI = { comum: '🎁', bau_furacao: '🌪️', bau_raro: '🪵', bau_mistico: '🔮', bau_lendario: '👑', saco_arvore: '🎄' };
// Todos os itens selecionáveis que a pessoa tem: peças de coleção, itens
// normais da mochila (roupa/traje/acessório/aura/pet) e baús. A mesma lista
// alimenta os favoritos da Info e o enviar presentes.
function selectableItemsUi(u) {
  const { col, bag } = colecInfo(u);
  const inv = u.inv || {};
  const out = [];
  col.items.filter((it) => bag[it[0]] > 0).forEach((it) => out.push({
    ref: `peca:${it[0]}`, emoji: it[2], name: it[3],
    detail: `Peça de coleção · ${RAR_NOME[it[1]] || ''}${bag[it[0]] > 1 ? ` · ×${bag[it[0]]}` : ''}`,
  }));
  (u.items || []).filter((i) => ITEM_TYPE_UI[i.type]).forEach((i) => out.push({
    ref: `item:${i.id}`, emoji: i.emoji || '🎁', name: i.name || i.id,
    detail: `${ITEM_TYPE_UI[i.type]}${giftEquipped(u, i) ? ' · equipado' : ''}`,
  }));
  if (u.chests > 0) out.push({ ref: 'bau:comum', emoji: '🎁', name: 'Baú comum', detail: `Baú · ×${u.chests}` });
  if (inv.bau_furacao > 0) out.push({ ref: 'bau:bau_furacao', emoji: '🌪️', name: 'Baú Furacão', detail: `Baú · ×${inv.bau_furacao}` });
  BAUS_UI.filter(([k]) => inv[k] > 0).forEach(([k, , nm]) => out.push({
    ref: `bau:${k}`, emoji: BAU_EMOJI_UI[k] || '🎁', name: nm, detail: `Baú · ×${inv[k]}`,
  }));
  return out;
}
// Grade de selecionar: tocar marca/desmarca. action recebe data-ref/data-scope.
function selectionGridHtml(items, selected, action, scope) {
  const sel = new Set(selected || []);
  return `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(128px,1fr));gap:8px;margin-top:10px">${items.map((it) => {
    const on = sel.has(it.ref);
    return `<button type="button" aria-pressed="${on ? 'true' : 'false'}" data-a="${action}" data-scope="${scope}" data-ref="${esc(it.ref)}" style="text-align:left;border-radius:14px;padding:10px;cursor:pointer;border:2px solid ${on ? '#22c55e' : 'var(--line)'};background:${on ? 'rgba(34,197,94,.16)' : 'rgba(255,255,255,.04)'};color:inherit">
      <span style="display:flex;align-items:center;gap:7px"><span aria-hidden="true" style="flex:none;width:22px;height:22px;border-radius:6px;display:inline-flex;align-items:center;justify-content:center;border:2px solid ${on ? '#22c55e' : 'rgba(148,163,184,.7)'};background:${on ? '#22c55e' : 'transparent'};color:#fff;font-weight:900">${on ? '✓' : ''}</span><span style="font-size:20px">${it.emoji}</span></span>
      <b style="display:block;margin-top:6px;line-height:1.25">${esc(it.name)}</b>
      <small class="muted" style="display:block;margin-top:2px;line-height:1.3">${esc(it.detail)}</small>
    </button>`;
  }).join('')}</div>`;
}
// Selecionar itens favoritos para mostrar na Info (até 5 páginas de 6).
// Tocar salva na hora na conta; selecionar liga o "Ativar na Info".
function infoFavoritesHtml(u) {
  const items = selectableItemsUi(u);
  const selected = (u.infoFavorites || []).filter((ref) => items.some((it) => it.ref === ref));
  const pages = Math.ceil(selected.length / 6);
  return `<div class="mt" style="border-top:1px solid var(--line);padding-top:12px">
    <b>⭐ Itens favoritos da Info</b>
    <div class="muted mt">Selecione itens de coleção, itens normais e baús para mostrar na sua informação. Limite: <b>5 páginas com 6 itens</b> (${INFO_FAV_MAX_UI} no total). Tocar marca/desmarca e salva na hora.</div>
    <div class="muted mt"><b>${selected.length}/${INFO_FAV_MAX_UI} selecionado(s)</b>${selected.length ? ` · ${pages} página(s) na sua Info` : ' · nenhum item na Info ainda'}${selected.length && !u.colecInfoOn ? ' · ligue o "Ativar na Info" para aparecer' : ''}</div>
    ${items.length ? `<div class="row mt" style="gap:8px;flex-wrap:wrap">
      <button type="button" class="sec" data-a="infofavall">✅ Selecionar todos${items.length > INFO_FAV_MAX_UI ? ` (primeiros ${INFO_FAV_MAX_UI})` : ''}</button>
      <button type="button" class="sec" data-a="infofavclear">🧹 Limpar seleção</button>
    </div>${selectionGridHtml(items, selected, 'infofavtoggle', 'info')}` : '<div class="muted mt">Você ainda não tem itens para selecionar.</div>'}
  </div>`;
}
// Páginas de favoritos na informação/perfil (só com "Ativar na Info" ligado).
function favoritePagesHtml(p) {
  const pages = Array.isArray(p.favoritePages) ? p.favoritePages.filter((pg) => Array.isArray(pg) && pg.length) : [];
  if (!p.colecInfoOn || !pages.length) return '';
  return `<div class="umodal-section"><div class="umodal-stitle">⭐ Itens favoritos</div>${pages.map((pg, i) => `
    <div class="muted" style="margin-top:${i ? 12 : 2}px"><b>Página ${i + 1} de ${pages.length}</b></div>
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:8px;margin-top:8px">${pg.map((it) => `<div style="border:1px solid var(--line);border-radius:14px;padding:10px;background:rgba(255,255,255,.04);text-align:center">
      <div style="font-size:28px;line-height:1.2">${esc(it.emoji || '🎁')}</div>
      <b style="display:block;line-height:1.25">${esc(it.name || '')}</b>
      <small class="muted">${esc(it.category || '')}</small>
    </div>`).join('')}</div>`).join('')}
  </div>`;
}
// Enviar presentes: selecionar vários itens e mandar todos de uma vez.
// Sem target = pede o nome (tela de Coleções); com target = destinatário
// fixo (perfil do jogador). Um item só continua funcionando igual.
function giftHtml(u, target = '', scopeOverride = '') {
  const scope = scopeOverride || (target ? 'profile' : 'menu');
  const items = selectableItemsUi(u);
  const valid = new Set(items.map((it) => it.ref));
  S.giftSel[scope] = (S.giftSel[scope] || []).filter((ref) => valid.has(ref));
  const selected = S.giftSel[scope];
  return `<b>🎁 Enviar presente${target ? ` para ${esc(target)}` : ''}</b>
    <div class="muted mt">Selecione um ou vários itens — peças de coleção, itens da mochila e baús — e envie todos de uma vez. Saem da sua mochila e entram na dele, sem precisar dar nada em troca. Item equipado sai do corpo.</div>
    ${items.length ? `${target ? '' : `<input id="giftname" class="mt" maxlength="24" placeholder="Nome do jogador" autocomplete="off" value="${esc(S.giftName || '')}">`}
    <div class="muted mt"><b>${selected.length} item(ns) selecionado(s)</b></div>
    <div class="row mt" style="gap:8px;flex-wrap:wrap">
      <button type="button" class="sec" data-a="giftall" data-scope="${scope}">✅ Selecionar todos</button>
      <button type="button" class="sec" data-a="giftclear" data-scope="${scope}">🧹 Limpar seleção</button>
    </div>
    ${selectionGridHtml(items, selected, 'gifttoggle', scope)}
    <button class="w mt" style="padding:12px;font-size:15px;font-weight:700" ${scope === 'pv' ? `data-a="pvgift" data-n="${esc(target)}"` : target ? `data-a="profilegift" data-n="${esc(target)}"` : 'data-a="gift"'}>🎁 Enviar ${selected.length ? `${selected.length} presente(s)` : 'presente'}</button>` : '<div class="muted mt">Você não tem peças, itens nem baús para presentear.</div>'}`;
}
function refreshGiftBox(scope) {
  if (!S.me) return;
  const box = document.getElementById(scope === 'profile' ? 'giftbox-profile' : scope === 'pv' ? 'giftbox-pv' : 'giftbox-menu');
  if (!box) return;
  if (scope === 'menu') S.giftName = $('#giftname')?.value ?? S.giftName;
  box.innerHTML = giftHtml(S.me, scope === 'profile' ? (S.profileModal?.name || '') : scope === 'pv' ? S.mailThreadName : '', scope);
}
function saveInfoFavorites(refs, { silent = false } = {}) {
  if (!S.me) return Promise.resolve();
  const nameBefore = $('#giftname')?.value;
  if (nameBefore !== undefined) S.giftName = nameBefore;
  const previous = [...(S.me.infoFavorites || [])];
  // Marca na hora na tela e salva em fila, para tocar em vários itens
  // seguidos sem travar nem embaralhar a ordem no servidor.
  S.me.infoFavorites = [...refs];
  if (refs.length) S.me.colecInfoOn = true;
  const box = $('#infofavbox');
  if (box) box.innerHTML = infoFavoritesHtml(S.me);
  document.querySelectorAll('[data-a="colecioninfo"]').forEach((btn) => {
    const on = !!S.me.colecInfoOn;
    btn.setAttribute('aria-checked', on ? 'true' : 'false');
    btn.style.background = on ? '#22c55e' : '#4b5563';
    btn.style.justifyContent = on ? 'flex-end' : 'flex-start';
    const label = btn.parentElement?.querySelector('span');
    if (label && ['Ativado', 'Desativado'].includes(label.textContent.trim())) label.textContent = on ? 'Ativado' : 'Desativado';
  });
  S.infoFavChain = S.infoFavChain.then(async () => {
    const r = await api({ type: 'infofavorites', items: refs });
    if (r.error) {
      if (JSON.stringify(S.me?.infoFavorites || []) === JSON.stringify(refs)) {
        S.me.infoFavorites = previous;
        const b2 = $('#infofavbox'); if (b2) b2.innerHTML = infoFavoritesHtml(S.me);
      }
      return toast(r.error);
    }
    if (S.me && JSON.stringify(S.me.infoFavorites || []) === JSON.stringify(refs)) {
      S.me.infoFavorites = r.infoFavorites || refs;
      S.me.favoritePages = r.favoritePages || [];
      S.me.colecInfoOn = !!r.colecInfoOn;
    }
    if (!silent) toast(refs.length ? `⭐ ${refs.length} favorito(s) salvo(s) na sua Info!` : '⭐ Favoritos removidos da sua Info.');
  }).catch(() => toast('Sem conexão ao salvar os favoritos. Tente de novo.'));
  return S.infoFavChain;
}
function tradeHtml(u) {
  const { col, bag } = colecInfo(u);
  const t = u.colecTrades || { incoming: [], outgoing: [] };
  const nm = (id) => { const it = col.items.find((x) => x[0] === id); return it ? `${it[2]} ${esc(it[3])}` : esc(id); };
  const owned = col.items.filter((it) => bag[it[0]] > 0);
  const opt = (it, count) => `<option value="${it[0]}">${it[2]} ${esc(it[3])}${count && bag[it[0]] > 1 ? ` (×${bag[it[0]]})` : ''}</option>`;
  const recebidas = t.incoming.length ? t.incoming.map((x) => `<div class="trade-row"><span><b>${esc(x.from)}</b> oferece ${nm(x.give)} pela sua ${nm(x.want)}</span><div class="row"><button data-a="tradeaccept" data-id="${x.id}">Aceitar</button><button class="sec" data-a="tradedecline" data-id="${x.id}">Recusar</button></div></div>`).join('') : '<div class="muted">Nenhuma troca recebida.</div>';
  const enviadas = t.outgoing.length ? t.outgoing.map((x) => `<div class="trade-row"><span>Para <b>${esc(x.to)}</b>: você dá ${nm(x.give)} e quer ${nm(x.want)}</span><button class="sec" data-a="tradecancel" data-id="${x.id}">Cancelar</button></div>`).join('') : '<div class="muted">Nenhuma oferta enviada.</div>';
  return `<b>🔁 Trocas de peças</b>
    <div class="muted mt">Ofereça uma peça sua por uma que outro jogador tem. Se ele aceitar, as peças trocam de dono.</div>
    ${owned.length ? `<input id="tradename" class="mt" maxlength="24" placeholder="Nome do jogador" autocomplete="off">
      <div class="row mt"><label class="muted" style="flex:1">Você dá<select id="tradegive">${owned.map((it) => opt(it, true)).join('')}</select></label><label class="muted" style="flex:1">Você quer<select id="tradewant">${col.items.map((it) => opt(it, false)).join('')}</select></label></div>
      <button class="w mt" data-a="tradeoffer">🔁 Enviar oferta</button>` : '<div class="muted mt">Você ainda não tem peças para trocar.</div>'}
    <div class="mt"><b>Recebidas</b></div>${recebidas}
    <div class="mt"><b>Enviadas</b></div>${enviadas}`;
}

function showCodeModal(code, isNew) {
  document.getElementById('codemodal')?.remove();
  const ov = document.createElement('div');
  ov.id = 'codemodal'; ov.className = 'photo-ov';
  ov.innerHTML = `<div class="card" style="max-width:340px;width:100%;text-align:center">
    <h3 style="margin:0 0 6px">${isNew ? '🎉 Conta criada!' : '🔑 Código da conta'}</h3>
    <div class="muted">Este é o seu código. Guarde: se apagar os dados do app, você entra só com ele, sem senha.</div>
    <div class="code-box">${esc(code)}</div>
    <div class="row"><button id="cmcopy" style="flex:1">📋 Copiar</button><button id="cmok" class="sec" style="flex:1">Já guardei</button></div></div>`;
  document.body.appendChild(ov);
  ov.querySelector('#cmcopy').onclick = async () => { if (await copyText(code)) toast('🔑 Código copiado!'); else toast('Código: ' + code); };
  ov.querySelector('#cmok').onclick = () => ov.remove();
}
// Foto: recorta/reduz no celular e envia como JPEG pequeno.
function photoBlobToJpeg(file, slot) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file); const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const c = document.createElement('canvas'); const cx = c.getContext('2d');
      if (slot === 'avatar') {
        const side = Math.min(img.width, img.height); c.width = c.height = 256;
        cx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 256, 256);
      } else {
        const k = Math.min(1, 640 / Math.max(img.width, img.height)); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        cx.drawImage(img, 0, 0, c.width, c.height);
      }
      let q = 0.82, out = c.toDataURL('image/jpeg', q);
      while (out.length > 130000 && q > 0.35) { q -= 0.1; out = c.toDataURL('image/jpeg', q); }
      if (out.length > 130000) return reject(new Error('Imagem grande demais.'));
      resolve(out.split(',')[1]);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Não consegui abrir essa imagem.')); };
    img.src = url;
  });
}
const photoSrc = (name, i, v) => `/userphoto?n=${encodeURIComponent(name)}&i=${i}&v=${v || 0}&key=${encodeURIComponent(S.key || '')}`;
let photoSlot = 'avatar';
function photoInput() {
  let inp = document.getElementById('photofile');
  if (!inp) {
    inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.id = 'photofile'; inp.hidden = true;
    inp.onchange = async () => {
      const f = inp.files?.[0]; inp.value = ''; if (!f) return;
      try {
        toast('📷 Enviando foto…');
        const data = await photoBlobToJpeg(f, photoSlot);
        const r = await api({ type: 'photoset', slot: photoSlot, mime: 'image/jpeg', data });
        toast(r.error ? r.error : '✅ Foto salva!');
      } catch (e) { toast(e.message || 'Erro ao enviar foto.'); }
    };
    document.body.appendChild(inp);
  }
  return inp;
}
function menuPhotosHtml(u) {
  const ph = u.photo || {}; const n = ph.gallery || 0;
  return `<b>📷 Fotos do perfil</b>
  <div class="muted" style="margin:4px 0 8px">Aparecem na sua ficha de informações para os outros jogadores.</div>
  <div class="photo-row">
    <div class="photo-avatar">${ph.avatar ? `<img src="${photoSrc(u.name, 'avatar', ph.v)}" alt="">` : '<span>👤</span>'}</div>
    <div style="flex:1"><button data-a="photopick" data-s="avatar" class="w">📷 ${ph.avatar ? 'Trocar' : 'Colocar'} foto de perfil</button>${ph.avatar ? '<button class="sec w mt" data-a="photodel" data-s="avatar">🗑️ Tirar foto de perfil</button>' : ''}</div>
  </div>
  <div class="row between mt"><b>🖼️ Galeria</b><span class="muted">${n}/4</span></div>
  <div class="photo-grid">${Array.from({ length: n }, (_, i) => `<div class="photo-th"><img src="${photoSrc(u.name, i, ph.v)}" data-a="photoview" data-n="${esc(u.name)}" data-i="${i}" alt=""><button class="photo-x" data-a="photodel" data-s="g" data-i="${i}" aria-label="Apagar">✕</button></div>`).join('')}${n < 4 ? '<button class="photo-th photo-add" data-a="photopick" data-s="gallery">➕</button>' : ''}</div>`;
}
function menuProfileHtml(u) {
  const curColor = u.nameColor || '';
  const bioVal = u.bio || '';
  return `${menuPhotosHtml(u)}<hr style="border:0;border-top:1px solid var(--line);margin:14px 0">
  <b>🎨 Biografia & Cor do Nome no Chat</b>
  <div class="name-preview">${u.guild?.tag ? `<span class="gtag">[${esc(u.guild.tag)}]</span>` : ''}<b style="${nameStyleAttr(curColor, u.cargo)}">${u.vip ? '👑' : ''}${esc(u.name)}</b>${verBadgeHtml(u.verified, true)}: <span class="muted">Olá, Universo Chat 3D!</span></div>
  <div class="muted mt">Cor de destaque no chat:</div>
  <div class="color-swatches">${NAME_COLORS.map((c) => {
    const sel = curColor === c.hex;
    const bg = c.hex || COR[u.cargo || 0];
    return `<button type="button" class="color-swatch ${sel ? 'sel' : ''}" data-a="picknamecolor" data-c="${esc(c.hex)}" title="${esc(c.name)}" style="background:${c.hex ? bg : `linear-gradient(135deg,${bg},#1e293b)`}">${c.hex ? (sel ? '✓' : '') : '★'}</button>`;
  }).join('')}</div>
  <div class="row between mt" style="margin-bottom:6px"><b>📝 Biografia pessoal</b><span id="biolen" class="muted">${bioVal.length}/160</span></div>
  <textarea id="biopick" class="topic-textarea" maxlength="160" placeholder="Conte um pouco sobre você para os jogadores…">${esc(bioVal)}</textarea>
  <div class="row mt">
    <button data-a="saveprofile" style="flex:1">💾 Salvar Biografia</button>
    ${bioVal ? '<button class="sec" data-a="clearbio">Limpar</button>' : ''}
  </div>`;
}
function menuVerifyHtml(u) {
  const vf = u.verify || { status: 'none', note: '', photoUrl: null };
  const statusMap = {
    none: { cls: 'none', txt: '⏳ Não verificado' },
    pending: { cls: 'pending', txt: '🕒 Em análise pela moderação' },
    real: { cls: 'real', txt: '✅ Pessoa Real Verificada' },
    fake: { cls: 'fake', txt: '🚫 Marcado como Fake' },
    rejected: { cls: 'rejected', txt: '🔄 Envie nova foto' },
  };
  const st = statusMap[vf.status] || statusMap.none;
  const savedPhoto = vf.photoUrl ? `${vf.photoUrl}${vf.photoUrl.includes('?') ? '&' : '?'}key=${encodeURIComponent(S.key || '')}` : '';
  const draft = S.verifyDraft;
  return `<div class="row between"><b>🪪 Verificação Real ou Fake</b><span class="ver-badge ${st.cls}">${st.txt}</span></div>
  <div class="muted mt">Prove que você é uma pessoa real (e não fake): escreva <b>UNIVERSO</b> bem visível em uma folha de papel e envie uma foto segurando o papel.</div>
  <div class="paper-demo"><b>UNIVERSO</b><span>Exemplo do que escrever no papel (nick opcional: ${esc(u.name)})</span></div>
  ${vf.note ? `<div class="bio-box" style="margin-top:8px">📋 Moderação (${esc(vf.reviewedBy || 'Staff')}): ${esc(vf.note)}</div>` : ''}
  ${vf.status === 'real'
    ? `<div class="muted mt">✅ Sua conta já possui o selo <b>Pessoa Real</b> visível no chat, no palco 3D e na busca de jogadores!</div>`
    : `<input type="file" id="vphotocam" accept="image/*" capture="user" hidden>
       <input type="file" id="vphotofile" accept="image/*" hidden>
       <div class="row mt">
         <button class="sec" style="flex:1" data-a="pickvcam">📷 Tirar Foto</button>
         <button class="sec" style="flex:1" data-a="pickvfile">🖼️ Galeria / Arquivo</button>
       </div>
       ${draft ? `<img class="verify-photo" src="${esc(draft.previewUrl)}" alt="Prévia da foto com papel UNIVERSO">
         <label class="chkrow mt"><input type="checkbox" id="vconfirm"> Confirmo que o nome "UNIVERSO" está legível no papel</label>
         <div class="row mt">
           <button data-a="verifysubmit" style="flex:1">📤 Enviar para Verificação</button>
           <button class="sec" data-a="clearvphoto">✕</button>
         </div>`
         : (savedPhoto ? `<img class="verify-photo" src="${esc(savedPhoto)}" alt="Última foto enviada">` : '')}`}`;
}
const AUTH_DESC = [
  '🧭 Viajante: nome cinza-azulado→prata e poeira estelar suave atrás do personagem',
  '🍃 Sentinela: nome verde→menta e folhas/energia verde subindo atrás do personagem',
  '🎖️ Comandante: nome ciano→azul claro e anéis de comando atrás do personagem',
  '🔮 Arconte: nome roxo→lilás e névoa arcana com runas atrás do personagem',
  '☀️ Celestial: nome âmbar→dourado e raios de sol atrás do personagem',
  '💎 Arquiteto: nome rosa→magenta e cristais de construção brilhando atrás do personagem',
  '👑 Dono: nome vermelho→ouro real e coroa dourada com chamas reais atrás do personagem',
  '🤍 Branca: nome branco→prata cintilante e luz branca com neve brilhante atrás do personagem',
  '🖤 Preta: nome preto→cinza fumê e fumaça escura atrás do personagem',
  '🌌 Azul Escuro: nome azul→noite profunda e chamas azuis escuras atrás do personagem',
  '🔥 Laranja Escura: nome laranja queimado→âmbar e brasas subindo atrás do personagem',
  '🌌 Galáxia Cósmica: névoa roxa/azul/rosa com estrelas girando atrás do personagem (1.800⭐)',
  '🔥 Fogo Vivo: chamas vivas vermelho→laranja→amarelo subindo atrás do personagem (2.400⭐)',
  '❄️ Gelo Cristal: cristais de gelo e flocos brilhando atrás do personagem (3.200⭐)',
  '🌅 Pôr do Sol: brilho quente rosa/laranja/roxo com raios atrás do personagem (4.200⭐)',
  '🌊 Oceano Profundo: ondas e bolhas azul→verde atrás do personagem (5.500⭐)',
  '🌋 Lava Vulcânica: fumaça negra, lava escorrendo e faíscas atrás do personagem (7.200⭐)',
  '💿 Holográfico: anéis arco-íris metálicos girando atrás do personagem (9.500⭐)',
  '💡 Neon Pulsante: anel de luz neon que pulsa atrás do personagem (12.500⭐)',
];
// Menu separado a pedido do Gilberto: Roupas só com Personagens/Roupas/Trajes
// e Itens só com Acessórios/Auras/Autoridade/Pets/Ferramentas.
const BAG_TABS = {
  roupas: [
    ['chars', 'Personagens'],
    ['roupas', 'Roupas'],
    ['trajes', 'Trajes'],
    ['penteados', 'Penteados'],
  ],
  itens: [
    ['acessorios', 'Acessórios'],
    ['auras', '✨ Auras'],
    ['autoridade', '👑 Autoridade'],
    ['pets', 'Pets'],
    ['tools', 'Ferramentas'],
  ],
  autoridade: [
    ['autoridade', '👑 Autoridade'],
  ],
};
const bagSection = () => S.menuView === 'roupas' ? 'roupas' : S.menuView === 'autoridades' ? 'autoridade' : 'itens';
const normalizeBagTab = (section = bagSection()) => {
  const tabs = BAG_TABS[section] || BAG_TABS.itens;
  if (!tabs.some(([id]) => id === S.bagTab)) S.bagTab = tabs[0][0];
  return tabs;
};
function menuBagHtml(u, section = bagSection()) {
  const tabs = normalizeBagTab(section);
  const bar = section === 'autoridade' ? '' : `<div class="segbar">${tabs.map(([id, lbl]) => `<button class="seg ${S.bagTab === id ? 'on' : ''}" data-a="bagtab" data-t="${id}">${lbl}</button>`).join('')}</div>`;
  let body = '';
  if (S.bagTab === 'chars') {
    const owned = Object.values(CATALOG.chars).filter((c) => ownsItem(u, 'char', c.id) && (S.genderFilter === 'all' || c.g === S.genderFilter));
    const gfBar = `<div class="segbar" style="margin-bottom:8px">${[['all', 'Todos'], ['m', '👦 Masculino'], ['f', '👧 Feminino']].map(([gf, lbl]) => `<button class="seg ${S.genderFilter === gf ? 'on' : ''}" data-a="gfilter" data-f="${gf}">${lbl}</button>`).join('')}</div>`;
    body = gfBar + `<div class="cgrid">${owned.map((c) => {
      const on = (u.char || (u.g === 'f' ? 'estrela' : 'piloto')) === c.id;
      return `<div class="citem ${on ? 'on' : ''}"><b>${c.g === 'f' ? '👧' : '👦'} ${esc(c.name)}</b><span class="muted">${gLabel(c.g)} · ${esc(c.desc)}</span><button class="${on ? '' : 'sec'} w" data-a="equip" data-id="char:${c.id}">${on ? 'Equipado' : 'Usar personagem'}</button></div>`;
    }).join('')}</div>`;
  } else if (S.bagTab === 'roupas') {
    const list = u.items.filter((i) => i.type === 'roupa');
    body = list.length ? `<div class="cgrid">${list.map((i) => {
      const val = i.outfitId || i.color;
      const on = u.outfit === val;
      return `<div class="citem ${on ? 'on' : ''}"><div class="row"><span class="swatch" style="background:${esc(i.color || '#3b82f6')}"></span><b>${esc(i.name)}</b></div><button class="${on ? '' : 'sec'} w" data-a="equip" data-id="${esc(i.id)}">${on ? 'Tirar roupa' : 'Vestir'}</button></div>`;
    }).join('')}</div>` : '<div class="muted">Nenhuma roupa na mochila ainda. Compre na Loja abaixo ou abra baús!</div>';
  } else if (S.bagTab === 'trajes') {
    const list = u.items.filter((i) => i.type === 'traje');
    body = list.length ? `<div class="cgrid">${list.map((i) => {
      const on = u.traje === i.trajeId;
      return `<div class="citem ${on ? 'on' : ''}"><b>🎭 ${esc(i.name)}</b><button class="${on ? '' : 'sec'} w" data-a="equip" data-id="${esc(i.id)}">${on ? 'Remover traje' : 'Vestir traje'}</button></div>`;
    }).join('')}</div>` : '<div class="muted">Nenhum traje adquirido ainda. Confira os trajes na Loja!</div>';
  } else if (S.bagTab === 'penteados') {
    const list = u.items.filter((i) => i.type === 'penteado');
    body = list.length ? `<div class="cgrid">${list.map((i) => {
      const on = u.penteado === i.penteadoId;
      return `<div class="citem ${on ? 'on' : ''}"><b>${i.emoji || '💇'} ${esc(i.name)}</b><button class="${on ? '' : 'sec'} w" data-a="equip" data-id="${esc(i.id)}">${on ? 'Tirar penteado' : 'Usar penteado'}</button></div>`;
    }).join('')}</div>` : '<div class="muted">Nenhum penteado ainda. Confira os penteados na Loja!</div>';
  } else if (S.bagTab === 'acessorios') {
    const list = u.items.filter((i) => i.type === 'acessorio');
    body = list.length ? `<div class="cgrid">${list.map((i) => {
      const on = u.acc === i.accId;
      return `<div class="citem ${on ? 'on' : ''}"><b>${i.emoji || '✨'} ${esc(i.name)}</b><button class="${on ? '' : 'sec'} w" data-a="equip" data-id="${esc(i.id)}">${on ? 'Remover' : 'Equipar'}</button></div>`;
    }).join('')}</div>` : '<div class="muted">Nenhum acessório ainda. Veja óculos, coroa, capa e asas na Loja!</div>';
  } else if (S.bagTab === 'auras') {
    const list = u.items.filter((i) => i.type === 'aura');
    body = list.length ? `<div class="cgrid">${list.map((i) => {
      const on = u.aura === i.auraId;
      return `<div class="citem ${on ? 'on' : ''}"><div class="row"><span class="swatch" style="background:${esc(i.color || '#22d3ee')}"></span><b>${i.emoji || '🌀'} ${esc(i.name)}</b></div><button class="${on ? '' : 'sec'} w" data-a="equip" data-id="${esc(i.id)}">${on ? 'Desativar aura' : 'Ativar aura'}</button></div>`;
    }).join('')}</div>` : '<div class="muted">Nenhuma skin de aura ainda. Compre na aba ✨ Auras da Loja ou ganhe em baús!</div>';
  } else if (S.bagTab === 'autoridade') {
    const c = Math.min(18, Math.max(0, Number(u.cargo) || 0));
    const shown = u.showAuth !== false;
    const need = Number(u.progressNeed) || 0;
    const next = u.nextCargo == null ? null : Math.min(18, Math.max(0, Number(u.nextCargo) || 0));
    const pct = need ? Math.min(100, Math.floor(((Number(u.progress) || 0) / need) * 100)) : 0;
    const nextCor = next == null ? COR[c] : COR[next]; const nextBg = next == null ? authBg(c) : authBg(next);
    const progress = next != null && need
      ? `<div class="mt"><b>${c === 6 ? `Autoridade conquistada: <span style="${authGradStyle(u.earnedCargo || 0)}">${esc(CARGOS[u.earnedCargo || 0])}</span> · ` : ''}Próxima autoridade: <span style="${authGradStyle(next)}">${esc(CARGOS[next])}</span> — ${pct}%</b></div>
         <div style="height:10px;background:rgba(148,163,184,.25);border-radius:6px;overflow:hidden;margin-top:4px"><div style="height:100%;width:${pct}%;background:${nextBg};transition:width .4s"></div></div>
         <div class="muted mt" style="font-size:12px">Chegue a 100% jogando (boliche, zumbi, pesca, canhão, futebol, caverna, fugas) e com estrelas (1 estrela = 10 pontos). Dá para subir por todas as autoridades jogando, até Neon Pulsante — todas as autoridades têm nome em gradiente e aura própria, cada uma diferente! ⭐ ${u.stars || 0} estrela(s).</div>`
      : `<div class="muted mt">🏆 Autoridade máxima conquistada! 🔥 Sua aura de chamas animadas aparece atrás do personagem.</div>`;
    body = `<div class="bio-box">
      <div class="row between"><b>🔥 Aura de autoridade: <span style="${authGradStyle(c)}">${esc(CARGOS[c])}</span></b><span class="st-pill ${shown ? 'on' : 'off'}">${shown ? 'VISÍVEL' : 'OCULTO'}</span></div>
      <div class="muted mt">${esc(AUTH_DESC[c] || AUTH_DESC[0])}</div>
      ${progress}
      <div class="row mt">
        <button class="${shown ? 'sec' : ''}" data-a="toggleauth">${shown ? '🙈 Ocultar aura' : '👁️ Mostrar aura de chamas'}</button>
        <button class="sec" data-a="previewmyavatar">↩ Meu avatar</button>
      </div>
    </div>
    <div class="muted mt" style="margin-bottom:6px">Pré-visualizar níveis de autoridade no modelo 3D acima (gire para ver atrás):</div>
    <div class="cgrid">${CARGOS.map((nm, idx) => `<div class="citem ${c === idx ? 'on' : ''}">
      <div class="row"><span class="swatch" style="background:${authBg(idx)}"></span><b style="${authGradStyle(idx)}">${esc(nm)}</b></div>
      <span class="muted">${esc(AUTH_DESC[idx])}</span>
      <button class="sec w" data-a="previewauth" data-c="${idx}">🧍 Testar no 3D</button>
    </div>`).join('')}</div>`;
  } else if (S.bagTab === 'pets') {
    const list = u.items.filter((i) => i.type === 'pet');
    body = list.length ? `<div class="row">${list.map((i) => `<button class="sec ${i.emoji === u.pet ? 'sel' : ''}" data-a="equip" data-id="${esc(i.id)}">${i.emoji || '🐾'} ${esc(i.name)}</button>`).join('')}</div>` : '<div class="muted">Nenhum pet ainda. Abra baús para conseguir pets!</div>';
  } else {
    const tools = u.tools || [];
    body = tools.length ? `<div class="cgrid">${tools.map((t) => `<div class="citem"><b>${t.type === 'pa_fuga' ? '🟣 Pá Lendária' : '🥄 Colher de Fuga'}</b><span class="muted">Durabilidade: ${t.durability}/${t.maxDurability} · ${t.type === 'pa_fuga' ? '100% de chance de escapar' : '20% de chance por tentativa'}</span></div>`).join('')}</div>` : '<div class="muted">Você ainda não tem ferramentas de fuga.</div>';
  }
  return bar + (bar ? '<div class="mt">' : '<div>') + body + '</div>';
}
function menuShopHtml(u) {
  const cats = [['trajes', '🎭 Trajes'], ['roupas', '👕 Roupas'], ['penteados', '💇 Penteados'], ['acessorios', '✨ Acessórios'], ['auras', '🌀 Auras'], ['colecao', '⭐ Coleção Estelar'], ['fuga', '🥄 Fuga'], ['ug', '💎 UniGemas'], ['chars', '👤 Personagens']];
  const gFilterBar = `<div class="segbar mt">${[['all', 'Todos'], ['m', 'Masculino'], ['f', 'Feminino']].map(([gf, lbl]) => `<button class="seg ${S.genderFilter === gf ? 'on' : ''}" data-a="gfilter" data-f="${gf}">${lbl}</button>`).join('')}</div>`;
  const catBody = (cat) => {
    let body = '';
    if (cat === 'trajes') {
    const trajes = Object.values(CATALOG.trajes);
    const feat = trajes.find((t) => t.featured);
    const rest = trajes.filter((t) => !t.featured && !t.exclusive);
    const featOwned = feat && ownsItem(u, 'traje', feat.id);
    const featOn = feat && u.traje === feat.id;
    const featCard = feat ? `<div class="feat-card ${featOn ? 'on' : ''}">
      <div class="feat-img-wrap">
        <img src="${esc(feat.img)}" alt="${esc(feat.name)}" referrerpolicy="no-referrer" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">
        <div class="feat-fallback" style="display:none"><span>🐰⭐🐾</span></div>
      </div>
      <div class="feat-body">
        <div class="muted">Destaque da Loja · Traje Completo</div>
        <b>${esc(feat.name)}</b>
        <div class="muted">${esc(feat.desc)}</div>
        <div class="row mt" style="gap:6px;flex-wrap:wrap">
          <button class="sec" data-a="previewbunny">🧍 Ver modelo 3D</button>
          <button class="sec" data-a="previewmyavatar">↩ Meu avatar</button>
        </div>
        <div class="row between mt">
          <b>🪙 ${feat.price} Cosmos</b>
          ${featOwned
            ? `<button class="${featOn ? '' : 'sec'}" data-a="equip" data-id="traje:${feat.id}">${featOn ? 'Equipado' : 'Vestir'}</button>`
            : `<button data-a="buycosmetic" data-kind="traje" data-id="${feat.id}">Comprar</button>`}
        </div>
      </div>
    </div>` : '';
    const otherCards = `<div class="cgrid mt">${rest.map((t) => {
      const own = ownsItem(u, 'traje', t.id), on = u.traje === t.id;
      return `<div class="citem ${on ? 'on' : ''}"><b>${t.emoji || '🎭'} ${esc(t.name)}</b><span class="muted">${esc(t.desc)}</span><div class="row between mt"><span>🪙 ${t.price} CS</span><div class="row"><button class="sec" data-a="previewcosmetic" data-kind="traje" data-id="${t.id}" title="Testar no 3D">👁️</button>${own ? `<button class="${on ? '' : 'sec'}" data-a="equip" data-id="traje:${t.id}">${on ? 'Equipado' : 'Vestir'}</button>` : `<button data-a="buycosmetic" data-kind="traje" data-id="${t.id}">Comprar</button>`}</div></div></div>`;
    }).join('')}</div>`;
    body = featCard + otherCards;
  } else if (cat === 'roupas') {
    const list = Object.values(CATALOG.outfits).filter((o) => !o.exclusive && (S.genderFilter === 'all' || o.g === S.genderFilter || o.g === 'u'));
    body = `<div class="cgrid">${list.map((o) => {
      const own = ownsItem(u, 'roupa', o.id), on = u.outfit === o.id;
      return `<div class="citem ${on ? 'on' : ''}"><div class="row"><span class="swatch" style="background:${esc(o.color)}"></span><b>${esc(o.name)}</b></div><span class="muted">${gLabel(o.g)} · 🪙 ${o.price} Cosmos</span><div class="row mt"><button class="sec" data-a="previewcosmetic" data-kind="roupa" data-id="${o.id}" title="Testar no 3D">👁️</button>${own ? `<button class="${on ? '' : 'sec'}" style="flex:1" data-a="equip" data-id="roupa:${o.id}">${on ? 'Equipada' : 'Vestir'}</button>` : `<button style="flex:1" data-a="buycosmetic" data-kind="roupa" data-id="${o.id}">Comprar</button>`}</div></div>`;
    }).join('')}</div>`;
  } else if (cat === 'penteados') {
    body = `<div class="cgrid">${Object.values(CATALOG.penteados).map((pt) => {
      const own = ownsItem(u, 'penteado', pt.id), on = u.penteado === pt.id;
      return `<div class="citem ${on ? 'on' : ''}"><div class="row"><span class="swatch" style="background:${esc(pt.color)}"></span><b>${pt.emoji} ${esc(pt.name)}</b></div><span class="muted">${esc(pt.desc)}</span><div class="row between mt"><span>🪙 ${pt.price} CS</span><div class="row"><button class="sec" data-a="previewcosmetic" data-kind="penteado" data-id="${pt.id}" title="Testar no 3D">👁️</button>${own ? `<button class="${on ? '' : 'sec'}" data-a="equip" data-id="penteado:${pt.id}">${on ? 'Equipado' : 'Usar'}</button>` : `<button data-a="buycosmetic" data-kind="penteado" data-id="${pt.id}">Comprar</button>`}</div></div></div>`;
    }).join('')}</div>`;
  } else if (cat === 'acessorios') {
    body = `<div class="cgrid">${Object.values(CATALOG.accessories).filter((ac) => !ac.exclusive).map((ac) => {
      const own = ownsItem(u, 'acessorio', ac.id), on = u.acc === ac.id;
      return `<div class="citem ${on ? 'on' : ''}"><b>${ac.emoji} ${esc(ac.name)}</b><span class="muted">${esc(ac.desc)}</span><div class="row between mt"><span>🪙 ${ac.price} CS</span><div class="row"><button class="sec" data-a="previewcosmetic" data-kind="acessorio" data-id="${ac.id}" title="Testar no 3D">👁️</button>${own ? `<button class="${on ? '' : 'sec'}" data-a="equip" data-id="acessorio:${ac.id}">${on ? 'Equipado' : 'Usar'}</button>` : `<button data-a="buycosmetic" data-kind="acessorio" data-id="${ac.id}">Comprar</button>`}</div></div></div>`;
    }).join('')}</div>`;
  } else if (cat === 'auras') {
    body = `<div class="cgrid">${Object.values(CATALOG.auras).filter((au) => !au.exclusive).map((au) => {
      const own = ownsItem(u, 'aura', au.id), on = u.aura === au.id;
      return `<div class="citem ${on ? 'on' : ''}"><div class="row"><span class="swatch" style="background:${esc(au.color)}"></span><b>${au.emoji} ${esc(au.name)}</b></div><span class="muted">${esc(au.desc)}</span><div class="row between mt"><span>🪙 ${au.price} CS</span><div class="row"><button class="sec" data-a="previewcosmetic" data-kind="aura" data-id="${au.id}" title="Testar no 3D">👁️</button>${own ? `<button class="${on ? '' : 'sec'}" data-a="equip" data-id="aura:${au.id}">${on ? 'Equipada' : 'Ativar'}</button>` : `<button data-a="buycosmetic" data-kind="aura" data-id="${au.id}">Comprar</button>`}</div></div></div>`;
    }).join('')}</div>`;
  } else if (cat === 'colecao') {
    body = `<p class="muted" style="text-align:center">Coleções exclusivas, compradas com 🪙 Cosmos.</p><div class="cgrid">${Object.values(CATALOG.colecao).map((c) => {
      const own = ownsItem(u, 'acessorio', c.id), on = u.acc === c.id;
      return `<div class="citem ${on ? 'on' : ''}"><b>${c.emoji} ${esc(c.name)}</b><span class="muted">${esc(c.desc)}</span><div class="row between mt"><span>🪙 ${c.price} CS</span>${own ? `<button class="${on ? '' : 'sec'}" data-a="equip" data-id="acessorio:${c.id}">${on ? 'Equipado' : 'Usar'}</button>` : `<button data-a="buycosmetic" data-kind="colecao" data-id="${c.id}">Comprar</button>`}</div></div>`;
    }).join('')}</div>`;
  } else if (cat === 'fuga') {
    body = `<div class="cgrid"><div class="citem"><b>🥄 Colher de Fuga</b><span class="muted">Comum · 20% de chance de escapar · 5 usos de durabilidade</span><button class="w" data-a="buy" data-i="colher_fuga">Comprar — 🪙 20 Cosmos</button></div><div class="citem"><b>🟣 Pá Lendária</b><span class="muted">Lendária · 100% de chance de escapar · 1 uso</span><button class="w" data-a="buy" data-i="pa_fuga">Comprar — 🪙 100 Cosmos</button></div></div>`;
  } else if (cat === 'ug') {
    const card = (kind, id, x, extra) => {
      const own = kind === 'pet' && u.items.some((i) => i.id === 'pet:' + id);
      return `<div class="citem"><b>${x.emoji} ${esc(x.name)}</b><span class="muted">${extra}</span><div class="row between mt"><span>💎 ${x.price} UG</span>${own ? '<span class="muted">✅ Seu</span>' : `<button data-a="buyug" data-kind="${kind}" data-id="${id}">Comprar</button>`}</div></div>`;
    };
    body = `<p class="muted">Você tem 💎 <b>${u.uc || 0} UG</b>. Recarregue em Menu → Configuração → Sistema de recarga.</p>
      <b>🐾 Pets Super Épicos</b><div class="cgrid mt">${Object.entries(UG_SHOP.pet).filter(([, x]) => !x.exclusive).map(([id, x]) => card('pet', id, x, 'Super épico · te segue em todos os planetas')).join('')}</div>
      <b class="mt" style="display:block">🪐 Planetas Pessoais</b><div class="cgrid mt">${Object.entries(UG_SHOP.planeta).map(([id, x]) => card('planeta', id, x, 'Seu próprio planeta de chat (até 3)')).join('')}</div>
      ${(S.planets || []).filter((p) => p.forSale).length ? `<b class="mt" style="display:block">🏷️ Planetas à venda</b><div class="muted">Planetas colocados à venda pelos donos e planetas de contas apagadas (0,50 UniGemas).</div><div class="cgrid mt">${(S.planets || []).filter((p) => p.forSale).map((p) => { const mine = p.saleByOwner && p.ownerName === S.me?.name; return `<div class="citem"><b>${esc(p.icon || '🪐')} ${esc(p.n)}</b><span class="muted">${mine ? 'Seu planeta está à venda' : p.saleByOwner ? `À venda pelo dono ${esc(p.ownerName || '')} · você vira o novo dono` : 'Conta apagada · você vira o novo dono'}</span><div class="row between mt"><span>💎 ${fmtPrecoUG(p.salePrice)} UG</span>${mine ? `<button data-a="planetinfo" data-r="${esc(p.n)}">Gerenciar</button>` : `<button data-a="buyplanetforsale" data-r="${esc(p.n)}">Comprar</button>`}</div></div>`; }).join('')}</div>` : ''}
      <b class="mt" style="display:block">🎭 Traje exclusivo</b><div class="cgrid mt">${Object.entries(UG_SHOP.traje).map(([id, x]) => { const own = ownsItem(u, 'traje', id); return `<div class="citem"><img src="${esc(x.image)}" alt="${esc(x.name)}" style="width:100%;max-height:210px;object-fit:contain;border-radius:12px;background:#171323"><b>${x.emoji} ${esc(x.name)}</b><span class="muted">Traje especial de Natal · máscara e capuz</span><div class="row between mt"><span>💎 ${x.price} UG</span>${own ? '<span class="muted">✅ Seu</span>' : `<button data-a="buyug" data-kind="traje" data-id="${id}">Comprar</button>`}</div></div>`; }).join('')}</div>`;
  } else if (cat === 'chars') {
    const list = Object.values(CATALOG.chars).filter((c) => S.genderFilter === 'all' || c.g === S.genderFilter);
    body = `<div class="cgrid">${list.map((c) => {
      const own = ownsItem(u, 'char', c.id), on = (u.char || (u.g === 'f' ? 'estrela' : 'piloto')) === c.id;
      return `<div class="citem ${on ? 'on' : ''}"><b>${c.g === 'f' ? '👧' : '👦'} ${esc(c.name)}</b><span class="muted">${gLabel(c.g)} · ${esc(c.desc)}</span><div class="row between mt"><span>${c.price ? `🪙 ${c.price} CS` : 'Inicial'}</span><div class="row"><button class="sec" data-a="previewcosmetic" data-kind="char" data-id="${c.id}" title="Testar no 3D">👁️</button>${own ? `<button class="${on ? '' : 'sec'}" data-a="equip" data-id="char:${c.id}">${on ? 'Equipado' : 'Usar'}</button>` : `<button data-a="buycosmetic" data-kind="char" data-id="${c.id}">Desbloquear</button>`}</div></div></div>`;
    }).join('')}</div>`;
  }
    return body;
  };
  return gFilterBar + cats.map(([cat, label]) => `<h3 style="margin:18px 0 8px">${label}</h3>${catBody(cat)}`).join('');
}
function menuEmailHtml(u) {
  const ok = u.emailVerified;
  const form = S.emailStage === 'code'
    ? `<input type="text" id="emailcode" inputmode="numeric" maxlength="6" placeholder="Código de 6 dígitos" autocomplete="one-time-code" style="margin-bottom:8px">
       <div class="row"><button data-a="emailconfirm" style="flex:1">✅ Confirmar código</button><button class="sec" data-a="emailcancel">Cancelar</button></div>`
    : S.emailStage === 'acccode'
    ? `<div class="muted" style="margin-bottom:8px">Enviamos um código de 6 dígitos para o seu e-mail (vale 15 minutos). Ao confirmar, o <b>código da conta muda</b> e o antigo para de funcionar.</div>
       <input type="text" id="acccodeinput" inputmode="numeric" maxlength="6" placeholder="Código de 6 dígitos" autocomplete="one-time-code" style="margin-bottom:8px">
       <div class="row"><button data-a="emailcodeconfirm" style="flex:1">🔑 Confirmar e trocar o código</button><button class="sec" data-a="emailcancel">Cancelar</button></div>`
    : `<input type="text" id="emailinput" maxlength="120" inputmode="email" placeholder="seu@email.com" autocomplete="email" style="margin-bottom:8px">
       <div class="row"><button data-a="emailsend" style="flex:1">📨 ${ok ? 'Trocar e-mail' : 'Enviar código'}</button>${ok ? '<button class="sec" data-a="emailremove">Remover</button>' : ''}</div>
       ${ok ? '<button data-a="emailcodesend" class="sec w mt">🔑 Trocar código da conta pelo e-mail</button>' : ''}`;
  return `<b>📧 E-mail de recuperação</b>
  <div class="muted" style="margin:4px 0 8px">${ok ? `✅ E-mail confirmado: <b>${esc(u.emailMasked || '')}</b>. Se esquecer o código da conta ou a senha, você recebe um código nele.` : '⚠️ Sem e-mail confirmado. Cadastre um para poder recuperar o código da conta se esquecer (o jogo envia um código de confirmação para o e-mail).'}${u.mailReady === false ? '<br>ℹ️ O envio de e-mail ainda não foi ativado neste servidor (o Dono precisa configurar).' : ''}</div>
  ${form}`;
}
function refreshEmailCard() {
  const el = $('#menuemail');
  if (el && S.me) el.innerHTML = menuEmailHtml(S.me);
}
// ---------- editor de código (Dono) ----------
const codeLines = (s) => (s ? s.split('\n').length : 0);
function codeInnerHtml() {
  const c = S.code;
  if (!c.open) return `<div class="row between"><div><b>🛠️ Editor de Código (Dono)</b><div class="muted">Edite os arquivos do jogo aqui dentro e estude programação</div></div><button data-a="codeopen">Abrir</button></div>`;
  const head = `<div class="row between"><b>🛠️ Editor de Código</b><button class="sec" data-a="codeclose" style="padding:4px 10px">✕</button></div>`;
  if (c.enabled === null) return head + '<div class="muted mt">Carregando…</div>';
  if (c.enabled === false) return head + `<div class="umodal-warn mt">Editor desativado. No painel do servidor (Render → Environment), defina a variável <b>DEV_PASS</b> com uma senha de pelo menos 6 caracteres e reinicie.</div>`;
  if (!c.unlocked) return head + `<div class="muted mt" style="margin-bottom:8px">Digite a senha <b>DEV_PASS</b> do servidor (não é a senha da conta). Fica liberado por 30 minutos.</div>
    <input type="password" id="codepass" maxlength="64" placeholder="Senha DEV_PASS" autocomplete="off">
    <button data-a="codeunlock" class="w mt">🔓 Desbloquear editor</button>${c.err ? `<div class="umodal-warn mt">${esc(c.err)}</div>` : ''}`;
  const dirty = c.draft !== c.orig;
  const opts = (c.files || []).map((f) => `<option value="${esc(f.name)}" ${f.name === c.file ? 'selected' : ''}>${f.readonly ? '🔒' : '✏️'} ${esc(f.name)}${f.modified ? ' ●' : ''}</option>`).join('');
  const backups = c.backups ? `<div class="mt">${c.backups.length ? c.backups.map((b) => `<div class="sitem"><span class="muted">${new Date(b.ts).toLocaleString('pt-BR')} · ${Math.round(b.size / 1024)} KB</span><button class="sec" data-a="coderestore" data-id="${esc(b.id)}">Restaurar</button></div>`).join('') : '<div class="muted">Nenhuma versão anterior ainda.</div>'}</div>` : '';
  return head + `<div class="row mt"><select id="codefile" class="fb-select" style="flex:1">${opts}</select></div>
  ${c.readonly ? '<div class="muted mt">🔒 Somente leitura aqui (para estudar). Edite pelo GitHub.</div>' : ''}
  <textarea id="codetext" class="code-ed mt" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" wrap="off" ${c.readonly ? 'readonly' : ''}>\n${esc(c.draft)}</textarea>
  <div id="codestat" class="muted" style="margin-top:4px">${esc(c.file)} · ${codeLines(c.draft)} linhas${c.modified ? ' · ● versão editada' : ' · original'}${dirty ? ' · ✏️ não salvo' : ''}</div>
  ${c.err ? `<div class="umodal-warn mt">${esc(c.err)}${c.errLine ? ` <button class="sec" data-a="codegoto" data-line="${c.errLine}" style="padding:2px 8px;margin-left:6px">Ir para a linha ${c.errLine}</button>` : ''}</div>` : ''}
  <div class="row mt">
    ${c.readonly ? '' : `<button data-a="codesave" ${c.busy ? 'disabled' : ''}>${c.busy ? '⏳ Salvando…' : '💾 Salvar'}</button><button data-a="codesave" data-reload="1" ${c.busy ? 'disabled' : ''}>💾 Salvar e recarregar</button><button class="sec" data-a="codediscard">↩ Descartar</button>`}
    <button class="sec" data-a="codebackups">🕘 Versões</button>
    ${c.modified && !c.readonly ? '<button class="sec" data-a="codereset">♻️ Voltar ao original</button>' : ''}
  </div>
  <div class="row mt"><input type="text" id="codeline" inputmode="numeric" maxlength="6" placeholder="Ir para a linha…" style="flex:1"><button class="sec" data-a="codegoto">Ir</button></div>
  ${backups}
  <div class="muted mt" style="font-size:12px">Cada salvamento faz backup automático e só aceita código sem erro de sintaxe. Se o jogo quebrar, abra <b>/recuperar</b> no navegador para voltar a uma versão que funcionava. Os jogadores veem a mudança ao recarregar a página.</div>`;
}
function refreshCode() {
  const el = $('#ownercode-editor');
  if (el && S.me && (S.me.cargo || 0) === 6) el.innerHTML = codeInnerHtml();
}
async function codeLoadList() {
  const r = await codeApi({ act: 'list' });
  if (r.error) { if (r.locked) S.code.unlocked = false; S.code.err = r.error; refreshCode(); return false; }
  S.code.files = r.files || [];
  if (!S.code.loaded) { S.code.loaded = true; await codeLoadFile(S.code.file); } else refreshCode();
  return true;
}
async function codeLoadFile(name) {
  const c = S.code;
  const r = await codeApi({ act: 'read', name });
  if (r.error) { if (r.locked) c.unlocked = false; c.err = r.error; refreshCode(); return; }
  Object.assign(c, { file: name, orig: r.content, draft: r.content, readonly: !!r.readonly, modified: !!r.modified, err: '', errLine: null, backups: null });
  refreshCode();
}
const menuSaveHtml = (u) => `<b>🔑 Código da conta</b>
  <div class="muted" style="margin:4px 0 8px">Este é o seu código de entrada, sem senha. Se apagar os dados do app, é só digitar ele em “Já tenho conta”. <b>Não passe para ninguém.</b></div>
  <div class="code-box">${esc(u.code || '…')}</div>
  <div class="row mt"><button data-a="copykey" style="flex:1">📋 Copiar código</button><button class="sec" data-a="saveaccount">🔄 Salvar agora</button></div>
  <div class="muted" style="margin-top:6px">✅ Salvamento automático · Último: ${new Date(u.savedAt || Date.now()).toLocaleTimeString('pt-BR')}</div>
  ${u.ghostPlans ? `<hr style="border:0;border-top:1px solid var(--line);margin:14px 0">${menuGhostHtml(u)}` : ''}`;
const brl = (v) => 'R$ ' + Number(v).toFixed(2).replace('.', ',');
function menuGhostHtml(u) {
  const pl = u.ghostPlans; if (!pl) return '';
  const on = (u.ghostUntil || 0) > Date.now();
  const until = on ? new Date(u.ghostUntil).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
  return `<b>🕶️ Modo invisível</b>
  <div class="muted" style="margin:4px 0 8px">Os jogadores com cargo igual ou menor que o seu não te veem na sala e você aparece offline. Autoridades de cargo maior ainda te veem.${pl.free ? ' Para o Dono é grátis.' : ''}</div>
  ${on ? `<div class="umodal-warn" style="background:rgba(139,92,246,.18);border-color:rgba(167,139,250,.6);color:#e9d5ff">🕶️ Invisível até <b>${until}</b></div>` : '<div class="muted">Desativado.</div>'}
  <div class="row mt"><button data-a="ghoston" data-h="1" style="flex:1">⏱️ 1 hora · ${pl.free ? 'grátis' : brl(pl.h1)}</button><button data-a="ghoston" data-h="24" style="flex:1">🕐 24 horas · ${pl.free ? 'grátis' : brl(pl.h24)}</button></div>
  ${on ? '<button class="sec w mt" data-a="ghostoff">👁️ Aparecer agora</button>' : ''}
  <div class="muted" style="margin-top:6px">Comprar de novo com o modo ligado soma o tempo. O pagamento sai das suas UniGemas (R$ 1,00 = 1 UG).</div>`;
}
const AI_MUSIC_STYLES = ['Synthwave Espacial', 'Lo-Fi Cósmico', 'Electro Arcade', 'Future Funk VIP', 'Trap Estelar'];
function menuMusicHtml() {
  const mState = musicPlayer.state();
  const cur = S.activeSong || mState.song || BUILTIN_SONGS[0];
  const isPlayingCur = mState.playing && mState.song?.id === cur.id;
  const allSongs = [...BUILTIN_SONGS, ...(S.aiSongs || [])];
  return `<div class="row between">
    <div><b>🎵 Música do Jogo & Estúdio IA</b><div class="muted">Ouça a trilha sonora oficial ou crie músicas inéditas com IA</div></div>
    <button data-a="playsong" data-sid="${esc(cur.id)}">${isPlayingCur ? '⏸️ Pausar' : '▶️ Tocar'}</button>
  </div>
  <div class="bio-box" style="margin-top:8px">
    <b>${cur.ai ? '✨ ' : '🎶 '}${esc(cur.title)}</b> · <span class="muted">${esc(cur.style)} · ${cur.bpm || 118} BPM${cur.author ? ` · por ${esc(cur.author)}` : ''}</span>
    ${S.activeWavUrl ? `<div class="mt"><audio controls src="${esc(S.activeWavUrl)}" style="width:100%;height:36px"></audio></div>` : ''}
    ${cur.lyrics ? `<div class="muted mt" style="white-space:pre-line;font-size:12.5px;line-height:1.45">${esc(cur.lyrics)}</div>` : ''}
    <div class="row mt">
      <button class="sec" data-a="dlsong" data-sid="${esc(cur.id)}">⬇️ Baixar .wav</button>
      ${S.room ? `<button class="sec" data-a="sharemusic" data-sid="${esc(cur.id)}">📢 Tocar no Chat (${esc(S.room)})</button>` : ''}
    </div>
  </div>
  <div class="muted mt" style="margin-bottom:6px">Faixas disponíveis (${allSongs.length}):</div>
  <div class="cgrid">${allSongs.map((sg) => {
    const sel = sg.id === cur.id;
    const playing = mState.playing && mState.song?.id === sg.id;
    return `<div class="citem ${sel ? 'on' : ''}">
      <b>${sg.ai ? '✨' : '🎵'} ${esc(sg.title)}</b>
      <span class="muted">${esc(sg.style)} · ${sg.bpm} BPM</span>
      <button class="${playing ? '' : 'sec'} w" data-a="playsong" data-sid="${esc(sg.id)}">${playing ? '⏸️ Tocando' : '▶️ Ouvir'}</button>
    </div>`;
  }).join('')}</div>
  <div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--line)">
    <b>✨ Compor Nova Música com IA (Gemini)</b>
    <div class="segbar mt">${AI_MUSIC_STYLES.map((st) => `<button type="button" class="seg ${S.aiMusicStyle === st ? 'on' : ''}" data-a="aimusicstyle" data-st="${esc(st)}">${esc(st)}</button>`).join('')}</div>
    <input type="text" id="aimusicprompt" maxlength="200" value="${esc(S.aiMusicPrompt)}" placeholder="Descreva a música (ex.: tema animado para festa VIP)" autocomplete="off" class="mt">
    ${S.aiMusicErr ? `<div class="umodal-warn mt">${esc(S.aiMusicErr)}</div>` : ''}
    <button data-a="genaimusic" class="w mt" ${S.aiMusicBusy ? 'disabled' : ''}>${S.aiMusicBusy ? '🎼 Compondo com IA…' : '✨ Criar Música com IA'}</button>
  </div>`;
}
function refreshMusicBox() {
  const mm = $('#menumusic');
  if (mm && document.activeElement?.id !== 'aimusicprompt') mm.innerHTML = menuMusicHtml();
}
function updateMenuParts() {
  const u = S.me; if (!u) return;
  const mt = $('#menutitle'), mi = $('#menuinfo'), mvw = $('#menuviews'), bg = $('#menubag'), mc = $('#menucolec'), cb = $('#chestbox'), sv = $('#menusave'), pb = $('#pixbox'), em = $('#menuemail'), mci = $('#menucolecinfo');
  if (!mt && !mi && !mvw && !bg && !mc && !cb && !sv && !pb && !em && !mci) return render();
  const chName = CATALOG.chars[u.char]?.name || (u.g === 'f' ? 'Viajante Estelar' : 'Piloto Estelar');
  if (mt) mt.innerHTML = `${u.vip ? '👑 ' : ''}<span style="${nameStyleAttr(u.nameColor, u.cargo)}">${esc(u.name)}</span>${verBadgeHtml(u.verified, true)}`;
  if (mi) mi.innerHTML = `${esc(CARGOS[u.cargo] || 'Viajante')}${u.vip ? ' • VIP' : ''} · ${esc(chName)} (${gLabel(u.g)})<br>💎 ${u.uc || 0} UG · ⭐ ${u.stars} estrelas · 🪙 ${u.coins} Cosmos${u.bio ? `<br>📝 ${esc(u.bio)}` : ''}`;
  if (mvw) mvw.innerHTML = menuViewsHtml(u);
  if (bg) bg.innerHTML = menuBagHtml(u);
  if (mc && !mc.contains(document.activeElement)) mc.innerHTML = colecaoHtml(u);
  if (mci) mci.innerHTML = colecTradeHtml(u);
  if (cb) cb.innerHTML = chestBoxHtml(u);
  if (sv) sv.innerHTML = menuSaveHtml(u);
  if (pb) pb.innerHTML = pixBox();
  if (em && !['emailinput', 'emailcode', 'acccodeinput'].includes(document.activeElement?.id)) em.innerHTML = menuEmailHtml(u);
  const ms = $('#menushop'); if (ms && S.tab === 'loja') ms.innerHTML = menuShopHtml(u);
  if (preview3d) preview3d.update(u);
}
function lojaHtml() {
  if (!S.me) return '<div class="card muted">Entre na sua conta para ver a loja.</div>';
  return `<h2>🛍️ Loja Cósmica</h2><div id="preview3d" class="preview3d"></div><div class="card"><div id="menushop">${menuShopHtml(S.me)}</div></div>`;
}
let trashCache = [];
// Busca na lixeira: digita a 1ª letra e mostra as contas que começam com ela;
// digita o nome todo e acha só aquela conta.
function trashFilter(list, q) {
  const nq = String(q || '').trim().toLowerCase();
  if (!nq) return list;
  return list.filter((x) => String(x.name || '').toLowerCase().startsWith(nq));
}
function renderTrashList() {
  const box = $('#ownertrash'); if (!box) return;
  const q = $('#trashsearch')?.value || '';
  const list = trashFilter(trashCache, q);
  const cnt = $('#trashcount');
  if (cnt) cnt.textContent = trashCache.length ? (q.trim() ? `${list.length} conta(s) encontrada(s) para "${q.trim()}"` : `${trashCache.length} conta(s) apagada(s)`) : '';
  if (!trashCache.length) { box.innerHTML = '<div class="muted mt">Lixeira vazia. Nenhuma conta apagada nos últimos 30 dias.</div>'; return; }
  if (!list.length) { box.innerHTML = `<div class="muted mt">Nenhuma conta apagada começa com "${esc(q.trim())}". Confira o nome com a pessoa.</div>`; return; }
  box.innerHTML = list.map((x) => `<div class="card" style="margin:8px 0 0"><b>${esc(x.name)}</b> <span class="muted">· apagada ${new Date(x.deletedAt).toLocaleDateString('pt-BR')} · ${x.deletedBy === 'self' ? 'pelo jogador' : 'pelo Dono'} · restam ${x.daysLeft} dia(s)</span><div class="row mt"><button data-a="trashrestore" data-n="${esc(x.name)}">♻️ Restaurar</button><button class="danger" data-a="trashpurge" data-n="${esc(x.name)}">🗑️ Apagar para sempre</button></div></div>`).join('');
}
async function refreshTrash() {
  const box = $('#ownertrash'); if (!box) return;
  const r = await api({ type: 'deletedlist' });
  if (r.error) { box.innerHTML = `<div class="muted mt">${esc(r.error)}</div>`; return; }
  trashCache = r.list || [];
  renderTrashList();
}
function ownerCodeHtml() {
  if ((S.me?.cargo || 0) !== 6) return '<div class="card">⛔ Área exclusiva do Dono.</div>';
  return `<h2>🛠️ Central do Dono</h2><div class="card"><b>🧪 Testar offline (só Dono)</b><div class="muted mt">Abre o modo de teste local dentro do navegador, sem usar o servidor. Nada é salvo nem enviado e sua conta real não é alterada. Para voltar, recarregue a página.</div><button class="w mt" data-a="offlinedemo">🧪 Iniciar teste offline</button></div><div class="card mt"><b>🖥️ Servidor</b><div class="muted mt">Ações de servidor em uma seção separada.</div><button class="w mt" data-a="restartserver">🔄 Reiniciar servidor</button><div class="muted mt">Em hospedagens com reinício automático (como Render), ele volta online após reiniciar.</div></div><div class="card mt"><b>🔧 Manutenção</b><div class="row mt"><button class="sec" style="flex:1" data-a="unbug">🛠️ Desbugar</button><button class="sec" style="flex:1" data-a="updateapk">📲 Atualizar app</button></div></div><div class="card mt"><b>🗑️ Contas apagadas — lixeira (30 dias)</b><div class="muted mt">Só o Dono vê. Restaurar devolve a conta inteira, com o mesmo código de login.</div><div class="muted mt">A pessoa te fala o nome da conta? Digite a 1ª letra (se ela lembrar) ou o nome todo para achar a conta e restaurar.</div><div class="row mt"><input type="text" id="trashsearch" maxlength="16" placeholder="🔍 1ª letra ou nome todo da conta" autocomplete="off" style="flex:1"></div><div id="trashcount" class="muted mt"></div><div id="ownertrash"><div class="muted mt">Carregando…</div></div><button class="sec w mt" data-a="trashrefresh">🔄 Atualizar lixeira</button></div><div class="card mt"><b>🔑 Recuperar conta perdida</b><div class="muted mt">O jogador perdeu o código? Digite o nome da conta para ver o código dela (só você vê) e passar para ele.</div><div class="row mt"><input type="text" id="recovername" maxlength="16" placeholder="Nome da conta" autocomplete="off" style="flex:1"><button data-a="recovercode">🔑 Ver código</button></div><div id="recoverbox" class="mt"></div><div class="muted mt">Apagar conta de um jogador (vai para a lixeira por 30 dias):</div><div class="row mt"><input type="text" id="ownerdelname" maxlength="16" placeholder="Nome da conta" autocomplete="off" style="flex:1"><button class="danger" data-a="ownerdelete">🗑️ Apagar conta</button></div></div><div class="card mt"><b>Editor de Código</b><div id="ownercode-editor">${codeInnerHtml()}</div></div><div class="card mt"><b>📦 Cópia completa do jogo</b><div class="muted mt">Baixe o ZIP atualizado do projeto para guardar ou enviar ao GitHub.</div><button class="w mt" data-a="dlzip">⬇️ Baixar universo-chat.zip</button></div>`;
}
const CHEST_WINTER_LIST = [
  ['Hoodie Festivo', 2], ['Botas de Inverno', 2], ['Luvas de Tricô', 2],
  ['Capa Acolchoada', 2], ['Suéter de Lã', 2], ['Cachecol Festivo', 2],
];
function chestBoxHtml(u) {
  // Calcula o tempo restante na hora de renderizar, a partir do chestAt.
  // Antes usava só o chestWaitMin, que é um retrato do servidor e ficava
  // velho (o 'me' só atualiza em ações específicas): depois de 1h o botão
  // de abrir nunca aparecia porque o valor guardado ainda dizia 60 min.
  // Baú da hora: vencido o cooldown abre de graça, sem precisar de baú/chave
  // (antes o botão ficava desabilitado para quem tinha 0 baús e 0 chaves,
  // mesmo depois da hora — o jogador nunca conseguia abrir).
  // Durante a espera, quem tem baú ou chave pode gastar 1 e abrir antes.
  const wait = !u.chestAt || u.chestAt - Date.now() > 3600000 ? 0 : Math.min(60, Math.max(0, Math.ceil((u.chestAt + 3600000 - Date.now()) / 60000)));
  const has = (u.chests || 0) > 0 || (u.inv?.chave || 0) > 0;
  return `<b>🎁 Baú da hora (grátis a cada 1 hora)</b>
  <div class="muted" style="margin:4px 0 8px">Você tem <b>${u.chests || 0} baú(s)</b>${(u.inv?.chave || 0) ? ` e <b>${u.inv.chave} chave(s)</b>` : ''} para abrir de novo antes da hora. O baú da hora é grátis: quando a hora acaba, é só abrir.</div>
  ${wait > 0
    ? `<div class="umodal-warn">⏳ O próximo baú grátis abre em <b>${wait} min</b>.</div>${has ? `<button data-a="chest" class="w mt">🎁 Abrir agora (usa 1 baú ou chave)</button>` : ''}`
    : `<button data-a="chest" class="w">🎁 Abrir baú da hora (grátis)</button>`}
  <div class="muted mt">🎁 <b>48 itens do baú comum</b> (24 novos agora: roupas, acessórios, auras e pets) — toda abertura entrega 1 item que você ainda não tem, sem repetir presente!</div>
  <div class="muted mt"><b>🎄 Trajes de inverno — só no baú:</b></div>
  <div class="muted" style="line-height:1.7">${CHEST_WINTER_LIST.map(([n, p]) => `👕 ${n} — <b>${p}%</b>`).join('<br>')}<br>Chance total de cair um deles: <b>12%</b> por baú (só cai o que você ainda não tem).</div>
  ${vipChestHtml(u, 'menu')}`;
}
function menuViewsHtml(u) {
  const list = u.profileViews || [];
  const total = u.profileViewsTotal || 0;
  return `<b>👀 Quem viu meu perfil (${total} ${total === 1 ? 'visita' : 'visitas'})</b>
  <div class="muted" style="margin:4px 0 8px">Só você vê esta lista. Quando alguém abre o seu perfil, aparece aqui.</div>
  ${list.length ? list.map((v) => `<div class="sitem"><div><button type="button" class="name-btn" data-a="viewuser" data-n="${esc(v.name)}" style="${nameStyleAttr(null, v.cargo)}">${esc(v.name)}</button><span class="muted"> · ${esc(CARGOS[v.cargo] || 'Viajante')}</span></div><span class="muted">${ago(v.ts)}</span></div>`).join('') : '<div class="muted mt">Ninguém viu seu perfil ainda.</div>'}`;
}
function menuSubHtml(u) {
  const backTo = ['recarga', 'denuncia'].includes(S.menuView) ? 'configuracao' : '';
  const back = `<button class="sec" data-a="menuview" data-v="${backTo}">← Voltar</button>`;
  if (S.menuView === 'roupas') return `${back}<h2 class="mt">👕 Roupas</h2><div id="preview3d" class="preview3d"></div><div class="card"><div id="menubag">${menuBagHtml(u, 'roupas')}</div></div>`;
  if (S.menuView === 'itens') return `${back}<h2 class="mt">📦 Itens</h2><div id="preview3d" class="preview3d"></div><div class="card"><div id="menubag">${menuBagHtml(u, 'itens')}</div></div>`;
  if (S.menuView === 'colecoes') return `${back}<h2 class="mt">⭐ Coleções</h2><div id="menucolec" class="card">${colecaoHtml(u)}</div>`;
  if (S.menuView === 'autoridades') return `${back}<h2 class="mt">👑 Autoridades</h2><div id="preview3d" class="preview3d"></div><div class="card"><div id="menubag">${menuBagHtml(u, 'autoridade')}</div></div><div class="card"><b>🛡️ Autoridade dos usuários</b><div class="muted" style="margin:4px 0 8px">Autoridade e progresso de cada um para a próxima — todo mundo sobe jogando e ganhando estrelas.</div><div id="authlist">${authListHtml()}</div></div>`;
  if (S.menuView === 'perfil') return `${back}<h2 class="mt">✏️ Editar Perfil</h2><div class="card" id="menuprofile">${menuProfileHtml(u)}</div>`;
  if (S.menuView === 'musica') return `${back}<h2 class="mt">🎵 Música</h2><div class="card" id="menumusic">${menuMusicHtml()}</div>`;
  if (S.menuView === 'configuracao' || S.menuView === 'codigo') return `${back}<h2 class="mt">⚙️ Configuração</h2><div id="menusave" class="card">${menuSaveHtml(u)}${u.vipPermanent ? '<div class="umodal-warn mt">👑 Seu VIP é <b>infinito</b> (permanente, sem prazo).</div>' : ''}</div><div class="card"><b>🎟️ Resgatar código</b><div class="muted" style="margin:4px 0 8px">Digite um código promocional, da Caverna do Guardião ou um código VIP infinito para resgatar.</div><div class="row"><input type="text" id="redeemcode" maxlength="24" placeholder="Ex.: VIP-XXXXXXXX" autocomplete="off" style="flex:1;min-width:140px;text-transform:uppercase"><button data-a="redeem">🎁 Resgatar</button></div></div>${importantMailHtml(u)}<div class="card"><b>Mais configurações</b><button class="sec w" data-a="menuview" data-v="recarga" style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:14px 12px;margin-top:8px;font-size:16px;text-align:left"><span>💳 Sistema de recarga</span><span>›</span></button><button class="sec w" data-a="menuview" data-v="denuncia" style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:14px 12px;margin-top:8px;font-size:16px;text-align:left"><span>⚠️ Denúncia</span><span>›</span></button></div>`;
  if (S.menuView === 'recarga') return `${back}<h2 class="mt">💳 Sistema de recarga</h2><div class="card"><b>💎 Recarregar UniGemas</b> <span class="muted">R$ 1,00 = 1 UniGema (recarga mínima: 0,30 por R$ 0,50)</span><div class="grid3 mt">${[[0.3, 0.5], [1, 1], [2, 2], [3, 3], [5, 5], [10, 10], [20, 20]].map(([v, p]) => `<button class="sec" data-a="pixbuy" data-v="${v}">💎 ${String(v).replace('.', ',')} ${v === 1 ? 'UniGema' : 'UniGemas'}<br><span class="muted">${brl(p)}</span></button>`).join('')}</div><div id="pixbox">${pixBox()}</div></div>`;
  if (S.menuView === 'denuncia') return `${back}<h2 class="mt">⚠️ Denúncia</h2><div class="card"><b>🚨 Denunciar jogador</b><div class="muted" style="margin:4px 0 8px">A denúncia vai para os Moderadores e o Dono.</div><input type="text" id="repuser" maxlength="16" placeholder="Nome do jogador" autocomplete="off" style="margin-bottom:8px"><input type="text" id="repwhy" maxlength="180" placeholder="Motivo da denúncia" autocomplete="off" style="margin-bottom:8px"><button data-a="sendreport" class="w">🚨 Enviar denúncia</button></div>`;
  return '';
}
function menuHtml() {
  const u = S.me;
  if (S.menuView) return menuSubHtml(u);
  const chName = CATALOG.chars[u.char]?.name || (u.g === 'f' ? 'Viajante Estelar' : 'Piloto Estelar');
  const row = (v, icon, label) => `<button class="sec w" data-a="menuview" data-v="${v}" style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:14px 12px;margin-top:8px;font-size:16px;text-align:left"><span>${icon} ${label}</span><span>›</span></button>`;
  return `<h2 id="menutitle">${u.vip ? '👑 ' : ''}<span style="${nameStyleAttr(u.nameColor, u.cargo)}">${esc(u.name)}</span>${verBadgeHtml(u.verified, true)}</h2>
  <div id="preview3d" class="preview3d"></div>
  <div class="card"><b>👤 INFORMAÇÃO DO USUÁRIO</b>
    <div id="menuinfo" class="muted" style="margin:6px 0 2px">${esc(CARGOS[u.cargo] || 'Viajante')}${u.vip ? ' • VIP' : ''} · ${esc(chName)} (${gLabel(u.g)})<br>💎 ${u.uc || 0} UG · ⭐ ${u.stars} estrelas · 🪙 ${u.coins} Cosmos${u.bio ? `<br>📝 ${esc(u.bio)}` : ''}</div>
    <div id="menucolecinfo">${colecTradeHtml(u)}</div>
    ${row('perfil', '✏️', 'Editar Perfil')}
    ${row('configuracao', '⚙️', 'Configuração')}
    ${row('autoridades', '🛡️', 'Autoridade')}
    ${row('roupas', '👕', 'Roupas')}
    ${row('itens', '📦', 'Itens')}
    ${row('colecoes', '⭐', 'Coleção')}
    ${row('musica', '🎵', 'Música')}
  </div>
  <div id="menuviews" class="card">${menuViewsHtml(u)}</div>
  <button class="sec w" data-a="tab" data-t="loja" style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:14px 12px;margin-top:10px;font-size:16px;text-align:left"><span>🛒 Loja</span><span>›</span></button>
  <div class="card"><b>⚡ Atalhos</b><div class="grid3 mt">
    <button class="sec" data-a="tab" data-t="planets" style="display:flex;flex-direction:column;align-items:center;gap:4px;padding:14px 4px;font-size:13px">🪐 Planetas</button>
    <button class="sec" data-a="tab" data-t="social" style="display:flex;flex-direction:column;align-items:center;gap:4px;padding:14px 4px;font-size:13px">👥 Social</button>
    <button class="sec" data-a="tab" data-t="feedback" style="display:flex;flex-direction:column;align-items:center;gap:4px;padding:14px 4px;font-size:13px">📝 Feedback</button>
    ${u.cargo === 6 ? `<button class="sec" data-a="tab" data-t="ownercode" style="display:flex;flex-direction:column;align-items:center;gap:4px;padding:14px 4px;font-size:13px">🛠️ Dono</button>` : ''}
  </div></div>
  <div class="card" id="chestbox" style="margin-bottom:12px">${chestBoxHtml(u)}</div>
  <div class="card"><b>👤 Conta</b>
    <div class="row mt"><button class="sec" data-a="logout" style="flex:1">🚪 Sair da conta</button><button class="danger" data-a="deleteaccount" style="flex:1">🗑️ Apagar minha conta</button></div>
    <div class="muted" style="margin:6px 0 0">Apagar a conta: ela fica 30 dias na lixeira e só o Dono pode restaurar. Depois disso some para sempre. Seu planeta pessoal entra à venda na hora por 0,50 UniGemas; se alguém comprar, ele não volta mesmo se a conta for restaurada.</div>
    <div id="menuemail" class="mt">${menuEmailHtml(u)}</div>
  </div>`;
}
// ---------- recarga via Pix ----------
function pixBox() {
  const P = S.pix; if (!P) return '';
  if (P.error) return `<p class="muted mt">${esc(P.error)}</p>`;
  if (!P.ready) return '<p class="muted mt">Recarga ainda não disponível (chave Pix não configurada).</p>';
  if (!P.orders.length) return '<p class="muted mt">Escolha um valor acima para gerar o pagamento.</p>';
  return P.orders.map((o) => `<div class="card" style="margin:10px 0 0"><b>Pedido #${o.id} — ${brl(o.price ?? o.uc)} → ${String(o.uc).replace('.', ',')} ${o.uc === 1 ? 'UniGema' : 'UniGemas'}</b>
    <ol style="margin:8px 0 8px 18px;font-size:13px;line-height:1.6">
      <li>Abra o app do seu banco e pague <b>${brl(o.price ?? o.uc)}</b> via Pix para <b>${esc(P.receiver)}</b>.</li>
      <li>Use o <b>Pix copia e cola</b> (já vem com o valor certo) ou a chave abaixo.</li>
      <li>Quando o Pix cair, as <b>${String(o.uc).replace('.', ',')} ${o.uc === 1 ? 'UniGema' : 'UniGemas'}</b> entram na sua conta e você recebe um aviso no ✉️ Correio.</li>
    </ol>
    <div class="row"><button data-a="pixcopy" data-id="${o.id}" data-w="payload">📋 Copiar Pix copia e cola</button><button class="sec" data-a="pixcopy" data-id="${o.id}" data-w="key">🔑 Copiar chave</button><button class="sec" data-a="pixcancel" data-id="${o.id}">Cancelar</button></div>
    <div class="muted mt" style="word-break:break-all">Chave Pix: ${esc(P.key)}</div></div>`).join('');
}
async function loadPix() {
  const r = await api({ type: 'pixinfo' }); S.pix = r.ok ? r : { error: r.error || 'Não foi possível carregar a recarga.' };
  const b = $('#pixbox'); if (b) b.innerHTML = pixBox();
}

// ---------- Calendário de Natal (14 a 25 de dezembro) ----------
async function loadCalendario() {
  const r = await api({ type: 'calendario' });
  if (r && r.ok) S.calendario = r;
  const box = $('#calbox'); if (box && S.tab === 'events') box.innerHTML = calendarioHtml();
}
function calendarioHtml() {
  const c = S.calendario;
  if (!c) return '<div class="card muted">🎄 Carregando o Calendário de Natal…</div>';
  const cells = c.days.map((d) => {
    const st = d.status;
    const bg = st === 'resgatado' ? '#14532d' : st === 'disponivel' ? '#7f1d1d' : '#1e293b';
    const bd = st === 'disponivel' ? '#facc15' : '#334155';
    const foot = st === 'resgatado' ? '✅ Resgatado'
      : st === 'disponivel' ? `<button type="button" data-a="calresgatar" data-day="${d.day}" ${S.calendarioBusy ? 'disabled' : ''} style="margin-top:6px;padding:8px 10px;border:0;border-radius:10px;background:#facc15;color:#111827;font-weight:800;cursor:pointer">🎁 Resgatar</button>`
      : '🔒 Bloqueado';
    return `<div style="background:${bg};border:2px solid ${bd};border-radius:14px;padding:10px 6px;text-align:center;min-height:118px;display:flex;flex-direction:column;align-items:center;justify-content:space-between">
      <b style="font-size:15px">${d.day}/12</b>
      <div style="font-size:30px;line-height:1.1">${st === 'bloqueado' ? '🎁' : d.emoji}</div>
      <div style="font-size:12px;opacity:.95">${st === 'bloqueado' ? 'Presente surpresa' : esc(d.label)}</div>
      <div style="font-size:13px;font-weight:700">${foot}</div>
    </div>`;
  }).join('');
  const aviso = c.inPeriod
    ? 'Toque em <b>Resgatar</b> no presente de hoje. Perdeu um dia? Os dias passados continuam liberados para recuperar. 🎁'
    : 'O calendário abre de <b>14 a 25 de dezembro</b>. Um presente por dia, e no dia 25 tem item exclusivo! 👑';
  return `<div class="card" style="background:linear-gradient(160deg,#052e16,#450a0a);border:2px solid #facc15;color:#fff">
    <h3 style="margin:2px 0 6px;font-size:20px">🎄 Calendário de Natal</h3>
    <div style="opacity:.95">${aviso}</div>
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:10px">${cells}</div>
  </div>`;
}
async function loadTop() {
  loadCalendario();
  const r = await api({ type: 'top' }); const m = $('#main'); if (S.tab !== 'events') return;
  if (!r.top) { m.innerHTML = `<h2>🔔 Eventos</h2><div class="card muted">${esc(r.error || 'Não foi possível carregar.')}</div>`; return; }
  m.innerHTML = `<h2>🔔 Eventos</h2><div id="calbox">${calendarioHtml()}</div><h3>🏆 Ranking de autoridade</h3><div class="card">🏆 Quem chegar a <b>1.000 pontos (100 ⭐)</b> ganha o conjunto exclusivo <b>Mestre do Ranking</b>: traje dourado, coroa com estrela e aura dourada.</div>${r.top.map((x, i) => `<button type="button" class="top-row-btn" data-a="viewuser" data-n="${esc(x.name)}"><span>${['🥇', '🥈', '🥉'][i] || i + 1 + '.'} <b style="${nameStyleAttr(x.nameColor, x.cargo)}">${esc(x.name)}</b>${verBadgeHtml(x.verified)} <span style="${authGradStyle(x.cargo)}">${CARGOS[x.cargo]}</span></span><span>⭐ ${x.stars}</span></button>`).join('')}`;
}
const eventsHtml = () => `<h2>🔔 Eventos</h2><div id="calbox">${calendarioHtml()}</div><h3>🏆 Ranking de autoridade</h3><div class="card">🏆 Quem chegar a <b>1.000 pontos (100 ⭐)</b> ganha o conjunto exclusivo <b>Mestre do Ranking</b>: traje dourado, coroa com estrela e aura dourada.</div><div class="card muted">Carregando…</div>`;
// Lista pública de autoridades (Menu → Autoridade): nome, autoridade, % para a próxima.
function authRowHtml(x) {
  const cor = COR[x.cargo] || COR[0];
  const bar = x.next == null
    ? '<span class="muted">🏆 autoridade máxima</span>'
    : `<span style="display:inline-block;vertical-align:middle;width:90px;height:8px;background:rgba(148,163,184,.25);border-radius:5px;overflow:hidden"><span style="display:block;height:100%;width:${x.pct}%;background:${authBg(x.next)}"></span></span> <b>${x.pct}%</b> <span class="muted">para <span style="${authGradStyle(x.next)}">${esc(CARGOS[x.next])}</span></span>`;
  return `<div class="sitem" style="${x.me ? 'background:rgba(250,204,21,.12);border-radius:8px;padding:6px' : ''}"><div><span class="muted">${x.pos}.</span> <button type="button" class="name-btn" data-a="viewuser" data-n="${esc(x.name)}" style="${nameStyleAttr(x.nameColor, x.cargo)}">${esc(x.name)}</button>${verBadgeHtml(x.verified)}${x.online ? ' <span title="online">🟢</span>' : ''} <span style="${authGradStyle(x.cargo)}">${esc(CARGOS[x.cargo])}</span> <span class="muted">⭐ ${x.stars}</span></div><div style="font-size:13px;margin-top:2px">${bar}</div></div>`;
}
function authListHtml() {
  const d = S.authList;
  if (!d) return '<div class="muted">Carregando…</div>';
  if (d.error) return `<div class="muted">${esc(d.error)}</div>`;
  const rows = (d.list || []).map(authRowHtml).join('');
  const mine = d.me ? `<div class="muted mt" style="margin:8px 0 4px">Sua posição:</div>${authRowHtml(d.me)}` : '';
  return (rows || '<div class="muted">Nenhum usuário ainda.</div>') + mine;
}
async function loadAutoridades() {
  const r = await api({ type: 'autoridades' });
  S.authList = r.ok ? r : { error: r.error || 'Não foi possível carregar.' };
  const b = $('#authlist'); if (b && S.menuView === 'autoridades') b.innerHTML = authListHtml();
}

const FB_CATS = {
  sugestao: { label: '💡 Sugestão', cls: 'sugestao' },
  bug: { label: '🐞 Bug / Erro', cls: 'bug' },
  elogio: { label: '🌟 Elogio', cls: 'elogio' },
  musica: { label: '🎵 Música / 3D', cls: 'musica' },
};
const FB_STATUS = {
  novo: 'Novo',
  analise: 'Em análise',
  planejado: 'Planejado',
  resolvido: 'Resolvido',
};
function feedbackSummaryHtml() {
  const all = S.feedbacks || [];
  const total = all.length;
  const avg = total ? (all.reduce((s, f) => s + (Number(f.rating) || 5), 0) / total).toFixed(1) : '5.0';
  const resolved = all.filter((f) => f.status === 'resolvido').length;
  return `<div class="fb-stat"><b>⭐ ${avg}</b><span>Nota média</span></div>
    <div class="fb-stat"><b>${total}</b><span>Enviados</span></div>
    <div class="fb-stat"><b>${resolved}</b><span>Resolvidos</span></div>`;
}
function feedbackListHtml() {
  const all = S.feedbacks || [];
  let list = all.filter((f) => {
    if (S.fbFilter === 'mine') return f.isMine;
    if (S.fbFilter !== 'all') return f.category === S.fbFilter;
    return true;
  });
  list = [...list].sort((a, b) => S.fbSort === 'top' ? (b.votesCount - a.votesCount || b.id - a.id) : (b.id - a.id));
  if (!list.length) return '<div class="card muted">Nenhum feedback encontrado neste filtro. Seja o primeiro a enviar!</div>';
  const isStaff = (S.me?.cargo || 0) >= 2;
  return list.map((f) => {
    const cat = FB_CATS[f.category] || FB_CATS.sugestao;
    const stars = '★'.repeat(f.rating || 5) + '☆'.repeat(Math.max(0, 5 - (f.rating || 5)));
    const stLbl = FB_STATUS[f.status] || 'Novo';
    return `<div class="card">
      <div class="row between">
        <div class="row">
          <span class="fb-cat ${esc(cat.cls)}">${cat.label}</span>
          <span class="st-pill ${esc(f.status)}">${stLbl}</span>
        </div>
        <span style="color:var(--gold);letter-spacing:1px;font-size:14px" title="${f.rating}/5 estrelas">${stars}</span>
      </div>
      <div style="margin-top:8px"><b style="font-size:15.5px">#${f.id} · ${esc(f.title)}</b></div>
      <div class="rep-meta">Por ${f.authorGuildTag ? `<span class="gtag">[${esc(f.authorGuildTag)}]</span>` : ''}<button type="button" class="name-btn" data-a="viewuser" data-n="${esc(f.authorName)}" style="${nameStyleAttr(f.authorNameColor, f.authorCargo)}">${esc(f.authorName)}</button>${verBadgeHtml(f.authorVerified)} (${CARGOS[f.authorCargo || 0] || 'Viajante'}) · ${new Date(f.ts).toLocaleString('pt-BR')}</div>
      <div class="topic-body">${esc(f.text)}</div>
      ${f.staffReply ? `<div class="fb-reply-box">🛡️ <b>Resposta da Staff (${esc(f.repliedBy || 'Staff')}):</b> ${esc(f.staffReply)}</div>` : ''}
      <div class="row mt">
        <button class="${f.voted ? '' : 'sec'}" data-a="fbvote" data-id="${f.id}">${f.voted ? '👍 Apoiado' : '👍 Apoiar'} (${f.votesCount || 0})</button>
        ${f.canDelete ? `<button class="danger" data-a="fbdelete" data-id="${f.id}" title="Apagar feedback">🗑️</button>` : ''}
      </div>
      ${isStaff ? `<div class="mt" style="padding-top:10px;border-top:1px solid var(--line)">
        <div class="row">
          <select id="fbstatus-${f.id}" class="fb-select">
            <option value="novo" ${f.status === 'novo' ? 'selected' : ''}>Novo</option>
            <option value="analise" ${f.status === 'analise' ? 'selected' : ''}>Em análise</option>
            <option value="planejado" ${f.status === 'planejado' ? 'selected' : ''}>Planejado</option>
            <option value="resolvido" ${f.status === 'resolvido' ? 'selected' : ''}>Resolvido</option>
          </select>
          <input type="text" id="fbreply-${f.id}" maxlength="240" value="${esc(f.staffReply || '')}" placeholder="Responder ao jogador…" autocomplete="off" style="flex:1;min-width:140px">
          <button data-a="fbreview" data-id="${f.id}">💾 Salvar</button>
        </div>
      </div>` : ''}
    </div>`;
  }).join('');
}
function feedbackHtml() {
  const starsHtml = [1, 2, 3, 4, 5].map((n) => `<button type="button" class="fb-star ${n <= S.fbRating ? 'on' : ''}" data-a="fbrating" data-r="${n}" aria-label="${n} estrelas">★</button>`).join('');
  const catsHtml = Object.entries(FB_CATS).map(([id, c]) => `<button type="button" class="seg ${S.fbCat === id ? 'on' : ''}" data-a="fbcat" data-c="${id}">${c.label}</button>`).join('');
  return `<h2>📝 Feedback & Sugestões</h2>
  <div id="fbsummary" class="fb-summary">${feedbackSummaryHtml()}</div>
  <div class="card">
    <b>✍️ Enviar seu feedback</b>
    <div class="muted mt" style="margin-bottom:6px">Categoria:</div>
    <div id="fbcats" class="segbar">${catsHtml}</div>
    <div class="row between mt">
      <span class="muted">Avaliação do jogo:</span>
      <div id="fbstars" class="fb-stars" style="margin:0">${starsHtml}</div>
    </div>
    <input type="text" id="fbtitle" maxlength="60" placeholder="Título curto (ex.: Nova ideia de planeta)" autocomplete="off" style="margin:10px 0 8px">
    <div class="row between" style="margin-bottom:6px"><span class="muted">Detalhes do feedback</span><span id="fblen" class="muted">0/360</span></div>
    <textarea id="fbtext" class="topic-textarea" maxlength="360" placeholder="Conte sua sugestão, relate um bug ou deixe um elogio…"></textarea>
    <button id="fbsubmitbtn" class="w mt" data-a="fbsubmit" ${S.fbBusy ? 'disabled' : ''}>${S.fbBusy ? '⏳ Enviando…' : '📤 Enviar Feedback'}</button>
  </div>
  <div class="card">
    <div class="row between" style="margin-bottom:8px">
      <b>📬 Feedbacks da Comunidade</b>
      <div class="row">
        <button type="button" class="sec ${S.fbSort === 'recent' ? 'sel' : ''}" data-a="fbsort" data-s="recent" style="padding:5px 9px;font-size:12px">🕒 Recentes</button>
        <button type="button" class="sec ${S.fbSort === 'top' ? 'sel' : ''}" data-a="fbsort" data-s="top" style="padding:5px 9px;font-size:12px">🔥 Top</button>
      </div>
    </div>
    <div class="segbar">
      <button type="button" class="seg ${S.fbFilter === 'all' ? 'on' : ''}" data-a="fbfilter" data-f="all">Todos</button>
      <button type="button" class="seg ${S.fbFilter === 'sugestao' ? 'on' : ''}" data-a="fbfilter" data-f="sugestao">💡 Ideias</button>
      <button type="button" class="seg ${S.fbFilter === 'bug' ? 'on' : ''}" data-a="fbfilter" data-f="bug">🐞 Bugs</button>
      <button type="button" class="seg ${S.fbFilter === 'elogio' ? 'on' : ''}" data-a="fbfilter" data-f="elogio">🌟 Elogios</button>
      <button type="button" class="seg ${S.fbFilter === 'mine' ? 'on' : ''}" data-a="fbfilter" data-f="mine">👤 Meus</button>
    </div>
  </div>
  <div id="feedbacklist">${feedbackListHtml()}</div>`;
}

// ---------- jogos ----------
function cavePanelHtml(G) {
  const stage = G.stage || 'intro';
  const status = stage === 'search' ? 'Procure a chave ou o relicário.' : stage === 'escape' ? 'O Guardião está atrás de você! Corra até a saída.' : stage === 'won' ? 'Você conseguiu escapar!' : stage === 'lost' ? 'A tentativa terminou.' : 'Uma aventura de fuga na caverna.';
  return `<div class="cave-status">${status}</div>
    <div class="cave-inventory row"><span>${G.key ? '🗝️ Chave encontrada' : '🗝️ Chave: —'}</span><span>${G.relic ? '✨ Relicário encontrado' : '✨ Relicário: —'}</span><span>🏃 Passos: ${G.escapeSteps || 0}/2</span></div>
    ${stage === 'intro' ? `<p class="muted">Explore a caverna, encontre a chave ou um relicário raro, abra o portão reforçado e escape do Guardião. Recompensas virtuais são concedidas ao vencer. Prêmio por colocação na fuga: fugiu = 1º lugar, fugiu rápido (≤6 turnos) = 2º, com o relicário = 3º e com o relicário e rápido = 4º (Bola Cósmica exclusiva + 4 peças repetidas)!</p><button class="w" data-a="cavestart">▶️ Entrar na caverna</button>` : ''}
    ${stage === 'search' ? `<div class="grid2 mt"><button data-a="caveaction" data-action="search">🔎 Procurar</button><button class="sec" data-a="caveaction" data-action="hide">🪨 Esconder-se</button>${(G.key || G.relic) ? `<button class="w" data-a="caveaction" data-action="unlock">🔓 Abrir portão</button>` : ''}</div>` : ''}
    ${stage === 'escape' ? `<div class="grid2 mt"><button data-a="caveaction" data-action="run">🏃 Correr para a saída</button><button class="sec" data-a="caveaction" data-action="hide">🪨 Esconder-se</button></div>` : ''}
    ${stage === 'won' || stage === 'lost' ? `<div class="card mt"><b>${G.result || status}</b><button class="w mt" data-a="cavestart">🔁 Jogar novamente</button></div>` : ''}`;
}
function caveHtml(G) {
  return `<div class="cave-game">
    <div class="row between"><b>🕯️ Caverna do Guardião 3D</b><span id="cavehead" class="muted">Ameaça ${G.chase || 0}/5</span></div>
    <div id="cave3d" class="game3d"></div>
    <div id="cavepanel">${cavePanelHtml(G)}</div>
  </div>`;
}
function zombieHtml(G) {
  const own = S.me.armas || ['pistola']; if (!own.includes(S.arma)) S.arma = 'pistola';
  return `<div class="row between"><b>🧟 Derrubar os Zumbis 3D</b><span id="zhead" class="muted">onda ${G.wave} • ${'❤️'.repeat(Math.max(0, G.lives))} • recorde ${G.best}</span></div>
  <div id="zombie3d" class="zombie3d"></div>
  <div id="zarmas" class="row mt">${own.map((n) => `<button class="sec ${S.arma === n ? 'sel' : ''}" data-a="arma" data-n="${n}">${ARMAS[n]?.[0] || '🔫'} ${n} (dano ${ARMAS[n]?.[1] ?? 1})</button>`).join('')}</div>
  <p class="muted mt">Toque num zumbi 3D para atirar. A cada tiro todos avançam 1 casa — se chegarem na barreira você perde ❤️. Vença ondas para ganhar Cosmos, e a cada 5 ondas um chefe 👹 dá estrela! Quando morrer, tem prêmio por colocação pelas ondas: 1-2 ondas = 1º lugar, 3-4 = 2º, 5-9 = 3º e 10+ = 4º (Bola Cósmica exclusiva + 4 peças repetidas)!</p>`;
}
// Se qualquer minijogo falhar ao desenhar, mostra aviso só na área do jogo em vez da tela "Algo deu errado".
function drawGame(shotMeta) {
  try { drawGameInner(shotMeta); }
  catch (err) {
    console.error('drawGame:', err);
    try { disposeGames3D(); } catch {}
    const g = $('#game');
    if (g) g.innerHTML = `<div class="muted" style="padding:18px;text-align:center">⚠️ O jogo falhou ao carregar.<br><small style="opacity:.7;word-break:break-word">${esc(String(err?.message || err).slice(0, 140))}</small><br><button class="sec mt" data-a="reload">🔄 Recarregar</button></div>`;
  }
}
const RAT_LEVEL_UI = {
  baixo: { label: 'Baixo', icon: '🐭', goal: 12, durationMs: 30000, prize: '1 item comum exclusivo (sem Cosmos e sem UniGemas)' },
  medio: { label: 'Médio', icon: '🐀', goal: 18, durationMs: 30000, prize: '1 Cosmos + 1 UniGema + 1 item raro exclusivo' },
  alto: { label: 'Alto', icon: '👑', goal: 24, durationMs: 30000, prize: '10 Cosmos + 10 UniGemas + 1 item lendário exclusivo' },
};
function ratCfg(G, level = S.ratLevel) {
  return { ...RAT_LEVEL_UI[level], ...(G?.levels?.[level] || {}) };
}
function ratSecondsLeft() {
  if (!S.ratSession) return 0;
  return Math.max(0, Math.ceil((S.ratSession.clientEndsAt - Date.now()) / 1000));
}
function ratPanelHtml(G) {
  const playing = !!S.ratSession;
  const level = playing ? S.ratSession.level : S.ratLevel;
  const cfg = ratCfg(G, level);
  const best = G?.best?.[level] || 0;
  const cooldown = G?.cooldowns?.[level] || 0;
  const buttons = Object.entries(RAT_LEVEL_UI).map(([id, info]) => {
    const c = ratCfg(G, id);
    const cd = G?.cooldowns?.[id] || 0;
    return `<button type="button" class="sec ${level === id ? 'sel' : ''}" data-a="ratlevel" data-l="${id}" ${playing ? 'disabled' : ''}>${info.icon} ${info.label}<br><small>meta ${c.goal} em ${Math.round(c.durationMs / 1000)}s${cd ? ` · prêmio em ${Math.ceil(cd / 60)} min` : ''}</small></button>`;
  }).join('');
  return `<div class="rat-levels">${buttons}</div>
    <div class="card mt" style="padding:10px 12px">
      <b>🎁 Prêmio do nível ${cfg.label}:</b> ${esc(cfg.prize)}.<br>
      <span class="muted">Recorde neste nível: ${best} acertos · prêmio de cada nível a cada 5 minutos${cooldown && !playing ? ` · próximo prêmio em ${Math.ceil(cooldown / 60)} min (dá para treinar)` : ''}.</span>
    </div>
    ${playing
      ? `<div id="ratstatus" class="muted mt" style="font-size:17px;text-align:center">🐭 Acertos: <b>${S.ratScore}/${S.ratSession.goal}</b> · ⏱️ ${ratSecondsLeft()}s</div>`
      : `<button type="button" data-a="ratstart" class="w mt" ${S.ratBusy ? 'disabled' : ''}>▶️ Começar nível ${cfg.label}</button>`}
    ${S.ratResult ? `<div class="card mt"><b>${esc(S.ratResult)}</b></div>` : ''}
    <p class="muted mt">Os ratos saem dos 9 buracos e somem rápido. Toque ou clique direto no rato para acertar. No Baixo ele aparece devagar, no Médio mais rápido e no Alto bem rápido. Atingiu a meta em 30 segundos, ganha o prêmio do nível!</p>`;
}
function ratHeadText(G) {
  if (S.ratSession) return `acertos ${S.ratScore}/${S.ratSession.goal} • ⏱️ ${ratSecondsLeft()}s`;
  const cfg = ratCfg(G);
  return `meta ${cfg.goal} acertos em ${Math.round(cfg.durationMs / 1000)}s • recorde ${G?.best?.[S.ratLevel] || 0}`;
}
function updateRatHud() {
  const head = $('#rathead');
  if (head && S.game) head.textContent = ratHeadText(S.game);
  const status = $('#ratstatus');
  if (status && S.ratSession) status.innerHTML = `🐭 Acertos: <b>${S.ratScore}/${S.ratSession.goal}</b> · ⏱️ ${ratSecondsLeft()}s`;
}
function ensureRatTimer() {
  clearRatTimer();
  if (!S.ratSession) return;
  S.ratTimer = setInterval(() => {
    updateRatHud();
    if (S.ratSession && Date.now() >= S.ratSession.clientEndsAt) A.ratfinish();
  }, 100);
}
async function ratHit(eventId) {
  const session = S.ratSession;
  if (!session) throw new Error('Sem partida');
  const r = await api({ type: 'ratoHit', sessionId: session.id, eventId });
  if (r.error) throw new Error(r.error);
  if (S.ratSession?.id === session.id) {
    S.ratScore = Math.max(S.ratScore, r.score || 0);
    updateRatHud();
  }
  return r;
}
function drawGameInner(shotMeta) {
  const g = $('#game'); if (!g || !S.game) return;
  const G = S.game;
  if (S.planet.t === 'cave') {
    let cv = $('#cave3d');
    if (!cv) { disposeCave3D(); g.innerHTML = caveHtml(G); cv = $('#cave3d'); }
    else {
      const ch = $('#cavehead'); if (ch) ch.textContent = `Ameaça ${G.chase || 0}/5`;
      const cp = $('#cavepanel'); if (cp) cp.innerHTML = cavePanelHtml(G);
    }
    // Se o módulo 3D da caverna estiver ausente ou falhar, não deixe o canvas preto bloquear a interface.
    if (!caveMod || typeof mountCave3D !== 'function') {
      disposeCave3D(); caveElRef = cv;
      cv.innerHTML = '<div class="muted" style="padding:18px;text-align:center;background:linear-gradient(145deg,#171827,#30213b);border-radius:12px;color:#eee">🕯️ Caverna em modo compatível. Use os controles da aventura abaixo.</div>';
    } else if (!cave3d || caveElRef !== cv) {
      disposeCave3D(); caveElRef = cv;
      try { cave3d = mountCave3D(cv, G); }
      catch (err) {
        console.error('cave3d:', err); cave3d = null; caveElRef = cv;
        cv.innerHTML = '<div class="muted" style="padding:18px;text-align:center;background:#171827;border-radius:12px;color:#eee">🕯️ Modo compatível ativado. Use os controles abaixo para jogar!</div>';
      }
    } else cave3d.setState(G);
    return;
  }
  if (S.planet.t === 'zombie') {
    const own = S.me.armas || ['pistola']; if (!own.includes(S.arma)) S.arma = 'pistola';
    let zv = $('#zombie3d');
    if (!zv) {
      disposeZombie3D();
      g.innerHTML = zombieHtml(G);
      zv = $('#zombie3d');
    } else {
      const zh = $('#zhead');
      if (zh) zh.textContent = `onda ${G.wave} • ${'❤️'.repeat(Math.max(0, G.lives))} • recorde ${G.best}`;
      const za = $('#zarmas');
      if (za) za.innerHTML = own.map((n) => `<button class="sec ${S.arma === n ? 'sel' : ''}" data-a="arma" data-n="${n}">${ARMAS[n]?.[0] || '🔫'} ${n} (dano ${ARMAS[n]?.[1] ?? 1})</button>`).join('');
    }
    if (!zombie3d || zombieElRef !== zv) {
      disposeZombie3D();
      zombieElRef = zv;
      try {
        zombie3d = mountZombie3D(zv, {
          state: G,
          me: S.me,
          arma: S.arma,
          onShoot: (id) => A.zshoot({ id }),
        });
      } catch (err) {
        console.error('zombie3d:', err);
        zombie3d = null; zombieElRef = null;
        zv.innerHTML = '<div class="muted" style="padding:18px;text-align:center">Arena 3D indisponível no momento.</div>';
      }
    } else {
      zombie3d.setMe(S.me);
      zombie3d.setArma(S.arma);
      zombie3d.update(G, shotMeta);
    }
    return;
  }
  disposeZombie3D();
  if (S.planet.t === 'bowling') {
    disposeCannon3D();
    if (!S.me.balls.includes(S.ball)) S.ball = 'verde';
    let bv = $('#bowling3d');
    if (!bv) {
      disposeBowling3D();
      g.innerHTML = `<div class="row between"><b>🎳 Boliche 3D</b><span id="bhead" class="muted">arremesso ${G.throws}/10 • pontos ${G.total} • recorde ${G.best}</span></div>
      <div id="bowling3d" class="game3d"></div>
      <div id="bballs" class="row">${S.me.balls.map((b) => `<button class="sec ${S.ball === b ? 'sel' : ''}" data-a="ball" data-b="${b}">${(BOLAS[b] || BOLAS.verde)[0]}</button>`).join('')}</div>
      <button data-a="bowl" class="w mt">🎳 Arremessar</button><p class="muted mt">Cada pino derrubado dá Cosmos e chance de prêmio. Strike dá estrela. No fim da partida (10 arremessos) tem prêmio por colocação: 1º lugar 1 peça de coleção + 1 UniGema, 2º o dobro, 3º o triplo e 4º a Bola Cósmica exclusiva + 4 peças repetidas!</p>`;
      bv = $('#bowling3d');
    } else {
      const bh = $('#bhead');
      if (bh) bh.textContent = `arremesso ${G.throws}/10 • pontos ${G.total} • recorde ${G.best}`;
      const bb = $('#bballs');
      if (bb) bb.innerHTML = S.me.balls.map((b) => `<button class="sec ${S.ball === b ? 'sel' : ''}" data-a="ball" data-b="${b}">${(BOLAS[b] || BOLAS.verde)[0]}</button>`).join('');
    }
    if (!bowling3d || bowlingElRef !== bv) {
      disposeBowling3D();
      bowlingElRef = bv;
      try {
        bowling3d = mountBowling3D(bv, { pins: G.pins, ball: S.ball, onThrow: () => A.bowl() });
      } catch (err) {
        console.error('bowling3d:', err);
        bowling3d = null; bowlingElRef = null;
        bv.innerHTML = '<div class="muted" style="padding:18px;text-align:center">Pista 3D indisponível no momento. Use o botão abaixo para arremessar.</div>';
      }
    } else {
      bowling3d.setBall(S.ball);
      bowling3d.updatePins(G.pins);
    }
    return;
  }
  disposeBowling3D();
  if (S.planet.t === 'cannon') {
    const ang = S.ang || 45;
    const pow = S.pow || 25;
    const tgt = Number.isFinite(+G.target) ? +G.target : 60;
    const kind = G.kind === 'bicho' ? 'bicho' : 'barril';
    const hits = G.hits || 0;
    let cv = $('#cannon3d');
    if (!cv) {
      disposeCannon3D();
      g.innerHTML = `<div class="row between"><b>💥 Canhão 3D</b><span id="chead" class="muted">acertos ${hits} • alvo: ${kind === 'barril' ? '🛢️ barril' : '🐗 bicho'} (${Math.round(tgt)}m)</span></div>
      <div id="cannon3d" class="game3d"></div>
      <label class="muted">Ângulo <span id="av">${ang}</span>°</label><input type="range" id="ang" min="5" max="85" value="${ang}">
      <label class="muted">Força <span id="pv">${pow}</span></label><input type="range" id="pow" min="10" max="40" value="${pow}">
      <div id="cammo" class="row" style="margin:10px 0"><button class="sec ${S.ammo === 'fogo' ? 'sel' : ''}" data-a="ammo" data-m="fogo">🔥 fogo</button><button class="sec ${S.ammo === 'explosiva' ? 'sel' : ''}" data-a="ammo" data-m="explosiva">💣 explosiva (${S.me.inv.bala_explosiva || 0})</button><button class="sec ${S.traj ? 'sel' : ''}" data-a="traj">📈 trajetória</button></div>
      <button data-a="fire" class="w">💥 FOGO!</button><p class="muted mt">Acertando barril ou bicho: Cosmos e chance de estrela, chave ou fuga. Acerte em sequência sem errar: 2 acertos = 1º lugar, 4 = 2º, 6 = 3º e 8 = 4º (Bola Cósmica exclusiva + 4 peças repetidas)!</p>`;
      cv = $('#cannon3d');
      $('#ang').oninput = $('#pow').oninput = () => {
        S.ang = +$('#ang').value;
        S.pow = +$('#pow').value;
        $('#av').textContent = S.ang;
        $('#pv').textContent = S.pow;
        if (cannon3d) cannon3d.updateAim(S.ang, S.pow, S.traj);
      };
    } else {
      const ch = $('#chead');
      if (ch) ch.textContent = `acertos ${hits} • alvo: ${kind === 'barril' ? '🛢️ barril' : '🐗 bicho'} (${Math.round(tgt)}m)`;
      const ca = $('#cammo');
      if (ca) ca.innerHTML = `<button class="sec ${S.ammo === 'fogo' ? 'sel' : ''}" data-a="ammo" data-m="fogo">🔥 fogo</button><button class="sec ${S.ammo === 'explosiva' ? 'sel' : ''}" data-a="ammo" data-m="explosiva">💣 explosiva (${S.me.inv.bala_explosiva || 0})</button><button class="sec ${S.traj ? 'sel' : ''}" data-a="traj">📈 trajetória</button>`;
    }
    if (!cannon3d || cannonElRef !== cv) {
      disposeCannon3D();
      cannonElRef = cv;
      try {
        cannon3d = mountCannon3D(cv, { target: tgt, kind, angle: ang, power: pow, ammo: S.ammo, traj: S.traj });
      } catch (err) {
        console.error('cannon3d:', err);
        cannon3d = null; cannonElRef = null;
        cv.innerHTML = '<div class="muted" style="padding:18px;text-align:center">Campo 3D indisponível no momento. Ajuste os controles e toque em 💥 FOGO!</div>';
      }
    } else {
      cannon3d.setTarget(tgt, kind);
      cannon3d.updateAim(ang, pow, S.traj);
    }
    return;
  }
  disposeCannon3D();
  if (S.planet.t === 'soccer') {
    const kicks = G.kicks || 0, goals = G.goals || 0, best = G.best || 0;
    const headTxt = `chute ${Math.min(kicks + 1, 5)}/5 • gols ${goals} • recorde ${best}`;
    let sv = $('#soccer3d');
    if (!sv) {
      disposeSoccer3D();
      g.innerHTML = `<div class="row between"><b>⚽ Futebol 3D — Pênaltis</b><span id="shead" class="muted">${headTxt}</span></div>
      <div id="soccer3d" class="game3d"></div>
      <label class="muted">Força <span id="spv">${S.spow || 70}</span>%</label><input type="range" id="spow" min="20" max="100" value="${S.spow || 70}">
      <button data-a="soccerkick" class="w mt">⚽ CHUTAR!</button>
      <p class="muted mt">Toque no gol para mirar e ajuste a força. Chute fraco o goleiro pega; mirar fora do gol é erro! Cantinhos no ângulo valem mais. 5 chutes por rodada: faça 3+ gols para bônus e 5/5 para ganhar estrela. No fim tem prêmio por colocação: 0-1 gol = 1º lugar, 2 gols = 2º, 3-4 = 3º e 5/5 = 4º (Bola Cósmica exclusiva + 4 peças repetidas)!</p>`;
      sv = $('#soccer3d');
      $('#spow').oninput = () => { S.spow = +$('#spow').value; $('#spv').textContent = S.spow; };
    } else {
      const sh = $('#shead'); if (sh) sh.textContent = headTxt;
    }
    if (!soccer3d || soccerElRef !== sv) {
      disposeSoccer3D();
      soccerElRef = sv;
      try { soccer3d = mountSoccer3D(sv, {}); }
      catch (err) {
        console.error('soccer3d:', err);
        soccer3d = null; soccerElRef = null;
        sv.innerHTML = '<div class="muted" style="padding:18px;text-align:center">Campo 3D indisponível no momento. Toque em ⚽ CHUTAR! para bater o pênalti.</div>';
      }
    }
    return;
  }
  disposeSoccer3D();
  if (S.planet.t === 'rato') {
    let rv = $('#rato3d');
    if (!rv) {
      disposeRat3D();
      g.innerHTML = `<div class="row between"><b>🐭 Acertar o Rato 3D</b><span id="rathead" class="muted">${ratHeadText(G)}</span></div>
      <div id="rato3d" class="game3d"></div>
      <div id="ratpanel">${ratPanelHtml(G)}</div>`;
      rv = $('#rato3d');
    } else {
      const rh = $('#rathead'); if (rh) rh.textContent = ratHeadText(G);
      const rp = $('#ratpanel'); if (rp) rp.innerHTML = ratPanelHtml(G);
    }
    if (!rato3d || ratoElRef !== rv) {
      disposeRat3D();
      ratoElRef = rv;
      try {
        rato3d = mountRat3D(rv, { onHit: (eventId) => ratHit(eventId) });
        if (S.ratSession) {
          rato3d.setSchedule(S.ratSession.events, S.ratSession.clientStartsAt, S.ratSession.durationMs);
          ensureRatTimer();
          if (Date.now() >= S.ratSession.clientEndsAt) setTimeout(() => A.ratfinish(), 50);
        }
      } catch (err) {
        console.error('rato3d:', err);
        rato3d = null; ratoElRef = null;
        rv.innerHTML = '<div class="muted" style="padding:18px;text-align:center">Buracos 3D indisponíveis no momento. Feche e reabra o jogo para tentar de novo.</div>';
      }
    }
    return;
  }
  disposeRat3D();
  if (S.planet.t === 'fishing') {
    const ownVaras = S.me.varas || ['vara_bambu'];
    if (!ownVaras.includes(S.vara)) S.vara = 'vara_bambu';
    const caught = G.caught ?? S.me.best?.fishing ?? 0;
    const lastTxt = G.last ? ` · último: ${G.last.emoji} ${esc(G.last.name)}` : '';
    const stageLbl = S.fishStage === 'bite'
      ? '⚡ PEIXE FISGOU! Toque em PUXAR AGORA!'
      : S.fishStage === 'waiting'
        ? '🌊 Linha na água… aguarde a boia afundar!'
        : S.fishStage === 'reeling'
          ? '✨ Puxando peixe…'
          : '🎣 Lance a linha no Lago Estelar para pescar!';
    const btnLbl = S.fishStage === 'bite'
      ? '⚡ PUXAR AGORA!'
      : S.fishStage === 'waiting'
        ? '⏳ Aguardando peixe…'
        : '🎣 Lançar linha';
    let fv = $('#fishing3d');
    if (!fv) {
      disposeFishing3D();
      g.innerHTML = `<div class="row between"><b>🎣 Pesca Estelar 3D</b><span id="fhead" class="muted">pescados: ${caught}${lastTxt}</span></div>
      <div id="fishing3d" class="game3d"></div>
      <div id="fvaras" class="row">${ownVaras.map((v) => `<button class="sec ${S.vara === v ? 'sel' : ''}" data-a="vara" data-v="${v}">${VARAS[v][0]} ${VARAS[v][1]}</button>`).join('')}</div>
      <div id="fstatus" class="muted mt">${stageLbl}</div>
      <button id="fishbtn" data-a="fishaction" class="w mt ${S.fishStage === 'bite' ? 'fish-bite' : ''}">${btnLbl}</button>
      <p class="muted mt">Pesque Peixe Lunar, Tubarão Estelar, Baleia Dourada ⭐ ou Baú Submerso 🎁. Cada peixe dá prêmio por colocação: Lunar = 1º lugar, Carpa = 2º, Tubarão = 3º e Baleia/Baú = 4º (Bola Cósmica exclusiva + 4 peças repetidas)!</p>`;
      fv = $('#fishing3d');
    } else {
      const fh = $('#fhead');
      if (fh) fh.innerHTML = `pescados: ${caught}${lastTxt}`;
      const fvr = $('#fvaras');
      if (fvr) fvr.innerHTML = ownVaras.map((v) => `<button class="sec ${S.vara === v ? 'sel' : ''}" data-a="vara" data-v="${v}">${VARAS[v][0]} ${VARAS[v][1]}</button>`).join('');
      const fst = $('#fstatus');
      if (fst) fst.textContent = stageLbl;
      const fb = $('#fishbtn');
      if (fb) {
        fb.textContent = btnLbl;
        fb.classList.toggle('fish-bite', S.fishStage === 'bite');
      }
    }
    if (!fishing3d || fishingElRef !== fv) {
      disposeFishing3D();
      fishingElRef = fv;
      try {
        fishing3d = mountFishing3D(fv, { vara: S.vara, stage: S.fishStage, onAction: () => A.fishaction() });
      } catch (err) {
        console.error('fishing3d:', err);
        fishing3d = null; fishingElRef = null;
        fv.innerHTML = '<div class="muted" style="padding:18px;text-align:center">Lago 3D indisponível no momento. Use o botão abaixo para pescar!</div>';
      }
    } else {
      fishing3d.setState({ vara: S.vara, stage: S.fishStage });
    }
  }
}

// ---------- ações ----------
const A = {
  retryconn: () => { S.tries = 0; if (S.key) connect(); render(); },
  offlinedemo: async () => {
    try {
      const m = await import('/offline.js');
      if (S.es) { S.es.close(); S.es = null; }
      S.key = m.enableOfflineDemo({ name: $('#nm')?.value, g: S.g, char: S.char });
      S.me = null; S.tries = 0; S.room = null; S.tab = 'planets'; render(); connect();
    } catch (err) { console.error(err); toast('Não consegui abrir o modo offline. Abra o app uma vez com internet antes.'); }
  },
  topoptions: () => { S.showTopOptions = !S.showTopOptions; topbar(); },
  planetjail: async (d) => {
    if (!confirm(`Colocar ${d.n} na prisão pelo tempo escolhido?`)) return;
    const r = await api({ type: 'planetowneract', name: d.n, action: 'jail', minutes: Number($('#mdur')?.value) || 30 });
    if (r.error) return toast(r.error);
    toast(r.msg || `${d.n} foi preso.`);
    S.modT = null; render();
  },
  planetplayer: async (d) => {
    const labels = { star: 'adicionar uma estrela', unstar: 'retirar uma estrela', jail: 'prender', release: 'soltar', kick: 'expulsar', sup: 'nomear supervisor (estrela sobre a cabeça)', unsup: 'tirar o supervisor' };
    if (!confirm(`Deseja ${labels[d.k] || 'alterar'} ${d.n}?`)) return;
    const r = await api({ type: 'planetowneract', name: d.n, action: d.k, minutes: Number($('#mdur')?.value) || 30 });
    if (r.error) return toast(r.error);
    toast(r.msg || 'Ação aplicada.');
    if (d.k === 'release') A.planetjailed();
  },
  planetjailed: async () => {
    const r = await api({ type: 'planetowneract', action: 'jailed' });
    const box = $('#pjailed'); if (!box) return;
    if (r.error) return toast(r.error);
    box.innerHTML = (r.list || []).length
      ? r.list.map((n) => `<div class="sitem"><b>🔒 ${esc(n)}</b><button data-a="planetplayer" data-n="${esc(n)}" data-k="release">🔓 Soltar</button></div>`).join('')
      : '<div class="muted mt">Ninguém preso por este planeta.</div>';
  },

  patchopen: () => openPatch(),
  patchclose: () => closePatch(),
  planetinfo: (d) => openPlanetInfo(d.r),
  infoclose: () => closePlanetInfo(),
  infojoin: async (d) => { closePlanetInfo(); await A.join({ r: d.r }); },
  planetfav: async (d) => {
    const r = await api({ type: 'planetfav', room: d.r });
    if (r.error) return toast(r.error);
    toast(r.fav ? '⭐ Adicionado aos favoritos' : 'Removido dos favoritos');
    if (S.tab === 'planets') render();
    refreshPlanetInfo();
  },
  buyplanetforsale: async (d) => {
    const p = (S.planets || []).find((x) => x.n === d.r);
    const price = fmtPrecoUG(p?.salePrice);
    if (!confirm(`Comprar o planeta ${d.r} por ${price} UniGemas? Você vira o novo dono dele.`)) return;
    const r = await api({ type: 'buyplanetforsale', room: d.r });
    if (r.error) return toast(r.error);
    toast(r.msg || `🪐 Você comprou o planeta ${d.r}!`);
    if (Array.isArray(r.planets)) S.planets = r.planets;
    refreshPlanetInfo();
    const sh = $('#menushop'); if (sh && S.me) sh.innerHTML = menuShopHtml(S.me);
    if (S.tab === 'planets') render(); else topbar();
  },
  sellplanet: async (d) => {
    const raw = String($('#planetsaleprice')?.value || '').trim();
    const price = Number(raw.replace(',', '.'));
    if (!Number.isFinite(price) || price < 0.5) return toast('Escolha um preço de pelo menos 0,50 UniGemas.');
    if (!confirm(`Colocar o planeta ${d.r} à venda por ${fmtPrecoUG(price)} UniGemas? Quem comprar vira o novo dono e você recebe as UniGemas.`)) return;
    const r = await api({ type: 'sellplanet', room: d.r, price: raw });
    if (r.error) return toast(r.error);
    toast(r.msg || `🏷️ ${d.r} está à venda!`);
    if (Array.isArray(r.planets)) S.planets = r.planets;
    refreshPlanetInfo();
    const sh = $('#menushop'); if (sh && S.me) sh.innerHTML = menuShopHtml(S.me);
    if (S.tab === 'planets') render(); else topbar();
  },
  cancelplanetsale: async (d) => {
    if (!confirm(`Cancelar a venda do planeta ${d.r}?`)) return;
    const r = await api({ type: 'cancelplanetsale', room: d.r });
    if (r.error) return toast(r.error);
    toast(r.msg || `🏷️ Venda de ${d.r} cancelada.`);
    if (Array.isArray(r.planets)) S.planets = r.planets;
    refreshPlanetInfo();
    const sh = $('#menushop'); if (sh && S.me) sh.innerHTML = menuShopHtml(S.me);
    if (S.tab === 'planets') render(); else topbar();
  },
  scenepick: (d) => {
    LS.set('uc_scene:' + d.r, d.k);
    refreshPlanetInfo();
    if (S.room === d.r && S.tab === 'room') { disposeStage3D(); render(); }
    toast('🎨 Cenário aplicado (só para você)');
  },
  decoropen: () => openDecorPanel(),
  decorclose: () => closeDecorPanel(),
  decorstart: (d) => startPlacing(d.kind),
  placecancel: () => stopPlacing(),
  decorbuy: async (d) => {
    const r = await api({ type: 'decorbuy', kind: d.kind });
    if (r.error) return toast(r.error);
    toast(`🛒 ${r.name} comprado! Coloque no planeta pelo 🌿 Decorar.`);
    if (S.tab === 'menu') render();
  },
  decorremove: async (d) => {
    const r = await api({ type: 'decorremove', id: d.id });
    toast(r.error || '🗑️ Item removido');
    setTimeout(refreshDecorPanel, 300);
  },
  decordrive: async (d) => {
    const r = await api({ type: 'decordrive', id: d.id });
    if (r.error) return toast(r.error);
    toast(r.driving ? '🚗 Você está dirigindo! Use o joystick.' : '🚗 Você saiu do carro.');
    setTimeout(refreshDecorPanel, 300);
  },
  rulesopen: () => { S.rulesOpen = !S.rulesOpen; render(); },
  reload: () => location.reload(),
  toggleaudio: () => {
    const muted = spatialAudio.toggleMute();
    topbar();
    if (!$('#rmenu')?.hidden) openRoomMenu();
    toast(muted ? '🔇 Áudio espacial silenciado' : '🔊 Áudio espacial ativado');
  },
  togglemusic: async () => {
    try {
      const playing = await musicPlayer.toggle(S.activeSong);
      const { url } = await renderSongToWav(S.activeSong);
      S.activeWavUrl = url;
      topbar();
      refreshMusicBox();
      if (!$('#rmenu')?.hidden) openRoomMenu();
      toast(playing ? `🎵 Tocando: ${S.activeSong.title}` : '⏸️ Música pausada');
    } catch (e) {
      toast(e?.message || 'Não foi possível reproduzir a música.');
    }
  },
  playsong: async (d) => {
    const song = S.songCache[d.sid] || BUILTIN_SONGS.find((s) => s.id === d.sid) || S.activeSong;
    if (!song) return;
    S.activeSong = song;
    try {
      const mState = musicPlayer.state();
      if (mState.playing && mState.song?.id === song.id) {
        musicPlayer.pause();
        toast('⏸️ Música pausada');
      } else {
        const { url } = await musicPlayer.play(song, true);
        S.activeWavUrl = url;
        toast(`🎵 Tocando: ${song.title}`);
      }
      topbar();
      refreshMusicBox();
    } catch (e) {
      toast(e?.message || 'Erro ao tocar música.');
    }
  },
  dlsong: async (d) => {
    const song = S.songCache[d.sid] || S.activeSong;
    if (!song) return;
    try {
      const { url } = await renderSongToWav(song);
      S.activeWavUrl = url;
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(song.title || 'musica').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.wav`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      toast('⬇️ Download da música (.wav) iniciado!');
      refreshMusicBox();
    } catch (e) {
      toast(e?.message || 'Erro ao exportar música.');
    }
  },
  sharemusic: async (d) => {
    const song = S.songCache[d.sid] || S.activeSong;
    if (!song) return;
    const r = await api({ type: 'sharemusic', song });
    if (r.error) return toast(r.error);
    toast(`📢 Música "${song.title}" compartilhada em ${S.room}!`);
  },
  aimusicstyle: (d) => {
    S.aiMusicStyle = d.st || AI_MUSIC_STYLES[0];
    refreshMusicBox();
  },
  genaimusic: async () => {
    if (S.aiMusicBusy) return;
    const prompt = ($('#aimusicprompt')?.value ?? S.aiMusicPrompt ?? '').trim();
    S.aiMusicPrompt = prompt;
    S.aiMusicBusy = true;
    S.aiMusicErr = '';
    refreshMusicBox();
    try {
      const r = await fetch('/api/ai/music', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: S.key, prompt, style: S.aiMusicStyle }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.ok || !d.song) {
        S.aiMusicErr = d.error || 'Não foi possível gerar música com IA.';
        toast(S.aiMusicErr);
        return;
      }
      S.songCache[d.song.id] = d.song;
      S.aiSongs = [...(S.aiSongs || []).filter((x) => x.id !== d.song.id), d.song].slice(-12);
      S.activeSong = d.song;
      const { url } = await musicPlayer.play(d.song, true);
      S.activeWavUrl = url;
      topbar();
      toast(`✨ Música criada com IA: ${d.song.title}!`);
    } catch (e) {
      S.aiMusicErr = e?.message || 'Erro de conexão ao gerar música.';
      toast(S.aiMusicErr);
    } finally {
      S.aiMusicBusy = false;
      refreshMusicBox();
    }
  },
  pixbuy: async (d) => {
    const r = await api({ type: 'pixorder', uc: +d.v }); if (r.error) return toast(r.error);
    await loadPix(); toast(`Pedido criado: ${brl(r.order?.price ?? d.v)}. Pague pelo Pix abaixo.`);
    $('#pixbox')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  },
  pixcancel: async (d) => { const r = await api({ type: 'pixcancel', id: +d.id }); if (r.error) toast(r.error); loadPix(); },
  pixcopy: async (d) => {
    const o = S.pix?.orders.find((x) => x.id === +d.id); const txt = d.w === 'key' ? S.pix.key : o?.payload; if (!txt) return;
    if (await copyText(txt)) toast(d.w === 'key' ? '🔑 Chave copiada!' : '📋 Pix copia e cola copiado! Cole no app do banco.');
    else toast('Não foi possível copiar automaticamente.');
  },
  gocalendario: () => { S.tab = 'events'; render(); },
  calresgatar: async (d) => {
    if (S.calendarioBusy) return;
    S.calendarioBusy = true;
    const box = $('#calbox'); if (box) box.innerHTML = calendarioHtml();
    const r = await api({ type: 'calendarioResgatar', day: Number(d.day) });
    S.calendarioBusy = false;
    if (r.error) { toast(r.error); loadCalendario(); return; }
    if (r.state) S.calendario = r.state;
    toast(`🎁 Dia ${r.day} resgatado: ${(r.rewards || []).join(' · ')}`);
    const box2 = $('#calbox'); if (box2) box2.innerHTML = calendarioHtml();
  },
  tab: (d) => {
    S.tab = d.t;
    if (S.tab === 'menu') S.menuView = null;
    if (S.tab === 'social' && S.socialTab === 'guild' && S.me?.guild) S.unreadGuild = 0;
    render();
  },
  menucfg: (d) => { S.showTopOptions = false; S.tab = 'menu'; S.menuView = d.v; render(); },
  menucodigo: () => { closeRoomMenu(); S.showTopOptions = false; S.tab = 'menu'; S.menuView = 'configuracao'; render(); },
  menuview: (d) => { S.menuView = d.v || null; if (d.v === 'roupas' || d.v === 'itens' || d.v === 'autoridades') normalizeBagTab(d.v === 'autoridades' ? 'autoridade' : d.v); render(); if (d.v === 'autoridades') loadAutoridades(); },
  socialtab: (d) => {
    const isStaff = (S.me?.cargo || 0) >= 2;
    S.socialTab = d.t === 'guild' ? 'guild' : d.t === 'topics' ? 'topics' : d.t === 'feed' ? 'feed' : (d.t === 'staff' && isStaff) ? 'staff' : 'friends';
    if (S.socialTab === 'guild' && S.me?.guild) S.unreadGuild = 0;
    render();
  },
  gender: (d) => {
    S.g = d.g === 'f' ? 'f' : 'm';
    S.char = S.g === 'f' ? 'estrela' : 'piloto';
    render();
  },
  pickchar: (d) => {
    const c = CATALOG.chars[d.c];
    if (!c || c.price !== 0) return;
    S.char = c.id;
    S.g = c.g;
    document.querySelectorAll('[data-a="pickchar"]').forEach((b) => b.classList.toggle('sel', b.dataset.c === S.char));
    if (preview3d) preview3d.update({ name: 'Você', g: S.g, char: S.char, cargo: 0, vip: false });
    else render();
  },
  authmode: (d) => {
    const prev = ($('#lname')?.value || '').trim();
    S.authMode = d.m === 'login' ? 'login' : (d.m === 'reset' || d.m === 'resetcode') ? 'reset' : 'create';
    if (S.authMode === 'reset') S.reset = { stage: 'ask', name: prev || S.reset?.name || '', token: '', busy: false, kind: d.m === 'resetcode' ? 'account' : 'pass', newCode: '' };
    render();
    if (S.authMode === 'reset') setTimeout(() => $('#rname')?.focus(), 50);
  },
  resetrequest: async () => {
    const rs = S.reset; if (rs.busy) return;
    const name = ($('#rname')?.value ?? rs.name ?? '').trim();
    if (!name) return toast('Digite o nome da sua conta ou o e-mail cadastrado.');
    rs.name = name; rs.busy = true; render();
    const r = await resetApi({ act: 'request', name, kind: rs.kind });
    rs.busy = false;
    if (r.error) { render(); return toast(r.error); }
    rs.stage = 'code'; render(); toast(r.msg || '📨 Código enviado!');
    setTimeout(() => $('#rcode')?.focus(), 50);
  },
  resetverify: async () => {
    const rs = S.reset;
    const code = ($('#rcode')?.value || '').trim();
    if (!/^\d{6}$/.test(code)) return toast('Digite os 6 números do código.');
    const r = await resetApi({ act: 'verify', name: rs.name, code, kind: rs.kind });
    if (r.error) return toast(r.error);
    if (r.newCode) { rs.name = r.name || rs.name; rs.newCode = r.newCode; rs.stage = 'done'; render(); return toast('🔑 Código da conta novo gerado! Guarde ele.'); }
    rs.token = r.token; rs.stage = 'newpass'; render();
    toast('✅ Código confirmado! Defina a nova senha.');
    setTimeout(() => $('#rpass')?.focus(), 50);
  },
  resetset: async () => {
    const rs = S.reset;
    const p1 = $('#rpass')?.value || '', p2 = $('#rpass2')?.value || '';
    if (p1.length < 4) return toast('A senha precisa ter pelo menos 4 caracteres.');
    if (p1 !== p2) return toast('As senhas não são iguais.');
    const r = await resetApi({ act: 'set', token: rs.token, pass: p1 });
    if (r.error) { if (r.expired) { rs.stage = 'ask'; rs.token = ''; render(); } return toast(r.error); }
    S.reset = { stage: 'ask', name: '', token: '', busy: false, kind: 'pass', newCode: '' };
    S.authMode = 'login'; render();
    setTimeout(() => { const n = $('#lname'); if (n) n.value = r.name || ''; $('#lpw')?.focus(); }, 50);
    toast('🔐 Senha redefinida! Agora entre com a nova senha.');
  },
  resetcopy: async () => { if (await copyText(S.reset.newCode)) toast('🔑 Código copiado!'); else toast('Código: ' + S.reset.newCode); },
  next: () => { S.step = 2; render(); },
  create: async () => {
    if (S.busy) return; S.busy = true;
    const r = await api({ type: 'create', name: $('#nm').value, pass: $('#npw')?.value || '', g: S.g, char: S.char, key: undefined });
    S.busy = false;
    if (r.error) return toast(r.error);
    S.key = r.key; LS.set('uc_key', r.key); render(); connect();
    if (r.code) showCodeModal(r.code, true);
  },
  login: async () => {
    if (S.busy) return; S.busy = true;
    const useCode = !!($('#lcode')?.value || '').trim();
    const r = await api({ type: 'login', name: useCode ? '' : ($('#lname')?.value || ''), pass: useCode ? '' : ($('#lpw')?.value || ''), code: ($('#lcode')?.value || '').trim(), key: undefined });
    S.busy = false;
    if (r.error) return toast(r.error);
    LS.del('uc_login_notice');
    S.key = r.key; LS.set('uc_key', r.key); render(); connect();
  },
  join: async (d) => {
    const r = await api({ type: 'join', room: d.r, ...(d.pass ? { pass: d.pass } : {}) });
    if (r.needPass) {
      S.passPrompt = { room: d.r, err: d.pass ? r.error : null };
      render();
      setTimeout(() => $('#ppass')?.focus(), 50);
      return;
    }
    if (r.error) return toast(r.error);
    S.passPrompt = null;
    clearTimeout(typingStopTimer); typingActive = false; lastTypingSent = 0;
    S.room = d.r; S.planet = r.planet; S.game = r.game; S.showGame = false; S.unreadRoom = 0; S.tab = 'room'; S.members = r.members || []; S.typing = r.typing || []; S.logs = []; S.modT = null; S.activeEmote = 'idle'; S.showActions = false; render();
  },
  joinpass: async () => {
    if (!S.passPrompt) return;
    const pass = $('#ppass')?.value || '';
    if (!pass) return toast('Digite a senha do planeta.');
    await A.join({ r: S.passPrompt.room, pass });
  },
  cancelpass: () => { S.passPrompt = null; render(); },
  friendjoin: async (d) => { await A.join({ r: d.r }); },
  send: async () => {
    const i = $('#msg'); const t = i.value; if (!t) return;
    i.value = ''; const sg = $('#mentionsug'); if (sg) sg.hidden = true; clearTimeout(typingStopTimer); typingActive = false; lastTypingSent = 0;
    const r = await api({ type: 'chat', text: t }); if (r.error) toast(r.error); i.focus();
  },
  mic: async () => {
    if (S.rec) { S.rec.stop(); return; }
    if (!navigator.mediaDevices || !window.MediaRecorder) return toast('Seu aparelho não suporta gravar áudio aqui.');
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch { return toast('Permita o microfone para gravar voz.'); }
    const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find((m) => MediaRecorder.isTypeSupported(m)) || '';
    const mr = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 24000 } : { audioBitsPerSecond: 24000 });
    const chunks = [], t0 = Date.now(); let tick, auto;
    const setBtn = () => { const b = $('#mic'); if (b) { b.className = S.rec ? 'rec' : 'sec'; b.textContent = S.rec ? `⏹ Parar ${Math.round((Date.now() - t0) / 1000)}s` : '🎤 Gravar'; } };
    mr.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    mr.onstop = async () => {
      clearInterval(tick); clearTimeout(auto); stream.getTracks().forEach((x) => x.stop()); S.rec = null;
      const dur = (Date.now() - t0) / 1000; if (dur < 0.7) { setBtn(); return toast('Áudio muito curto.'); }
      const blob = new Blob(chunks, { type: mr.mimeType || mime || 'audio/webm' });
      const data = await new Promise((res) => { const f = new FileReader(); f.onload = () => res(String(f.result).split(',')[1]); f.readAsDataURL(blob); });
      S.voice = { mime: blob.type, data, dur }; setBtn(); voiceInfo();
    };
    S.rec = mr; mr.start(); setBtn(); tick = setInterval(setBtn, 500); auto = setTimeout(() => S.rec === mr && mr.stop(), 30000);
  },
  delvoice: () => { S.voice = null; voiceInfo(); },
  pickphoto: () => {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = async () => {
      const f = inp.files && inp.files[0]; if (!f) return;
      const r = await shrinkPhoto(f);
      if (!r) return toast('Não consegui preparar essa foto. Tente outra.');
      S.photo = r; voiceInfo();
    };
    inp.click();
  },
  delphoto: () => { S.photo = null; voiceInfo(); },
  pinmail: (d) => {
    const targetId = String(d?.id || '');
    S.pinnedMailId = S.pinnedMailId === targetId ? null : targetId;
    const l = $('#maillist');
    if (l) l.innerHTML = mailList();
    else render();
  },
  sendmail: async () => {
    if (S.rec) return toast('Pare a gravação antes de enviar.');
    const to = $('#mto').value.trim(), text = $('#mtxt').value.trim();
    if (!to) return toast('Digite o nome de quem vai receber.');
    if (!text && !S.voice && !S.photo) return toast('Escreva algo, grave um áudio ou envie uma foto.');
    const r = await api({ type: 'sendmail', to, text, ...(S.voice || {}), ...(S.photo ? { photo: S.photo } : {}) });
    if (r.error) return toast(r.error);
    S.voice = null; S.photo = null; $('#mtxt').value = ''; voiceInfo();
    if (S.mailThread) { mailRefresh(); toast('✉️ Enviado!'); }
    else { S.mailThread = mailKey(r.to); S.mailThreadName = r.to; S.mailCompose = false; render(); mailRefresh(); toast(`✉️ Enviado para ${r.to}!`); }
  },
  mod: (d) => { S.showReportPick = false; S.modT = { n: d.n, j: d.j === '1' }; const b = $('#modbox'); if (b) b.innerHTML = modBox(); },
  modx: () => { S.showReportPick = false; S.modT = null; const b = $('#modbox'); if (b) b.innerHTML = ''; },
  modgo: async (d) => {
    const t = S.modT; if (!t) return;
    const r = await api({ type: 'modact', action: d.k, name: t.n, reason: $('#mreason')?.value || '', minutes: Number($('#mdur')?.value) || 30 });
    if (r.error) return toast(r.error); A.modx();
  },
  togglereportpick: () => {
    S.showReportPick = !S.showReportPick;
    const b = $('#modbox'); if (b) b.innerHTML = modBox();
    if (S.showReportPick) setTimeout(() => $('#repreason')?.focus(), 20);
  },
  sendreportpick: async () => {
    const t = S.modT; if (!t) return;
    const reason = ($('#repreason')?.value || '').trim();
    const r = await api({ type: 'report', targetName: t.n, reason });
    if (r.error) return toast(r.error);
    S.showReportPick = false;
    const b = $('#modbox'); if (b) b.innerHTML = modBox();
    toast(`🚨 Denúncia #${r.report.id} enviada para os Moderadores e Dono!`);
  },
  sendreport: async () => {
    const nameEl = $('#repuser'), whyEl = $('#repwhy');
    const targetName = (nameEl?.value || '').trim();
    const reason = (whyEl?.value || '').trim();
    if (!targetName) return toast('Digite o nome do jogador denunciado.');
    const r = await api({ type: 'report', targetName, reason });
    if (r.error) return toast(r.error);
    if (nameEl) nameEl.value = '';
    if (whyEl) whyEl.value = '';
    toast(`🚨 Denúncia #${r.report.id} enviada para os Moderadores e Dono!`);
  },
  novatokickpick: async (d) => {
    const r = await api({ type: 'novatokickone', name: d.n });
    if (r.error) return toast(r.error);
    A.modx();
    toast(`🔌 ${r.name} possui autoridade e foi expulso(a) para ${r.to}!`);
  },
  soccerkick: async () => {
    if (S.busy) return; S.busy = true;
    try {
      const aim = soccer3d ? soccer3d.getAim() : { x: 0, y: 0.35 };
      const power = (S.spow || 70) / 100;
      const r = await api({ type: 'soccerKick', x: aim.x, y: aim.y, power });
      if (r.error) return toast(r.error);
      if (soccer3d) await soccer3d.playKick({ x: aim.x, y: aim.y, power, outcome: r.outcome, keeper: r.keeper });
      Object.assign(S.game, { kicks: r.over ? 0 : r.kicks, goals: r.over ? 0 : r.goals, best: r.best });
      drawGame();
      const txt = { goal: '⚽ GOOOL!', saved: '🧤 O goleiro defendeu!', post: '💥 Na trave!', out: '😬 Pra fora!' }[r.outcome] || '';
      toast([txt, r.over ? `Fim da rodada: ${r.goals}/5 gols` : '', ...(r.rewards || [])].filter(Boolean).join('\n'));
    } finally { S.busy = false; }
  },
  ratlevel: (d) => {
    if (S.ratSession || !RAT_LEVEL_UI[d.l]) return;
    S.ratLevel = d.l;
    S.ratResult = '';
    drawGame();
  },
  ratstart: async () => {
    if (S.ratBusy || S.ratSession) return;
    S.ratBusy = true; S.ratResult = '';
    try {
      const r = await api({ type: 'ratoStart', level: S.ratLevel });
      if (r.error) return toast(r.error);
      const session = r.session;
      const offset = Math.max(0, Math.min(800, Date.now() - (session.serverNow || Date.now())));
      const clientStartsAt = Date.now() - offset;
      S.ratLevel = session.level;
      S.ratScore = r.score || 0;
      S.ratSession = {
        ...session,
        clientStartsAt,
        clientEndsAt: clientStartsAt + session.durationMs,
      };
      if (r.state) S.game = r.state;
      drawGame();
      if (rato3d) rato3d.setSchedule(session.events, clientStartsAt, session.durationMs);
      ensureRatTimer();
      toast(r.resumed ? '🐭 Partida retomada! Toque nos ratos!' : `🐭 Nível ${ratCfg(S.game, session.level).label}: acerte ${session.goal} ratos em ${Math.round(session.durationMs / 1000)}s!`);
    } finally {
      S.ratBusy = false;
      if (!S.ratSession) drawGame();
    }
  },
  ratfinish: async () => {
    const session = S.ratSession;
    if (!session || S.ratBusy) return;
    S.ratBusy = true;
    clearRatTimer();
    try {
      let r = await api({ type: 'ratoFinish', sessionId: session.id });
      if (r.error && /ainda não acabou/i.test(r.error)) {
        await new Promise((resolve) => setTimeout(resolve, 450));
        r = await api({ type: 'ratoFinish', sessionId: session.id });
      }
      if (r.error) {
        S.ratSession = null;
        S.ratResult = r.error;
        if (rato3d) rato3d.clearSchedule();
        drawGame();
        return toast(r.error);
      }
      S.ratSession = null;
      S.ratScore = r.score || 0;
      S.ratLevel = r.level || S.ratLevel;
      if (r.state) S.game = r.state;
      S.ratResult = (r.rewards || []).join(' ');
      if (rato3d) rato3d.clearSchedule();
      drawGame();
      if (r.won && r.rewardItems?.length) {
        showChestReveal(`🐭 Acertar o Rato — nível ${ratCfg(S.game, r.level).label}`, r, 'rato');
      } else {
        toast((r.rewards || []).join('\n'));
      }
    } finally {
      S.ratBusy = false;
      if (S.ratSession) ensureRatTimer();
    }
  },
  cavestart: async () => {
    if (S.busy) return; S.busy = true;
    try { const r = await api({ type: 'caveStart' }); if (r.error) return toast(r.error); S.game = r.state; drawGame(); }
    finally { S.busy = false; }
  },
  caveaction: async (d) => {
    if (S.busy) return; S.busy = true;
    try {
      const r = await api({ type: 'caveAction', action: d.action });
      if (r.error) return toast(r.error);
      S.game = r.state; drawGame();
      if (r.rewards?.length) toast(r.rewards.join('\n'));
    } finally { S.busy = false; }
  },
  arma: (d) => { S.arma = d.n; drawGame(); },
  zshoot: async (d) => {
    if (S.busy) return; S.busy = true;
    const targetId = +d.id;
    const armaNow = S.arma;
    const r = await api({ type: 'zshoot', id: targetId, arma: armaNow });
    S.busy = false; if (r.error) return toast(r.error);
    S.game = r.state;
    drawGame(r.stale ? null : { id: targetId, dmg: ARMAS[armaNow]?.[1] || 1, lost: r.lost || 0 });
    const m = [];
    if (r.lost) m.push(`🧟 ${r.lost} zumbi(s) chegou(aram) na base! -${r.lost} ❤️`);
    if (r.clear) m.push(`🌊 Onda ${r.clear} vencida! +${r.bonus} 🪙`);
    if (r.over) m.push(`☠️ Fim de jogo! Você chegou até a onda ${r.reached + 1}. Tente de novo!`);
    if (r.rewards) m.push(...r.rewards);
    if (m.length) toast(m.join('\n'));
  },
  buyarma: async (d) => { const r = await api({ type: 'buyarma', arma: d.i }); toast(r.error || 'Arma comprada!'); },
  togglegame: () => { S.showGame = !S.showGame; if (!S.showGame) S.unreadRoom = 0; render(); },
  bagtab: (d) => { if ((BAG_TABS[bagSection()] || []).some(([id]) => id === d.t)) S.bagTab = d.t; const bg = $('#menubag'); if (bg && S.me) bg.innerHTML = menuBagHtml(S.me); },
  previewbunny: () => { if (!preview3d || !S.me) return toast('Prévia 3D ainda está carregando.'); preview3d.update({ ...S.me, traje: 'coelho_estelar' }); toast('🐰 Prévia 3D do Traje Coelho Estelar!'); },
  previewcosmetic: (d) => {
    if (!preview3d || !S.me) return toast('Prévia 3D ainda está carregando.');
    const patch = {};
    if (d.kind === 'char') { patch.char = d.id; patch.g = CATALOG.chars[d.id]?.g || S.me.g; patch.traje = null; }
    else if (d.kind === 'roupa') { patch.outfit = d.id; patch.traje = null; }
    else if (d.kind === 'traje') patch.traje = d.id;
    else if (d.kind === 'acessorio') patch.acc = d.id;
    else if (d.kind === 'aura') patch.aura = d.id;
    else if (d.kind === 'penteado') { patch.penteado = d.id; patch.traje = null; }
    preview3d.update({ ...S.me, ...patch });
    $('#preview3d')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    toast('🧍 Prévia aplicada no modelo 3D acima! Toque em "↩ Meu avatar" para voltar.');
  },
  toggleactions: () => { S.showActions = !S.showActions; syncEmoteBar(); },
  emojipanel: () => {
    const p = $('#emojipanel'); if (!p) return;
    p.style.display = p.style.display === 'flex' ? 'none' : 'flex';
  },
  emoji: (d) => {
    const i = $('#msg'); if (!i || !d.e) return;
    const s = i.selectionStart ?? i.value.length, en = i.selectionEnd ?? i.value.length;
    i.value = i.value.slice(0, s) + d.e + i.value.slice(en);
    i.focus();
    const pos = s + d.e.length;
    try { i.setSelectionRange(pos, pos); } catch { /* sem seleção */ }
    i.dispatchEvent(new Event('input', { bubbles: true }));
  },
  roommenu: () => openRoomMenu(),
  actions: () => openActionsMenu(),
  rmclose: () => closeRoomMenu(),
  mention: (d) => {
    const i = $('#msg'); if (!i) return;
    i.value = i.value.replace(/@[^\s@]*$/, '@' + d.n + ' ');
    const box = $('#mentionsug'); if (box) box.hidden = true;
    i.focus();
  },
  rm: (d) => { closeRoomMenu(); if (d.go && d.go !== 'rm') A[d.go]?.(d); },
  toggleroomtopic: () => { S.hideRoomTopic = !S.hideRoomTopic; render(); },
  emote: async (d) => {
    if (!S.room || !stage3d) return;
    const act = ROOM_ACTIONS.find((a) => a.id === d.e);
    const samePersistent = act?.persistent && S.activeEmote === d.e;
    const nextEmote = samePersistent ? 'idle' : (d.e || 'idle');
    const isPersistent = !!(nextEmote !== 'idle' && act?.persistent);
    S.activeEmote = isPersistent ? nextEmote : 'idle';
    stage3d.triggerEmote(S.me?.name, nextEmote, isPersistent);
    syncEmoteBar();
    await api({ type: 'emote', emote: nextEmote });
  },
  previewauth: (d) => {
    if (!preview3d || !S.me) return toast('Prévia 3D ainda está carregando.');
    const c = Math.min(18, Math.max(0, +d.c || 0));
    preview3d.update({ ...S.me, cargo: c, stars: Math.max(S.me.stars || 0, c === 0 ? 5 : 10), showAuth: true });
    $('#preview3d')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    toast(`👑 Prévia da autoridade ${CARGOS[c]} atrás do personagem!`);
  },
  toggleauth: async () => {
    const r = await api({ type: 'toggleauth' });
    if (r.error) return toast(r.error);
    toast(r.showAuth ? '🔥 Aura de autoridade ativada!' : '🙈 Aura de autoridade oculta.');
  },
  previewmyavatar: () => { if (!preview3d || !S.me) return; preview3d.update(S.me); toast('Seu avatar voltou à prévia.'); },
  gfilter: (d) => {
    S.genderFilter = d.f;
    const sh = $('#menushop'); if (sh && S.me) sh.innerHTML = menuShopHtml(S.me);
    const bg = $('#menubag'); if (bg && S.me && S.menuView === 'roupas' && S.bagTab === 'chars') bg.innerHTML = menuBagHtml(S.me, 'roupas');
  },
  famopen: (d) => { if (d.n) openUserProfile(d.n); },
  famrequest: async (d) => {
    if (S.busy) return; S.busy = true;
    try {
      const r = await api({ type: 'famrequest', name: d.n, kind: d.kind });
      toast(r.error || r.msg);
      if (!r.error) openUserProfile(d.n);
    } finally { S.busy = false; }
  },
  famrespond: async (d) => {
    if (S.busy) return; S.busy = true;
    try {
      const r = await api({ type: 'famrespond', from: d.f, kindReq: d.t, accept: d.y === '1' });
      toast(r.error || r.msg);
      if (!r.error && S.me?.famReqs) S.me.famReqs = S.me.famReqs.filter((q) => !(q.name === d.f && q.type === d.t));
      mailRefresh();
      if (S.profileModal?.name) openUserProfile(S.profileModal.name);
    } finally { S.busy = false; }
  },
  famunadopt: async (d) => {
    if (S.busy) return;
    if (!confirm(`Desadotar ${d.n || 'essa pessoa'}?`)) return;
    S.busy = true;
    try {
      const r = await api({ type: 'famunadopt', targetKey: d.k2 });
      toast(r.error || r.msg);
      if (S.profileModal?.name) openUserProfile(S.profileModal.name);
    } finally { S.busy = false; }
  },
  famleave: async (d) => {
    if (S.busy) return;
    if (!confirm(`Sair da família? Custa ${ugf('leave', 0.1)} UG.`)) return;
    S.busy = true;
    try {
      const r = await api({ type: 'famleave', targetKey: d.k2 || undefined });
      toast(r.error || r.msg);
      if (S.profileModal?.name) openUserProfile(S.profileModal.name);
    } finally { S.busy = false; }
  },
  famdivorce: async () => {
    if (S.busy) return;
    if (!confirm('Encerrar o casamento?')) return;
    S.busy = true;
    try {
      const r = await api({ type: 'famdivorce' });
      toast(r.error || r.msg);
      if (S.profileModal?.name) openUserProfile(S.profileModal.name);
    } finally { S.busy = false; }
  },
  jailplayer: async (d) => {
    if (S.busy) return; S.busy = true;
    try {
      const r = await api({ type: 'jailplayer', name: d.n });
      closeRoomMenu();
      toast(r.error || `🔒 Você prendeu ${r.name} por 3 min.`);
    } finally { S.busy = false; }
  },
  shaketree: async () => {
    if (S.busy) return; S.busy = true;
    try {
      const r = await api({ type: 'shaketree' });
      toast(r.error || '🎄 Você sacudiu a árvore e ganhou:\n' + r.rewards.join('\n'));
    } finally { S.busy = false; }
  },
  chest: async () => { if (S.busy) return; S.busy = true; try { const r = await api({ type: 'openchest' }); if (r.error) return toast(r.error); showChestReveal('🎁 Baú da hora', r); } finally { S.busy = false; } },
  openbau: async (d) => { if (S.busy) return; S.busy = true; try { const r = await api({ type: 'openbau', kind: d.kind }); if (r.error) return toast(r.error); const nm = (BAUS_UI.find(([k]) => k === d.kind) || [])[2] || 'Baú do evento'; showChestReveal(`🎁 ${nm}`, r); } finally { S.busy = false; } },
  openvipchest: async () => { if (S.busy) return; S.busy = true; try { const r = await api({ type: 'openvipchest' }); if (r.error) return toast(r.error); showChestReveal('👑 Baú VIP', r, 'vip'); } finally { S.busy = false; } },
  chestrevealclose: () => closeChestReveal(),
  tradeoffer: async () => {
    const r = await api({ type: 'tradeoffer', name: $('#tradename')?.value || '', give: $('#tradegive')?.value || '', want: $('#tradewant')?.value || '' });
    if (!r.error) { const n = $('#tradename'); if (n) n.value = ''; }
    toast(r.error || `🔁 Oferta enviada para ${r.to}!`);
  },
  gifttoggle: (d) => {
    const scope = ['profile', 'pv'].includes(d.scope) ? d.scope : 'menu';
    const cur = S.giftSel[scope] || [];
    S.giftSel[scope] = cur.includes(d.ref) ? cur.filter((x) => x !== d.ref) : [...cur, d.ref];
    refreshGiftBox(scope);
  },
  giftall: (d) => {
    const scope = ['profile', 'pv'].includes(d.scope) ? d.scope : 'menu';
    if (S.me) S.giftSel[scope] = selectableItemsUi(S.me).map((it) => it.ref);
    refreshGiftBox(scope);
  },
  giftclear: (d) => {
    const scope = ['profile', 'pv'].includes(d.scope) ? d.scope : 'menu';
    S.giftSel[scope] = [];
    refreshGiftBox(scope);
  },
  gift: async () => {
    if (S.giftBusy) return;
    const name = ($('#giftname')?.value || '').trim();
    S.giftName = name;
    const items = [...(S.giftSel.menu || [])];
    if (!name) return toast('Digite o nome do jogador.');
    if (!items.length) return toast('Selecione pelo menos um item para presentear.');
    S.giftBusy = true;
    try {
      const r = await api({ type: 'gift', name, items });
      toast(r.error || r.msg || `🎁 Presente enviado para ${r.to}!`);
      if (!r.error) { S.giftSel.menu = []; S.giftName = ''; refreshGiftBox('menu'); }
    } finally { S.giftBusy = false; }
  },
  profiletogglegift: () => {
    if (!S.profileModal) return;
    S.profileModal.showGift = !S.profileModal.showGift;
    renderProfileModal();
  },
  profilegift: async (d) => {
    if (S.giftBusy) return;
    const items = [...(S.giftSel.profile || [])];
    if (!items.length) return toast('Selecione pelo menos um item para presentear.');
    S.giftBusy = true;
    try {
      const r = await api({ type: 'gift', name: d.n || '', items });
      toast(r.error || r.msg || `🎁 Presente enviado para ${r.to}!`);
      if (!r.error && S.profileModal) { S.giftSel.profile = []; S.profileModal.showGift = false; renderProfileModal(); }
    } finally { S.giftBusy = false; }
  },
  pvtogglegift: () => {
    if (!S.mailThread || S.mailThread === '__sys') return;
    S.pvGiftOpen = !S.pvGiftOpen;
    S.pvMsgMenu = null;
    render();
    if (S.pvGiftOpen) setTimeout(() => $('#giftbox-pv')?.scrollIntoView({ block: 'start' }), 30);
  },
  pvgift: async (d) => {
    if (S.giftBusy) return;
    const items = [...(S.giftSel.pv || [])];
    if (!items.length) return toast('Selecione pelo menos um item para presentear.');
    S.giftBusy = true;
    try {
      const r = await api({ type: 'gift', name: d.n || S.mailThreadName || '', items, pv: true });
      toast(r.error || r.msg || `🎁 Presente enviado para ${r.to}!`);
      if (!r.error) { S.giftSel.pv = []; S.pvGiftOpen = false; render(); mailRefresh(); }
    } finally { S.giftBusy = false; }
  },
  pvmsgmenu: (d) => {
    const idx = Number(d.idx);
    const c = mailConvos().find((z) => z.k === S.mailThread);
    const x = c?.msgs?.[idx];
    if (!x || c.sys) return;
    S.pvMsgMenu = S.pvMsgMenu?.idx === idx && S.pvMsgMenu?.ts === x.ts ? null : { idx, ts: x.ts };
    const l = $('#maillist');
    if (l) l.innerHTML = mailList(); else render();
  },
  pvmsgmenuclose: () => {
    S.pvMsgMenu = null;
    const l = $('#maillist');
    if (l) l.innerHTML = mailList(); else render();
  },
  pvreportmsg: async (d) => {
    if (S.pvReportBusy) return;
    const idx = Number(d.idx);
    const c = mailConvos().find((z) => z.k === S.mailThread);
    const x = c?.msgs?.[idx];
    if (!x || c.sys) return;
    if (x.mine) return toast('Você não pode denunciar a própria mensagem.');
    const preview = x.txt ? `“${x.txt.slice(0, 120)}”` : x.photo ? '[foto]' : '[áudio]';
    if (!confirm(`Denunciar esta mensagem de ${S.mailThreadName}?\n${preview}\n\nA denúncia vai para os Moderadores e o Dono.`)) return;
    S.pvReportBusy = true;
    try {
      const r = await api({
        type: 'reportpvmsg', targetName: x.from || S.mailThreadName, ts: x.ts,
        text: x.txt || '', hasPhoto: !!x.photo, hasVoice: !!x.voice,
      });
      if (r.error) return toast(r.error);
      S.pvMsgMenu = null;
      const l = $('#maillist');
      if (l) l.innerHTML = mailList();
      toast(r.already ? `🚨 Essa mensagem já foi denunciada (#${r.report.id}).` : `🚨 Denúncia #${r.report.id} enviada para os Moderadores e Dono!`);
    } finally { S.pvReportBusy = false; }
  },
  infofavtoggle: async (d) => {
    if (!S.me) return;
    const cur = [...(S.me.infoFavorites || [])];
    if (cur.includes(d.ref)) return saveInfoFavorites(cur.filter((x) => x !== d.ref), { silent: true });
    if (cur.length >= INFO_FAV_MAX_UI) return toast(`Limite de ${INFO_FAV_MAX_UI} favoritos (5 páginas de 6). Desmarque um antes.`);
    return saveInfoFavorites([...cur, d.ref], { silent: true });
  },
  infofavall: async () => {
    if (!S.me) return;
    return saveInfoFavorites(selectableItemsUi(S.me).slice(0, INFO_FAV_MAX_UI).map((it) => it.ref));
  },
  infofavclear: async () => saveInfoFavorites([]),
  tradeaccept: async (d) => { const r = await api({ type: 'tradeaccept', id: d.id }); toast(r.error || '🔁 Troca concluída!'); },
  tradedecline: async (d) => { const r = await api({ type: 'tradedecline', id: d.id }); toast(r.error || 'Troca recusada.'); },
  tradecancel: async (d) => { const r = await api({ type: 'tradecancel', id: d.id }); toast(r.error || 'Oferta cancelada.'); },
  openfuracao: async () => { if (S.busy) return; S.busy = true; try { const r = await api({ type: 'openfuracao' }); if (r.error) return toast(r.error); showChestReveal('🌪️ Baú Furacão', r); } finally { S.busy = false; } },
  colectrocar: async (d) => { if (S.busy) return; S.busy = true; try { const r = await api({ type: 'colectrocar', id: d.id, choice: d.choice || 'rubi' }); if (!r.error) S.colecRedeemOpen = false; toast(r.error || r.msg || '💎 Coleção trocada!'); } finally { S.busy = false; } },
  colecioninfo: async () => { const r = await api({ type: 'colecioninfo' }); if (r.error) return toast(r.error); toast(r.colecInfoOn ? '🖼️ Coleção ativada na sua info!' : '🖼️ Coleção desativada da sua info.'); },
  colecredeem: () => { S.colecRedeemOpen = !S.colecRedeemOpen; const mc = $('#menucolec'); if (mc && S.me) mc.innerHTML = colecaoHtml(S.me); },
  colecminhainfo: () => { if (S.me) openUserProfile(S.me.name); },
  colecpieces: () => { document.getElementById('colecgrid')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
  equip: async (d) => { if (S.equipBusy) return; S.equipBusy = true; try { const r = await api({ type: 'equip', id: d.id }); if (r.error) toast(r.error); } finally { S.equipBusy = false; } },
  buycosmetic: async (d) => {
    const r = await api({ type: 'buycosmetic', kind: d.kind, id: d.id });
    toast(r.error || `✨ ${r.name} desbloqueado e equipado!`);
  },
  buy: async (d) => { const r = await api({ type: 'buy', item: d.i }); toast(r.error || 'Comprado!'); },
  buyug: async (d) => {
    let nome;
    if (d.kind === 'planeta') {
      nome = prompt('Escolha o nome do seu planeta (3 a 24 letras):');
      if (nome === null) return;
      nome = nome.trim();
      if (nome.length < 3) return toast('O nome precisa ter pelo menos 3 letras.');
    }
    const r = await api({ type: 'buyug', kind: d.kind, id: d.id, nome }); toast(r.error || `✨ ${r.name} ${r.kind === 'pet' || r.kind === 'traje' ? 'adquirido e equipado!' : 'criado! Veja em Planetas.'}`); if (!r.error) { const sh = $('#menushop'); if (sh && S.me) sh.innerHTML = menuShopHtml(S.me); } },
  escape: async () => {
    const tools = S.me.tools || [];
    const tool = tools.find((x) => x.type === 'pa_fuga') || tools.find((x) => x.type === 'colher_fuga');
    if (!tool) return toast('Compre uma colher ou uma Pá Lendária na Loja.');
    const r = await api({ type: 'escape', toolId: tool.id });
    toast(r.error || (r.escaped ? `🏃 Você escapou!${r.broke ? ' A ferramenta quebrou.' : ''}` : `A colher falhou. ${r.durability} uso(s) restante(s).${r.broke ? ' A colher quebrou.' : ''}`));
  },
  dcopy: async () => {
    if (await copyText(S.discord)) toast('📋 Link copiado!');
    else toast('Link: ' + S.discord);
  },
  dshare: async () => {
    const data = { title: 'UNIVERSO CHAT', text: '💬 Entre no nosso Discord!', url: S.discord };
    if (navigator.share) { try { await navigator.share(data); } catch {} } else A.dcopy();
  },
  setpass: async () => {
    const p = $('#newpw')?.value || '';
    if (p.length < 4) return toast('A senha precisa ter pelo menos 4 caracteres.');
    const r = await api({ type: 'setpass', pass: p });
    if (r.error) return toast(r.error);
    toast('🔐 Senha da conta salva!');
  },
  saveaccount: async () => {
    const r = await api({ type: 'saveaccount' });
    if (r.error) return toast(r.error);
    toast('💾 Dados da conta salvos!');
  },
  photopick: (d) => { photoSlot = d.s === 'gallery' ? 'gallery' : 'avatar'; photoInput().click(); },
  photodel: async (d) => {
    const r = await api({ type: 'photodel', slot: d.s === 'g' ? 'g' : 'avatar', idx: Number(d.i) });
    toast(r.error ? r.error : '🗑️ Foto removida.');
  },
  photoview: (d) => {
    document.getElementById('photolb')?.remove();
    const ov = document.createElement('div'); ov.id = 'photolb'; ov.className = 'photo-ov';
    ov.innerHTML = `<img src="${photoSrc(d.n, d.i, 0)}" style="max-width:100%;max-height:90vh;border-radius:12px">`;
    ov.onclick = () => ov.remove(); document.body.appendChild(ov);
  },
  pvphotoview: (d) => {
    document.getElementById('photolb')?.remove();
    const ov = document.createElement('div'); ov.id = 'photolb'; ov.className = 'photo-ov';
    ov.innerHTML = `<img src="/photo/${encodeURIComponent(d.id)}?key=${encodeURIComponent(S.key || '')}" style="max-width:100%;max-height:90vh;border-radius:12px">`;
    ov.onclick = () => ov.remove(); document.body.appendChild(ov);
  },
  profilephotosdel: async (d) => {
    const r = await api({ type: 'photodel', slot: 'all', name: d.n });
    toast(r.error ? r.error : '🗑️ Fotos removidas.');
    if (!r.error && S.profileModal?.name === d.n) openUserProfile(d.n);
  },
  ghoston: async (d) => {
    const r = await api({ type: 'ghoston', hours: Number(d.h) });
    toast(r.error ? r.error : '🕶️ Modo invisível ativado!');
  },
  ghostoff: async () => {
    const r = await api({ type: 'ghostoff' });
    toast(r.error ? r.error : '👁️ Você voltou a aparecer.');
  },
  copykey: async () => {
    const c = S.me?.code; if (!c) return;
    if (await copyText(c)) toast('🔑 Código copiado! Guarde em local seguro.');
    else toast('Código: ' + c);
  },
  logout: () => { LS.del('uc_key'); LS.del('uc_mail_seen'); location.reload(); },
  deleteaccount: async () => {
    if (!S.me) return;
    if (!confirm(`Apagar a conta ${S.me.name} para sempre?\n\nVocê perde amigos, planetas, itens, Cosmos e UniGemas.\nA conta fica 30 dias na lixeira e só o Dono pode restaurar.\nSeu planeta pessoal entra à venda na hora por 0,50 UniGemas; se alguém comprar, ele não volta mesmo se a conta for restaurada.`)) return;
    const code = prompt('Para confirmar, digite o CÓDIGO da sua conta (Menu → Configuração) ou a senha antiga, se tiver:');
    if (code === null) return;
    const r = await api({ type: 'deleteaccount', confirm: true, code: (code || '').trim(), pass: (code || '').trim() });
    if (r.error) return toast(r.error);
    LS.del('uc_key'); LS.del('uc_mail_seen');
    alert('Conta apagada. Se mudar de ideia, fale com o Dono em até 30 dias para ele restaurar.');
    location.reload();
  },
  trashrefresh: () => refreshTrash(),
  trashrestore: async (d) => { const r = await api({ type: 'restoreaccount', name: d.n }); toast(r.error || `✅ Conta ${r.name} restaurada! O código antigo continua valendo.`); if (!r.error) refreshTrash(); },
  trashpurge: async (d) => { if (!confirm(`Apagar ${d.n} PARA SEMPRE? Não dá mais para restaurar.`)) return; const r = await api({ type: 'purgeaccount', name: d.n }); toast(r.error || '🗑️ Conta apagada para sempre.'); if (!r.error) refreshTrash(); },
  recovercode: async () => {
    const name = ($('#recovername')?.value || '').trim();
    if (!name) return toast('Digite o nome da conta.');
    const r = await api({ type: 'recovercode', name });
    const box = $('#recoverbox');
    if (r.error) { if (box) box.innerHTML = ''; return toast(r.error); }
    if (box) box.innerHTML = `<div class="code-box">${esc(r.code)}</div><div class="muted mt">Código de <b>${esc(r.name)}</b> — só você está vendo. Passe para o jogador por fora do jogo.</div>`;
  },
  ownerdelete: async () => {
    const name = ($('#ownerdelname')?.value || '').trim();
    if (!name) return toast('Digite o nome da conta.');
    if (!confirm(`Apagar a conta ${name}? Ela vai para a lixeira por 30 dias e pode ser restaurada.`)) return;
    const r = await api({ type: 'ownerdelete', name });
    toast(r.error || `🗑️ Conta ${name} apagada (lixeira, 30 dias).`);
    if (!r.error) refreshTrash();
  },
  dlzip: async () => {
    toast('Preparando download…');
    try {
      const r = await fetch('/universo-chat.zip?key=' + encodeURIComponent(S.key || ''), { credentials: 'same-origin' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const blob = await r.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = 'universo-chat.zip';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      toast('📦 Download iniciado!');
    } catch (e) {
      toast('Erro ao baixar o .zip (' + (e?.message || 'tente o link direto') + ').');
    }
  },
  ball: (d) => { S.ball = d.b; drawGame(); },
  ammo: (d) => { S.ammo = d.m; drawGame(); },
  traj: () => { S.traj = !S.traj; drawGame(); },
  bowl: async () => {
    if (S.busy) return; S.busy = true;
    try {
      const r = await api({ type: 'bowl', ball: S.ball });
      if (r.error) return toast(r.error);
      if (bowling3d) await bowling3d.playThrow(r.down, r.pins, r.strike);
      Object.assign(S.game, { pins: r.pins, total: r.over ? 0 : r.total, throws: r.over ? 0 : r.throws, best: r.best });
      drawGame();
      toast((r.over ? `Fim de jogo! Total: ${r.total}\n` : '') + r.rewards.join('\n'));
    } finally { S.busy = false; }
  },
  fire: async () => {
    if (S.busy) return; S.busy = true;
    try {
      const angEl = $('#ang'), powEl = $('#pow');
      const a = angEl ? +angEl.value : (S.ang || 45);
      const p = powEl ? +powEl.value : (S.pow || 25);
      const exp = S.ammo === 'explosiva';
      const r = await api({ type: 'fire', angle: a, power: p, ammo: S.ammo });
      if (r.error) return toast(r.error);
      if (cannon3d) await cannon3d.playShot({ angle: a, power: p, exp, hit: r.hit, range: r.range });
      if (S.game && r.next) {
        S.game.target = r.next.target; S.game.kind = r.next.kind; S.game.hits = r.hits;
        drawGame();
      }
      toast(r.hit ? '🎯 Acertou!\n' + r.rewards.join('\n') : `Errou! Caiu a ${Math.round(r.range)}m (alvo a ${Math.round(r.was.target)}m)`);
    } finally { S.busy = false; }
  },
  vara: (d) => {
    if (S.fishStage !== 'idle') return toast('Termine esta pescaria antes de trocar de vara.');
    S.vara = d.v;
    drawGame();
  },
  buyvara: async (d) => {
    const r = await api({ type: 'buyvara', vara: d.i });
    toast(r.error || `🎣 ${r.name} comprada!`);
  },
  fishaction: async () => {
    if (S.busy) return;
    if (S.fishStage === 'idle') {
      S.busy = true;
      try {
        const castAt = Date.now();
        const r = await api({ type: 'fishcast', vara: S.vara });
        if (r.error) return toast(r.error);
        S.fishStage = 'waiting';
        drawGame();
        if (fishing3d) await fishing3d.playCast();
        clearFishTimers();
        const remaining = Math.max(80, (r.delayMs || 1500) + 80 - (Date.now() - castAt));
        S.fishTimer = setTimeout(() => {
          if (S.fishStage !== 'waiting') return;
          S.fishStage = 'bite';
          drawGame();
          toast('⚡ Um peixe mordeu! Toque em PUXAR AGORA!');
          S.fishMissTimer = setTimeout(() => {
            if (S.fishStage !== 'bite') return;
            S.fishStage = 'idle';
            drawGame();
            toast('💨 O peixe escapou! Tente lançar novamente.');
          }, 3200);
        }, remaining);
      } finally { S.busy = false; }
      return;
    }
    if (S.fishStage === 'waiting' || S.fishStage === 'bite') {
      clearFishTimers();
      S.busy = true;
      try {
        const r = await api({ type: 'fishcatch' });
        if (r.error) { S.fishStage = 'idle'; drawGame(); return toast(r.error); }
        if (r.early || r.missed) {
          S.fishStage = 'idle';
          drawGame();
          return toast(r.msg);
        }
        S.fishStage = 'reeling';
        drawGame();
        if (fishing3d) await fishing3d.playCatch(r.fish);
        S.fishStage = 'idle';
        if (S.game) {
          S.game.caught = r.caught;
          S.game.last = { name: r.fish.name, emoji: r.fish.emoji };
        }
        drawGame();
        toast(`${r.fish.emoji} Você pescou ${r.fish.name}!\n${r.rewards.join('\n')}`);
      } finally { S.busy = false; }
    }
  },
  redeem: async () => {
    if (S.busy) return;
    const inp = $('#redeemcode');
    const code = (inp?.value || '').trim().toUpperCase();
    if (!code) return toast('Digite um código para resgatar.');
    S.busy = true;
    try {
      const r = await api({ type: 'redeem', code });
      if (r.error) return toast(r.error);
      if (inp) inp.value = '';
      toast(`🎟️ Código ${r.code} resgatado!\n${r.rewards.join('\n')}`);
    } finally { S.busy = false; }
  },
  unbug: async () => {
    S.busy = false;
    clearFishTimers();
    S.fishStage = 'idle';
    const r = await api({ type: 'unbug' });
    if (r.error) return toast(r.error);
    toast('🛠️ Desbugando personagem e sala…');
  },
  restartserver: async () => {
    if (!confirm('Reiniciar o servidor agora? Os jogadores podem desconectar por alguns instantes.')) return;
    const r = await api({ type: 'restartserver' });
    if (r.error) return toast(r.error);
    toast('🔄 Reinicialização solicitada. O servidor deve voltar online automaticamente pela hospedagem.');
  },
  updateapk: async () => {
    await api({ type: 'updateapk' });
    toast('📲 Atualizando aplicativo e limpando cache…');
    setTimeout(() => purgeApkCacheAndReload(), 350);
  },
  doapkupdate: async () => {
    S.apkUpdate = null;
    renderApkBanner();
    toast('📲 Aplicando atualização…');
    setTimeout(() => purgeApkCacheAndReload(), 350);
  },
  dismissapk: () => { S.apkUpdate = null; renderApkBanner(); },
  mailpick: (d) => {
    S.mailThread = mailKey(d.n); S.mailThreadName = d.n || ''; S.mailCompose = false;
    S.pvGiftOpen = false; S.pvMsgMenu = null; S.mailMenu = null; S.giftSel.pv = [];
    S.tab = 'mail';
    render();
    mailRefresh();
  },
  mailopen: (d) => {
    S.mailThread = mailKey(d.n); S.mailThreadName = d.n || ''; S.mailCompose = false;
    S.pvGiftOpen = false; S.pvMsgMenu = null; S.mailMenu = null; S.giftSel.pv = [];
    render();
    mailRefresh();
  },
  mailopensys: () => { S.mailThread = '__sys'; S.mailThreadName = '🔔 Notificações'; S.mailCompose = false; S.pvGiftOpen = false; S.pvMsgMenu = null; S.mailMenu = null; render(); mailRefresh(); updateBadges(); },
  copycodemail: async (d) => { if (await copyText(d.c || '')) toast('📋 Código copiado!'); else toast('Código: ' + (d.c || '')); },
  redeemcodemail: (d) => {
    S.tab = 'menu'; S.menuView = 'configuracao'; S.mailThread = null; S.mailThreadName = '';
    render();
    setTimeout(() => { const inp = $('#redeemcode'); if (inp) { inp.value = d.c || ''; inp.focus(); inp.scrollIntoView({ block: 'center' }); } }, 30);
    toast('🎟️ Código pronto pra resgatar: toca em Resgatar.');
  },
  mailback: () => { S.mailThread = null; S.mailThreadName = ''; S.voice = null; S.pvGiftOpen = false; S.pvMsgMenu = null; S.mailMenu = null; S.giftSel.pv = []; render(); },
  mailnew: () => { S.mailCompose = !S.mailCompose; render(); if (S.mailCompose) setTimeout(() => $('#mto')?.focus(), 20); },
  mailmenu: (d) => { const k = mailKey(d.n || ''); S.mailMenu = S.mailMenu === k ? null : k; render(); },
  mailmenuclose: () => { S.mailMenu = null; render(); },
  maildelete: async (d) => {
    const nome = d.n || '';
    if (!confirm(`Deletar a conversa com ${nome}?\nIsso apaga as mensagens só da sua caixa. A conversa do outro lado continua.`)) return;
    const r = await api({ type: 'maildelete', name: nome });
    if (r.error) return toast(r.error);
    S.mailMenu = null;
    if (S.mailThread === mailKey(nome)) { S.mailThread = null; S.mailThreadName = ''; S.pvGiftOpen = false; S.pvMsgMenu = null; }
    render();
    toast(`🗑️ Conversa com ${nome} deletada.`);
  },
  mailmute: async (d) => {
    const on = !!d.on;
    const r = await api({ type: 'mailmute', name: d.n || '', on });
    if (r.error) return toast(r.error);
    S.mailMenu = null; render(); updateBadges();
    toast(on ? `🔇 ${r.name} silenciado(a): sem aviso de mensagem nova.` : `🔊 ${r.name} dessilenciado(a).`);
  },
  mailblock: async (d) => {
    const on = !!d.on;
    if (on && !confirm(`Bloquear ${d.n}?\nEssa pessoa não vai conseguir mandar mensagem no seu PV.`)) return;
    const r = await api({ type: 'mailblock', name: d.n || '', on });
    if (r.error) return toast(r.error);
    S.mailMenu = null; render();
    toast(on ? `🚫 ${r.name} bloqueado(a).` : `✅ ${r.name} desbloqueado(a).`);
  },
  friendadd: async () => {
    const inp = $('#faddname');
    const name = (inp?.value || '').trim();
    if (!name) return toast('Digite o nome do jogador.');
    const r = await api({ type: 'friendadd', name });
    if (r.error) return toast(r.error);
    if (inp) inp.value = '';
    toast(r.msg || '📨 Pedido enviado!');
  },
  friendaddpick: async (d) => {
    const r = await api({ type: 'friendadd', name: d.n });
    toast(r.error || r.msg || '📨 Pedido de amizade enviado!');
    if (!r.error && S.userSearch) runUserSearch(S.userSearch);
  },
  usersearch: () => {
    clearTimeout(userSearchTimer);
    const val = $('#usearch')?.value?.trim() || '';
    if (!val) return toast('Digite o nome do jogador para buscar.');
    runUserSearch(val);
  },
  usersearchclear: () => {
    clearTimeout(userSearchTimer);
    S.userSearch = '';
    S.userResults = null;
    S.userSearchBusy = false;
    const inp = $('#usearch');
    if (inp) inp.value = '';
    render();
  },
  friendaccept: async (d) => {
    const r = await api({ type: 'friendaccept', targetKey: d.k });
    toast(r.error || `🤝 Agora você e ${r.name} são amigos!`);
  },
  friendreject: async (d) => {
    const r = await api({ type: 'friendreject', targetKey: d.k });
    if (r.error) toast(r.error);
  },
  friendremove: async (d) => {
    const r = await api({ type: 'friendremove', targetKey: d.k });
    toast(r.error || 'Amigo removido.');
  },
  guildsearch: async () => {
    S.guildSearch = $('#gsearch')?.value?.trim() || '';
    await loadGuildList();
  },
  guildcreate: async () => {
    if (S.busy) return;
    const name = $('#gname')?.value?.trim() || '';
    const tag = $('#gtag')?.value?.trim() || '';
    const desc = $('#gdesc')?.value?.trim() || '';
    const open = $('#gopen')?.checked !== false;
    S.busy = true;
    try {
      const r = await api({ type: 'guildcreate', name, tag, desc, open });
      if (r.error) return toast(r.error);
      S.guildList = null;
      toast(`🛡️ Guilda [${r.guild.tag}] ${r.guild.name} criada!`);
    } finally { S.busy = false; }
  },
  guildjoin: async (d) => {
    const r = await api({ type: 'guildjoin', guildId: d.id });
    if (r.error) return toast(r.error);
    S.guildList = null;
    toast(`🎉 Você entrou na guilda [${r.guild.tag}] ${r.guild.name}!`);
  },
  guildinvite: async () => {
    const inp = $('#ginvname');
    const name = (inp?.value || '').trim();
    if (!name) return toast('Digite o nome do jogador para convidar.');
    const r = await api({ type: 'guildinvite', name });
    if (r.error) return toast(r.error);
    if (inp) inp.value = '';
    toast(`📩 Convite de guilda enviado para ${r.name}!`);
  },
  guildinvpick: async (d) => {
    const r = await api({ type: 'guildinvite', name: d.n });
    toast(r.error || `📩 Convite de guilda enviado para ${r.name}!`);
  },
  guildaccept: async (d) => {
    const r = await api({ type: 'guildaccept', guildId: d.id });
    if (r.error) return toast(r.error);
    S.guildList = null;
    toast(`🛡️ Bem-vindo(a) à guilda [${r.guild.tag}] ${r.guild.name}!`);
  },
  guildreject: async (d) => {
    const r = await api({ type: 'guildreject', guildId: d.id });
    if (r.error) toast(r.error);
  },
  guildsend: async () => {
    const inp = $('#gmsg');
    const text = (inp?.value || '').trim();
    if (!text) return;
    inp.value = '';
    const r = await api({ type: 'guildchat', text });
    if (r.error) toast(r.error);
    inp.focus();
  },
  guildedit: async () => {
    const desc = $('#geditdesc')?.value?.trim() || '';
    const open = $('#geditopen')?.checked !== false;
    const r = await api({ type: 'guildmanage', act: 'edit', desc, open });
    toast(r.error || '⚙️ Configurações da guilda atualizadas!');
  },
  guilddisband: async () => {
    if (!S.confirmDisband) {
      S.confirmDisband = true;
      render();
      toast('Toque mais uma vez em Confirmar Dissolver para apagar a guilda.');
      return;
    }
    S.confirmDisband = false;
    const r = await api({ type: 'guildmanage', act: 'disband' });
    toast(r.error || '💥 Guilda dissolvida.');
  },
  guildmanage: async (d) => {
    const r = await api({ type: 'guildmanage', act: d.act, targetKey: d.k || '' });
    if (r.error) return toast(r.error);
    if (d.act === 'leave') { S.guildList = null; toast('🚪 Você saiu da guilda.'); }
    else if (d.act === 'promote') toast('⚔️ Membro promovido a Oficial!');
    else if (d.act === 'demote') toast('⬇️ Oficial rebaixado a Membro.');
    else if (d.act === 'transfer') toast('👑 Liderança transferida!');
    else if (d.act === 'kick') toast('🚪 Membro removido da guilda.');
  },
  plugnovato: async (d) => {
    const r = await api({ type: 'plugnovato', act: d.act });
    if (r.error) return toast(r.error);
    const kicked = r.kicked?.length ? ` · Expulsos: ${r.kicked.join(', ')}` : '';
    if (d.act === 'toggle') toast(`🔌 Plugin Novatos ${r.enabled ? 'ATIVADO' : 'DESATIVADO'}${kicked}`);
    else if (d.act === 'sweep') toast(r.kicked?.length ? `⚡ Expulsos dos Novatos: ${r.kicked.join(', ')}` : '⚡ Nenhuma autoridade nos planetas Novatos.');
    else if (d.act === 'exemptMods') toast(`🔌 Isenção de Moderadores: ${r.exemptMods ? 'Ligada' : 'Desligada'}${kicked}`);
    else if (d.act === 'exemptOwner') toast(`🔌 Isenção do Dono: ${r.exemptOwner ? 'Ligada' : 'Desligada'}${kicked}`);
  },
  repfilter: (d) => {
    S.repFilter = d.f === 'all' ? 'all' : 'pendente';
    render();
  },
  reportreview: async (d) => {
    const note = $(`#repnote-${d.id}`)?.value?.trim() || '';
    const r = await api({ type: 'reportreview', id: +d.id, action: d.act, note });
    if (r.error) return toast(r.error);
    toast(`✅ Denúncia #${r.report.id} ${r.report.status} (${r.report.action})!`);
  },
  opentopics: (d) => {
    S.tab = 'social';
    S.socialTab = 'topics';
    if (d.id) S.expandedTopicId = +d.id;
    render();
  },
  closeroomtopic: () => {
    S.hideRoomTopic = true;
    const rt = $('#roomtopic');
    if (rt) rt.remove();
  },
  togglenewtopic: () => {
    S.showNewTopic = !S.showNewTopic;
    render();
    if (S.showNewTopic) setTimeout(() => $('#nttitle')?.focus(), 20);
  },
  toggletopic: (d) => {
    const id = +d.id;
    S.expandedTopicId = S.expandedTopicId === id ? -1 : id;
    const sb = $('#socialbody');
    if (sb && S.me && S.socialTab === 'topics') sb.innerHTML = topicsBodyHtml(S.me);
    else render();
  },
  topiccreate: async () => {
    const title = ($('#nttitle')?.value || '').trim();
    const body = ($('#ntbody')?.value || '').trim();
    const pinned = !!$('#ntpin')?.checked;
    const r = await api({ type: 'topiccreate', title, body, pinned });
    if (r.error) return toast(r.error);
    S.showNewTopic = false;
    if (r.topic?.id) S.expandedTopicId = r.topic.id;
    toast('📌 Tópico publicado!');
    render();
  },
  topiclike: async (d) => {
    const r = await api({ type: 'topiclike', id: +d.id });
    if (r.error) return toast(r.error);
  },
  topicreply: async (d) => {
    const id = +d.id;
    const inp = $(`#treply-${id}`);
    const text = (inp?.value || '').trim();
    if (!text) return toast('Escreva um comentário.');
    const r = await api({ type: 'topicreply', id, text });
    if (r.error) return toast(r.error);
    if (inp) inp.value = '';
    S.expandedTopicId = id;
    toast('💬 Comentário enviado!');
  },
  topicmanage: async (d) => {
    const r = await api({ type: 'topicmanage', id: +d.id, act: d.act });
    if (r.error) return toast(r.error);
    toast(d.act === 'delete' ? '🗑️ Tópico removido.' : d.act === 'pin' ? '📌 Fixação atualizada!' : '🔒 Status do tópico atualizado!');
  },
  topicdelreply: async (d) => {
    const r = await api({ type: 'topicmanage', id: +d.id, act: 'deletereply', replyId: d.rid });
    if (r.error) return toast(r.error);
  },
  togglenewpost: () => {
    S.showNewPost = !S.showNewPost;
    if (!S.showNewPost) S.postPhoto = null;
    render();
  },
  postpick: () => { postPhotoInput().click(); },
  postcreate: async () => {
    if (!S.postPhoto) return toast('Escolha uma foto primeiro.');
    const caption = ($('#postcaption')?.value || '').trim();
    const r = await api({ type: 'postcreate', photo: { mime: 'image/jpeg', data: S.postPhoto }, caption });
    if (r.error) return toast(r.error);
    S.postPhoto = null; S.showNewPost = false;
    if (r.id) S.expandedPostId = r.id;
    toast('📸 Foto postada!');
    render();
  },
  postlike: async (d) => {
    const r = await api({ type: 'postlike', id: +d.id });
    if (r.error) return toast(r.error);
  },
  togglepost: (d) => {
    const id = +d.id;
    S.expandedPostId = S.expandedPostId === id ? -1 : id;
    const fl = $('#feedlist');
    if (fl && S.me) fl.innerHTML = feedListHtml(S.me);
    else render();
  },
  postcomment: async (d) => {
    const id = +d.id;
    const inp = $(`#pcomment-${id}`);
    const text = (inp?.value || '').trim();
    if (!text) return toast('Escreva um comentário.');
    const r = await api({ type: 'postcomment', id, text });
    if (r.error) return toast(r.error);
    if (inp) inp.value = '';
    S.expandedPostId = id;
    toast('💬 Comentário enviado!');
  },
  postmanage: async (d) => {
    const r = await api({ type: 'postmanage', id: +d.id, act: d.act });
    if (r.error) return toast(r.error);
    toast('🗑️ Postagem removida.');
  },
  postdelcomment: async (d) => {
    const r = await api({ type: 'postmanage', id: +d.id, act: 'deletecomment', cid: d.cid });
    if (r.error) return toast(r.error);
  },
  postview: (d) => {
    document.getElementById('photolb')?.remove();
    const ov = document.createElement('div'); ov.id = 'photolb'; ov.className = 'photo-ov';
    ov.innerHTML = `<img src="${postPhotoSrc(d.id)}" style="max-width:100%;max-height:90vh;border-radius:12px">`;
    ov.onclick = () => ov.remove(); document.body.appendChild(ov);
  },
  fbcat: (d) => {
    S.fbCat = FB_CATS[d.c] ? d.c : 'sugestao';
    document.querySelectorAll('#fbcats [data-a="fbcat"]').forEach((b) => b.classList.toggle('on', b.dataset.c === S.fbCat));
  },
  fbrating: (d) => {
    S.fbRating = Math.min(5, Math.max(1, +d.r || 5));
    document.querySelectorAll('#fbstars [data-a="fbrating"]').forEach((b) => b.classList.toggle('on', (+b.dataset.r || 0) <= S.fbRating));
  },
  fbsubmit: async () => {
    if (S.fbBusy) return;
    const title = ($('#fbtitle')?.value || '').trim();
    const text = ($('#fbtext')?.value || '').trim();
    if (title.length < 3 || text.length < 5) return toast('Preencha o título (mín. 3 letras) e os detalhes (mín. 5 letras).');
    S.fbBusy = true;
    const btn = $('#fbsubmitbtn');
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Enviando…'; }
    const r = await api({ type: 'feedbackcreate', category: S.fbCat, rating: S.fbRating, title, text });
    S.fbBusy = false;
    if (btn) { btn.disabled = false; btn.textContent = '📤 Enviar Feedback'; }
    if (r.error) return toast(r.error);
    if ($('#fbtitle')) $('#fbtitle').value = '';
    if ($('#fbtext')) $('#fbtext').value = '';
    if ($('#fblen')) $('#fblen').textContent = '0/360';
    toast('📝 Feedback enviado! Obrigado pela contribuição.');
  },
  fbfilter: (d) => {
    S.fbFilter = d.f || 'all';
    render();
  },
  fbsort: (d) => {
    S.fbSort = d.s === 'top' ? 'top' : 'recent';
    render();
  },
  fbvote: async (d) => {
    const r = await api({ type: 'feedbackvote', id: +d.id });
    if (r.error) toast(r.error);
  },
  fbdelete: async (d) => {
    const r = await api({ type: 'feedbackmanage', id: +d.id, act: 'delete' });
    if (r.error) return toast(r.error);
    toast('🗑️ Feedback removido.');
  },
  fbreview: async (d) => {
    const id = +d.id;
    const status = $(`#fbstatus-${id}`)?.value || 'analise';
    const reply = ($(`#fbreply-${id}`)?.value || '').trim();
    const r = await api({ type: 'feedbackmanage', id, act: 'review', status, reply });
    if (r.error) return toast(r.error);
    toast(`✅ Feedback #${id} atualizado!`);
  },
  picknamecolor: async (d) => {
    const bio = $('#biopick')?.value ?? S.me?.bio ?? '';
    const r = await api({ type: 'updateprofile', bio, nameColor: d.c || null });
    if (r.error) return toast(r.error);
    toast(d.c ? '🎨 Cor do nome no chat atualizada!' : '🎨 Cor padrão do cargo restaurada!');
  },
  saveprofile: async () => {
    const bio = ($('#biopick')?.value || '').trim();
    const r = await api({ type: 'updateprofile', bio, nameColor: S.me?.nameColor || null });
    if (r.error) return toast(r.error);
    $('#biopick')?.blur();
    toast('📝 Biografia salva!');
  },
  clearbio: async () => {
    const r = await api({ type: 'updateprofile', bio: '', nameColor: S.me?.nameColor || null });
    if (r.error) return toast(r.error);
    toast('📝 Biografia limpa.');
  },
  emailsend: async () => {
    const email = ($('#emailinput')?.value || '').trim();
    if (!email) return toast('Digite seu e-mail.');
    const r = await emailApi({ act: 'send', email });
    if (r.error) return toast(r.error);
    S.emailStage = 'code'; refreshEmailCard();
    toast('📨 Código enviado! Veja também a caixa de spam.');
    setTimeout(() => $('#emailcode')?.focus(), 50);
  },
  emailconfirm: async () => {
    const code = ($('#emailcode')?.value || '').trim();
    if (!/^\d{6}$/.test(code)) return toast('Digite os 6 números do código.');
    const r = await emailApi({ act: 'confirm', code });
    if (r.error) return toast(r.error);
    S.emailStage = 'idle'; toast('✅ E-mail confirmado!');
    setTimeout(refreshEmailCard, 400);
  },
  emailcancel: () => { S.emailStage = 'idle'; refreshEmailCard(); },
  emailcodesend: async () => {
    if (!confirm('Trocar o código da conta? Enviamos um código de confirmação para o seu e-mail. Ao confirmar, o código antigo para de funcionar.')) return;
    const r = await emailApi({ act: 'code-send' });
    if (r.error) return toast(r.error);
    S.emailStage = 'acccode'; refreshEmailCard();
    toast('📨 Código enviado! Veja também a caixa de spam.');
    setTimeout(() => $('#acccodeinput')?.focus(), 50);
  },
  emailcodeconfirm: async () => {
    const code = ($('#acccodeinput')?.value || '').trim();
    if (!/^\d{6}$/.test(code)) return toast('Digite os 6 números do código.');
    const r = await emailApi({ act: 'code-confirm', code });
    if (r.error) return toast(r.error);
    S.emailStage = 'idle'; refreshEmailCard();
    if (r.newCode) showCodeModal(r.newCode, false);
    toast('🔑 Código da conta trocado! Guarde o novo.');
  },
  emailremove: async () => {
    if (!confirm('Remover o e-mail de recuperação desta conta?')) return;
    const r = await emailApi({ act: 'remove' });
    if (r.error) return toast(r.error);
    S.emailStage = 'idle'; toast('📧 E-mail removido.');
    setTimeout(refreshEmailCard, 400);
  },
  codeopen: async () => {
    S.code.open = true; S.code.err = ''; refreshCode();
    const r = await codeApi({ act: 'status' });
    S.code.enabled = !!r.enabled; S.code.unlocked = !!r.unlocked;
    if (r.error) S.code.err = r.error;
    refreshCode();
    if (S.code.unlocked) await codeLoadList();
  },
  codeclose: () => { S.code.open = false; refreshCode(); },
  codeunlock: async () => {
    const r = await codeApi({ act: 'unlock', pass: $('#codepass')?.value || '' });
    if (r.error) { S.code.err = r.error; refreshCode(); return toast(r.error); }
    S.code.unlocked = true; S.code.err = '';
    toast('🔓 Editor desbloqueado por 30 minutos.');
    await codeLoadList();
  },
  codesave: async (d) => {
    const c = S.code;
    if (c.readonly || c.busy) return;
    if (c.draft === c.orig) return toast('Nada para salvar.');
    c.busy = true; c.err = ''; refreshCode();
    const r = await codeApi({ act: 'save', name: c.file, content: c.draft });
    c.busy = false;
    if (r.error) { c.err = r.error; c.errLine = r.line || null; if (r.locked) c.unlocked = false; refreshCode(); return toast(r.error); }
    c.orig = c.draft; c.modified = true; c.errLine = null; c.backups = null;
    const f = (c.files || []).find((x) => x.name === c.file); if (f) f.modified = true;
    refreshCode();
    toast(`💾 ${c.file} salvo! (backup criado)`);
    if (d?.reload) setTimeout(() => purgeApkCacheAndReload(), 500);
  },
  codediscard: () => {
    const c = S.code;
    if (c.draft === c.orig) return;
    if (!confirm('Descartar as alterações não salvas deste arquivo?')) return;
    c.draft = c.orig; c.err = ''; c.errLine = null; refreshCode();
  },
  codebackups: async () => {
    const c = S.code;
    if (c.backups) { c.backups = null; return refreshCode(); }
    const r = await codeApi({ act: 'backups', name: c.file });
    if (r.error) return toast(r.error);
    c.backups = r.backups || []; refreshCode();
  },
  coderestore: async (d) => {
    const c = S.code;
    if (!confirm('Restaurar esta versão? O arquivo atual vira uma nova versão de backup.')) return;
    const r = await codeApi({ act: 'restore', name: c.file, id: d.id });
    if (r.error) return toast(r.error);
    Object.assign(c, { orig: r.content, draft: r.content, modified: true, err: '', errLine: null, backups: null });
    refreshCode(); toast('🕘 Versão restaurada.');
  },
  codereset: async () => {
    const c = S.code;
    if (!confirm('Voltar este arquivo à versão original do servidor? (a sua versão fica nos backups)')) return;
    const r = await codeApi({ act: 'reset', name: c.file });
    if (r.error) return toast(r.error);
    Object.assign(c, { orig: r.content, draft: r.content, modified: false, err: '', errLine: null, backups: null });
    const f = (c.files || []).find((x) => x.name === c.file); if (f) f.modified = false;
    refreshCode(); toast('♻️ Arquivo voltou ao original.');
  },
  codegoto: (d) => {
    const ta = $('#codetext'); if (!ta) return;
    const n = Math.max(1, parseInt(d?.line || $('#codeline')?.value, 10) || 1);
    const lines = ta.value.split('\n');
    const idx = Math.min(n, lines.length) - 1;
    let off = 0; for (let i = 0; i < idx; i++) off += lines[i].length + 1;
    ta.focus(); ta.setSelectionRange(off, off + (lines[idx] || '').length);
    const lh = parseFloat(getComputedStyle(ta).lineHeight) || 19;
    ta.scrollTop = Math.max(0, (idx - 4) * lh);
    ta.scrollIntoView({ block: 'nearest' });
  },
  pickvcam: () => $('#vphotocam')?.click(),
  pickvfile: () => $('#vphotofile')?.click(),
  clearvphoto: () => {
    S.verifyDraft = null;
    const mv = $('#menuverify');
    if (mv && S.me) mv.innerHTML = menuVerifyHtml(S.me);
  },
  verifysubmit: async () => {
    if (!S.verifyDraft) return toast('Escolha ou tire uma foto primeiro.');
    if (!$('#vconfirm')?.checked) return toast('Marque a confirmação de que "UNIVERSO" está visível no papel.');
    const r = await api({ type: 'verifysubmit', data: S.verifyDraft.data, mime: S.verifyDraft.mime, confirmedUniverso: true });
    if (r.error) return toast(r.error);
    S.verifyDraft = null;
    toast('🪪 Foto enviada! Moderadores e Dono vão confirmar se é Real ou Fake.');
  },
  verfilter: (d) => {
    S.verFilter = d.f === 'all' ? 'all' : 'pending';
    render();
  },
  verifyreview: async (d) => {
    const note = $(`#vnote-${d.k}`)?.value?.trim() || '';
    const r = await api({ type: 'verifyreview', targetKey: d.k, decision: d.dec, note });
    if (r.error) return toast(r.error);
    toast(`🪪 ${r.name}: marcado como ${d.dec === 'real' ? '✅ Pessoa Real' : d.dec === 'fake' ? '🚫 Fake' : '🔄 Nova foto solicitada'}!`);
  },
  viewuser: (d) => {
    const name = d?.n || S.me?.name;
    if (name) openUserProfile(name);
  },
  closeprofile: () => closeUserProfile(),
  profilego: (d) => {
    const r = d.r;
    closeUserProfile();
    if (r) A.join({ r });
  },
  profilefriend: async (d) => {
    const name = d.n;
    if (!name) return;
    const r = await api({ type: 'friendadd', name });
    toast(r.error || r.msg || '📨 Pedido de amizade enviado!');
    if (!r.error && S.profileModal?.name === name) openUserProfile(name);
  },
  profileguildinv: async (d) => {
    const name = d.n;
    if (!name) return;
    const r = await api({ type: 'guildinvite', name });
    toast(r.error || `📩 Convite de guilda enviado para ${r.name}!`);
    if (!r.error && S.profileModal?.name === name) openUserProfile(name);
  },
  profilemail: (d) => {
    const n = d.n;
    closeUserProfile();
    A.mailpick({ n });
  },
  profiletogglereport: () => {
    if (!S.profileModal) return;
    S.profileModal.showReport = !S.profileModal.showReport;
    renderProfileModal();
    if (S.profileModal.showReport) setTimeout(() => $('#uprepreason')?.focus(), 20);
  },
  profilesendreport: async () => {
    const pm = S.profileModal;
    if (!pm?.profile) return;
    const reason = ($('#uprepreason')?.value || '').trim();
    if (!reason) return toast('Escreva o motivo da denúncia.');
    const r = await api({ type: 'report', targetName: pm.profile.name, reason });
    if (r.error) return toast(r.error);
    pm.showReport = false;
    renderProfileModal();
    toast(`🚨 Denúncia #${r.report.id} enviada para os Moderadores e Dono!`);
  },
  profilebiosave: async () => {
    const bio = ($('#pbio')?.value || '').trim();
    const r = await api({ type: 'updateprofile', bio, nameColor: S.me?.nameColor || null });
    if (r.error) return toast(r.error);
    toast('📝 Biografia salva!');
    if (S.profileModal?.name) openUserProfile(S.profileModal.name);
  },
  profilebioclear: async () => {
    const r = await api({ type: 'updateprofile', bio: '', nameColor: S.me?.nameColor || null });
    if (r.error) return toast(r.error);
    toast('📝 Biografia limpa.');
    if (S.profileModal?.name) openUserProfile(S.profileModal.name);
  },
  profileedit: () => {
    closeUserProfile();
    S.tab = 'menu'; S.menuView = 'perfil';
    render();
    setTimeout(() => $('#menuprofile')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 40);
  },
  profileprotect: () => {
    closeUserProfile();
    S.tab = 'menu'; S.menuView = 'configuracao';
    render();
    setTimeout(() => $('#emailbox')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
  },
  profilephotos: () => {
    closeUserProfile();
    S.tab = 'social'; S.socialTab = 'feed';
    render();
  },
  profiletoggleall: () => {
    if (S.profileModal) { S.profileModal.showAll = !S.profileModal.showAll; renderProfileModal(); }
  },
  profilealbum: () => {
    document.getElementById('mi-album')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  },
  profilegoto: (d) => {
    const k = d.k;
    if (k === 'casamentos' || k === 'mais') {
      if (S.profileModal) { S.profileModal.showAll = true; renderProfileModal(); }
      setTimeout(() => document.querySelector(k === 'casamentos' ? '.mi-family' : '.mi-allitems')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
      return;
    }
    closeUserProfile();
    if (k === 'visitantes') { S.tab = 'menu'; S.menuView = null; render(); setTimeout(() => $('#menuviews')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60); }
    else if (k === 'favoritos') { S.tab = 'menu'; S.menuView = 'colecoes'; render(); }
    else if (k === 'comentarios') { S.tab = 'social'; S.socialTab = 'topics'; render(); }
    else if (k === 'gostos') { S.tab = 'social'; S.socialTab = 'feed'; render(); }
    else if (k === 'jogos') { S.tab = 'planets'; render(); }
    else if (k === 'amigos') { S.tab = 'social'; S.socialTab = 'friends'; render(); }
    else { S.tab = 'menu'; render(); }
  },
  profilemod: async (d) => {
    const pm = S.profileModal;
    if (!pm?.profile) return;
    const p = pm.profile;
    if (d.k === 'novatokick') {
      const r = await api({ type: 'novatokickone', name: p.name });
      if (r.error) return toast(r.error);
      toast(`🔌 ${r.name} foi expulso(a) do Novato para ${r.to}!`);
      return openUserProfile(p.name);
    }
    const text = d.k === 'soltar' ? `/soltar ${p.name}` : `/${d.k} ${p.name}`;
    const r = await api({ type: 'chat', text });
    if (r.error) return toast(r.error);
    toast(`🛡️ Ação "${d.k}" aplicada em ${p.name}.`);
    setTimeout(() => { if (S.profileModal?.name === p.name) openUserProfile(p.name); }, 200);
  },
};
function formatRelDate(ts) {
  if (!ts) return 'Recente';
  return new Date(ts).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}
function ago(ts) {
  if (!ts) return 'recentemente';
  const s = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (s < 60) return 'agora mesmo';
  const m = Math.floor(s / 60);
  if (m < 60) return `há ${m} min`;
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, '0'), mm = String(d.getMinutes()).padStart(2, '0');
  const today = new Date(), yesterday = new Date(Date.now() - 86400000);
  const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  if (sameDay(d, today)) return `hoje às ${hh}:${mm}`;
  if (sameDay(d, yesterday)) return `ontem às ${hh}:${mm}`;
  return `${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} às ${hh}:${mm}`;
}
function closeUserProfile() {
  disposeModal3D();
  S.profileModal = null;
  const ov = $('#umodal');
  if (ov) { ov.hidden = true; ov.innerHTML = ''; }
}
function syncModal3D() {
  const el = $('#umodal3d');
  const p = S.profileModal?.profile;
  if (!el || !p) { disposeModal3D(); return; }
  if (!modal3d || modalElRef !== el) {
    disposeModal3D();
    modalElRef = el;
    try {
      modal3d = mountPreview(el, {
        name: p.name,
        g: p.g,
        char: p.char,
        cargo: p.cargo,
        stars: p.stars || 0,
        showAuth: p.showAuth !== false,
        vip: p.vip,
        outfit: p.outfit,
        traje: p.traje,
        penteado: p.penteado,
        acc: p.acc,
        aura: p.aura,
        pet: p.pet,
      });
    } catch {
      modal3d = null; modalElRef = null;
      el.innerHTML = '<div class="muted" style="padding:56px 12px;text-align:center">Avatar 3D indisponível neste dispositivo.</div>';
    }
  } else {
    modal3d.update({
      name: p.name, g: p.g, char: p.char, cargo: p.cargo, stars: p.stars || 0, showAuth: p.showAuth !== false,
      vip: p.vip, outfit: p.outfit, traje: p.traje, penteado: p.penteado, acc: p.acc, aura: p.aura, pet: p.pet,
    });
  }
}

// Só itens de BAÚS na Minha info, embaixo (pedido do Gilberto: nada de item
// de loja). O catálogo vem do servidor (chestItems), por baú.
function allItemsCatalogHtml(p) {
  const owned = new Set(p.ownedIds || []);
  const ownedPets = new Set(p.ownedPetEmojis || []);
  const groups = Array.isArray(p.chestItems) ? p.chestItems : [];
  let total = 0, have = 0;
  const secs = groups.map((g) => {
    const items = g.items || [];
    const chips = items.map((it) => {
      total++;
      const has = owned.has(it.id) || owned.has(String(it.id).replace(/^pet:/, '')) || (it.emoji && ownedPets.has(it.emoji));
      if (has) have++;
      return `<span class="mi-item${has ? ' has' : ''}" title="${esc(it.name)}">${has ? '✓ ' : ''}${esc(it.emoji || '🎁')} ${esc(it.name)}</span>`;
    }).join('');
    const nHave = items.filter((it) => owned.has(it.id) || owned.has(String(it.id).replace(/^pet:/, '')) || (it.emoji && ownedPets.has(it.emoji))).length;
    return `<details class="mi-cat" open><summary>${esc(g.title)} <small>${nHave}/${items.length}</small></summary><div class="mi-grid">${chips}</div></details>`;
  }).join('');
  return `<div class="umodal-section mi-allitems"><div class="umodal-stitle">🎁 Itens dos baús <small>${have}/${total} seus</small></div><div class="muted" style="margin-bottom:8px">✓ = já tem. Só itens que caem nos baús — item de loja não entra aqui.</div>${secs}</div>`;
}
function profileModalHtml() {
  const pm = S.profileModal;
  if (!pm) return '';
  if (pm.loading) {
    return `<div class="umodal" role="dialog" aria-modal="true" aria-label="Informações do jogador">
      <div class="umodal-handle"></div>
      <div class="umodal-head"><span class="umodal-kicker">Perfil do Viajante</span><button type="button" class="umodal-close" data-a="closeprofile" aria-label="Fechar">✕</button></div>
      <div class="muted" style="padding:36px 0;text-align:center">Carregando informações de <b>${esc(pm.name)}</b>…</div>
    </div>`;
  }
  if (pm.error || !pm.profile) {
    return `<div class="umodal" role="dialog" aria-modal="true" aria-label="Informações do jogador">
      <div class="umodal-handle"></div>
      <div class="umodal-head"><span class="umodal-kicker">Perfil do Viajante</span><button type="button" class="umodal-close" data-a="closeprofile" aria-label="Fechar">✕</button></div>
      <div class="muted" style="padding:28px 0;text-align:center">${esc(pm.error || 'Não foi possível carregar este perfil.')}</div>
    </div>`;
  }
  const p = pm.profile;
  const charName = CATALOG.chars[p.char]?.name || (p.g === 'f' ? 'Viajante Estelar' : 'Piloto Estelar');
  const trajeName = p.traje ? (CATALOG.trajes[p.traje]?.name || p.traje) : 'Nenhum';
  const outfitName = p.outfit ? (CATALOG.outfits[p.outfit]?.name || p.outfit) : 'Padrão';
  const accName = p.acc ? (CATALOG.accessories[p.acc]?.name || p.acc) : 'Nenhum';
  const auraName = p.aura ? (CATALOG.auras[p.aura]?.name || p.aura) : 'Nenhuma';
  const verText = p.verifyStatus === 'real'
    ? '<span class="ver-badge real">✅ Pessoa Real (UNIVERSO)</span>'
    : p.verifyStatus === 'fake'
      ? '<span class="ver-badge fake">🚫 Marcado como Fake</span>'
      : p.verifyStatus === 'pending'
        ? '<span class="ver-badge pending">🕒 Verificação em análise</span>'
        : '<span class="ver-badge none">⏳ Não verificado</span>';
  const gRole = p.guild?.role === 'leader' ? '👑 Líder' : p.guild?.role === 'officer' ? '⚔️ Oficial' : 'Membro';
  const guildLine = p.guild ? `[${p.guild.tag}] ${p.guild.name} · ${gRole} (${p.guild.membersCount})` : 'Sem guilda';
  const statusLine = p.online ? `🟢 Online em <strong>${esc(p.room || 'Menu')}</strong>` : `⚪ Offline · visto ${ago(p.lastSeen)}`;
  const canModAct = (S.me?.cargo || 0) >= 2 && (p.cargo || 0) < (S.me?.cargo || 0) && !p.isSelf;
  const canNovatoKick = (S.me?.cargo || 0) >= 2 && p.online && /^novato\b/i.test(p.room || '') && (p.cargo || 0) >= 1 && ((p.cargo || 0) < (S.me?.cargo || 0) || (S.me?.cargo || 0) === 6);
  const canLiberar = !!p.prison && !p.isSelf && ((S.me?.cargo || 0) === 6 || (S.me?.cargo || 0) > Number(p.prison.byCargo ?? 2));
  const friendBtn = p.isSelf
    ? ''
    : p.isFriend
      ? '<button type="button" class="sec" disabled>🤝 Já é amigo</button>'
      : p.reqReceived
        ? `<button type="button" data-a="profilefriend" data-n="${esc(p.name)}">✅ Aceitar Amizade</button>`
        : p.reqSent
          ? '<button type="button" class="sec" disabled>⏳ Pedido Enviado</button>'
          : `<button type="button" class="sec" data-a="profilefriend" data-n="${esc(p.name)}">👥 + Amigo</button>`;

  const fam = p.fam || { parents: [], children: [], spouse: null, can: {}, sent: [], got: [] };
  const famChip = (m) => `<button type="button" class="fam-chip" data-a="famopen" data-n="${esc(m.name)}">${esc(m.name)}</button>`;
  const famRows = [
    fam.spouse ? `<div class="umodal-kv"><span>💍 Cônjuge</span><b>${famChip(fam.spouse)}</b></div>` : '',
    fam.parents.length ? `<div class="umodal-kv"><span>🏠 Pais</span><b>${fam.parents.map(famChip).join(' ')}</b></div>` : '',
    fam.children.length ? `<div class="umodal-kv"><span>🧒 Filhos</span><b>${fam.children.map(famChip).join(' ')}</b></div>` : '',
  ].join('');
  const famNone = !fam.spouse && !fam.parents.length && !fam.children.length;
  const reqLabel = { marry: '💍 pediu você em casamento', adopt: '🏠 quer te adotar', beadopted: '🧒 quer ser adotado por você' };
  const famReqBtns = (from, name, type) => `<div class="fam-req"><span><b>${esc(name)}</b> ${reqLabel[type]}</span><span class="row" style="gap:6px"><button type="button" data-a="famrespond" data-f="${esc(from)}" data-t="${type}" data-y="1">✅ Aceitar</button><button type="button" class="sec" data-a="famrespond" data-f="${esc(from)}" data-t="${type}" data-y="0">✖ Recusar</button></span></div>`;
  const myReqs = p.isSelf ? (S.me?.famReqs || []).map((r) => famReqBtns(r.name, r.name, r.type)).join('') : (fam.got || []).map((t) => famReqBtns(p.name, p.name, t)).join('');
  const famActs = p.isSelf ? [
    fam.spouse ? `<button type="button" class="danger" data-a="famdivorce">💔 Encerrar casamento</button>` : '',
    fam.parents.length ? `<button type="button" class="danger" data-a="famleave">👋 Sair da família</button>` : '',
    ...fam.children.map((c) => `<button type="button" class="sec" data-a="famunadopt" data-k2="${esc(c.name)}" data-n="${esc(c.name)}">💔 Desadotar ${esc(c.name)}</button>`),
  ].join('') : [
    fam.rel === 'spouse' ? `<button type="button" class="danger" data-a="famdivorce">💔 Encerrar casamento</button>` : '',
    fam.rel === 'parent' ? `<button type="button" class="danger" data-a="famleave" data-k2="${esc(p.name)}" data-n="${esc(p.name)}">👋 Sair da família de ${esc(p.name)}</button>` : '',
    fam.rel === 'child' ? `<button type="button" class="sec" data-a="famunadopt" data-k2="${esc(p.name)}" data-n="${esc(p.name)}">💔 Desadotar ${esc(p.name)}</button>` : '',
    fam.can?.marry ? `<button type="button" data-a="famrequest" data-n="${esc(p.name)}" data-kind="marry">💍 Pedir em casamento</button>` : '',
    fam.can?.adopt ? `<button type="button" class="sec" data-a="famrequest" data-n="${esc(p.name)}" data-kind="adopt">🏠 Adotar</button>` : '',
    fam.can?.beadopted ? `<button type="button" class="sec" data-a="famrequest" data-n="${esc(p.name)}" data-kind="beadopted">🧒 Pedir para ser adotado</button>` : '',
    ...(fam.sent || []).map((t) => `<button type="button" class="sec" disabled>⏳ Pedido enviado (${t === 'marry' ? 'casamento' : 'adoção'})</button>`),
  ].join('');
  const familySection = `<div class="umodal-section mi-family">
      <div class="umodal-stitle">👨‍👩‍👧 Família</div>
      ${famNone ? `<div class="muted">${p.isSelf ? 'Você ainda não tem família.' : 'Sem família ainda.'}</div>` : `<div class="umodal-kv-list">${famRows}</div>`}
      ${myReqs}
      ${famActs ? `<div class="row mt" style="flex-wrap:wrap;gap:8px">${famActs}</div>` : ''}
    </div>`;
  const showAll = !!pm.showAll;
  const regDate = new Date(p.createdAt || Date.now()).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' });
  const authName = (p.cargo || 0) === 0 ? 'Novato' : p.cargoName;
  const galleryN = p.photo?.gallery || 0;
  const albumHtml = `<div class="mi-album" id="mi-album">
      <div class="mi-album-head"><span>🖼️ Álbum de fotos</span><small>${galleryN} foto(s)</small></div>
      ${galleryN || p.isSelf ? `<div class="photo-grid mi-album-grid">${Array.from({ length: galleryN }, (_, i) => `<div class="photo-th"><img src="${photoSrc(p.name, i, p.photo.v)}" data-a="photoview" data-n="${esc(p.name)}" data-i="${i}" alt="Foto ${i + 1} de ${esc(p.name)}" loading="lazy"></div>`).join('')}${p.isSelf && galleryN < 4 ? `<button type="button" class="photo-th photo-add mi-album-add" data-a="photopick" data-s="gallery" aria-label="Adicionar foto ao álbum">➕<small>Adicionar foto</small></button>` : ''}</div>` : '<div class="muted">Nenhuma foto no álbum ainda.</div>'}
    </div>`;
  const countersHtml = `<div class="mi-counters">
      <button type="button" class="mi-counter" data-a="profilegoto" data-k="amigos"><b>${p.friendsCount}</b><small>Amigos</small></button>
      <div class="mi-counter"><b>${p.petsCount ?? (p.ownedPetEmojis || []).length}</b><small>Pets</small></div>
      <div class="mi-counter"><b>${p.itemsCount ?? (p.ownedIds || []).length}</b><small>Itens</small></div>
      <button type="button" class="mi-counter" data-a="profilegoto" data-k="visitantes"><b>${p.profileViewsTotal || 0}</b><small>Visitas</small></button>
      <button type="button" class="mi-counter" data-a="profilealbum"><b>${galleryN}</b><small>Fotos</small></button>
    </div>
    <div class="mi-gifts">🎁 ${p.itemsCount ?? (p.ownedIds || []).length} presente(s) e item(ns) na mochila</div>
    <div class="mi-shortcuts">
      ${p.isSelf ? '<button type="button" data-a="profilegoto" data-k="visitantes"><span>👁️</span>Visitantes</button>' : ''}
      <button type="button" data-a="profilegoto" data-k="favoritos"><span>⭐</span>Favoritos</button>
      <button type="button" data-a="profilegoto" data-k="comentarios"><span>💬</span>Comentários</button>
      <button type="button" data-a="profilegoto" data-k="jogos"><span>🎮</span>Jogos</button>
      <button type="button" data-a="profilegoto" data-k="casamentos"><span>💍</span>Casamentos</button>
      <button type="button" data-a="profilegoto" data-k="gostos"><span>❤️</span>Gostos</button>
      <button type="button" data-a="profilegoto" data-k="mais"><span>•••</span>Mais</button>
    </div>`;
  return `<div class="umodal fj mi" role="dialog" aria-modal="true" aria-label="Informações de ${esc(p.name)}">
    <div class="mi-top">
      <div class="mi-logo">UNIVERSO<br><span>CHAT 3D</span></div>
      <div class="mi-tab">👤 ${p.isSelf ? 'Minha info' : 'Info do jogador'}</div>
      <button type="button" class="mi-x" data-a="closeprofile" aria-label="Fechar">✕</button>
    </div>
    <div class="mi-hero">
      <button type="button" class="mi-side" data-a="profilegoto" data-k="amigos"><b>${p.friendsCount}</b><small>amigos</small></button>
      <div class="mi-avatar mi-avatar-round">
        <div id="umodal3d" class="umodal-3d"><div class="umodal-3d-hint">Gire o avatar 3D</div></div>
        ${p.photo?.avatar ? `<img class="mi-photo-main" src="${photoSrc(p.name, 'avatar', p.photo.v)}" data-a="photoview" data-n="${esc(p.name)}" data-i="avatar" alt="Foto de ${esc(p.name)}">` : ''}
        ${p.isSelf ? '<button type="button" class="mi-cam" data-a="photopick" data-s="avatar" aria-label="Colocar ou trocar foto de perfil">📷</button>' : ''}
      </div>
      <button type="button" class="mi-side" data-a="profilealbum"><b>${galleryN}</b><small>foto(s)</small></button>
    </div>
    <div class="mi-id mi-id-center">
      <div class="mi-name"><span style="${nameStyleAttr(p.nameColor, p.cargo)}">${p.vip ? '👑' : ''}${esc(p.name)}</span>${p.verifyStatus === 'real' ? '<span class="mi-ver" title="Pessoa Real">✔</span>' : ''}</div>
      <div class="mi-seal">⭐ <span style="${authGradStyle(p.cargo || 0)}">${esc(authName)}</span>${p.stars ? ` · ${p.stars}⭐` : ''} <span>👥 ${p.friendsCount}</span></div>
      <div class="mi-sub">${p.bio ? esc(p.bio) : 'Nome não informado'}</div>
      <div class="mi-sub">📍 Cidade não informada</div>
      <div class="mi-rel"><span>${p.guild ? `🛡️ [${esc(p.guild.tag)}] ${esc(p.guild.name)}` : 'Sem guilda'}</span><span>${fam.spouse ? `💍 ${esc(fam.spouse.name)}` : (p.g === 'f' ? 'Solteira' : 'Solteiro')}</span></div>
      <div class="mi-sub">${statusLine}</div>
      ${p.prison ? `<div class="umodal-warn">🔒 Preso por ${esc(p.prison.by || 'Moderação')}: ${esc(p.prison.reason)}</div>` : ''}
    </div>
    ${verText && p.verifyStatus !== 'real' ? `<div class="mi-verrow">${verText}</div>` : ''}
    ${p.isSelf ? `<div class="mi-btns mi-btns-stack">
      <button type="button" class="mi-edit" data-a="profileedit">✏️ Editar</button>
      <button type="button" class="mi-protect" data-a="profileprotect">🛡️ Proteger a conta${p.emailProtected ? ' ✅' : '<em class="mi-bang">!</em>'}</button>
    </div>` : ''}
    ${albumHtml}
    <div class="mi-auth">
      <div class="mi-auth-title">⭐ <span style="${authGradStyle(p.cargo || 0)}">${esc(authName)}</span> <span>›</span></div>
      <div class="mi-auth-pills"><span>🏆 ${(p.ownedIds || []).length} item(ns) na mochila</span><span>⭐ ${p.stars} estrela(s) de autoridade</span></div>
      ${authSeloHtml(p, authName)}
    </div>
    <div class="mi-bio-line">${p.bio ? esc(p.bio) : 'Conte sobre você aqui'}</div>
    <div class="mi-lines">
      <div>⚧ Sexo: <b>${p.g === 'f' ? 'Feminino' : 'Masculino'}</b></div>
      <div>📅 Data de registro: <b>${regDate}</b><button type="button" class="mi-showall" data-a="profiletoggleall">${showAll ? 'Mostrar menos ▴' : 'Mostrar tudo ▾'}</button></div>
    </div>
    ${showAll ? `
    ${p.isSelf ? `<div class="umodal-bio-edit"><textarea id="pbio" maxlength="160" rows="2" placeholder="Escreva sua biografia (até 160 letras)">${esc(p.bio || '')}</textarea><div class="row" style="gap:8px;margin-top:6px"><button type="button" data-a="profilebiosave">💾 Salvar bio</button><button type="button" class="sec" data-a="profilebioclear">🧹 Limpar</button></div></div>` : `<div class="umodal-bio ${p.bio ? '' : 'empty'}">${p.bio ? `⭐ ${esc(p.bio)}` : 'Este jogador ainda não adicionou uma biografia pessoal.'}</div>`}
    <div class="umodal-stats">
      <div class="umodal-stat"><span>Estrelas</span><b>⭐ ${p.stars}</b></div>
      <div class="umodal-stat"><span>Cosmos</span><b>🪙 ${p.coins}</b></div>
      <div class="umodal-stat"><span>Amigos</span><b>🤝 ${p.friendsCount}</b></div>
      <div class="umodal-stat"><span>Desde</span><b>${formatRelDate(p.createdAt)}</b></div>
      <div class="umodal-stat"><span>Visitas</span><b>👀 ${p.profileViewsTotal || 0}</b></div>
    </div>
    ${p.colecInfoOn ? `<div class="umodal-section"><div class="umodal-stitle">🖼️ Coleção em destaque</div>${colecCardHtml(p, true)}</div>` : ''}
    ${favoritePagesHtml(p)}
    <div class="umodal-section">
      <div class="umodal-stitle">👥 Visual e Guilda</div>
      <div class="umodal-kv-list">
        <div class="umodal-kv"><span>Personagem</span><b>${esc(charName)}</b></div>
        <div class="umodal-kv"><span>Traje</span><b>${esc(trajeName)}</b></div>
        <div class="umodal-kv"><span>Roupa</span><b>${esc(outfitName)}</b></div>
        <div class="umodal-kv"><span>Acessório / Pet</span><b>${esc(accName)}${p.pet ? ` · ${esc(p.pet)}` : ''}</b></div>
        <div class="umodal-kv"><span>Skin de Aura</span><b>${esc(auraName)}</b></div>
        <div class="umodal-kv"><span>Guilda</span><b>${p.guild ? '🛡️ ' : ''}${esc(guildLine)}${p.guild ? ' ›' : ''}</b></div>
      </div>
    </div>
    ${familySection}
    <div class="umodal-section">
      <div class="umodal-stitle">Recordes nos Minigames</div>
      <div class="umodal-records">
        <div class="umodal-rec"><span>🎳 Boliche</span><b>${p.best?.bowling || 0}</b></div>
        <div class="umodal-rec"><span>💥 Canhão</span><b>${p.best?.cannon || 0}</b></div>
        <div class="umodal-rec"><span>🧟 Zumbi</span><b>${p.best?.zumbi || 0}</b></div>
        <div class="umodal-rec"><span>🎣 Pesca</span><b>${p.best?.fishing || 0}</b></div>
        <div class="umodal-rec"><span>🐭 Acertar o Rato</span><b>${Math.max(p.best?.rato?.baixo || 0, p.best?.rato?.medio || 0, p.best?.rato?.alto || 0)}</b></div>
      </div>
    </div>
    ` : ''}
    ${countersHtml}
    ${allItemsCatalogHtml(p)}
    ${pm.showGift && !p.isSelf && S.me ? `<div class="umodal-section" id="giftbox-profile">${giftHtml(S.me, p.name)}</div>` : ''}
    ${pm.showReport && !p.isSelf ? `<div class="umodal-section">
      <div class="row">
        <input type="text" id="uprepreason" maxlength="180" placeholder="Motivo da denúncia…" autocomplete="off" style="flex:1">
        <button type="button" data-a="profilesendreport">Enviar</button>
      </div>
    </div>` : ''}
    <div class="umodal-actions">
      ${p.isSelf ? `<button type="button" data-a="profileedit">🎨 Cor do nome</button>` : `
        ${p.online && p.room ? `<button type="button" data-a="profilego" data-r="${esc(p.room)}">🚀 Ir até ${esc(p.room)}</button>` : ''}
        ${friendBtn}
        ${p.canInviteGuild ? `<button type="button" class="sec" data-a="profileguildinv" data-n="${esc(p.name)}">🛡️ Convidar Guilda</button>` : ''}
        <button type="button" data-a="profiletogglegift">🎁 Enviar presente</button>
        <button type="button" class="sec" data-a="profilemail" data-n="${esc(p.name)}">✉️ Correio</button>
        <button type="button" class="sec" data-a="profiletogglereport">🚨 Denunciar</button>
      `}
      ${canModAct && (p.photo?.avatar || p.photo?.gallery) ? `<button type="button" class="danger" data-a="profilephotosdel" data-n="${esc(p.name)}">🗑️ Remover fotos</button>` : ''}
      ${canModAct ? (p.prison ? `<button type="button" class="sec" data-a="profilemod" data-k="soltar">🔓 Soltar</button>` : `<button type="button" class="danger" data-a="profilemod" data-k="prender">🔒 Prender</button><button type="button" class="sec" data-a="profilemod" data-k="expulsar">🚪 Expulsar</button>`) : ''}
      ${canLiberar ? `<button type="button" class="danger" data-a="profilemod" data-k="libertar">🔓 Libertar (autoridade maior)</button>` : ''}
      ${canNovatoKick ? `<button type="button" class="danger" data-a="profilemod" data-k="novatokick">🔌 Expulsar Novato</button>` : ''}
    </div>
  </div>`;
}
function renderProfileModal() {
  const ov = $('#umodal');
  if (!ov) return;
  if (!S.profileModal) {
    disposeModal3D();
    ov.hidden = true;
    ov.innerHTML = '';
    return;
  }
  disposeModal3D();
  ov.hidden = false;
  ov.innerHTML = profileModalHtml();
  if (S.profileModal.profile) syncModal3D();
}
async function openUserProfile(name) {
  const cleanName = String(name || '').trim();
  if (!cleanName || !S.key) return;
  S.profileModal = { loading: true, name: cleanName, profile: null, error: null, showReport: false };
  renderProfileModal();
  const r = await api({ type: 'userinfo', name: cleanName });
  if (!S.profileModal || S.profileModal.name !== cleanName) return;
  if (r.error || !r.profile) {
    S.profileModal = { loading: false, name: cleanName, profile: null, error: r.error || 'Jogador não encontrado.', showReport: false };
  } else {
    S.profileModal = { loading: false, name: cleanName, profile: r.profile, error: null, showReport: false };
  }
  renderProfileModal();
}
async function readVerifyImageFile(file) {
  if (!file || !String(file.type || '').startsWith('image/')) return toast('Selecione um arquivo de imagem válido.');
  try {
    const url = URL.createObjectURL(file);
    const img = await new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = rej;
      im.src = url;
    });
    const maxDim = 640;
    const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    cv.getContext('2d').drawImage(img, 0, 0, w, h);
    URL.revokeObjectURL(url);
    let dataUrl = cv.toDataURL('image/jpeg', 0.78);
    if (dataUrl.length > 260000) dataUrl = cv.toDataURL('image/jpeg', 0.52);
    const data = dataUrl.split(',')[1] || '';
    if (!data || data.length > 285000) return toast('Imagem grande demais. Tente outra foto.');
    S.verifyDraft = { mime: 'image/jpeg', data, previewUrl: dataUrl };
    const mv = $('#menuverify');
    if (mv && S.me) mv.innerHTML = menuVerifyHtml(S.me);
  } catch {
    toast('Não foi possível ler essa imagem.');
  }
}
document.addEventListener('change', (e) => {
  if (e.target.id === 'codefile') {
    const c = S.code, name = e.target.value;
    if (c.draft !== c.orig && !confirm('Há alterações não salvas. Trocar de arquivo e descartá-las?')) { refreshCode(); return; }
    codeLoadFile(name);
    return;
  }
  if (e.target.id === 'vphotofile' || e.target.id === 'vphotocam') {
    const f = e.target.files?.[0];
    if (f) readVerifyImageFile(f);
    e.target.value = '';
  }
});
function updateMentionSug(input) {
  const box = $('#mentionsug'); if (!box) return;
  const m = /(^|\s)@([^\s@]*)$/.exec(input.value);
  const names = m ? [...new Set((S.members || []).map((x) => x.name).filter((n) => n && n !== S.me?.name))]
    .filter((n) => n.toLowerCase().startsWith(m[2].toLowerCase())).slice(0, 6) : [];
  box.innerHTML = names.map((n) => `<button type="button" class="sec" data-a="mention" data-n="${esc(n)}">@${esc(n)}</button>`).join('');
  box.hidden = !names.length;
}
document.addEventListener('input', (e) => { if (e.target.id === 'msg') updateMentionSug(e.target); if (e.target.id === 'giftname') S.giftName = e.target.value; });
document.addEventListener('click', (e) => {
  if (e.target.id === 'rmenu') { spatialAudio.playUi('close'); closeRoomMenu(); return; }
  if (e.target.id === 'umodal') { spatialAudio.playUi('close'); closeUserProfile(); return; }
  if (e.target.id === 'patchmodal') { closePatch(); return; }
  if (e.target.id === 'planetinfo') { closePlanetInfo(); return; }
  if (e.target.id === 'decorpanel') { closeDecorPanel(); return; }
  const b = e.target.closest('[data-a]');
  if (b) {
    const act = b.dataset.a;
    if (act === 'tab') {
      const tabs = ['planets', 'mail', 'menu', 'events', 'room', 'social', 'loja', 'feedback', 'ownercode'];
      spatialAudio.playUi('nav', Math.max(0, tabs.indexOf(b.dataset.t)));
    } else if (act === 'join' || act === 'friendjoin' || act === 'profilego') {
      spatialAudio.playUi('planet');
    } else if (act === 'closeprofile' || act === 'rmclose' || act === 'modx' || act === 'cancelpass' || act === 'closeroomtopic' || act === 'dismissapk') {
      spatialAudio.playUi('close');
    } else if (act !== 'toggleaudio') {
      spatialAudio.playUi('click');
    }
    Promise.resolve().then(() => A[act]?.(b.dataset)).catch((err) => { console.error(act, err); toast('Algo deu errado. Tente de novo.'); });
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && $('#rmenu') && !$('#rmenu').hidden) { closeRoomMenu(); return; }
  if (e.key === 'Escape' && S.profileModal) { closeUserProfile(); return; }
  if (e.key === 'Tab' && e.target.id === 'codetext' && !e.target.readOnly) {
    e.preventDefault();
    e.target.setRangeText('  ', e.target.selectionStart, e.target.selectionEnd, 'end');
    e.target.dispatchEvent(new Event('input', { bubbles: true }));
    return;
  }
  if (e.key !== 'Enter') return;
  if (e.target.id === 'rname') return A.resetrequest();
  if (e.target.id === 'rcode') return A.resetverify();
  if (e.target.id === 'rpass' || e.target.id === 'rpass2') return A.resetset();
  if (e.target.id === 'emailinput') return A.emailsend();
  if (e.target.id === 'emailcode') return A.emailconfirm();
  if (e.target.id === 'acccodeinput') return A.emailcodeconfirm();
  if (e.target.id === 'codepass') return A.codeunlock();
  if (e.target.id === 'codeline') return A.codegoto({});
  if (e.target.id === 'msg') A.send();
  else if (e.target.id === 'fbtitle') $('#fbtext')?.focus();
  else if (e.target.id?.startsWith('fbreply-')) A.fbreview({ id: e.target.id.slice(8) });
  else if (e.target.id === 'uprepreason') A.profilesendreport();
  else if (e.target.id === 'redeemcode') A.redeem();
  else if (e.target.id === 'aimusicprompt') A.genaimusic();
  else if (e.target.id === 'ppass') A.joinpass();
  else if (e.target.id === 'usearch') A.usersearch();
  else if (e.target.id === 'nttitle') $('#ntbody')?.focus();
  else if (e.target.id?.startsWith('treply-')) A.topicreply({ id: e.target.id.slice(7) });
  else if (e.target.id === 'faddname') A.friendadd();
  else if (e.target.id === 'repwhy') A.sendreport();
  else if (e.target.id === 'repreason') A.sendreportpick();
  else if (e.target.id === 'gmsg') A.guildsend();
  else if (e.target.id === 'ginvname') A.guildinvite();
  else if (e.target.id === 'gsearch') A.guildsearch();
  else if (e.target.id === 'nm' || e.target.id === 'npw') A.create();
  else if (e.target.id === 'lname' || e.target.id === 'lpw' || e.target.id === 'lcode') A.login();
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'codetext') {
    const c = S.code;
    if (!c.readonly) c.draft = e.target.value;
    const st = $('#codestat');
    if (st) st.textContent = `${c.file} · ${codeLines(c.draft)} linhas${c.modified ? ' · ● versão editada' : ' · original'}${c.draft !== c.orig ? ' · ✏️ não salvo' : ''}`;
    return;
  }
  if (e.target.id === 'msg') setMyTyping(!!e.target.value.trim());
  else if (e.target.id === 'aimusicprompt') S.aiMusicPrompt = e.target.value;
  else if (e.target.id === 'fbtext') {
    const fl = $('#fblen');
    if (fl) fl.textContent = `${e.target.value.length}/360`;
  } else if (e.target.id === 'biopick') {
    const bl = $('#biolen');
    if (bl) bl.textContent = `${e.target.value.length}/160`;
  } else if (e.target.id === 'trashsearch') {
    renderTrashList();
  } else if (e.target.id === 'usearch') {
    clearTimeout(userSearchTimer);
    const val = e.target.value.trim();
    const clr = $('#usearchclr');
    if (clr) clr.hidden = !val;
    if (!val) {
      S.userSearch = '';
      S.userResults = null;
      S.userSearchBusy = false;
      const w = $('#usearchlist');
      if (w) w.innerHTML = '';
      return;
    }
    userSearchTimer = setTimeout(() => runUserSearch(val), 220);
  }
});
document.addEventListener('focusout', (e) => { if (e.target.id === 'msg') setMyTyping(false); });

// ---------- aviso de nova versão: usa o banner que já existe (#updbanner) ----------
const pageBuild = () => { const v = document.querySelector('meta[name="app-build"]')?.content || ''; return v === '__BUILD__' ? '' : v; };
async function checarVersao() {
  const mine = pageBuild();
  if (!mine || S.apkUpdate) return;
  try {
    const info = await (await fetch('/versao.json', { cache: 'no-store' })).json();
    if (info.build && info.build !== mine) {
      S.apkUpdate = { ver: info.build.slice(0, 6), note: 'toque em Atualizar para carregar a versão nova', ts: Date.now() };
      renderApkBanner();
    }
  } catch {}
}
setInterval(checarVersao, 5 * 60 * 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) checarVersao(); });

// Baú da hora: atualiza a caixa do baú sozinha (a contagem não fica travada
// com o Menu aberto; quando a hora vence, o botão de abrir aparece na hora).
function refreshChestBox() {
  const cb = $('#chestbox');
  if (cb && S.me) cb.innerHTML = chestBoxHtml(S.me);
  const vb = document.getElementById('vipchestbox-colec');
  if (vb && S.me) vb.outerHTML = vipChestHtml(S.me, 'colec');
}
setInterval(refreshChestBox, 30000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshChestBox(); });

// ---------- tela de conselhos e dicas (abertura) ----------
const TIPS = [
  'Você pode ganhar até cinco prêmios com uma bola no jogo "Boliche".',
  'Abra seus baús no Menu. Eles podem trazer estrelas de autoridade, Cosmos, roupas, pets, auras e peças de coleção.',
  'Complete a coleção Relíquias do Crepúsculo e troque no Menu por 💎 Rubi ou pelo item lendário 🌇 Aura Lendária do Crepúsculo — dá para repetir!',
  'Peças repetidas podem ser trocadas com outros jogadores em Menu → Trocas de peças.',
  'Os baús Raro, Místico e Lendário são mais difíceis de encontrar. Fique de olho nos baús comuns.',
  'Jogue os minijogos para ganhar UniGemas e chaves de baú.',
  'No Correio você recebe avisos, prêmios e ofertas de troca. Não deixe as ofertas expirarem sem responder.',
  'Na Loja, você compra roupas, acessórios e auras com Cosmos.',
  'Estrelas de autoridade fazem a sua autoridade subir de cargo.',
];
function showTipScreen() {
  const tip = TIPS[Math.floor(Math.random() * TIPS.length)];
  const ov = document.createElement('div');
  ov.id = 'tipscreen';
  ov.innerHTML = `<div class="tip-card"><div class="tip-logo">🚀</div><h2>Conselhos e dicas</h2><p>${esc(tip)}</p><small>Toque para continuar</small></div>`;
  ov.addEventListener('click', () => ov.remove());
  document.body.appendChild(ov);
  return ov;
}

const tipOv = showTipScreen(); const tipAt = Date.now();
load3DAll().catch(() => {}).then(() => {
  setTimeout(() => tipOv.remove(), Math.max(0, 2500 - (Date.now() - tipAt)));
  render();
  if (S.key) connect();
  checarVersao();
});
