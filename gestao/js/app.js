// ==========================================================================
// A TELA — Gestão da Jardinagem Jeff Company
//
// Cinco abas, pensadas na ordem em que o dia acontece:
//   Hoje      bate o ponto da visita e vê quanto sobrou hoje
//   Clientes  a carteira, com plano e valor por visita
//   Gastos    o que saiu, no balde certo
//   Números   dia, semana, mês, cliente por cliente, e o que falta medir
//   Ajustes   as estimativas recorrentes e a cópia de segurança
// ==========================================================================

import * as R from './regras.js';
import * as D from './dados.js';

const $  = s => document.querySelector(s);
const el = {
  faixa: $('#faixa'), titulo: $('#titulo'), sub: $('#subtitulo'),
  tela: $('#tela'), folha: $('#folha'), folhaTit: $('#folha-titulo'),
  folhaCont: $('#folha-conteudo'), aviso: $('#aviso'),
};

let aba = 'hoje';
let periodo = 'mes';          // usado na aba Números
let mesVisto = R.mesDe(R.hoje());

const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

const ctx = () => ({ visitas: D.estado.visitas, gastos: D.estado.gastos, config: D.estado.config });
const cliente = id => D.estado.clientes.find(c => c.id === id);
const nomeCliente = id => cliente(id)?.nome || 'Serviço avulso';


// --------------------------------------------------------------------------
// Avisos e folha
// --------------------------------------------------------------------------
let avisoTimer;
function avisar(texto, ruim = false) {
  el.aviso.textContent = texto;
  el.aviso.classList.toggle('ruim', !!ruim);
  el.aviso.hidden = false;
  clearTimeout(avisoTimer);
  avisoTimer = setTimeout(() => { el.aviso.hidden = true; }, ruim ? 5200 : 2600);
}

function abrirFolha(titulo, html, depois) {
  el.folhaTit.textContent = titulo;
  el.folhaCont.innerHTML = html;
  el.folha.hidden = false;
  document.body.style.overflow = 'hidden';
  if (depois) depois(el.folhaCont);
}

function fecharFolha() {
  el.folha.hidden = true;
  el.folhaCont.innerHTML = '';
  document.body.style.overflow = '';
}

el.folha.addEventListener('click', e => { if (e.target.closest('[data-fechar]')) fecharFolha(); });

/** Grava, avisa, fecha e redesenha — o fim de todo formulário. */
async function gravar(fn, texto) {
  try {
    await fn();
    fecharFolha();
    desenhar();
    avisar(texto);
  } catch (e) {
    avisar(e.message || 'Não deu para gravar.', true);
  }
}


// --------------------------------------------------------------------------
// ABA: HOJE
// --------------------------------------------------------------------------
function telaHoje() {
  const data = R.hoje();
  const dia = R.fecharPeriodo(data, data, ctx());
  const abertas = D.abertas().filter(a => a.data === data);
  const feitas = D.estado.visitas
    .filter(v => v.data === data && v.hora_fim)
    .sort((a, b) => (a.hora_inicio || '').localeCompare(b.hora_inicio || ''));

  const d = new Date();
  el.titulo.textContent = 'Hoje';
  el.sub.textContent = `${DIAS[d.getDay()]}, ${R.dataCurta(data)}`;

  let h = '';

  if (feitas.length) {
    h += `
      <div class="destaque">
        <div class="rotulo">Sobrou hoje</div>
        <div class="valor ${dia.lucro >= 0 ? 'positivo' : 'negativo'}">${R.dinheiroCurto(dia.lucro)}</div>
        <div class="nota">${R.dinheiro(dia.receita)} faturado · ${R.dinheiro(dia.custoTotal)} de custo
          ${dia.horas ? ` · ${R.dinheiro(dia.lucroPorHora)} por hora` : ''}</div>
      </div>
      <div class="grade">
        <div class="mini"><div class="r">Visitas</div><div class="v">${feitas.length}</div></div>
        <div class="mini"><div class="r">Horas</div><div class="v">${dia.horas ? dia.horas.toFixed(1).replace('.', ',') : '—'}</div></div>
      </div>`;
  }

  if (abertas.length) {
    h += `<div class="secao-tit">Em andamento</div>`;
    for (const a of abertas) {
      h += `
        <div class="cartao">
          <div class="cabeca-linha">
            <div>
              <h3>${esc(nomeCliente(a.cliente_id))}</h3>
              <p class="meta">Começou às <span class="correndo">${esc(a.hora_inicio)}</span></p>
            </div>
          </div>
          <div class="linha-bt" style="margin-top:12px">
            <button class="b-forte b-grande" data-terminar="${esc(a.cliente_id)}">Terminei</button>
            <button class="b-vazio" data-cancelar="${esc(a.cliente_id)}" style="flex:0 0 auto">Cancelar</button>
          </div>
        </div>`;
    }
  }

  h += `
    <div class="secao-tit">Bater o ponto</div>
    <button class="b-forte b-larga b-grande" data-comecar>Cheguei num cliente</button>
    <div class="linha-bt" style="margin-top:10px">
      <button class="b-vazio" data-visita-manual>Lançar visita feita</button>
      <button class="b-vazio" data-gasto>Lançar gasto</button>
    </div>`;

  if (feitas.length) {
    h += `<div class="secao-tit">Visitas de hoje</div>`;
    for (const v of feitas) {
      const hrs = R.horasVisita(v);
      h += `
        <div class="cartao" data-editar-visita="${esc(v.id)}">
          <div class="cabeca-linha">
            <div>
              <h3>${esc(nomeCliente(v.cliente_id))}</h3>
              <p class="meta">
                ${esc(v.hora_inicio || '')}–${esc(v.hora_fim || '')}
                ${hrs ? ` · ${hrs.toFixed(1).replace('.', ',')} h` : ''}
                ${v.valor_extra ? ` · extra ${R.dinheiro(v.valor_extra)}` : ''}
              </p>
            </div>
            <div style="text-align:right">
              <div style="font-weight:700">${R.dinheiro(R.receitaVisita(v))}</div>
              <span class="etiqueta ${v.recebido ? '' : 'pendente'}">${v.recebido ? 'recebido' : 'a receber'}</span>
            </div>
          </div>
        </div>`;
    }
  } else if (!abertas.length) {
    h += `<div class="vazio"><strong>Dia ainda em branco</strong>
      Quando chegar no primeiro cliente, toque em “Cheguei num cliente”.</div>`;
  }

  return h;
}

