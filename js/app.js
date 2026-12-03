'use strict';

/* ==========================================================================
   Premiação TCG — divisão da pool de League Cup / League Challenge
   Regras oficiais: Play! Pokémon Tournament Rules Handbook (rev. 04/12/2024)
   ========================================================================== */

const CHAVE = 'premiacaoTCG.v1';

const CATEGORIAS = [
  { id: 'junior',  nome: 'Junior'  },
  { id: 'senior',  nome: 'Senior'  },
  { id: 'masters', nome: 'Masters' },
];
const NOME = { junior: 'Junior', senior: 'Senior', masters: 'Masters' };

/* ---------- Categorias por ano de nascimento (handbook 4.2) ----------
   2025: Junior 2013+ · Senior 2009–2012 · Masters 2008-
   2027: Junior 2015+ · Senior 2011–2014 · Masters 2010-
   A cada temporada as faixas andam 1 ano. */
const TEMPORADAS = [2025, 2026, 2027];

function faixas(t) {
  return {
    junior:  { de: t - 12, ate: null },
    senior:  { de: t - 16, ate: t - 13 },
    masters: { de: null,   ate: t - 17 },
  };
}
function textoFaixa(f) {
  if (f.ate === null) return `nascidos em ${f.de} ou depois`;
  if (f.de === null)  return `nascidos em ${f.ate} ou antes`;
  return `nascidos de ${f.de} a ${f.ate}`;
}
function categoriaPorAno(ano, t) {
  if (ano >= t - 12) return 'junior';
  if (ano >= t - 16) return 'senior';
  return 'masters';
}
/* Temporada corre de julho a junho: em dez/2026 estamos na temporada 2027. */
function temporadaAtual() {
  const d = new Date();
  const t = d.getMonth() >= 6 ? d.getFullYear() + 1 : d.getFullYear();
  return Math.min(Math.max(t, TEMPORADAS[0]), TEMPORADAS[TEMPORADAS.length - 1]);
}

/* ---------- Rodadas e top cut por jogadores na categoria (handbook 4.6.3.2) ----------
   [até N jogadores, rodadas suíças, tamanho do top cut] */
const ESTRUTURA = {
  // Variant #2: TCG Swiss Rounds Only (League Challenge)
  challenge: [[8, 3, 0], [16, 4, 0], [32, 5, 0], [64, 6, 0], [128, 7, 0], [256, 8, 0], [512, 9, 0], [Infinity, 10, 0]],
  // Variant #3: TCG Single Day (League Cup)
  cup: [[8, 3, 0], [12, 4, 4], [20, 5, 4], [32, 5, 8], [64, 6, 8], [128, 7, 8], [226, 8, 8], [409, 9, 8], [Infinity, 10, 8]],
};
function estrutura(tipo, n) {
  const linha = ESTRUTURA[tipo].find(r => Math.max(n, 4) <= r[0]);
  return { suico: linha[1], corte: n >= 4 ? linha[2] : 0 };
}

/* ---------- Age-Modified Swiss (handbook 4.3.1.1) ----------
   Devolve os "pods" de pareamento: grupos de categorias que jogam o Swiss juntas. */
function podsDePareamento(n) {
  const J = n.junior, S = n.senior, M = n.masters;
  const tem = id => n[id] > 0;
  const pods = [];
  if (J > 0 && J < 6) {
    if (J + S >= 6) {
      // Junior + Senior juntos; se Masters também for pequeno, junta tudo
      if (M > 0 && M < 6) pods.push(['junior', 'senior', 'masters']);
      else { pods.push(['junior', 'senior'].filter(tem)); if (tem('masters')) pods.push(['masters']); }
    } else {
      pods.push(['junior', 'senior', 'masters'].filter(tem));
    }
  } else {
    if (tem('junior')) pods.push(['junior']);
    const sPequeno = S > 0 && S < 6;
    const mPequeno = M > 0 && M < 6;
    if (sPequeno || mPequeno) pods.push(['senior', 'masters'].filter(tem));
    else { if (tem('senior')) pods.push(['senior']); if (tem('masters')) pods.push(['masters']); }
  }
  return pods.filter(p => p.length);
}

