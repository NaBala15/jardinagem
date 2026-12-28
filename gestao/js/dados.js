// ==========================================================================
// ONDE OS DADOS MORAM — Gestão da Jardinagem
//
// Mesma lição do painel de clientes, de setembro de 2026: o app decide o modo
// UMA vez, quando abre, e nunca troca no meio do uso.
//
//   no ar      aberto em gestao.jeffcompany.com.br → banco D1
//   local      arquivo aberto com dois cliques     → localStorage do navegador
//   erro       a API existe mas respondeu errado   → não lê nem grava
//
// Ele NUNCA cai calado do banco para o local. Um app que fizesse isso deixaria
// você anotando o dia de trabalho num lugar que ninguém mais vai ler.
//
// Gravação no campo: cada visita vira UMA gravação só, no "Terminei". O
// "Cheguei" fica no navegador, porque é só um horário — se o sinal cair no
// fundo do quintal, nada se perde e nada foi gravado pela metade.
// ==========================================================================

const CHAVE = 'jardinagem-gestao';
const CHAVE_ABERTAS = 'jardinagem-gestao-abertas';

export const estado = {
  modo: 'local',          // 'ar' | 'local' | 'erro'
  erro: '',
  clientes: [],
  visitas: [],
  gastos: [],
  config: {},
};


// --------------------------------------------------------------------------
// Abrir
// --------------------------------------------------------------------------
export async function abrir() {
  const naWeb = location.protocol === 'http:' || location.protocol === 'https:';
  const emCasa = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);

  if (!naWeb) {
    estado.modo = 'local';
    carregarLocal();
    return estado;
  }

  // Em localhost o app está sendo testado. Se a API responder (wrangler dev),
  // ele usa; se não responder, cai para o modo local e DIZ isso na faixa.
  // No endereço de verdade essa gentileza não existe: lá, API quebrada é
  // modo de erro, nunca um modo local silencioso.
  if (emCasa) {
    try {
      const r = await fetch('/api/tudo');
      if (!r.ok) throw new Error('sem api');
      const d = await r.json();
      estado.modo = 'ar';
      estado.clientes = d.clientes || []; estado.visitas = d.visitas || [];
      estado.gastos = d.gastos || [];     estado.config = d.config || {};
    } catch {
      estado.modo = 'local';
      carregarLocal();
    }
    return estado;
  }

  estado.modo = 'ar';
  try {
    const r = await fetch('/api/tudo', { headers: { 'accept': 'application/json' } });
    if (!r.ok) throw new Error('A API respondeu ' + r.status);
    const d = await r.json();
    estado.clientes = d.clientes || [];
    estado.visitas  = d.visitas  || [];
    estado.gastos   = d.gastos   || [];
    estado.config   = d.config   || {};
  } catch (e) {
    estado.modo = 'erro';
    estado.erro = e.message || String(e);
  }
  return estado;
}

function carregarLocal() {
  try {
    const d = JSON.parse(localStorage.getItem(CHAVE) || '{}');
    estado.clientes = d.clientes || [];
    estado.visitas  = d.visitas  || [];
    estado.gastos   = d.gastos   || [];
    estado.config   = d.config   || {};
  } catch {
    estado.clientes = []; estado.visitas = []; estado.gastos = []; estado.config = {};
  }
}

function salvarLocal() {
  localStorage.setItem(CHAVE, JSON.stringify({
    clientes: estado.clientes, visitas: estado.visitas,
    gastos: estado.gastos, config: estado.config,
  }));
}


// --------------------------------------------------------------------------
// Gravar e apagar
//
// Tudo passa por aqui. No modo "ar", se a gravação falhar, ele AVISA e
// devolve erro — a tela não finge que deu certo.
// --------------------------------------------------------------------------
async function enviar(metodo, caminho, corpo) {
  if (estado.modo === 'erro') throw new Error('O app está em modo de erro: não grava.');

  if (estado.modo === 'local') { salvarLocal(); return corpo; }

  const r = await fetch('/api' + caminho, {
    method: metodo,
    headers: { 'content-type': 'application/json' },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  if (!r.ok) {
    let msg = 'A gravação falhou (' + r.status + ')';
    try { const e = await r.json(); if (e.erro) msg = e.erro; } catch {}
    throw new Error(msg);
  }
  return r.status === 204 ? null : await r.json().catch(() => null);
}

export function novoId(prefixo) {
  return prefixo + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function guardar(lista, item) {
  const i = lista.findIndex(x => x.id === item.id);
  if (i >= 0) lista[i] = item; else lista.unshift(item);
}

export async function salvarCliente(c) {
  if (!c.id) c.id = novoId('c');
  guardar(estado.clientes, c);
  await enviar('PUT', '/cliente', c);
  return c;
}

export async function salvarVisita(v) {
  if (!v.id) v.id = novoId('v');
  guardar(estado.visitas, v);
  await enviar('PUT', '/visita', v);
  return v;
}

export async function salvarGasto(g) {
  if (!g.id) g.id = novoId('g');
  guardar(estado.gastos, g);
  await enviar('PUT', '/gasto', g);
  return g;
}

export async function salvarConfig(cfg) {
  estado.config = { ...estado.config, ...cfg };
  await enviar('PUT', '/config', estado.config);
  return estado.config;
}

export async function apagar(tipo, id) {
  const listas = { cliente: 'clientes', visita: 'visitas', gasto: 'gastos' };
  const nome = listas[tipo];
  const antes = estado[nome];
  estado[nome] = antes.filter(x => x.id !== id);
  try {
    await enviar('DELETE', `/${tipo}/${encodeURIComponent(id)}`);
  } catch (e) {
    estado[nome] = antes;                    // desfaz: o banco não aceitou
    throw e;
  }
}


// --------------------------------------------------------------------------
// Visitas em aberto — o "Cheguei" que ainda não virou visita gravada
// Vive só neste navegador, de propósito.
// --------------------------------------------------------------------------
export function abertas() {
  try { return JSON.parse(localStorage.getItem(CHAVE_ABERTAS) || '[]'); }
  catch { return []; }
}

export function abrirVisita(cliente_id, data, hora) {
  const lista = abertas().filter(a => !(a.cliente_id === cliente_id && a.data === data));
  lista.push({ cliente_id, data, hora_inicio: hora });
  localStorage.setItem(CHAVE_ABERTAS, JSON.stringify(lista));
  return lista;
}

export function fecharAberta(cliente_id, data) {
  const lista = abertas().filter(a => !(a.cliente_id === cliente_id && a.data === data));
  localStorage.setItem(CHAVE_ABERTAS, JSON.stringify(lista));
  return lista;
}

export function abertaDe(cliente_id, data) {
  return abertas().find(a => a.cliente_id === cliente_id && a.data === data) || null;
}


// --------------------------------------------------------------------------
// Cópia de segurança — um arquivo que você guarda onde quiser
// --------------------------------------------------------------------------
export function exportar() {
  const d = {
    exportado_em: new Date().toISOString(),
    clientes: estado.clientes, visitas: estado.visitas,
    gastos: estado.gastos, config: estado.config,
  };
  const blob = new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `jardinagem-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}