function escolherCliente(titulo, aoEscolher, { comAvulso = true } = {}) {
  const ativos = D.estado.clientes.filter(c => c.ativo !== false);
  if (!ativos.length) {
    return abrirFolha(titulo, `<div class="vazio"><strong>Nenhum cliente ainda</strong>
      Cadastre a carteira na aba Clientes e o valor da visita já vem preenchido aqui.</div>
      <button class="b-forte b-larga" data-ir-clientes>Ir para Clientes</button>`,
      c => c.querySelector('[data-ir-clientes]').onclick = () => { fecharFolha(); irPara('clientes'); });
  }

  const hojeDia = new Date().getDay();
  const ordenados = [...ativos].sort((a, b) => {
    const pa = (a.dias || []).includes(hojeDia) ? 0 : 1;
    const pb = (b.dias || []).includes(hojeDia) ? 0 : 1;
    return pa - pb || a.nome.localeCompare(b.nome);
  });

  const html = ordenados.map(c => `
    <button class="b-vazio b-larga" style="justify-content:flex-start;text-align:left;margin-bottom:8px;height:auto;padding:12px 14px"
            data-cli="${esc(c.id)}">
      <div style="font-weight:700">${esc(c.nome)}
        ${(c.dias || []).includes(hojeDia) ? '<span class="etiqueta">é hoje</span>' : ''}</div>
      <div class="meta" style="font-weight:400">${esc(R.frequencia(c.frequencia).nome)} · ${R.dinheiro(c.valor_visita)}</div>
    </button>`).join('')
    + (comAvulso ? `<button class="b-vazio b-larga" data-cli="" style="margin-top:6px">Serviço avulso (sem cadastro)</button>` : '');

  abrirFolha(titulo, html, c => {
    c.querySelectorAll('[data-cli]').forEach(b => {
      b.onclick = () => aoEscolher(b.dataset.cli || null);
    });
  });
}

function comecarVisita() {
  escolherCliente('Cheguei em qual cliente?', id => {
    const hora = R.agora();
    D.abrirVisita(id, R.hoje(), hora);
    fecharFolha();
    desenhar();
    avisar(`Relógio ligado às ${hora}`);
  });
}

function terminarVisita(cliente_id) {
  const aberta = D.abertaDe(cliente_id === 'null' ? null : cliente_id, R.hoje())
              || D.abertas().find(a => a.data === R.hoje());
  if (!aberta) return avisar('Não achei a visita em aberto.', true);

  const c = cliente(aberta.cliente_id);
  formVisita({
    cliente_id: aberta.cliente_id,
    data: aberta.data,
    hora_inicio: aberta.hora_inicio,
    hora_fim: R.agora(),
    valor: c ? c.valor_visita : '',
    recebido: false,
  }, { fecharAberta: true });
}


