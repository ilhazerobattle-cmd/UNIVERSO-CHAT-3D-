// Backup das contas no GitHub (alternativa ao Firebase, sem chave do Google).
// Guarda o banco inteiro, comprimido, num arquivo de um repositório PRIVADO seu.
// Variáveis: GITHUB_TOKEN, GITHUB_REPO ("usuario/repositorio"), GITHUB_BRANCH (opcional), GITHUB_DATA_PATH (opcional).
import zlib from 'node:zlib';
import crypto from 'node:crypto';

export function createGithubStore(opts = {}) {
  const token = String(opts.token || '').trim();
  const repo = String(opts.repo || '').trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/i, '').replace(/\/+$/, '');
  let branch = String(opts.branch || '').trim(); // vazio = usa o branch padrão do repositório
  const filePath = String(opts.path || '').trim() || 'universo-dados.json.gz';
  const api = String(opts.apiBase || 'https://api.github.com').replace(/\/+$/, '');
  const log = opts.log || console;
  const minGap = opts.minGapMs ?? 90000;      // intervalo entre backups comuns
  const urgentGap = opts.urgentGapMs ?? 15000; // intervalo entre backups urgentes (conta criada, senha etc.)
  const enabled = !!token && /^[\w.-]+\/[\w.-]+$/.test(repo);

  const url = `${api}/repos/${repo}/contents/${filePath.split('/').map(encodeURIComponent).join('/')}`;
  const baseHeaders = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'universo-chat-backup',
  };
  const st = { sha: null, hash: '', ready: false, empty: false, checked: false, lastOk: 0, lastError: '' }; // ready: só vira true depois de ler o backup com sucesso
  const call = (u, init = {}) => fetch(u, { ...init, signal: AbortSignal.timeout(25000) });

  // Confere token, repositório e permissão de escrita, com mensagens claras. Descobre o branch padrão.
  async function check() {
    const r = await call(`${api}/repos/${repo}`, { headers: baseHeaders });
    if (r.status === 401) throw new Error('GitHub recusou o token (401): token inválido, expirado ou copiado com espaço. Gere um novo token.');
    if (r.status === 403) throw new Error(`GitHub bloqueou o acesso (403): ${(await r.text().catch(() => '')).slice(0, 160)}`);
    if (r.status === 404) throw new Error(`Repositório "${repo}" não encontrado para este token (404): confira o nome em GITHUB_REPO e se o token tem acesso a ele (Repository access) com Contents: Read and write.`);
    if (!r.ok) throw new Error(`GitHub respondeu ${r.status} ao conferir o repositório`);
    const info = await r.json().catch(() => ({}));
    if (info?.permissions && info.permissions.push === false) throw new Error('O token só tem leitura neste repositório: marque Contents → Read and write.');
    if (!branch) branch = info?.default_branch || 'main';
    st.checked = true;
    return info;
  }

  async function meta() {
    if (!st.checked) await check();
    const r = await call(`${url}?ref=${encodeURIComponent(branch)}`, { headers: baseHeaders });
    if (r.status === 404) {
      const txt = await r.text().catch(() => '');
      st.empty = /empty/i.test(txt); // repositório sem nenhum commit: o primeiro envio cria o branch
      return null;
    }
    if (!r.ok) throw new Error(`GitHub respondeu ${r.status} ao ler o backup (${await r.text().catch(() => '')})`.slice(0, 300));
    st.empty = false;
    return r.json();
  }

  // Lê o backup. Devolve o objeto do banco, ou null se ainda não existe.
  async function restore() {
    if (!enabled) return null;
    const m = await meta();
    if (!m) { st.ready = true; return null; }
    st.sha = m.sha;
    let buf;
    if (m.content && m.encoding === 'base64') buf = Buffer.from(String(m.content).replace(/\s/g, ''), 'base64');
    else {
      const r = await call(`${url}?ref=${encodeURIComponent(branch)}`, { headers: { ...baseHeaders, Accept: 'application/vnd.github.raw+json' } });
      if (!r.ok) throw new Error(`GitHub respondeu ${r.status} ao baixar o backup`);
      buf = Buffer.from(await r.arrayBuffer());
    }
    const json = zlib.gunzipSync(buf).toString('utf8');
    st.hash = crypto.createHash('sha1').update(json).digest('hex');
    st.ready = true;
    return JSON.parse(json);
  }

  // Envia o banco. Devolve true se enviou, false se nada mudou desde o último envio.
  async function push(data) {
    if (!enabled) return false;
    // Trava de segurança: se a leitura inicial falhou, não envia nada, para não apagar o backup do GitHub.
    if (!st.ready) throw new Error('backup pausado: não foi possível ler o GitHub na inicialização (contas NÃO foram enviadas para não sobrescrever o backup)');
    const json = JSON.stringify(data);
    const hash = crypto.createHash('sha1').update(json).digest('hex');
    if (hash === st.hash) return false;
    const content = zlib.gzipSync(json).toString('base64');
    const put = (sha) => call(url, {
      method: 'PUT',
      headers: { ...baseHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: `backup ${new Date().toISOString()}`, content, ...(st.empty ? {} : { branch }), ...(sha ? { sha } : {}) }),
    });
    let r = await put(st.sha);
    if (r.status === 409 || r.status === 422) { // sha antigo: pega o atual e tenta de novo
      const m = await meta();
      r = await put(m ? m.sha : undefined);
    }
    if (!r.ok) throw new Error(`GitHub respondeu ${r.status} ao salvar (${await r.text().catch(() => '')})`.slice(0, 300));
    const out = await r.json().catch(() => ({}));
    st.sha = out?.content?.sha || st.sha;
    st.hash = hash;
    st.empty = false;
    st.lastOk = Date.now();
    st.lastError = '';
    return true;
  }

  // ---- agendamento: junta vários salvamentos em um só ----
  let getData = null, timer = null, dueAt = 0, busy = null, dirty = false, last = 0;
  const attach = (fn) => { getData = fn; };
  function schedule(urgent = false) {
    if (!enabled || !getData) return;
    dirty = true;
    const at = Math.max(Date.now(), last + (urgent ? urgentGap : minGap));
    if (timer && dueAt <= at) return;
    clearTimeout(timer);
    dueAt = at;
    timer = setTimeout(run, at - Date.now());
  }
  async function run() {
    timer = null;
    if (busy) return;
    dirty = false;
    busy = (async () => {
      try {
        if (await push(getData())) log.log('[GitHub] backup salvo.');
      } catch (e) {
        dirty = true;
        st.lastError = e.message;
        log.error('[GitHub] backup falhou:', e.message);
      } finally {
        last = Date.now();
        busy = null;
      }
    })();
    await busy;
    if (dirty) schedule();
  }
  // Usado ao desligar o servidor: salva já, sem esperar o intervalo.
  async function flush() {
    if (!enabled || !getData) return;
    clearTimeout(timer); timer = null;
    if (busy) await busy;
    try { if (await push(getData())) log.log('[GitHub] backup final salvo.'); }
    catch (e) { log.error('[GitHub] backup final falhou:', e.message); }
  }
  const stop = () => { clearTimeout(timer); timer = null; };

  const status = () => ({ enabled, repo, branch, filePath, ready: st.ready, lastOk: st.lastOk, lastError: st.lastError });
  return { enabled, repo, get branch() { return branch; }, filePath, restore, push, attach, schedule, flush, stop, status };
}