/* ---------- Colocações premiadas (sugestão, não é regra oficial) ----------
   Segue os marcos oficiais: top cut do Cup (4 a partir de 9, 8 a partir de 21)
   e kicker de pontos (3º–4º a partir de 8 jogadores, 5º–8º a partir de 32). */
function vagasAuto(tipo, n) {
  if (n <= 0) return 0;
  if (n < 4) return 1;
  if (n < 8) return 2;
  if (tipo === 'cup') return n <= 20 ? 4 : 8;
  return n < 32 ? 4 : 8;
}

const LIMITES_FAIXA = [1, 2, 4, 8, 16, 32];
const ROTULO_FAIXA = ['1º', '2º', '3º–4º', '5º–8º', '9º–16º', '17º–32º'];
const PERSONAL_PADRAO = [40, 25, 12, 6, 3, 1.5];

function faixasDe(p) {
  const out = [];
  let ini = 1;
  LIMITES_FAIXA.forEach((lim, k) => {
    if (ini > p) return;
    const fim = Math.min(lim, p);
    out.push({ ini, fim, k });
    ini = fim + 1;
  });
  return out;
}
function rotuloPos(ini, fim) { return ini === fim ? `${ini}º` : `${ini}º–${fim}º`; }

/* Pesos por colocação. Modelos: peso = 1 / posição^expoente */
const EXPOENTE = { padrao: 1, equilibrado: 0.6, concentrado: 1.4 };

function pesos(modelo, p, personal, agrupar) {
  const w = [];
  if (modelo === 'personalizado') {
    faixasDe(p).forEach(f => { for (let i = f.ini; i <= f.fim; i++) w.push(Math.max(0, personal[f.k] || 0)); });
    return w;
  }
  for (let i = 1; i <= p; i++) w.push(1 / Math.pow(i, EXPOENTE[modelo]));
  if (agrupar) {
    faixasDe(p).forEach(f => {
      const fatia = w.slice(f.ini - 1, f.fim);
      const media = fatia.reduce((a, b) => a + b, 0) / fatia.length;
      for (let i = f.ini; i <= f.fim; i++) w[i - 1] = media;
    });
  }
  return w;
}

/* Divide a pool (em centavos), arredondando cada prêmio para baixo no múltiplo escolhido. */
function distribuir(poolC, w, multC) {
  const tot = w.reduce((a, b) => a + b, 0);
  if (tot <= 0 || poolC <= 0) return { valores: w.map(() => 0), sobra: Math.max(poolC, 0) };
  const valores = w.map(x => Math.floor((poolC * x / tot) / multC) * multC);
  const sobra = poolC - valores.reduce((a, b) => a + b, 0);
  return { valores, sobra };
}

/* Reparte um valor inteiro (centavos) proporcionalmente a pesos inteiros, sem perder centavos. */
function repartir(totalC, pesosInt) {
  const soma = pesosInt.reduce((a, b) => a + b, 0);
  if (soma === 0) return pesosInt.map(() => 0);
  const base = pesosInt.map(p => Math.floor(totalC * p / soma));
  let resto = totalC - base.reduce((a, b) => a + b, 0);
  const ordem = pesosInt.map((p, i) => [totalC * p / soma - base[i], i]).sort((a, b) => b[0] - a[0]);
  for (let k = 0; resto > 0; k = (k + 1) % ordem.length, resto--) base[ordem[k][1]]++;
  return base;
}