// --------------------------------------------------------------------------
// Formulário de visita
// --------------------------------------------------------------------------
function formVisita(v = {}, { fecharAberta = false } = {}) {
  const novo = !v.id;
  const c = cliente(v.cliente_id);

  abrirFolha(novo ? 'Visita' : 'Editar visita', `
    <label>Cliente
      <select name="cliente_id">
        <option value="">Serviço avulso</option>
        ${D.estado.clientes.map(x => `<option value="${esc(x.id)}" ${x.id === v.cliente_id ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}
      </select>
    </label>
    <label>Data<input type="date" name="data" value="${esc(v.data || R.hoje())}"></label>
    <div class="dupla">
      <label>Cheguei<input type="time" name="hora_inicio" value="${esc(v.hora_inicio || '')}"></label>
      <label>Terminei<input type="time" name="hora_fim" value="${esc(v.hora_fim || '')}"></label>
    </div>
    <p class="ajuda">O horário é o número que falta na sua empresa. Sem ele não existe lucro por hora.</p>

    <label>Valor da manutenção
      <input type="number" inputmode="decimal" step="0.01" name="valor" value="${esc(v.valor ?? (c ? c.valor_visita : ''))}">
    </label>
    <label>Serviço extra cobrado à parte (opcional)
      <input type="number" inputmode="decimal" step="0.01" name="valor_extra" value="${esc(v.valor_extra ?? '')}">
    </label>
    <label>O que foi o extra
      <input type="text" name="extra_descricao" placeholder="poda da árvore do fundo" value="${esc(v.extra_descricao || '')}">
    </label>

    <div class="escolhas" data-grupo="recebido">
      <button type="button" class="escolha" data-v="1" aria-pressed="${v.recebido ? 'true' : 'false'}">Recebido</button>
      <button type="button" class="escolha" data-v="0" aria-pressed="${v.recebido ? 'false' : 'true'}">A receber</button>
    </div>

    <label>Anotação do jardim (opcional)
      <textarea name="obs" placeholder="grama muito alta, cerca viva pedindo poda">${esc(v.obs || '')}</textarea>
    </label>

    <button class="b-forte b-larga b-grande" data-salvar>Salvar visita</button>
    ${novo ? '' : '<button class="b-perigo b-larga" style="margin-top:10px" data-apagar>Apagar esta visita</button>'}
  `, raiz => {
    grupo(raiz, 'recebido');

    raiz.querySelector('[data-salvar]').onclick = () => {
      const f = campos(raiz);
      if (!f.data) return avisar('Falta a data.', true);
      const visita = {
        ...v,
        cliente_id: f.cliente_id || null,
        data: f.data,
        hora_inicio: f.hora_inicio || '',
        hora_fim: f.hora_fim || R.agora(),
        valor: R.num(f.valor),
        valor_extra: R.num(f.valor_extra),
        extra_descricao: f.extra_descricao || '',
        recebido: valorGrupo(raiz, 'recebido') === '1',
        obs: f.obs || '',
      };
      gravar(async () => {
        await D.salvarVisita(visita);
        if (fecharAberta) D.fecharAberta(v.cliente_id, v.data);
      }, 'Visita registrada');
    };

    const bApagar = raiz.querySelector('[data-apagar]');
    if (bApagar) bApagar.onclick = () => {
      if (!confirm('Apagar esta visita? Não dá para desfazer.')) return;
      gravar(() => D.apagar('visita', v.id), 'Visita apagada');
    };
  });
}


// --------------------------------------------------------------------------
// ABA: CLIENTES
// --------------------------------------------------------------------------
function telaClientes() {
  el.titulo.textContent = 'Clientes';
  const ativos = D.estado.clientes.filter(c => c.ativo !== false);
  const inativos = D.estado.clientes.filter(c => c.ativo === false);

  const previsto = ativos.reduce((s, c) =>
    s + R.num(c.valor_visita) * R.frequencia(c.frequencia).visitasMes, 0);
  el.sub.textContent = ativos.length
    ? `${ativos.length} ativos · ${R.dinheiroCurto(previsto)} por mês de recorrência`
    : 'Nenhum cliente cadastrado';

  let h = `<button class="b-forte b-larga b-grande" data-novo-cliente>Novo cliente</button>`;

  if (!ativos.length) {
    h += `<div class="vazio"><strong>Comece pela carteira</strong>
      Cadastre os seis clientes fixos com a frequência e o valor por visita.
      Depois disso, bater o ponto no campo vira um toque.</div>`;
    return h;
  }

  const cartao = c => {
    const f = R.frequencia(c.frequencia);
    const mes = R.num(c.valor_visita) * f.visitasMes;
    return `
      <div class="cartao" data-editar-cliente="${esc(c.id)}">
        <div class="cabeca-linha">
          <div>
            <h3>${esc(c.nome)}</h3>
            <p class="meta">${esc(f.nome)}${(c.dias || []).length ? ' · ' + c.dias.map(d => DIAS[d]).join(', ') : ''}
              ${c.bairro ? ' · ' + esc(c.bairro) : ''}</p>
          </div>
          <div style="text-align:right">
            <div style="font-weight:700">${R.dinheiro(c.valor_visita)}</div>
            <div class="meta">${c.frequencia === 'avulso' ? 'avulso' : R.dinheiroCurto(mes) + '/mês'}</div>
          </div>
        </div>
      </div>`;
  };

  h += `<div class="secao-tit">Carteira</div>` + ativos.map(cartao).join('');
  if (inativos.length) h += `<div class="secao-tit">Inativos</div>` + inativos.map(cartao).join('');
  return h;
}

function formCliente(c = {}) {
  const novo = !c.id;
  abrirFolha(novo ? 'Novo cliente' : 'Editar cliente', `
    <label>Nome<input type="text" name="nome" value="${esc(c.nome || '')}" placeholder="Dona Cleusa — Granja Viana"></label>
    <label>Bairro / região<input type="text" name="bairro" value="${esc(c.bairro || '')}" placeholder="Granja Viana"></label>
    <label>Endereço<input type="text" name="endereco" value="${esc(c.endereco || '')}"></label>
    <label>Telefone<input type="tel" name="telefone" value="${esc(c.telefone || '')}"></label>

    <label>Frequência
      <select name="frequencia">
        ${R.FREQUENCIAS.map(f => `<option value="${f.id}" ${f.id === c.frequencia ? 'selected' : ''}>${f.nome}</option>`).join('')}
      </select>
    </label>

    <label style="margin-bottom:4px">Dia de atendimento</label>
    <div class="escolhas" data-grupo="dias" data-multi="1">
      ${DIAS.map((d, i) => `<button type="button" class="escolha" data-v="${i}" aria-pressed="${(c.dias || []).includes(i) ? 'true' : 'false'}">${d}</button>`).join('')}
    </div>
    <p class="ajuda">Serve só para o cliente do dia aparecer primeiro quando você bate o ponto.</p>

    <label>Valor por visita
      <input type="number" inputmode="decimal" step="0.01" name="valor_visita" value="${esc(c.valor_visita ?? '')}">
    </label>
    <p class="ajuda">O valor do plano de manutenção. Serviço extra entra na visita, não aqui.</p>

    <label>Características do jardim
      <textarea name="jardim" placeholder="gramado grande na frente, 4 canteiros, cerca viva nos fundos">${esc(c.jardim || '')}</textarea>
    </label>
    <label>Onde fica o resíduo
      <input type="text" name="residuo" value="${esc(c.residuo || '')}" placeholder="canto do quintal, atrás da garagem">
    </label>
    <label>Complementares contratados
      <input type="text" name="complementares" value="${esc(c.complementares || '')}" placeholder="adubação a cada 3 meses">
    </label>

    <div class="escolhas" data-grupo="ativo">
      <button type="button" class="escolha" data-v="1" aria-pressed="${c.ativo === false ? 'false' : 'true'}">Ativo</button>
      <button type="button" class="escolha" data-v="0" aria-pressed="${c.ativo === false ? 'true' : 'false'}">Inativo</button>
    </div>

    <button class="b-forte b-larga b-grande" data-salvar>Salvar cliente</button>
    ${novo ? '' : '<button class="b-perigo b-larga" style="margin-top:10px" data-apagar>Apagar cliente</button>'}
  `, raiz => {
    grupo(raiz, 'dias', true);
    grupo(raiz, 'ativo');

    raiz.querySelector('[data-salvar]').onclick = () => {
      const f = campos(raiz);
      if (!f.nome.trim()) return avisar('Falta o nome.', true);
      gravar(() => D.salvarCliente({
        ...c,
        nome: f.nome.trim(), bairro: f.bairro, endereco: f.endereco, telefone: f.telefone,
        frequencia: f.frequencia,
        dias: valoresGrupo(raiz, 'dias').map(Number),
        valor_visita: R.num(f.valor_visita),
        jardim: f.jardim, residuo: f.residuo, complementares: f.complementares,
        ativo: valorGrupo(raiz, 'ativo') === '1',
      }), 'Cliente salvo');
    };

    const bApagar = raiz.querySelector('[data-apagar]');
    if (bApagar) bApagar.onclick = () => {
      if (!confirm('Apagar o cliente? As visitas já registradas continuam, mas sem nome.')) return;
      gravar(() => D.apagar('cliente', c.id), 'Cliente apagado');
    };
  });
}


// --------------------------------------------------------------------------
// ABA: GASTOS
// --------------------------------------------------------------------------
function telaGastos() {
  el.titulo.textContent = 'Gastos';
  const m = R.fecharMes(mesVisto, ctx());
  el.sub.textContent = `${nomeMes(mesVisto)} · ${R.dinheiroCurto(m.custoDia + m.custoMaquina + m.custoFixo)} lançado`;

  let h = `<button class="b-forte b-larga b-grande" data-gasto>Lançar gasto</button>`;

  h += navMes();

  h += `
    <div class="secao-tit">Os três baldes</div>
    <ul class="lista-conta cartao">
      <li><span>Por dia trabalhado<br><span class="sub-item">gasolina do carro, pedágio, ajudante, caçamba</span></span>
          <span class="n">${R.dinheiro(m.custoDia)}</span></li>
      <li><span>Máquina<br><span class="sub-item">combustível de ferramenta, fio, óleo, afiação</span></span>
          <span class="n">${R.dinheiro(m.custoMaquina)}</span></li>
      <li><span>Fixo do mês<br><span class="sub-item">DAS, carro, celular, EPI, divulgação</span></span>
          <span class="n">${R.dinheiro(m.custoFixo)}</span></li>
      <li><span>Reserva de desgaste<br><span class="sub-item">guardado para repor máquina e carro</span></span>
          <span class="n">${R.dinheiro(m.reservas)}</span></li>
      <li class="total"><span>Custo do mês</span><span class="n">${R.dinheiro(m.custoTotal)}</span></li>
    </ul>`;

  if (m.estimando) {
    h += `<div class="cartao risco">
      <h3>A gasolina do carro está por estimativa</h3>
      <p>Contando ${R.dinheiro(D.estado.config.gasolina_por_dia ?? 20)} por dia trabalhado
      → <strong>${R.dinheiro(m.gasolinaEstimada)}</strong> em ${m.diasTrabalhados} dia(s).
      ${m.gasolinaLancada ? `Você lançou ${R.dinheiro(m.gasolinaLancada)} de abastecimento neste mês, e eles estão fora da conta para não contar a mesma gasolina duas vezes.` : ''}
      Quando quiser valer o real, troque nos Ajustes.</p>
    </div>`;
  }

  if (m.compraEquipamento) {
    h += `<div class="cartao risco ok">
      <h3>${R.dinheiro(m.compraEquipamento)} em compra de equipamento</h3>
      <p>Fora do custo do mês de propósito: compra de máquina é a reserva sendo gasta.
      Contar as duas afundaria um mês que só repôs ferramenta.</p>
    </div>`;
  }

  if (m.gastos.length) {
    h += `<div class="secao-tit">Lançamentos de ${nomeMes(mesVisto)}</div>`;
    for (const g of [...m.gastos].sort((a, b) => b.data.localeCompare(a.data))) {
      const cat = R.categoria(g.categoria);
      h += `
        <div class="cartao" data-editar-gasto="${esc(g.id)}">
          <div class="cabeca-linha">
            <div>
              <h3 style="font-size:17px;font-family:Inter,sans-serif;font-weight:700">${esc(cat.nome)}</h3>
              <p class="meta">${R.dataCurta(g.data)} · ${esc(R.BALDES[cat.balde])}
                ${g.cliente_id ? ' · ' + esc(nomeCliente(g.cliente_id)) : ''}
                ${g.descricao ? '<br>' + esc(g.descricao) : ''}</p>
            </div>
            <div style="font-weight:700">${R.dinheiro(g.valor)}</div>
          </div>
        </div>`;
    }
  } else {
    h += `<div class="vazio"><strong>Nada lançado em ${nomeMes(mesVisto)}</strong>
      Comece pelo que você já sabe: o abastecimento do carro e o DAS do MEI.</div>`;
  }

  return h;
}

function formGasto(g = {}) {
  const novo = !g.id;
  abrirFolha(novo ? 'Lançar gasto' : 'Editar gasto', `
    <label>O que foi
      <select name="categoria">
        ${['dia', 'maquina', 'equipamento', 'fixo'].map(b => `
          <optgroup label="${esc(R.BALDES[b])}">
            ${R.CATEGORIAS.filter(c => c.balde === b).map(c =>
              `<option value="${c.id}" ${c.id === g.categoria ? 'selected' : ''}>${c.nome}</option>`).join('')}
          </optgroup>`).join('')}
      </select>
    </label>
    <label>Valor<input type="number" inputmode="decimal" step="0.01" name="valor" value="${esc(g.valor ?? '')}"></label>
    <label>Data<input type="date" name="data" value="${esc(g.data || R.hoje())}"></label>
    <label>Detalhe (opcional)
      <input type="text" name="descricao" value="${esc(g.descricao || '')}" placeholder="4 litros de gasolina da roçadeira">
    </label>
    <label>Foi por causa de um cliente? (opcional)
      <select name="cliente_id">
        <option value="">Não, foi da empresa</option>
        ${D.estado.clientes.map(c => `<option value="${esc(c.id)}" ${c.id === g.cliente_id ? 'selected' : ''}>${esc(c.nome)}</option>`).join('')}
      </select>
    </label>
    <p class="ajuda">Amarre ao cliente quando o gasto foi só dele — caçamba, ajudante num dia específico. Aí ele entra na margem daquele cliente.</p>
    <button class="b-forte b-larga b-grande" data-salvar>Salvar gasto</button>
    ${novo ? '' : '<button class="b-perigo b-larga" style="margin-top:10px" data-apagar>Apagar gasto</button>'}
  `, raiz => {
    raiz.querySelector('[data-salvar]').onclick = () => {
      const f = campos(raiz);
      if (!R.num(f.valor)) return avisar('Falta o valor.', true);
      if (!f.data) return avisar('Falta a data.', true);
      gravar(() => D.salvarGasto({
        ...g,
        categoria: f.categoria, valor: R.num(f.valor), data: f.data,
        descricao: f.descricao || '', cliente_id: f.cliente_id || null,
      }), 'Gasto lançado');
    };
    const bApagar = raiz.querySelector('[data-apagar]');
    if (bApagar) bApagar.onclick = () => {
      if (!confirm('Apagar este gasto?')) return;
      gravar(() => D.apagar('gasto', g.id), 'Gasto apagado');
    };
  });
}


// --------------------------------------------------------------------------
// ABA: NÚMEROS
// --------------------------------------------------------------------------
function telaNumeros() {
  el.titulo.textContent = 'Números';

  const hoje = R.hoje();
  let de, ate, rotulo;
  if (periodo === 'dia')       { de = ate = hoje; rotulo = 'Hoje'; }
  else if (periodo === 'semana') {
    de = R.segundaDa(hoje);
    const d = new Date(de + 'T12:00:00'); d.setDate(d.getDate() + 6);
    ate = d.toISOString().slice(0, 10);
    rotulo = 'Esta semana';
  } else { de = mesVisto + '-01'; ate = mesVisto + '-31'; rotulo = nomeMes(mesVisto); }

  const p = R.fecharPeriodo(de, ate, ctx());
  const m = R.fecharMes(mesVisto, ctx());
  el.sub.textContent = rotulo;

  let h = `
    <div class="escolhas" data-grupo="periodo">
      <button type="button" class="escolha" data-v="dia"    aria-pressed="${periodo === 'dia'}">Dia</button>
      <button type="button" class="escolha" data-v="semana" aria-pressed="${periodo === 'semana'}">Semana</button>
      <button type="button" class="escolha" data-v="mes"    aria-pressed="${periodo === 'mes'}">Mês</button>
    </div>

    <div class="destaque">
      <div class="rotulo">Sobrou — ${esc(rotulo.toLowerCase())}</div>
      <div class="valor ${p.lucro >= 0 ? 'positivo' : 'negativo'}">${R.dinheiroCurto(p.lucro)}</div>
      <div class="nota">${p.qtdVisitas} visita(s) em ${p.diasTrabalhados} dia(s)
        ${p.horas ? ` · ${p.horas.toFixed(1).replace('.', ',')} h de trabalho` : ''}</div>
    </div>

    <div class="grade">
      <div class="mini"><div class="r">Faturado</div><div class="v">${R.dinheiroCurto(p.receita)}</div></div>
      <div class="mini"><div class="r">Custo</div><div class="v">${R.dinheiroCurto(p.custoTotal)}</div></div>
      <div class="mini"><div class="r">Por hora</div><div class="v">${p.horas ? R.dinheiroCurto(p.lucroPorHora) : '—'}</div></div>
      <div class="mini"><div class="r">A receber</div><div class="v">${R.dinheiroCurto(p.pendente)}</div></div>
    </div>

    <div class="secao-tit">De onde saiu o custo</div>
    <ul class="lista-conta cartao">
      <li><span>Direto do dia<br><span class="sub-item">gasolina do carro, ajudante, caçamba</span></span>
          <span class="n">${R.dinheiro(p.custoDireto)}</span></li>
      <li><span>Máquina, rateado por visita<br><span class="sub-item">${R.dinheiro(m.maquinaPorVisita)} por visita neste mês</span></span>
          <span class="n">${R.dinheiro(p.custoMaquina)}</span></li>
      <li><span>Fixo e reserva, rateado por dia<br><span class="sub-item">${R.dinheiro(m.fixoPorDia)} por dia trabalhado</span></span>
          <span class="n">${R.dinheiro(p.custoFixo)}</span></li>
      <li class="total"><span>Custo total</span><span class="n">${R.dinheiro(p.custoTotal)}</span></li>
    </ul>`;

  if (periodo === 'mes') h += navMes();

  // ---- o mês fechado -----------------------------------------------------
  if (periodo === 'mes') {
    const meta = R.num(D.estado.config.retirada_meta ?? R.CONFIG_PADRAO.retirada_meta);
    const falta = meta - m.lucro;
    h += `
      <div class="secao-tit">Retirada</div>
      <div class="cartao risco ${falta <= 0 ? 'ok' : ''}">
        <h3>${falta <= 0
          ? `A meta de ${R.dinheiroCurto(meta)} está coberta`
          : `Faltam ${R.dinheiroCurto(falta)} para a meta de ${R.dinheiroCurto(meta)}`}</h3>
        <p>${m.diasTrabalhados
          ? `No ritmo deste mês, cada dia de trabalho sobrou ${R.dinheiro(m.lucroPorDia)}.
             ${falta > 0 ? `Para fechar a meta seriam ${Math.ceil(falta / Math.max(m.lucroPorDia, 1))} dia(s) a mais no mesmo ritmo.` : ''}`
          : 'Nenhum dia trabalhado registrado ainda neste mês.'}</p>
      </div>`;
  }

  // ---- cliente por cliente ----------------------------------------------
  const linhas = R.porCliente(mesVisto, ctx());
  if (linhas.length) {
    h += `<div class="secao-tit">Cliente por cliente — ${nomeMes(mesVisto)}</div>`;
    for (const l of linhas) {
      h += `
        <div class="cartao">
          <div class="cabeca-linha">
            <div>
              <h3 style="font-size:17px;font-family:Inter,sans-serif;font-weight:700">${esc(nomeCliente(l.cliente_id))}</h3>
              <p class="meta">${l.visitas} visita(s) · ${R.dinheiro(l.receita)} faturado
                ${l.horas ? ` · ${l.horas.toFixed(1).replace('.', ',')} h` : ''}</p>
            </div>
            <div style="text-align:right">
              <div style="font-weight:700;color:${l.lucro >= 0 ? 'var(--verde-claro)' : 'var(--vermelho)'}">
                ${R.dinheiroCurto(l.lucro)}</div>
              <div class="meta">${l.horas ? R.dinheiroCurto(l.porHora) + '/h' : R.dinheiroCurto(l.porVisita) + '/visita'}</div>
            </div>
          </div>
        </div>`;
    }
    const comHora = linhas.filter(l => l.horas);
    if (comHora.length >= 2) {
      const pior = [...comHora].sort((a, b) => a.porHora - b.porHora)[0];
      const melhor = [...comHora].sort((a, b) => b.porHora - a.porHora)[0];
      h += `<div class="cartao risco">
        <h3>Quem paga e quem pesa</h3>
        <p><strong>${esc(nomeCliente(melhor.cliente_id))}</strong> rende ${R.dinheiro(melhor.porHora)} por hora.
        <strong>${esc(nomeCliente(pior.cliente_id))}</strong> rende ${R.dinheiro(pior.porHora)}.
        Se um dia você for testar o ajudante, comece pelo de cima — é lá que a margem aguenta a diária.</p>
      </div>`;
    }
  }

  // ---- o que falta medir -------------------------------------------------
  const falta = R.oQueFalta(ctx());
  const pendentes = falta.filter(f => !f.ok);
  h += `<div class="secao-tit">O que ainda falta medir ${pendentes.length ? `(${pendentes.length})` : ''}</div>`;
  if (!pendentes.length) {
    h += `<div class="cartao risco ok"><h3>Está tudo medido</h3>
      <p>Os números acima já são os de verdade, não estimativa.</p></div>`;
  } else {
    for (const f of pendentes) {
      h += `<div class="cartao risco">
        <h3>${esc(f.titulo)}${f.opcional ? ' <span class="etiqueta alerta">opcional</span>' : ''}</h3>
        <p>${esc(f.porque)}${f.detalhe ? ' <strong>' + esc(f.detalhe) + '</strong>' : ''}</p>
      </div>`;
    }
  }

  return h;
}

function navMes() {

  return `<div class="linha-bt" style="margin:4px 0 12px">
    <button class="b-vazio" data-mes="-1">← mês anterior</button>
    <button class="b-vazio" data-mes="1" ${mesVisto >= R.mesDe(R.hoje()) ? 'disabled style="opacity:.4"' : ''}>próximo mês →</button>
  </div>`;
}

function nomeMes(iso) {
  const [a, m] = iso.split('-').map(Number);
  const nomes = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
                 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  return `${nomes[m - 1]} de ${a}`;
}


// --------------------------------------------------------------------------
// ABA: AJUSTES
// --------------------------------------------------------------------------
function telaAjustes() {
  el.titulo.textContent = 'Ajustes';
  el.sub.textContent = 'As estimativas que o sistema usa na conta';
  const cfg = { ...R.CONFIG_PADRAO, ...D.estado.config };

  return `
    <div class="cartao">
      <label>Gasolina do carro por dia trabalhado
        <input type="number" inputmode="decimal" step="0.01" id="cfg-gas" value="${esc(cfg.gasolina_por_dia)}">
      </label>
      <p class="ajuda">R$ 100 rodando 5 dias dá R$ 20 por dia. É o número que você já sabia.</p>

      <label style="margin-bottom:4px">Como contar a gasolina do carro</label>
      <div class="escolhas" data-grupo="gasmodo">
        <button type="button" class="escolha" data-v="estimativa" aria-pressed="${cfg.gasolina_modo === 'estimativa'}">Pela estimativa</button>
        <button type="button" class="escolha" data-v="real" aria-pressed="${cfg.gasolina_modo === 'real'}">Pelo que lancei</button>
      </div>
      <p class="ajuda">Nunca os dois juntos: seria contar a mesma gasolina duas vezes.</p>
    </div>

    <div class="secao-tit">Reserva de desgaste</div>
    <div class="cartao">
      <p class="ajuda" style="margin-top:0">Isto não é conta que chega — é dinheiro que você devia guardar todo mês
      para repor o que vai quebrar. Sem isso o mês parece melhor do que é.</p>
      <label>Equipamento, por mês
        <input type="number" inputmode="decimal" step="0.01" id="cfg-req" value="${esc(cfg.reserva_equipamento)}">
      </label>
      <p class="ajuda">Preço da roçadeira dividido pelos meses que ela aguenta. R$ 1.500 em 3 anos = R$ 42 por mês.</p>
      <label>Carro, por mês
        <input type="number" inputmode="decimal" step="0.01" id="cfg-rcarro" value="${esc(cfg.reserva_carro)}">
      </label>
      <p class="ajuda">Óleo, pneu, freio, revisão, IPVA e seguro do ano inteiro, dividido por 12.</p>
    </div>

    <div class="secao-tit">Meta</div>
    <div class="cartao">
      <label>Retirada pessoal por mês
        <input type="number" inputmode="decimal" step="0.01" id="cfg-meta" value="${esc(cfg.retirada_meta)}">
      </label>
    </div>

    <button class="b-forte b-larga b-grande" data-salvar-cfg>Salvar ajustes</button>

    <div class="secao-tit">Cópia de segurança</div>
    <div class="cartao">
      <p class="ajuda" style="margin-top:0">Baixa um arquivo com clientes, visitas, gastos e ajustes.
      Guarde no OneDrive de vez em quando.</p>
      <button class="b-vazio b-larga" data-exportar>Baixar cópia dos dados</button>
    </div>

    <div class="secao-tit">Onde os dados estão</div>
    <div class="cartao">
      <p class="meta" style="margin:0">${
        D.estado.modo === 'ar'
          ? 'No ar — banco D1 do Cloudflare. Aparece em qualquer aparelho que abrir com o seu login.'
          : D.estado.modo === 'local'
            ? 'Modo local — tudo fica só neste navegador. Serve para testar; não use para valer.'
            : 'Erro — a API respondeu errado e o app parou de ler e gravar, para não te deixar confiando num número que não existe.'
      }</p>
    </div>`;
}


// --------------------------------------------------------------------------
// Utilidades de formulário
// --------------------------------------------------------------------------
function campos(raiz) {
  const o = {};
  raiz.querySelectorAll('input[name], select[name], textarea[name]').forEach(i => { o[i.name] = i.value; });
  return o;
}

/** Liga um grupo de botões-pílula. multi = pode marcar vários. */
function grupo(raiz, nome, multi = false) {
  const g = raiz.querySelector(`[data-grupo="${nome}"]`);
  if (!g) return;
  g.querySelectorAll('.escolha').forEach(b => {
    b.onclick = () => {
      if (multi) {
        b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
      } else {
        g.querySelectorAll('.escolha').forEach(x => x.setAttribute('aria-pressed', 'false'));
        b.setAttribute('aria-pressed', 'true');
      }
    };
  });
}

const valorGrupo = (raiz, nome) =>
  raiz.querySelector(`[data-grupo="${nome}"] .escolha[aria-pressed="true"]`)?.dataset.v ?? '';

const valoresGrupo = (raiz, nome) =>
  [...raiz.querySelectorAll(`[data-grupo="${nome}"] .escolha[aria-pressed="true"]`)].map(b => b.dataset.v);


// --------------------------------------------------------------------------
// Desenho e navegação
// --------------------------------------------------------------------------
const telas = { hoje: telaHoje, clientes: telaClientes, gastos: telaGastos, numeros: telaNumeros, ajustes: telaAjustes };

function desenhar() {
  el.tela.innerHTML = telas[aba]();
  document.querySelectorAll('.aba').forEach(b =>
    b.setAttribute('aria-selected', b.dataset.aba === aba ? 'true' : 'false'));
  window.scrollTo({ top: 0 });
}

function irPara(nova) { aba = nova; desenhar(); }

document.querySelectorAll('.aba').forEach(b => b.onclick = () => irPara(b.dataset.aba));

// Um ouvinte só para a tela inteira — a tela é redesenhada o tempo todo.
el.tela.addEventListener('click', e => {
  const alvo = s => e.target.closest(s);

  if (alvo('[data-comecar]'))        return comecarVisita();
  if (alvo('[data-visita-manual]'))  return formVisita();
  if (alvo('[data-gasto]'))          return formGasto();
  if (alvo('[data-novo-cliente]'))   return formCliente();
  if (alvo('[data-exportar]'))       return D.exportar();

  const terminar = alvo('[data-terminar]');
  if (terminar) return terminarVisita(terminar.dataset.terminar);

  const cancelar = alvo('[data-cancelar]');
  if (cancelar) {
    if (!confirm('Cancelar o ponto desta visita? O horário de chegada se perde.')) return;
    D.fecharAberta(cancelar.dataset.cancelar === 'null' ? null : cancelar.dataset.cancelar, R.hoje());
    return desenhar();
  }

  const ev = alvo('[data-editar-visita]');
  if (ev) return formVisita(D.estado.visitas.find(v => v.id === ev.dataset.editarVisita));

  const ec = alvo('[data-editar-cliente]');
  if (ec) return formCliente(cliente(ec.dataset.editarCliente));

  const eg = alvo('[data-editar-gasto]');
  if (eg) return formGasto(D.estado.gastos.find(g => g.id === eg.dataset.editarGasto));

  const mes = alvo('[data-mes]');
  if (mes) {
    const [a, m] = mesVisto.split('-').map(Number);
    const d = new Date(a, m - 1 + Number(mes.dataset.mes), 1);
    mesVisto = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    return desenhar();
  }

  const per = alvo('[data-grupo="periodo"] .escolha');
  if (per) { periodo = per.dataset.v; return desenhar(); }

  const gm = alvo('[data-grupo="gasmodo"] .escolha');
  if (gm) {
    el.tela.querySelectorAll('[data-grupo="gasmodo"] .escolha')
      .forEach(x => x.setAttribute('aria-pressed', 'false'));
    gm.setAttribute('aria-pressed', 'true');
    return;
  }

  if (alvo('[data-salvar-cfg]')) {
    const v = id => R.num($('#' + id).value);
    return gravar(() => D.salvarConfig({
      gasolina_por_dia: v('cfg-gas'),
      gasolina_modo: valorGrupo(el.tela, 'gasmodo') || 'estimativa',
      reserva_equipamento: v('cfg-req'),
      reserva_carro: v('cfg-rcarro'),
      retirada_meta: v('cfg-meta'),
    }), 'Ajustes salvos');
  }
});


// --------------------------------------------------------------------------
// Partida
// --------------------------------------------------------------------------
(async function () {
  await D.abrir();

  if (D.estado.modo === 'local') {
    el.faixa.hidden = false;
    el.faixa.className = 'faixa local';
    el.faixa.textContent = 'Modo local — os dados ficam só neste navegador';
  } else if (D.estado.modo === 'erro') {
    el.faixa.hidden = false;
    el.faixa.className = 'faixa erro';
    el.faixa.textContent = 'Erro ao falar com o banco: ' + D.estado.erro + ' — não grave nada agora';
  }

  desenhar();
})();
