// ==========================================================================
// REGRAS DE CÁLCULO — Gestão da Jardinagem Jeff Company
//
// Este arquivo é a conta. A tela só mostra o que sai daqui.
//
// A ideia inteira do sistema cabe em três baldes de custo:
//
//   dia       custo que só acontece quando você sai de casa
//             (gasolina do carro, pedágio, ajudante, caçamba)
//
//   maquina   custo que anda junto com a hora de ferramenta ligada
//             (gasolina da roçadeira, óleo 2 tempos, óleo de corrente,
//             fio de nylon, afiação, conserto)
//
//   fixo      custo que acontece mesmo no mês em que você não trabalha
//             (DAS do MEI, IPVA, seguro, celular, divulgação, EPI)
//
// Mais um que não é gasto do mês, mas é dinheiro que some:
//
//   reserva   desgaste. Roçadeira morre, pneu careca, embreagem vai.
//             É o que você devia estar guardando todo mês para repor.
//
// Lucro do dia = receita do dia
//              − gastos do balde "dia" daquele dia
//              − (custo de máquina do mês ÷ visitas do mês) × visitas do dia
//              − (custo fixo do mês ÷ dias trabalhados no mês)
//              − (reservas do mês ÷ dias trabalhados no mês)
//
// Por que ratear máquina por VISITA e fixo por DIA: um rolo de fio acaba
// cortando grama, não esperando no trânsito — então ele segue a visita.
// Já o DAS do MEI vence tendo você trabalhado 8 ou 18 dias — então ele se
// divide pelos dias em que a empresa de fato rodou.
// ==========================================================================


// --------------------------------------------------------------------------
// Categorias de gasto, e em que balde cada uma cai
// --------------------------------------------------------------------------
export const CATEGORIAS = [
  { id: 'gasolina_carro',        nome: 'Gasolina do carro',            balde: 'dia' },
  { id: 'pedagio',              nome: 'Pedágio / estacionamento',     balde: 'dia' },
  { id: 'ajudante',             nome: 'Pagamento de ajudante',        balde: 'dia' },
  { id: 'descarte',             nome: 'Caçamba / descarte de resíduo', balde: 'dia' },

  { id: 'gasolina_ferramenta',  nome: 'Gasolina das ferramentas',     balde: 'maquina' },
  { id: 'oleo_2t',              nome: 'Óleo 2 tempos (mistura)',      balde: 'maquina' },
  { id: 'oleo_corrente',        nome: 'Óleo de corrente',             balde: 'maquina' },
  { id: 'fio_nylon',            nome: 'Fio de nylon',                 balde: 'maquina' },
  { id: 'lamina_corrente',      nome: 'Lâmina, corrente, afiação',    balde: 'maquina' },
  { id: 'manutencao_ferramenta',nome: 'Conserto de ferramenta',       balde: 'maquina' },

  { id: 'compra_equipamento',   nome: 'Compra de equipamento',        balde: 'equipamento' },

  { id: 'manutencao_carro',     nome: 'Manutenção do carro',          balde: 'fixo' },
  { id: 'documento_carro',      nome: 'IPVA, seguro, licenciamento',  balde: 'fixo' },
  { id: 'imposto',              nome: 'DAS do MEI / imposto',         balde: 'fixo' },
  { id: 'epi',                  nome: 'EPI e roupa de trabalho',      balde: 'fixo' },
  { id: 'telefone',             nome: 'Celular e internet',           balde: 'fixo' },
  { id: 'divulgacao',           nome: 'Divulgação e material',        balde: 'fixo' },
  { id: 'outro',                nome: 'Outro',                        balde: 'fixo' },
];

export const BALDES = {
  dia:         'Custo por dia trabalhado',
  maquina:     'Custo de máquina',
  fixo:        'Custo fixo do mês',
  equipamento: 'Compra de equipamento',
};

export function categoria(id) {
  return CATEGORIAS.find(c => c.id === id) || CATEGORIAS[CATEGORIAS.length - 1];
}


// --------------------------------------------------------------------------
// Frequências de atendimento — e quantas visitas cada uma dá por mês
// A média de 4,33 semanas por mês é a mesma que você já usava na conta.
// --------------------------------------------------------------------------
export const FREQUENCIAS = [
  { id: 'semanal',   nome: '1x por semana',   visitasMes: 4.33 },
  { id: 'duas_sem',  nome: '2x por semana',   visitasMes: 8 },
  { id: 'quinzenal', nome: 'Quinzenal',       visitasMes: 2 },
  { id: 'mensal',    nome: '1x por mês',      visitasMes: 1 },
  { id: 'avulso',    nome: 'Avulso',          visitasMes: 0 },
];