/* ---------- Formatação ---------- */
const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const fmt = c => brl.format(c / 100);
const fmtCurto = c => (c % 100 === 0 ? brl.format(c / 100).replace(/,00$/, '') : brl.format(c / 100));
const pct = x => `${x.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
const centavos = v => Math.max(0, Math.round((parseFloat(v) || 0) * 100));
const inteiro = v => Math.max(0, Math.floor(parseFloat(v) || 0));

/* ---------- Estado / formulário ---------- */
const form = document.getElementById('form');
const PADRAO = { junior: 0, senior: 0, masters: 16 };

function montarJogadores() {
  const box = document.getElementById('jogadores');
  box.innerHTML = CATEGORIAS.map(c => `
    <div class="jog">
      <div><strong>${c.nome}</strong><small id="faixa-${c.id}"></small></div>
      <div class="passo">
        <button type="button" data-passo="${c.id}" data-d="-1" aria-label="Menos um ${c.nome}">−</button>
        <input type="number" name="n_${c.id}" min="0" step="1" value="${PADRAO[c.id]}" inputmode="numeric" aria-label="Jogadores ${c.nome}">
        <button type="button" data-passo="${c.id}" data-d="1" aria-label="Mais um ${c.nome}">+</button>
      </div>
    </div>`).join('');
  box.addEventListener('click', e => {
    const b = e.target.closest('[data-passo]');
    if (!b) return;
    const inp = form.elements[`n_${b.dataset.passo}`];
    inp.value = Math.max(0, inteiro(inp.value) + Number(b.dataset.d));
    atualizar();
  });
}

function montarPersonal() {
  document.getElementById('personal-campos').innerHTML = ROTULO_FAIXA.map((r, k) => `
    <label class="campo"><span>${r}</span>
      <input type="number" name="p${k}" min="0" step="0.5" value="${PERSONAL_PADRAO[k]}" inputmode="decimal">
    </label>`).join('');
}

function montarTemporadas() {
  const sel = document.getElementById('temporada');
  sel.innerHTML = TEMPORADAS.map(t => `<option value="${t}">${t} (jul/${t - 1} – jun/${t})</option>`).join('');
  sel.value = temporadaAtual();
}

function ler() {
  const el = form.elements;
  const tipo = el.tipo.value;
  const t = Number(el.temporada.value);
  const porCat = el.valoresPorCategoria.checked;
  const n = {}, taxaInsc = {};
  CATEGORIAS.forEach(c => {
    n[c.id] = inteiro(el[`n_${c.id}`].value);
    taxaInsc[c.id] = centavos(porCat ? el[`inscricao_${c.id}`].value : el.inscricao.value);
  });
  const booster = centavos(el.booster.value);
  let mult = el.arredondar.value === 'booster' ? (booster || 100) : Number(el.arredondar.value);
  return {
    tipo, t, porCat, n, taxaInsc,
    taxaModo: el.taxaModo.value,
    // % (0–100) no modo "pct"; nos modos em R$, valor em centavos
    taxa: el.taxaModo.value === 'pct'
      ? Math.min(100, Math.max(0, parseFloat(el.taxa.value) || 0))
      : centavos(el.taxa.value),
    custos: centavos(el.custos.value),
    bonus: centavos(el.bonus.value),
    booster, mult,
    arredBooster: el.arredondar.value === 'booster',
    modelo: el.modelo.value,
    vagas: el.vagas.value,
    agrupar: el.agrupar.checked,
    sobraDest: el.sobra.value,
    personal: ROTULO_FAIXA.map((_, k) => parseFloat(el[`p${k}`].value) || 0),
  };
}

/* ---------- Cálculo ---------- */
function calcular(s) {
  const ids = CATEGORIAS.map(c => c.id);
  const total = ids.reduce((a, id) => a + s.n[id], 0);
  const pods = podsDePareamento(s.n);
  const custoCat = repartir(s.custos, ids.map(id => s.n[id]));
  const bonusCat = repartir(s.bonus, ids.map(id => s.n[id]));
  const retTotalCat = s.taxaModo === 'total' ? repartir(s.taxa, ids.map(id => s.n[id])) : null;

  const cats = ids.map((id, i) => {
    const n = s.n[id];
    const bruto = n * s.taxaInsc[id];
    const retencao = s.taxaModo === 'pct' ? Math.round(bruto * s.taxa / 100)
      : s.taxaModo === 'jogador' ? n * s.taxa
      : retTotalCat[i];
    const loja = Math.min(bruto, retencao); // a loja nunca retém mais do que a categoria arrecadou
    const pool = Math.max(0, bruto - loja - custoCat[i] + bonusCat[i]);
    const pod = pods.find(p => p.includes(id)) || [id];
    const nPod = pod.reduce((a, c) => a + s.n[c], 0);
    const est = estrutura(s.tipo, n);
    const suico = estrutura(s.tipo, nPod).suico;
    const auto = vagasAuto(s.tipo, n);
    const vagas = Math.min(n, s.vagas === 'auto' ? auto : Number(s.vagas));
    const w = pesos(s.modelo, vagas, s.personal, s.agrupar);
    const { valores, sobra } = distribuir(pool, w, s.mult);
    if (s.sobraDest === 'primeiro' && valores.length) valores[0] += sobra;
    const sobraFinal = s.sobraDest === 'primeiro' && valores.length ? 0 : sobra;

    // linhas da tabela: por faixa (agrupado/personalizado) ou por posição
    const linhas = [];
    const porFaixa = s.agrupar || s.modelo === 'personalizado';
    if (porFaixa) {
      faixasDe(vagas).forEach(f => {
        const qtd = f.fim - f.ini + 1;
        const v = valores.slice(f.ini - 1, f.fim);
        const iguais = v.every(x => x === v[0]);
        linhas.push({ ini: f.ini, fim: f.fim, qtd, cada: iguais ? v[0] : null, valores: v, soma: v.reduce((a, b) => a + b, 0) });
      });
    } else {
      valores.forEach((v, k) => linhas.push({ ini: k + 1, fim: k + 1, qtd: 1, cada: v, valores: [v], soma: v }));
    }
    return { id, n, bruto, loja, retencao, custo: custoCat[i], bonus: bonusCat[i], pool, pod, nPod, est, suico, auto, vagas, linhas, sobra: sobraFinal };
  });

  return { total, cats, pods };
}

/* ---------- Renderização ---------- */
function boosters(c, s) {
  if (!s.booster) return '';
  const q = Math.floor(c / s.booster);
  const r = c - q * s.booster;
  return `<span class="boost">≈ ${q} booster${q === 1 ? '' : 's'}${r ? ` + ${fmt(r)}` : ''}</span>`;
}

function descRetencao(s) {
  if (s.taxaModo === 'pct') return pct(s.taxa);
  if (s.taxaModo === 'jogador') return `${fmtCurto(s.taxa)} por jogador`;
  return `parte de ${fmtCurto(s.taxa)}`;
}

function renderCategoria(c, s) {
  const f = faixas(s.t)[c.id];
  if (c.n === 0) {
    return `<article class="painel cat vazia"><header><h3>${NOME[c.id]}</h3><span>${textoFaixa(f)}</span></header>
      <div class="corpo">Sem jogadores nesta categoria.</div></article>`;
  }
  const etq = [];
  if (c.pod.length > 1) {
    const outros = c.pod.filter(x => x !== c.id).map(x => NOME[x]).join(' + ');
    etq.push(`<span class="etq laranja" title="Handbook 4.3.1.1: menos de 6 jogadores em alguma categoria">Age-Modified: Swiss com ${outros} (${c.nPod} no pod)</span>`);
  } else {
    etq.push(`<span class="etq">Age-separated</span>`);
  }
  etq.push(`<span class="etq azul">${c.suico} rodadas suíças</span>`);
  etq.push(`<span class="etq azul">${c.est.corte ? `Top ${c.est.corte}` : (s.tipo === 'challenge' ? 'Só suíço (sem top cut)' : 'Sem top cut')}</span>`);
  etq.push(`<span class="etq">${c.vagas} premiado${c.vagas === 1 ? '' : 's'}${s.vagas === 'auto' ? ' (auto)' : ''}</span>`);

  const linhasContas = [
    `<tr><td>${c.n} × ${fmt(s.taxaInsc[c.id])}</td><td>${fmt(c.bruto)}</td></tr>`,
    c.loja ? `<tr class="menos"><td>− Retenção da loja (${descRetencao(s)})</td><td>− ${fmt(c.loja)}</td></tr>` : '',
    c.custo ? `<tr class="menos"><td>− Custos fixos (parte da categoria)</td><td>− ${fmt(c.custo)}</td></tr>` : '',
    c.bonus ? `<tr><td>+ Bônus da loja</td><td>+ ${fmt(c.bonus)}</td></tr>` : '',
    `<tr class="pool"><td>Pool de premiação</td><td>${fmt(c.pool)}</td></tr>`,
  ].join('');

  const medalha = i => (i === 1 ? 'ouro' : i === 2 ? 'prata' : i <= 4 ? 'bronze' : '');
  const linhas = c.linhas.map(l => {
    const perc = c.pool ? (l.soma / c.pool) * 100 : 0;
    const cada = l.cada !== null
      ? `<span class="valor">${fmt(l.cada)}</span>${l.qtd > 1 ? ' <small>cada</small>' : ''}${boosters(l.cada, s)}`
      : l.valores.map(fmt).join(' / ');
    return `<tr class="${medalha(l.ini)}"><td>${rotuloPos(l.ini, l.fim)}</td><td class="num">${cada}</td><td class="num">${pct(perc)}</td></tr>`;
  }).join('');
  const sobra = c.sobra
    ? `<tr class="sobra"><td>Sobra</td><td class="num">${fmt(c.sobra)}</td><td class="num">${s.sobraDest === 'loja' ? 'loja' : 'próximo evento'}</td></tr>`
    : '';

  return `<article class="painel cat">
    <header><h3>${NOME[c.id]}</h3><span>${c.n} jogador${c.n === 1 ? '' : 'es'} · ${textoFaixa(f)}</span></header>
    <div class="corpo">
      <div class="etiquetas">${etq.join('')}</div>
      <table class="contas">${linhasContas}</table>
      ${c.vagas ? `<table class="tabela"><thead><tr><th>Colocação</th><th class="num">Prêmio</th><th class="num">% da pool</th></tr></thead>
        <tbody>${linhas}${sobra}</tbody></table>` : ''}
    </div>
  </article>`;
}

function renderResumo(r, s) {
  const soma = k => r.cats.reduce((a, c) => a + c[k], 0);
  const premios = r.cats.reduce((a, c) => a + c.linhas.reduce((b, l) => b + l.soma, 0), 0);
  const sobra = soma('sobra');
  const loja = soma('loja') + (s.sobraDest === 'loja' ? sobra : 0);
  document.getElementById('resumo').innerHTML = `
    <div class="kpi"><span>Jogadores</span><strong>${r.total}</strong></div>
    <div class="kpi"><span>Arrecadado</span><strong>${fmt(soma('bruto'))}</strong></div>
    <div class="kpi"><span>Fica com a loja</span><strong>${fmt(loja)}</strong></div>
    <div class="kpi destaque"><span>Distribuído em prêmios</span><strong>${fmt(premios)}</strong></div>`;
}

function renderAvisos(r, s) {
  const av = [];
  if (r.total > 0 && r.total < 4) av.push(['', `Mínimo oficial: <strong>4 competidores</strong> (handbook 4.3.1). Com ${r.total}, o torneio seria reportado como cancelado.`]);
  const combinados = r.pods.filter(p => p.length > 1);
  if (combinados.length) {
    av.push(['info', `<strong>Age-Modified Swiss:</strong> ${combinados.map(p => p.map(x => NOME[x]).join(' + ')).join(' e ')} dividem os pareamentos do Swiss, mas cada categoria tem sua própria classificação${s.tipo === 'cup' ? ' e top cut' : ''} — a premiação continua separada.`]);
  }
  const estourou = r.cats.filter(c => c.retencao > c.bruto);
  if (estourou.length) av.push(['', `A retenção (${descRetencao(s)}) é maior que o arrecadado em ${estourou.map(c => NOME[c.id]).join(', ')}: a loja fica com tudo e a pool dessa categoria zera.`]);
  if (s.modelo === 'personalizado' && s.personal.every(x => x <= 0)) av.push(['', 'Os pesos personalizados estão todos zerados.']);
  if (s.arredBooster && !s.booster) av.push(['', 'Informe o preço do booster para arredondar em boosters inteiros (usando R$ 1 por enquanto).']);
  const pequenos = r.cats.filter(c => c.n > 0 && c.pool > 0 && c.vagas > 0 && c.linhas.some(l => l.soma === 0));
  if (pequenos.length) av.push(['', `Em ${pequenos.map(c => NOME[c.id]).join(', ')} a pool é pequena demais para o arredondamento escolhido: algumas colocações ficaram com R$ 0. Reduza o arredondamento ou as colocações premiadas.`]);
  document.getElementById('avisos').innerHTML = av.map(([cl, t]) => `<div class="aviso ${cl}">${t}</div>`).join('');
}

function textoParaCopiar(r, s) {
  const titulo = s.tipo === 'cup' ? 'League Cup' : 'League Challenge';
  const linhas = [`${titulo} — Premiação (temporada ${s.t})`];
  if (!s.porCat) linhas.push(`Inscrição: ${fmtCurto(s.taxaInsc.masters)} · ${r.total} jogadores`);
  else linhas.push(`${r.total} jogadores`);
  r.cats.filter(c => c.n > 0).forEach(c => {
    linhas.push('');
    linhas.push(`${NOME[c.id].toUpperCase()} (${c.n}${s.porCat ? `, inscrição ${fmtCurto(s.taxaInsc[c.id])}` : ''}) — pool ${fmt(c.pool)}`);
    c.linhas.forEach(l => {
      const v = l.cada !== null ? `${fmtCurto(l.cada)}${l.qtd > 1 ? ' cada' : ''}` : l.valores.map(fmtCurto).join(' / ');
      const b = s.booster && l.cada !== null ? ` (≈ ${Math.floor(l.cada / s.booster)} boosters)` : '';
      linhas.push(`${rotuloPos(l.ini, l.fim)}: ${v}${b}`);
    });
  });
  return linhas.join('\n');
}

function renderTabelas(s) {
  const f = faixas(s.t);
  document.querySelectorAll('.tmp-atual').forEach(e => (e.textContent = s.t));
  document.getElementById('tabela-categorias').innerHTML =
    `<thead><tr><th>Categoria</th><th>Ano de nascimento</th></tr></thead><tbody>` +
    CATEGORIAS.map(c => `<tr><td>${c.nome}</td><td>${textoFaixa(f[c.id]).replace('nascidos ', '')}</td></tr>`).join('') + '</tbody>';
  CATEGORIAS.forEach(c => (document.getElementById(`faixa-${c.id}`).textContent = textoFaixa(f[c.id])));

  const tab = ESTRUTURA[s.tipo];
  let ini = 4;
  const corpo = tab.map(([ate, suico, corte]) => {
    const faixa = ate === Infinity ? `${ini}+` : `${ini}–${ate}`;
    const atual = CATEGORIAS.some(c => s.n[c.id] >= Math.max(ini, 4) && s.n[c.id] <= ate && s.n[c.id] > 0) ? 'atual' : '';
    ini = ate + 1;
    return `<tr class="${atual}"><td>${faixa}</td><td class="num">${suico}</td><td class="num">${corte ? `Top ${corte}` : '—'}</td></tr>`;
  }).join('');
  document.getElementById('tabela-estrutura').innerHTML =
    `<thead><tr><th>Jogadores na categoria</th><th class="num">Suíço</th><th class="num">Top cut</th></tr></thead><tbody>${corpo}</tbody>`;
  document.getElementById('dica-estrutura').textContent = s.tipo === 'cup'
    ? 'League Cup usa o Variant #3 (TCG Single Day): Swiss + top cut eliminatório. Linhas destacadas = faixas das suas categorias.'
    : 'League Challenge usa o Variant #2 (TCG Swiss Rounds Only): só rodadas suíças, sem top cut. Linhas destacadas = faixas das suas categorias.';
  document.getElementById('dica-tipo').textContent = s.tipo === 'cup'
    ? 'Evento maior da liga, com top cut a partir de 9 jogadores na categoria.'
    : 'Evento menor da liga: somente rodadas suíças, sem top cut.';
}

function atualizar() {
  const s = ler();
  document.getElementById('valores-cat').hidden = !s.porCat;
  document.getElementById('personal').hidden = s.modelo !== 'personalizado';
  ajustarCampoRetencao(s.taxaModo);
  const r = calcular(s);
  document.getElementById('total-jog').innerHTML = `Total: <strong>${r.total}</strong> jogadores`;
  renderTabelas(s);
  renderResumo(r, s);
  renderAvisos(r, s);
  document.getElementById('categorias').innerHTML = r.cats.map(c => renderCategoria(c, s)).join('');
  atualizarQual();
  salvar();
  return { r, s };
}

/* % aparece como sufixo (10 %); R$ como prefixo (R$ 10) */
function ajustarCampoRetencao(modo) {
  const caixa = document.getElementById('taxa-caixa');
  const un = document.getElementById('taxa-un');
  const inp = document.getElementById('taxa');
  const ehPct = modo === 'pct';
  un.textContent = ehPct ? '%' : 'R$';
  caixa.classList.toggle('sufixo', ehPct);
  if (ehPct) { caixa.appendChild(un); inp.max = '100'; inp.step = '0.5'; }
  else { caixa.prepend(un); inp.removeAttribute('max'); inp.step = '0.01'; }
}

function atualizarQual() {
  const t = Number(form.elements.temporada.value);
  const ano = parseInt(document.getElementById('ano-nasc').value, 10);
  const out = document.getElementById('qual-resultado');
  if (!ano || ano < 1900 || ano > 2100) { out.textContent = ''; return; }
  out.textContent = `${NOME[categoriaPorAno(ano, t)]} na temporada ${t}`;
}

/* ---------- Persistência (localStorage) ---------- */
function salvar() {
  const dados = {};
  for (const el of form.elements) {
    if (!el.name) continue;
    if (el.type === 'radio') { if (el.checked) dados[el.name] = el.value; }
    else if (el.type === 'checkbox') dados[el.name] = el.checked;
    else dados[el.name] = el.value;
  }
  try { localStorage.setItem(CHAVE, JSON.stringify(dados)); } catch (_) { /* modo privado */ }
}
function carregar() {
  let dados;
  try { dados = JSON.parse(localStorage.getItem(CHAVE) || 'null'); } catch (_) { dados = null; }
  if (!dados) return;
  for (const el of form.elements) {
    if (!el.name || !(el.name in dados)) continue;
    if (el.type === 'radio') el.checked = el.value === dados[el.name];
    else if (el.type === 'checkbox') el.checked = !!dados[el.name];
    else el.value = dados[el.name];
  }
}

/* ---------- Início ---------- */
montarTemporadas();
montarJogadores();
montarPersonal();
carregar();

form.addEventListener('input', atualizar);
form.addEventListener('change', atualizar);
document.getElementById('ano-nasc').addEventListener('input', atualizarQual);

document.getElementById('restaurar').addEventListener('click', () => {
  try { localStorage.removeItem(CHAVE); } catch (_) { /* ignora */ }
  location.reload();
});
document.getElementById('imprimir').addEventListener('click', () => window.print());
document.getElementById('copiar').addEventListener('click', async () => {
  const { r, s } = atualizar();
  const txt = textoParaCopiar(r, s);
  try { await navigator.clipboard.writeText(txt); }
  catch (_) {
    const ta = Object.assign(document.createElement('textarea'), { value: txt });
    document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
  }
  const aviso = document.getElementById('copiado');
  aviso.hidden = false;
  setTimeout(() => (aviso.hidden = true), 1800);
});

atualizar();
