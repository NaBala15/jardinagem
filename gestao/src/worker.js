// ==========================================================================
// Worker da gestão da jardinagem — gestao.jeffcompany.com.br
//
// Serve a tela (pasta gestao/) e a API que fala com o banco D1.
//
// O login NÃO está aqui: quem barra estranho é o Cloudflare Access, no
// domínio. Por isso o wrangler.jsonc desliga workers.dev e preview_urls —
// o Access não vale nesses endereços, e foi por um deles que o painel ficou
// quatro dias aberto sem login em setembro de 2026.
// ==========================================================================

const ESQUEMA = `
CREATE TABLE IF NOT EXISTS clientes (
  id    TEXT PRIMARY KEY,
  dados TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS visitas (
  id         TEXT PRIMARY KEY,
  data       TEXT NOT NULL,
  cliente_id TEXT,
  dados      TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS visitas_data ON visitas (data);
CREATE TABLE IF NOT EXISTS gastos (
  id    TEXT PRIMARY KEY,
  data  TEXT NOT NULL,
  dados TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS gastos_data ON gastos (data);
CREATE TABLE IF NOT EXISTS config (
  chave TEXT PRIMARY KEY,
  valor TEXT NOT NULL
);
`;

let pronto = false;
async function garantirEsquema(db) {
  if (pronto) return;
  for (const sql of ESQUEMA.split(';')) {
    const s = sql.trim();
    if (s) await db.prepare(s).run();
  }
  pronto = true;
}

const json = (obj, status = 200) => new Response(JSON.stringify(obj), {
  status,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
});

const erro = (msg, status = 400) => json({ erro: msg }, status);

const ID = /^[a-z]-[a-z0-9]{1,20}$/i;
const DATA = /^\d{4}-\d{2}-\d{2}$/;

export default {
  async fetch(req, env) {
    const url = new URL(req.url);

    if (!url.pathname.startsWith('/api/')) {
      return env.ASSETS.fetch(req);
    }

    if (!env.DB) return erro('O banco não está ligado neste Worker.', 500);

    try {
      await garantirEsquema(env.DB);
      return await api(req, env, url);
    } catch (e) {
      return erro('Erro no servidor: ' + (e && e.message ? e.message : String(e)), 500);
    }
  },
};

async function api(req, env, url) {
  const db = env.DB;
  const rota = url.pathname.replace(/^\/api\/?/, '');
  const [recurso, id] = rota.split('/');

  // ---- leitura: tudo de uma vez ----------------------------------------
  // A carteira é pequena (umas 250 visitas por ano). Uma viagem só é mais
  // barata do que seis, e deixa a tela calcular à vontade sem voltar aqui.
  if (req.method === 'GET' && recurso === 'tudo') {
    const [cli, vis, gas, cfg] = await Promise.all([
      db.prepare('SELECT dados FROM clientes').all(),
      db.prepare('SELECT dados FROM visitas ORDER BY data DESC').all(),
      db.prepare('SELECT dados FROM gastos  ORDER BY data DESC').all(),
      db.prepare('SELECT chave, valor FROM config').all(),
    ]);
    const config = {};
    for (const r of cfg.results || []) {
      try { config[r.chave] = JSON.parse(r.valor); } catch { config[r.chave] = r.valor; }
    }
    return json({
      clientes: (cli.results || []).map(r => JSON.parse(r.dados)),
      visitas:  (vis.results || []).map(r => JSON.parse(r.dados)),
      gastos:   (gas.results || []).map(r => JSON.parse(r.dados)),
      config,
    });
  }

  // ---- gravação ---------------------------------------------------------
  if (req.method === 'PUT') {
    const corpo = await req.json().catch(() => null);
    if (!corpo || typeof corpo !== 'object') return erro('Corpo inválido.');

    if (recurso === 'config') {
      const stmts = Object.entries(corpo).map(([k, v]) =>
        db.prepare('INSERT INTO config (chave, valor) VALUES (?1, ?2) ' +
                   'ON CONFLICT(chave) DO UPDATE SET valor = ?2')
          .bind(String(k).slice(0, 60), JSON.stringify(v)));
      if (stmts.length) await db.batch(stmts);
      return json({ ok: true });
    }

    if (!ID.test(corpo.id || '')) return erro('Id inválido.');

    if (recurso === 'cliente') {
      if (!String(corpo.nome || '').trim()) return erro('O cliente precisa de nome.');
      await db.prepare('INSERT INTO clientes (id, dados) VALUES (?1, ?2) ' +
                       'ON CONFLICT(id) DO UPDATE SET dados = ?2')
        .bind(corpo.id, JSON.stringify(corpo)).run();
      return json({ ok: true });
    }

    if (recurso === 'visita') {
      if (!DATA.test(corpo.data || '')) return erro('A visita precisa de data.');
      await db.prepare('INSERT INTO visitas (id, data, cliente_id, dados) VALUES (?1, ?2, ?3, ?4) ' +
                       'ON CONFLICT(id) DO UPDATE SET data = ?2, cliente_id = ?3, dados = ?4')
        .bind(corpo.id, corpo.data, corpo.cliente_id || null, JSON.stringify(corpo)).run();
      return json({ ok: true });
    }

    if (recurso === 'gasto') {
      if (!DATA.test(corpo.data || '')) return erro('O gasto precisa de data.');
      await db.prepare('INSERT INTO gastos (id, data, dados) VALUES (?1, ?2, ?3) ' +
                       'ON CONFLICT(id) DO UPDATE SET data = ?2, dados = ?3')
        .bind(corpo.id, corpo.data, JSON.stringify(corpo)).run();
      return json({ ok: true });
    }
  }

  // ---- apagar -----------------------------------------------------------
  if (req.method === 'DELETE') {
    const tabelas = { cliente: 'clientes', visita: 'visitas', gasto: 'gastos' };
    const tabela = tabelas[recurso];
    if (!tabela) return erro('Não sei apagar isso.', 404);
    if (!ID.test(id || '')) return erro('Id inválido.');
    await db.prepare(`DELETE FROM ${tabela} WHERE id = ?1`).bind(id).run();
    return new Response(null, { status: 204 });
  }

  return erro('Rota não encontrada.', 404);
}