export function frequencia(id) {
  return FREQUENCIAS.find(f => f.id === id) || FREQUENCIAS[FREQUENCIAS.length - 1];
}


// --------------------------------------------------------------------------
// Configuração: as estimativas recorrentes que você não quer lançar todo mês
// --------------------------------------------------------------------------
export const CONFIG_PADRAO = {
  // R$ 100 de gasolina rodam 5 dias → R$ 20 por dia trabalhado.
  gasolina_por_dia: 20,

  // 'estimativa' usa o valor acima e IGNORA os abastecimentos lançados,
  // para não contar a mesma gasolina duas vezes.
  // 'real' faz o contrário: passa a valer só o que você lançou de verdade.
  gasolina_modo: 'estimativa',

  // Desgaste guardado por mês. Começa zerado de propósito: só você sabe
  // quanto custou a roçadeira e quanto tempo ela aguenta.
  reserva_equipamento: 0,
  reserva_carro: 0,

  // Sua meta de retirada pessoal.
  retirada_meta: 5000,
};


// --------------------------------------------------------------------------
// Pedaços pequenos
// --------------------------------------------------------------------------

/** Horas de uma visita, em decimal. 8h00 → 11h30 dá 3.5. */
export function horasVisita(v) {
  if (!v.hora_inicio || !v.hora_fim) return 0;
  const m = t => {
    const [h, min] = String(t).split(':').map(Number);
    return (h || 0) * 60 + (min || 0);
  };
  const d = m(v.hora_fim) - m(v.hora_inicio);
  return d > 0 ? d / 60 : 0;
}

/** Quanto a visita faturou: a manutenção mais o que foi cobrado à parte. */
export function receitaVisita(v) {
  return num(v.valor) + num(v.valor_extra);
}

export function num(x) {
  const n = Number(x);
  return Number.isFinite(n) ? n : 0;
}

/** '2027-01-15' → '15/01' */
export function dataCurta(iso) {
  if (!iso) return '';
  const [a, m, d] = iso.split('-');
  return `${d}/${m}`;
}

export function hoje() {
  const d = new Date();
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function agora() {
  const d = new Date();
  const p = n => String(n).padStart(2, '0');
  return `${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function mesDe(iso) {
  return (iso || '').slice(0, 7);
}

/** Segunda-feira da semana de uma data, em ISO. */
export function segundaDa(iso) {
  const d = new Date(iso + 'T12:00:00');
  const dia = (d.getDay() + 6) % 7;        // 0 = segunda
  d.setDate(d.getDate() - dia);
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function dinheiro(v) {
  return 'R$ ' + num(v).toLocaleString('pt-BR', {
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  });
}

/** Sem centavos, para os números grandes do painel. */
export function dinheiroCurto(v) {
  return 'R$ ' + Math.round(num(v)).toLocaleString('pt-BR');
}


// --------------------------------------------------------------------------
// O mês — a base de tudo, porque é no mês que o rateio faz sentido
// --------------------------------------------------------------------------

/**
 * Fecha um mês inteiro.
 * @param {string} mes      '2027-01'
 * @param {object} ctx      { visitas, gastos, config }
 */
export function fecharMes(mes, ctx) {
  const cfg = { ...CONFIG_PADRAO, ...(ctx.config || {}) };

  const visitas = (ctx.visitas || []).filter(v => mesDe(v.data) === mes && v.hora_fim);
  const gastos  = (ctx.gastos  || []).filter(g => mesDe(g.data) === mes);

  const dias = new Set(visitas.map(v => v.data));
  const diasTrabalhados = dias.size;

  const receita  = visitas.reduce((s, v) => s + receitaVisita(v), 0);
  const recebido = visitas.filter(v => v.recebido).reduce((s, v) => s + receitaVisita(v), 0);
  const horas    = visitas.reduce((s, v) => s + horasVisita(v), 0);

  // Gastos por balde. A gasolina do carro é o caso especial explicado no topo.
  const estimando = cfg.gasolina_modo === 'estimativa';
  const porBalde = { dia: 0, maquina: 0, fixo: 0, equipamento: 0 };
  let gasolinaLancada = 0;

  // Gasto do balde "dia" que tem dono: a caçamba do cliente 4, o ajudante
  // daquela sexta. Esse não se divide entre todo mundo — ele vai inteiro
  // para a margem de quem o causou.
  let diaComDono = 0;

  for (const g of gastos) {
    const cat = categoria(g.categoria);
    if (cat.id === 'gasolina_carro') {
      gasolinaLancada += num(g.valor);
      if (estimando) continue;             // vale a estimativa, não o lançamento
    }
    porBalde[cat.balde] += num(g.valor);
    if (cat.balde === 'dia' && g.cliente_id) diaComDono += num(g.valor);
  }

  // Estimativa da gasolina entra no lugar do lançamento, quando é o modo.
  const gasolinaEstimada = estimando ? num(cfg.gasolina_por_dia) * diasTrabalhados : 0;
  porBalde.dia += gasolinaEstimada;

  const reservas = num(cfg.reserva_equipamento) + num(cfg.reserva_carro);

  // Compra de equipamento NÃO entra no custo do mês: ela é a reserva sendo
  // gasta. Contar as duas afundaria um mês que na verdade só repôs a máquina.
  const custoTotal = porBalde.dia + porBalde.maquina + porBalde.fixo + reservas;
  const lucro = receita - custoTotal;

  return {
    mes, visitas, gastos, diasTrabalhados, horas,
    qtdVisitas: visitas.length,
    receita, recebido, pendente: receita - recebido,
    custoDia: porBalde.dia,
    custoMaquina: porBalde.maquina,
    custoFixo: porBalde.fixo,
    compraEquipamento: porBalde.equipamento,
    gasolinaEstimada, gasolinaLancada, estimando,
    reservas, custoTotal, lucro,

    // os rateios, que o dia, a semana e o cliente reaproveitam
    maquinaPorVisita: visitas.length ? porBalde.maquina / visitas.length : 0,
    fixoPorDia:       diasTrabalhados ? (porBalde.fixo + reservas) / diasTrabalhados : 0,

    // custo de dia SEM dono (gasolina do carro, pedágio), para dividir entre
    // os clientes atendidos. O que tem dono vai direto na margem dele.
    diaPorDia:        diasTrabalhados ? (porBalde.dia - diaComDono) / diasTrabalhados : 0,

    lucroPorHora:   horas ? lucro / horas : 0,
    lucroPorVisita: visitas.length ? lucro / visitas.length : 0,
    lucroPorDia:    diasTrabalhados ? lucro / diasTrabalhados : 0,
  };
}


// --------------------------------------------------------------------------
// Um intervalo qualquer — o dia e a semana saem daqui
// Os rateios vêm do mês de cada data, não deste intervalo: é o mês que
// manda no DAS e no fio de nylon.
// --------------------------------------------------------------------------
export function fecharPeriodo(deISO, ateISO, ctx) {
  const cfg = { ...CONFIG_PADRAO, ...(ctx.config || {}) };
  const dentro = d => d >= deISO && d <= ateISO;

  const visitas = (ctx.visitas || []).filter(v => dentro(v.data) && v.hora_fim);
  const gastos  = (ctx.gastos  || []).filter(g => dentro(g.data));

  const dias = [...new Set(visitas.map(v => v.data))];
  const meses = {};
  const mesDoDia = d => (meses[mesDe(d)] ||= fecharMes(mesDe(d), ctx));

  const receita  = visitas.reduce((s, v) => s + receitaVisita(v), 0);
  const recebido = visitas.filter(v => v.recebido).reduce((s, v) => s + receitaVisita(v), 0);
  const horas    = visitas.reduce((s, v) => s + horasVisita(v), 0);

  // Custos diretos lançados dentro do período (sem a gasolina estimada).
  const estimando = cfg.gasolina_modo === 'estimativa';
  let custoDireto = 0;
  for (const g of gastos) {
    const cat = categoria(g.categoria);
    if (cat.balde !== 'dia') continue;                  // fixo e máquina vêm do rateio
    if (cat.id === 'gasolina_carro' && estimando) continue;
    custoDireto += num(g.valor);
  }
  if (estimando) custoDireto += num(cfg.gasolina_por_dia) * dias.length;

  // Rateio de máquina, por visita, com a taxa do mês de cada visita.
  const custoMaquina = visitas.reduce((s, v) => s + mesDoDia(v.data).maquinaPorVisita, 0);

  // Rateio de fixo + reserva, por dia trabalhado.
  const custoFixo = dias.reduce((s, d) => s + mesDoDia(d).fixoPorDia, 0);

  const custoTotal = custoDireto + custoMaquina + custoFixo;
  const lucro = receita - custoTotal;

  return {
    de: deISO, ate: ateISO, visitas, gastos,
    diasTrabalhados: dias.length, qtdVisitas: visitas.length, horas,
    receita, recebido, pendente: receita - recebido,
    custoDireto, custoMaquina, custoFixo, custoTotal, lucro,
    lucroPorHora: horas ? lucro / horas : 0,
  };
}


// --------------------------------------------------------------------------
// Cliente por cliente — quem paga a conta e quem só dá trabalho
// --------------------------------------------------------------------------
export function porCliente(mes, ctx) {
  const m = fecharMes(mes, ctx);
  const mapa = new Map();

  for (const v of m.visitas) {
    const id = v.cliente_id || '__avulso';
    if (!mapa.has(id)) {
      mapa.set(id, { cliente_id: v.cliente_id || null, visitas: 0, receita: 0, horas: 0, custo: 0 });
    }
    const r = mapa.get(id);
    r.visitas += 1;
    r.receita += receitaVisita(v);
    r.horas   += horasVisita(v);
    // cada visita carrega seu rateio de máquina; o custo do dia (gasolina,
    // fixo e reserva) é dividido entre as visitas feitas naquele dia — dois
    // clientes na mesma segunda pagam meia gasolina cada
    const noDia = m.visitas.filter(x => x.data === v.data).length || 1;
    r.custo += m.maquinaPorVisita + ((m.fixoPorDia + m.diaPorDia) / noDia);
  }

  // gastos diretos do balde "dia" amarrados a um cliente (ajudante, caçamba)
  for (const g of m.gastos) {
    if (!g.cliente_id || !mapa.has(g.cliente_id)) continue;
    if (categoria(g.categoria).balde !== 'dia') continue;
    mapa.get(g.cliente_id).custo += num(g.valor);
  }

  return [...mapa.values()].map(r => ({
    ...r,
    lucro: r.receita - r.custo,
    porHora: r.horas ? (r.receita - r.custo) / r.horas : 0,
    porVisita: r.visitas ? (r.receita - r.custo) / r.visitas : 0,
  })).sort((a, b) => b.lucro - a.lucro);
}


// --------------------------------------------------------------------------
// O que ainda falta medir
//
// Nenhum sistema inventa esses números. Enquanto estiverem em falta, a conta
// do mês está otimista — e a decisão de contratar ajudante é chute.
// --------------------------------------------------------------------------
export function oQueFalta(ctx) {
  const cfg = { ...CONFIG_PADRAO, ...(ctx.config || {}) };
  const visitas = (ctx.visitas || []);
  const gastos  = (ctx.gastos  || []);
  const temCat  = ids => gastos.some(g => ids.includes(g.categoria));

  const semHora = visitas.filter(v => v.hora_fim && !horasVisita(v)).length;

  return [
    {
      ok: visitas.filter(v => horasVisita(v) > 0).length >= 10,
      titulo: 'Hora de chegada e saída de cada visita',
      porque: 'Sem isso não existe lucro por hora, e não dá para saber qual jardim ' +
              'come o seu dia. É a medida que falta para decidir sobre o ajudante.',
      detalhe: semHora
        ? `${semHora} visita(s) registrada(s) sem horário.`
        : `${visitas.filter(v => horasVisita(v) > 0).length} de 10 visitas com horário até agora.`,
    },
    {
      ok: temCat(['gasolina_ferramenta', 'oleo_2t']),
      titulo: 'Gasolina e óleo das ferramentas',
      porque: 'É gasto separado do carro e ainda não foi lançado nenhuma vez. ' +
              'Anote a próxima compra de gasolina de roçadeira e de óleo 2 tempos.',
    },
    {
      ok: temCat(['fio_nylon', 'lamina_corrente']),
      titulo: 'Fio de nylon, lâmina e afiação',
      porque: 'Consome mais do que parece. Lance a próxima compra e anote ' +
              'quanto tempo o rolo durou.',
    },
    {
      ok: num(cfg.reserva_equipamento) > 0,
      titulo: 'Reserva de reposição de equipamento',
      porque: 'Toda roçadeira morre. Preço dela dividido pelos meses que ela aguenta ' +
              'é o que você precisa guardar por mês, mesmo sem nota chegando.',
    },
    {
      ok: num(cfg.reserva_carro) > 0,
      titulo: 'Reserva do carro',
      porque: 'Óleo, pneu, freio, revisão, IPVA e seguro do ano, divididos por 12. ' +
              'Sem isso o mês parece melhor do que é.',
    },
    {
      ok: temCat(['imposto']),
      titulo: 'DAS do MEI',
      porque: 'Lance uma vez por mês. É custo fixo: vence tendo você trabalhado ou não.',
    },
    {
      ok: cfg.gasolina_modo === 'real',
      titulo: 'Confirmar os R$ 20 de gasolina por dia',
      porque: 'Hoje é estimativa. Depois de lançar dois ou três abastecimentos de verdade, ' +
              'troque para o modo real nos Ajustes e veja se o número bate.',
      opcional: true,
    },
  ];
}
