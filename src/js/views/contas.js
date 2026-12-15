/* ==========================================================================
   VISTA — CONTAS

   As contas de trading do aluno. As de avaliação e as financiadas têm um
   painel de progresso: a fase em que estão, quanto falta para o objetivo,
   quanto resta da perda diária e da perda máxima, os dias de operação, a
   consistência e, numa conta financiada, quando é o próximo saque, quanto
   se pode levantar e quanto fica para o trader. Também os custos da conta
   contra o que já chegou ao bolso. As regras configura-as o próprio trader
   (core/desafio.js faz as contas).
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, ui = KA.ui, st = KA.state, ct = KA.contasTrading, df = KA.desafio;

  const COM_REGRAS = ['Avaliação', 'Financiada'];

  const dinheiro = (v, moeda) => {
    const s = Math.round(Math.abs(v)).toLocaleString('pt-PT', { useGrouping: 'always' });
    return `${v < 0 ? '−' : ''}${s} ${moeda || 'USD'}`;
  };

  const ESTADO = {
    'em-curso': ['Em curso', 'b'],
    cumprida: ['Objetivo cumprido', 'g'],
    saque: ['Saque disponível', 'g'],
    violada: ['Regra violada', 'r']
  };

  /* Um medidor: rótulo, barra e o texto do que falta. */
  const medidor = (rotulo, pct, texto, tom, dica) => `
    <div class="dsf-med">
      <div class="row"><span class="small">${u.esc(rotulo)}${ui.info(dica)}</span><span class="small num push">${texto}</span></div>
      <span class="bar ${tom || ''}"><i style="width:${u.clamp(pct, 0, 100).toFixed(1)}%"></i></span>
    </div>`;

  /** As operações desta conta e de onde vêm os números (a conta ligada ou o journal). */
  const operacoes = (c) => (KA.conta && KA.conta.operacoesDaConta ? KA.conta.operacoesDaConta(c)
    : { trades: st.db.trades.filter((t) => t.contaId === c.id), fonte: 'journal' });

  /** A linha que diz de onde vêm os números do cartão. */
  function fonteHtml(c, f) {
    if (f.fonte === 'conta') {
      const fora = f.trades.filter((t) => t.soNaConta).length;
      return `<p class="conta-fonte" data-fonte="conta">${u.icon('ligar', 13)} Calculado com os números da conta ligada${
        fora ? ` · inclui ${fora} posição(ões) que não estão no journal` : ''}.</p>`;
    }
    return `<p class="conta-fonte" data-fonte="journal">${u.icon('journal', 13)} Calculado com o que registaste no journal${
      COM_REGRAS.includes(c.tipo) ? '. Liga a conta para o terminal confirmar os limites com a corretora' : ''}.</p>`;
  }

  function painelDesafio(c) {
    const d = c.desafio;
    const trades = operacoes(c).trades;
    const r = df.calcular(d, trades);
    const m = c.moeda || 'USD';
    const $ = (v) => dinheiro(v, m);
    const [estNome, estCor] = ESTADO[r.estado];

    const fases = `<ol class="dsf-fases">${d.fases.map((f, i) =>
      `<li class="${i < d.faseAtual ? 'feita' : i === d.faseAtual ? 'agora' : ''}"><span>${i + 1}</span>${u.esc(f.nome)}${f.alvoPct ? ` <small>${d.unidade === 'dinheiro' ? $(d.tamanho * f.alvoPct / 100) : f.alvoPct + '%'}</small>` : ''}</li>`).join('')}</ol>`;

    const avisos = [];
    if (r.violacao) avisos.push(['erro', `${r.violacao.regra === 'diaria'
      ? `A ${u.dataCurta(r.violacao.dia)} a perda do dia foi de ${$(r.violacao.valor)}, acima do limite de ${$(r.violacao.limite)}.`
      : `A ${u.dataCurta(r.violacao.dia)} o saldo desceu a ${$(r.violacao.valor)}, abaixo da perda máxima (${$(r.violacao.limite)}).`}
      Na maior parte das mesas isto encerra a conta. Confirma no painel da tua mesa.`]);
    if (r.acimaContratos) avisos.push(['aviso', `${r.acimaContratos} operação(ões) desta fase passaram o limite de ${d.maxContratos} contratos.`]);

    const objetivo = !r.financiada ? `
      <div class="dsf-alvo">
        <div class="row"><b>${u.esc(r.fase.nome)}: objetivo de ${d.unidade === 'dinheiro' ? $(r.alvo.valor) : r.fase.alvoPct + '%'}</b>
          <span class="push num ${r.lucroFase >= 0 ? 'win' : 'loss'}">${$(r.lucroFase)} de ${$(r.alvo.valor)}</span></div>
        <span class="bar win dsf-barra"><i style="width:${r.alvo.pct.toFixed(1)}%"></i></span>
        <p class="small">${r.cumprida
          ? `Cumpriste o objetivo desta fase. ${r.proxima ? `Quando a mesa confirmar, passa à ${u.esc(r.proxima.nome.toLowerCase())}.` : ''}`
          : `Para passar: ${u.esc(r.pendentes.join(' · ') || 'continua')}.`}</p>
      </div>` : '';

    const sq = r.saque;
    const saque = r.financiada ? `
      <div class="dsf-alvo">
        <div class="row"><b>Próximo saque <span class="small">· ${u.esc(sq.frequencia)}</span></b>
          <span class="push small">${sq.elegivel ? 'Podes pedir já' : sq.diasFaltam ? `daqui a ${sq.diasFaltam} dia(s), a ${u.dataCurta(sq.proximaData)}` : 'faltam requisitos'}</span></div>
        <div class="dsf-saque">
          <div><span class="small">Podes levantar</span><b class="num ${sq.sacavel > 0 ? 'win' : ''}">${$(sq.sacavel)}</b>
            ${d.saqueMax && sq.disponivel > d.saqueMax ? `<span class="small">máximo por saque</span>` : ''}</div>
          <div><span class="small">A tua parte (${sq.divisaoPct}%)</span><b class="num">${$(sq.teu)}</b></div>
          <div><span class="small">Lucro desde o último saque</span><b class="num ${sq.lucro >= 0 ? 'win' : 'loss'}">${$(sq.lucro)}</b></div>
        </div>
        <ul class="dsf-req">${sq.requisitos.map((q) =>
          `<li class="${q.ok ? 'ok' : ''}">${u.icon(q.ok ? 'check' : 'clock', 14)}<span>${u.esc(q.nome)}</span><span class="small push">${u.esc(q.detalhe)}</span></li>`).join('')}</ul>
        ${(d.saques || []).length ? `<div class="dsf-saques mt-3">
          <span class="flabel">Saques</span>
          ${d.saques.slice().reverse().map((s, i) => {
            const idx = d.saques.length - 1 - i;
            return `<div class="row"><span class="small num">${u.dataCurta(s.data)}</span><span class="num">${$(s.valor)}</span>
              ${s.recebidoEm ? `<span class="tag g push">Recebido ${$(s.recebido || 0)} a ${u.dataCurta(s.recebidoEm)}</span>`
                : `<button class="btn sm ghost push" data-dsf-recebido="${c.id}|${idx}">Marcar recebido</button>`}</div>`;
          }).join('')}
          <p class="small mt-3">Levantado ${$(sq.total)} · recebido ${$(sq.recebido)}${sq.diasAteReceber != null ? ` · demora média ${u.fmt(sq.diasAteReceber, 1)} dia(s) até chegar` : ''}${sq.porReceber ? ` · ${sq.porReceber} por receber` : ''}</p>
        </div>` : ''}
      </div>` : '';

    const pd = r.perdaDiaria, pm = r.perdaMaxima;
    const dicaMax = pm.tipo === 'estatico'
      ? `Limite fixo de ${d.perdaMaxPct}% do saldo inicial: a linha fica em ${$(pm.piso)}.`
      : `Limite de ${d.perdaMaxPct}% que sobe com o ${pm.tipo === 'intradiario' ? 'melhor saldo durante o dia' : 'melhor saldo de fecho do dia'}${d.paraNoInicial !== false ? ', até ao saldo inicial' : ''}. Linha atual: ${$(pm.piso)}.`
        + (pm.tipo === 'intradiario' ? ' O terminal só vê as operações fechadas: numa conta intradiária, o pico de uma posição aberta também sobe a linha, por isso a margem real pode ser menor.' : '');
    const medidores = `<div class="dsf-meds">
      ${pd ? medidor('Perda diária hoje', pd.pct, `${$(pd.resta)} de margem`, pd.pct >= 70 ? 'loss' : '',
        `Limite de ${d.perdaDiariaPct}% ${d.baseDiaria === 'inicial' ? 'do saldo inicial' : 'do saldo de fecho de ontem'}. Conta só as operações fechadas: as posições abertas também pesam nas mesas que medem pelo capital.`) : ''}
      ${medidor(`Perda máxima · ${df.DRAWDOWNS[pm.tipo] ? df.DRAWDOWNS[pm.tipo].toLowerCase() : 'móvel'}`, pm.pct,
        `${$(Math.max(0, pm.distancia))} até ao limite`, pm.pct >= 70 ? 'loss' : '', dicaMax)}
      ${!r.financiada && r.diasMin ? medidor('Dias de operação', r.diasOperados / r.diasMin * 100, `${r.diasOperados} de ${r.diasMin}`, r.diasOperados >= r.diasMin ? 'win' : '',
        'Dias diferentes com pelo menos uma operação fechada nesta fase.') : ''}
      ${r.consistencia ? medidor('Consistência', r.consistencia.pct / r.consistencia.limite * 100, `melhor dia ${u.fmt(r.consistencia.pct, 0)}% (máx. ${r.consistencia.limite}%)`,
        r.consistencia.ok ? 'win' : 'loss',
        `O melhor dia não pode valer mais do que ${r.consistencia.limite}% do lucro.${r.consistencia.ok ? '' : ` Precisas de mais ${$(r.consistencia.falta)} de lucro noutros dias.`}`) : ''}
    </div>`;

    const custos = r.custos ? `<div class="dsf-custos mt-4">
      <div><span class="small">Gasto na conta</span><b class="num">${$(r.custos.total)}</b>
        <span class="small">${d.custoMensal ? `${r.custos.meses} mês(es) de mensalidade` : 'preço único'}${d.custoInicial ? ' + ativação' : ''}</span></div>
      <div><span class="small">Recebido em saques</span><b class="num">${$(r.custos.recebido)}</b></div>
      <div><span class="small">Resultado líquido</span><b class="num ${r.custos.liquido >= 0 ? 'win' : 'loss'}">${$(r.custos.liquido)}</b></div>
    </div>` : '';

    const acoes = `<div class="row mt-4">
      ${r.cumprida && r.proxima ? `<button class="btn sm pri" data-dsf-avancar="${c.id}">Passar à ${u.esc(r.proxima.nome.toLowerCase())}</button>` : ''}
      ${r.financiada ? `<button class="btn sm ${sq.elegivel ? 'pri' : ''}" data-dsf-saque="${c.id}">Registar saque</button>` : ''}
      <button class="btn sm ghost" data-dsf-config="${c.id}">Editar regras</button>
    </div>`;

    return `
      <div class="dsf-topo"><span class="tag ${estCor}">${estNome}</span>
        <span class="small">Saldo ${$(r.saldo)} · ${r.diasOperados} dia(s) operados desde ${u.dataCurta(r.inicio)}</span></div>
      ${fases}
      ${avisos.map(([tom, txt]) => `<p class="msg mt-3" data-tom="${tom}">${txt}</p>`).join('')}
      ${objetivo}${saque}${medidores}${custos}
      ${r.estimadas ? `<p class="small mt-3">${u.plural(r.estimadas, 'operação foi calculada', 'operações foram calculadas')} pelo R e pelo risco, sem o valor em dinheiro. Escreve o resultado em ${u.esc(m)} no registo para o número ficar exato.</p>` : ''}
      ${r.semDinheiro ? `<p class="small mt-3">${u.plural(r.semDinheiro, 'operação desta fase não tem', 'operações desta fase não têm')} resultado em dinheiro nem risco e ${r.semDinheiro === 1 ? 'fica' : 'ficam'} fora destas contas. <button class="lig" data-dsf-config="${c.id}">Escrever o risco habitual</button></p>` : ''}
      ${acoes}`;
  }

  /** A ligação desta conta: recebe posições, ou ainda não. */
  function ligacao(c) {
    if (!KA.nuvem.ativa() || c.plataforma === 'Outra') return '';
    if (c.plataforma && !ct.COM_LIGACAO.includes(c.plataforma)) {
      return `<p class="small mt-3">A ${u.esc(c.plataforma)} não tem ligação automática. Exporta o CSV e junta-o em
        <a href="#/journal">Trading Journal</a> → Importar histórico, escolhendo esta conta.</p>`;
    }
    const num = String(c.numero || '').replace(/\s/g, '');
    const ops = num && KA.conta.ops ? KA.conta.ops().filter((o) => o.conta === num) : [];
    if (ops.length) {
      const ultima = ops.map((o) => o.fecho).sort().pop();
      return `<p class="msg mt-3" data-tom="ok">${u.icon('ligar', 14)} Ligada${c.plataforma ? ' por ' + u.esc(c.plataforma) : ''} · ${ops.length} posição(ões) recebidas
        · última a ${u.esc(u.dataCurta(String(ultima).slice(0, 10)))}.
        <button class="btn sm ghost" data-conta-ligar="${c.id}">Ver ligação</button></p>`;
    }
    return `<div class="dsf-vazio mt-3"><p><b>Liga esta conta${c.plataforma ? ' ao ' + u.esc(c.plataforma) : ''}.</b>
        As operações entram sozinhas no journal e o terminal confere o que registas com o que a corretora executou.
        ${num ? '' : 'Junta primeiro o número da conta em Editar.'}</p>
      <button class="btn sm pri" data-conta-ligar="${c.id}">${u.icon('ligar', 14)}Ligar ao terminal</button></div>`;
  }

  function cartao(c) {
    const f = operacoes(c);
    const trades = f.trades.filter((t) => !t.aberta);
    const valores = trades.map((t) => (c.desafio ? df.dinheiro(t, c.desafio) : (t.usd != null ? { valor: Number(t.usd) } : null)));
    const usd = valores.reduce((a, v) => a + (v ? v.valor || 0 : 0), 0);
    const estimado = valores.some((v) => v && v.estimado);
    const r = trades.reduce((a, t) => a + (Number(t.r) || 0), 0);
    const comRegras = COM_REGRAS.includes(c.tipo);
    return `<section class="panel mb-4 conta-cartao" data-conta-id="${u.esc(c.id)}">
      <div class="phead"><h3>${u.esc(c.nome)}</h3>
        <span class="meta">${u.esc([c.tipo, c.plataforma !== 'Outra' && c.plataforma, c.corretora, c.numero && 'nº ' + c.numero].filter(Boolean).join(' · '))}</span>
        <div class="row push"><button class="btn sm ghost" data-conta-editar="${c.id}">Editar</button></div></div>
      <div class="pbody">
        <div class="stats">
          ${ui.stat({ rotulo: 'Operações', valor: String(trades.length) })}
          ${ui.stat({ rotulo: 'Resultado', valor: u.R(r), cor: r >= 0 ? 'win' : 'loss' })}
          ${ui.stat({ rotulo: estimado ? 'Em dinheiro (com estimativa)' : 'Em dinheiro', valor: dinheiro(usd, c.moeda), cor: usd >= 0 ? 'win' : 'loss' })}
          ${c.saldoInicial ? ui.stat({ rotulo: 'Saldo', valor: dinheiro(c.saldoInicial + usd, c.moeda), dica: `Saldo inicial de ${dinheiro(c.saldoInicial, c.moeda)} mais o resultado das operações registadas.` }) : ''}
        </div>
        ${trades.length || f.fonte === 'conta' ? fonteHtml(c, f) : ''}
        ${ligacao(c)}
        ${comRegras ? (c.desafio ? `<div class="mt-4">${painelDesafio(c)}</div>`
          : `<div class="dsf-vazio mt-4"><p><b>Acompanha esta ${c.tipo === 'Avaliação' ? 'avaliação' : 'conta financiada'}.</b>
              Configura as regras da tua mesa (objetivo, perda diária, perda máxima, dias, saques e custos) e o terminal mostra o que falta
              para a próxima fase ou para o próximo saque.</p>
              <button class="btn sm pri" data-dsf-config="${c.id}">Configurar regras</button></div>`) : ''}
      </div></section>`;
  }

  KA.views.contas = {
    titulo: 'Contas',
    sub: () => 'As tuas contas, avaliações e contas financiadas',
    abas: () => `<nav class="seg" aria-label="Contas">${[['contas', 'cofre', 'As contas'], ['mesas', 'edificio', 'Mesas']]
      .map(([id, icone, nome]) => `<button data-ir="${id}">${u.icon(icone)}${nome}</button>`).join('')}</nav>`,
    acoes: () => `<button class="btn" data-acao="ligar">${u.icon('ligar')}Ligar plataforma</button>
      <button class="btn pri" data-acao="nova">${u.icon('plus')}Nova conta</button>`,

    render() {
      const contas = ct.lista();
      if (!contas.length) return ui.vazio({
        titulo: 'Ainda não tens contas',
        texto: 'Cria uma conta para cada sítio onde operas: a conta real, a avaliação de uma mesa, a demo. Nas avaliações e nas contas financiadas, o terminal acompanha o progresso até à próxima fase ou ao próximo saque.',
        acao: `<button class="btn pri" data-acao="nova">${u.icon('plus')}Nova conta</button> <button class="btn" data-ir="mesas">Ver as mesas</button>`
      });
      const ordem = (c) => (COM_REGRAS.includes(c.tipo) ? 0 : 1);
      return contas.slice().sort((a, b) => ordem(a) - ordem(b)).map(cartao).join('')
        + `<p class="small">As regras de cada mesa mudam com o tempo. Os modelos trazem valores típicos para começar: confirma os números com a tua mesa.</p>`;
    },

    /** A conta a mostrar ao abrir a página, quando se chega pelo cartão da coluna. */
    foco: null,

    montar(el) {
      if (this.foco) {
        const id = this.foco;
        this.foco = null;
        /* Depois do desenho, que põe a página no topo. */
        requestAnimationFrame(() => {
          const s = u.$$('[data-conta-id]', el).find((x) => x.dataset.contaId === id);
          if (!s) return;
          s.scrollIntoView({ block: 'start', behavior: 'instant' });
          s.classList.add('em-foco');
          setTimeout(() => s.classList.remove('em-foco'), 1600);
        });
      }
      el.addEventListener('click', (e) => {
        const cfg = e.target.closest('[data-dsf-config]');
        if (cfg) return this.configurar(ct.porId(cfg.dataset.dsfConfig));
        const lg = e.target.closest('[data-conta-ligar]');
        if (lg) {
          const c = ct.porId(lg.dataset.contaLigar);
          if (!String(c.numero || '').trim()) return this.editarConta(c);
          return KA.views.ligar.abrir(c.plataforma);
        }
        const ed = e.target.closest('[data-conta-editar]');
        if (ed) return this.editarConta(ct.porId(ed.dataset.contaEditar));
        const av = e.target.closest('[data-dsf-avancar]');
        if (av) {
          const c = ct.porId(av.dataset.dsfAvancar);
          const prox = c.desafio.fases[c.desafio.faseAtual + 1];
          return ui.confirmar(`Passar à ${prox.nome.toLowerCase()}`, c.nome, () => {
            df.avancar(c.desafio);
            st.guardar(); KA.app.render(true);
            u.toast(`${c.nome}: começou a ${prox.nome.toLowerCase()}. A contagem recomeça hoje.`);
          }, { botao: 'Passar de fase', classe: 'pri', manter: 'Cancelar',
               corpo: 'Faz isto quando a mesa confirmar a passagem. O objetivo, os dias e os limites recomeçam a contar a partir de hoje.' });
        }
        const sq = e.target.closest('[data-dsf-saque]');
        if (sq) return this.saque(ct.porId(sq.dataset.dsfSaque));
        const rc = e.target.closest('[data-dsf-recebido]');
        if (rc) {
          const [id, i] = rc.dataset.dsfRecebido.split('|');
          return this.recebido(ct.porId(id), Number(i));
        }
      });
    },

    acao(nome) {
      if (nome === 'nova') this.editarConta(null);
      if (nome === 'ligar') KA.views.ligar.abrir();
    },

    /**
     * Criar ou editar uma conta: os dados da plataforma e da corretora.
     * @param {object} [inicio]: o que já vem escrito numa conta nova, quando se parte de uma mesa.
     */
    editarConta(c, inicio) {
      const de = c || inicio || {}, val = (k, padrao) => u.esc(de[k] != null ? String(de[k]) : padrao || '');
      ui.modal({
        titulo: c ? 'Editar conta' : inicio ? `Conta na ${inicio.corretora}` : 'Nova conta',
        sub: 'Os dados estão no e-mail que a corretora ou a mesa te enviou ao abrir a conta.',
        corpo: `<div class="two">
            <div class="fgroup"><label for="ecNome">Nome</label><input id="ecNome" class="inp" value="${val('nome')}" placeholder="FTMO 100k, XM real…"></div>
            <div class="fgroup"><label for="ecTipo">Tipo</label><select id="ecTipo" class="inp">${ui.opcoes(ct.TIPOS, de.tipo || 'Avaliação')}</select></div></div>
          <div class="two">
            <div class="fgroup"><label for="ecPlataforma">Plataforma</label><select id="ecPlataforma" class="inp">${ui.opcoes(ct.PLATAFORMAS, de.plataforma || 'MT5')}</select></div>
            <div class="fgroup"><label for="ecCorretora">Corretora ou mesa</label><input id="ecCorretora" class="inp" value="${val('corretora')}" placeholder="FTMO, XM, IC Markets…"></div></div>
          <div class="two">
            <div class="fgroup"><label for="ecMercado">Mercado</label><select id="ecMercado" class="inp">${ui.opcoes(ct.MERCADOS, ct.mercado(de) || 'CFD')}</select>
              <p class="small" id="ecMercadoNota"></p></div><div></div></div>
          <div class="two">
            <div class="fgroup"><label for="ecNumero">Número da conta (login)</label><input id="ecNumero" class="inp num" value="${val('numero')}" placeholder="12345678"></div>
            <div class="fgroup"><label for="ecServidor">Servidor</label><input id="ecServidor" class="inp" value="${val('servidor')}" placeholder="FTMO-Demo, XMGlobal-Real 5…"></div></div>
          <div class="two">
            <div class="fgroup"><label for="ecSaldo">Saldo inicial</label><input id="ecSaldo" class="inp num" type="number" min="0" step="any" value="${val('saldoInicial')}" placeholder="10000"></div>
            <div class="fgroup"><label for="ecMoeda">Moeda</label><input id="ecMoeda" class="inp" value="${val('moeda', 'USD')}" maxlength="3"></div></div>
          <p class="small">Nunca pedimos a senha da conta. O número liga as operações à conta certa: com a ligação ao MT5, MT4, cTrader ou NinjaTrader, elas entram aqui sozinhas.</p>
          <p class="msg" id="ecErro" data-tom="erro"></p>`,
        rodape: `<button class="btn pri" data-sim>${c ? 'Guardar' : 'Criar conta'}</button><button class="btn ghost" data-fechar>Cancelar</button>`,
        aoMontar: (m) => (m.querySelector('[data-sim]').addEventListener('click', () => {
          const v = (id) => u.$('#' + id, m).value.trim();
          try {
            if (c) {
              c.mercado = v('ecMercado');
              if (!v('ecNome')) throw new Error('Dá um nome à conta.');
              Object.assign(c, { nome: v('ecNome'), tipo: v('ecTipo'), plataforma: v('ecPlataforma'), corretora: v('ecCorretora'),
                servidor: v('ecServidor'), numero: v('ecNumero'), moeda: v('ecMoeda').toUpperCase(),
                saldoInicial: Number(v('ecSaldo')) > 0 ? Number(v('ecSaldo')) : null });
            } else {
              const nova = ct.nova({ nome: v('ecNome'), tipo: v('ecTipo'), plataforma: v('ecPlataforma'), corretora: v('ecCorretora'),
                servidor: v('ecServidor'), numero: v('ecNumero'), moeda: v('ecMoeda'), saldoInicial: v('ecSaldo'), mercado: v('ecMercado') });
              if (COM_REGRAS.includes(nova.tipo)) {
                st.guardar(); ui.fechar();
                if (KA.app.atual === 'mesas') KA.app.ir('contas'); else KA.app.render(true);
                return this.configurar(nova);
              }
              /* Uma conta de uma plataforma com ligação: segue logo para o guia da ligação. */
              if (ct.COM_LIGACAO.includes(nova.plataforma)) {
                st.guardar(); ui.fechar();
                u.toast(`Conta "${nova.nome}" criada. Agora liga-a ao terminal.`);
                return KA.views.ligar.abrir(nova.plataforma);
              }
            }
            st.guardar(); ui.fechar(); KA.app.render(true);
          } catch (err) { u.$('#ecErro', m).textContent = err.message; }
        }), this.ligarMercado(m, !!(c && c.mercado)))
      });
    },

    /** Enquanto a pessoa não escolhe o mercado à mão, segue a plataforma e o nome da mesa. */
    ligarMercado(m, escolhido) {
      const sel = u.$('#ecMercado', m), nota = u.$('#ecMercadoNota', m);
      let mao = escolhido;
      const ver = () => {
        const v = (id) => u.$('#' + id, m).value;
        const det = ct.detetarMercado({ nome: v('ecNome'), plataforma: v('ecPlataforma'), corretora: v('ecCorretora'), servidor: v('ecServidor') });
        if (!mao && det) sel.value = det;
        nota.textContent = sel.value === 'Futuros' ? 'O tamanho das operações conta-se em contratos.' : 'O tamanho das operações conta-se em lotes.';
      };
      sel.addEventListener('change', () => { mao = true; ver(); });
      ['ecNome', 'ecPlataforma', 'ecCorretora', 'ecServidor'].forEach((id) => u.$('#' + id, m).addEventListener('input', ver));
      u.$('#ecPlataforma', m).addEventListener('change', ver);
      ver();
    },

    /** As regras da avaliação ou da conta financiada. */
    configurar(c) {
      const atual = c.desafio;
      let d = atual ? JSON.parse(JSON.stringify(atual)) : df.novo(c.tipo === 'Financiada' ? 'financiada' : 'duas');
      d.unidade = d.unidade || 'pct';
      /* O campo mostra a data de onde as contas partem de facto; mudá-la fixa-a. */
      const inicioMostrado = df.inicioEfetivo(d, operacoes(c).trades);
      d.inicio = inicioMostrado;
      const m = c.moeda || 'USD';
      /* Em percentagem ou em dinheiro: guarda-se sempre em %; mostra-se como o trader escolher. */
      const emUnidade = (pct) => (pct == null ? '' : d.unidade === 'dinheiro' ? Math.round(d.tamanho * pct / 100) : pct);
      const uni = () => (d.unidade === 'dinheiro' ? m : '%');
      const campo = (id, rotulo, valor, extra) => `<div class="fgroup"><label for="${id}">${rotulo}</label>
        <input id="${id}" class="inp num" value="${valor == null ? '' : u.esc(String(valor))}" ${extra || 'type="number" step="any"'}></div>`;
      const corpo = () => `
        <div class="two">
          <div class="fgroup"><label for="dsModelo">Começar a partir de</label>
            <select id="dsModelo" class="inp">${df.MODELOS.map((x) => `<option value="${x.id}"${d.modelo === x.id ? ' selected' : ''}>${u.esc(x.nome)}</option>`).join('')}</select></div>
          <div class="fgroup"><label for="dsUnidade">Escrever os valores em</label>
            <select id="dsUnidade" class="inp"><option value="pct"${d.unidade === 'pct' ? ' selected' : ''}>Percentagem da conta</option>
              <option value="dinheiro"${d.unidade === 'dinheiro' ? ' selected' : ''}>Dinheiro (${u.esc(m)})</option></select></div>
        </div>
        <p class="small mb-3">Os modelos trazem valores típicos de 2026. Acerta-os com as regras da tua mesa. Na primeira fase, as contas partem da primeira operação da conta; se ela já tinha operações de antes da avaliação, escreve aqui o dia em que a avaliação começou.</p>
        <div class="three">
          ${campo('dsTamanho', `Tamanho da conta (${u.esc(m)})`, d.tamanho)}
          ${campo('dsInicio', 'Início da fase atual', d.inicio, 'type="date"')}
          <div class="fgroup"><label for="dsFase">Fase atual</label><select id="dsFase" class="inp">${d.fases.map((f, i) => `<option value="${i}"${i === d.faseAtual ? ' selected' : ''}>${u.esc(f.nome)}</option>`).join('')}</select></div>
        </div>
        <span class="flabel">Fases</span>
        <div class="dsf-fases-ed">${d.fases.map((f, i) => `<div class="three">
          ${campo('dsFNome' + i, 'Nome', f.nome, 'type="text"')}
          ${campo('dsFAlvo' + i, `Objetivo de lucro (${uni()})`, emUnidade(f.alvoPct), 'type="number" step="any" placeholder="vazio = financiada"')}
          ${campo('dsFDias' + i, 'Dias mínimos', f.diasMin, 'type="number" min="0"')}</div>`).join('')}</div>
        <span class="flabel">Limites</span>
        <div class="three">
          ${campo('dsDiaria', `Perda diária (${uni()})`, emUnidade(d.perdaDiariaPct), 'type="number" step="any" placeholder="vazio = sem limite diário"')}
          <div class="fgroup"><label for="dsBase">Perda diária medida sobre</label><select id="dsBase" class="inp">
            <option value="ontem"${d.baseDiaria === 'ontem' ? ' selected' : ''}>O saldo de fecho de ontem</option>
            <option value="inicial"${d.baseDiaria === 'inicial' ? ' selected' : ''}>O saldo inicial</option></select></div>
          ${campo('dsMax', `Perda máxima (${uni()})`, emUnidade(d.perdaMaxPct))}
        </div>
        <div class="fgroup"><label for="dsFecho">O dia de trading da mesa acaba</label><select id="dsFecho" class="inp">
          ${Object.entries(df.FECHOS).map(([k, v]) => `<option value="${k}"${(d.fechoDia || 'local') === k ? ' selected' : ''}>${v}</option>`).join('')}</select>
          <small class="small">Decide em que dia conta cada perda e cada dia de trading. As posições da conta ligada contam no dia em que fecharam.</small></div>
        <div class="three">
          <div class="fgroup"><label for="dsDd">Tipo de perda máxima</label><select id="dsDd" class="inp">
            ${Object.entries(df.DRAWDOWNS).map(([k, v]) => `<option value="${k}"${(d.drawdown === k || (k === 'fimdodia' && d.drawdown === 'movel')) ? ' selected' : ''}>${v}</option>`).join('')}</select></div>
          <div class="fgroup"><label for="dsPara">Na perda máxima móvel</label><select id="dsPara" class="inp">
            <option value="1"${d.paraNoInicial !== false ? ' selected' : ''}>Para de subir no saldo inicial</option>
            <option value="0"${d.paraNoInicial === false ? ' selected' : ''}>Sobe sempre</option></select></div>
          ${campo('dsContratos', 'Contratos ou lotes no máximo', d.maxContratos, 'type="number" step="any" placeholder="vazio = sem limite"')}
          ${campo('dsRisco', 'Risco habitual por operação (% da conta)', d.riscoPct, 'type="number" step="any" placeholder="ex.: 0,5"')}
        </div>
        <p class="small">Com o risco habitual, as operações registadas só em R também contam: o terminal faz R × risco × tamanho da conta. Uma operação com o risco escrito usa o dela.</p>
        <div class="two">
          ${campo('dsCons', 'Consistência na avaliação: melhor dia até (%)', d.consistenciaPct, 'type="number" step="1" placeholder="vazio = sem regra"')}
          ${campo('dsConsFin', 'Consistência na financiada, para sacar (%)', d.consistenciaFinPct, 'type="number" step="1" placeholder="vazio = sem regra"')}
        </div>
        <span class="flabel">Saques (conta financiada)</span>
        <div class="three">
          ${campo('dsDiv', 'A tua parte do lucro (%)', d.divisaoPct)}
          ${campo('dsCiclo', 'Dias entre saques', d.cicloDias, 'type="number" min="0" placeholder="0 = a pedido, 1 = diário"')}
          ${campo('dsAlmofada', `Almofada que fica na conta (${u.esc(m)})`, d.almofada || '')}
        </div>
        <div class="two">
          ${campo('dsSaqMin', `Saque mínimo (${u.esc(m)})`, d.saqueMin || '')}
          ${campo('dsSaqMax', `Saque máximo (${u.esc(m)})`, d.saqueMax, 'type="number" step="any" placeholder="vazio = sem limite"')}
        </div>
        <div class="two">
          ${campo('dsDiasLucro', 'Dias vencedores exigidos', d.diasLucroMin || '')}
          ${campo('dsLucroDia', `Um dia vencedor é pelo menos (${u.esc(m)})`, d.lucroMinDia || '')}
        </div>
        <span class="flabel">Custos da conta</span>
        <div class="three">
          ${campo('dsCustoIni', `Preço único ou ativação (${u.esc(m)})`, d.custoInicial || '')}
          ${campo('dsCustoMes', `Mensalidade (${u.esc(m)})`, d.custoMensal || '')}
          ${campo('dsComprada', 'Comprada em', d.compradaEm || d.inicio, 'type="date"')}
        </div>`;
      ui.modal({
        titulo: `Regras: ${c.nome}`,
        sub: 'O terminal usa isto para mostrar o que falta para a próxima fase ou para o próximo saque.',
        corpo: `<div id="dsCorpo">${corpo()}</div><p class="msg" id="dsErro" data-tom="erro"></p>`,
        rodape: `<button class="btn pri" data-sim>Guardar regras</button><button class="btn ghost" data-fechar>Cancelar</button>
          ${atual ? '<button class="btn danger push" data-tirar>Deixar de acompanhar</button>' : ''}`,
        aoMontar: (mo) => {
          const ler = () => {
            const n = (id) => { const el = u.$('#' + id, mo); const v = el ? el.value.trim() : ''; return v === '' ? null : Number(v.replace(',', '.')); };
            const t = (id) => u.$('#' + id, mo).value.trim();
            const tam = n('dsTamanho');
            const paraPct = (v) => (v == null ? null : d.unidade === 'dinheiro' ? (tam ? v / tam * 100 : null) : v);
            return {
              tamanho: tam, inicio: t('dsInicio') || u.hoje(), inicioFixo: !!d.inicioFixo || t('dsInicio') !== inicioMostrado, faseAtual: Number(t('dsFase')) || 0,
              fases: d.fases.map((f, i) => ({ nome: t('dsFNome' + i) || f.nome, alvoPct: paraPct(n('dsFAlvo' + i)), diasMin: n('dsFDias' + i) || 0 })),
              perdaDiariaPct: paraPct(n('dsDiaria')), baseDiaria: t('dsBase'), perdaMaxPct: paraPct(n('dsMax')), drawdown: t('dsDd'), fechoDia: t('dsFecho'),
              paraNoInicial: t('dsPara') === '1', maxContratos: n('dsContratos'), riscoPct: n('dsRisco'),
              consistenciaPct: n('dsCons'), consistenciaFinPct: n('dsConsFin'),
              divisaoPct: n('dsDiv') || 0, cicloDias: n('dsCiclo') || 0, almofada: n('dsAlmofada') || 0,
              saqueMin: n('dsSaqMin') || 0, saqueMax: n('dsSaqMax'),
              diasLucroMin: n('dsDiasLucro') || 0, lucroMinDia: n('dsLucroDia') || 0,
              custoInicial: n('dsCustoIni') || 0, custoMensal: n('dsCustoMes') || 0, compradaEm: t('dsComprada') || null
            };
          };
          const redesenhar = () => {
            u.$('#dsCorpo', mo).innerHTML = corpo();
            ligar();
          };
          const ligar = () => {
            u.$('#dsModelo', mo).addEventListener('change', (e) => {
              const tam = Number(u.$('#dsTamanho', mo).value) || null;
              d = df.novo(e.target.value, tam, u.$('#dsInicio', mo).value || u.hoje());
              redesenhar();
            });
            u.$('#dsUnidade', mo).addEventListener('change', (e) => {
              Object.assign(d, ler());
              d.unidade = e.target.value;
              redesenhar();
            });
          };
          ligar();
          mo.querySelector('[data-sim]').addEventListener('click', () => {
            const novo = Object.assign(d, ler(), { saques: (atual && atual.saques) || [] });
            const erro = !(novo.tamanho > 0) ? 'Indica o tamanho da conta.'
              : !(novo.perdaMaxPct > 0) ? 'Indica a perda máxima.' : '';
            if (erro) { u.$('#dsErro', mo).textContent = erro; return; }
            c.desafio = novo;
            st.guardar(); ui.fechar(); KA.app.render(true);
            u.toast('Regras guardadas.');
          });
          const tirar = mo.querySelector('[data-tirar]');
          if (tirar) tirar.addEventListener('click', () => { delete c.desafio; st.guardar(); ui.fechar(); KA.app.render(true); });
        }
      });
    },

    /** Registar um pedido de saque: o valor sai do saldo e o ciclo recomeça. */
    saque(c) {
      const r = df.calcular(c.desafio, operacoes(c).trades);
      ui.modal({
        titulo: 'Registar saque', sub: c.nome,
        corpo: `<div class="two">
            <div class="fgroup"><label for="sqData">Pedido a</label><input id="sqData" type="date" class="inp" value="${u.hoje()}"></div>
            <div class="fgroup"><label for="sqValor">Valor que sai da conta</label><input id="sqValor" class="inp num" type="number" step="any" value="${Math.round(r.saque.sacavel)}"></div></div>
          <p class="small">É o valor que a mesa tira do saldo (o lucro antes da divisão). A tua parte, com ${r.saque.divisaoPct}%, é de cerca de ${dinheiro(Math.round(r.saque.sacavel) * r.saque.divisaoPct / 100, c.moeda)}.
            Quando o dinheiro chegar, marca-o como recebido: o terminal mede quanto tempo a mesa demora a pagar.</p>`,
        rodape: `<button class="btn pri" data-sim>Registar</button><button class="btn ghost" data-fechar>Cancelar</button>`,
        aoMontar: (m) => m.querySelector('[data-sim]').addEventListener('click', () => {
          const valor = Number(u.$('#sqValor', m).value);
          if (!(valor > 0)) { u.toast('Indica o valor.'); return; }
          (c.desafio.saques = c.desafio.saques || []).push({ data: u.$('#sqData', m).value || u.hoje(), valor });
          st.guardar(); ui.fechar(); KA.app.render(true);
          u.toast('Saque registado. O próximo ciclo começou.');
        })
      });
    },

    /** O dinheiro do saque chegou: quando e quanto. */
    recebido(c, i) {
      const s = c.desafio.saques[i];
      if (!s) return;
      ui.modal({
        titulo: 'Saque recebido', sub: `${c.nome} · pedido a ${u.dataCurta(s.data)}`,
        corpo: `<div class="two">
            <div class="fgroup"><label for="rcData">Chegou a</label><input id="rcData" type="date" class="inp" value="${u.hoje()}"></div>
            <div class="fgroup"><label for="rcValor">Valor recebido</label><input id="rcValor" class="inp num" type="number" step="any" value="${Math.round(s.valor * (Number(c.desafio.divisaoPct) || 100) / 100)}"></div></div>
          <p class="small">O que entrou na tua conta, já com a divisão e as taxas.</p>`,
        rodape: `<button class="btn pri" data-sim>Guardar</button><button class="btn ghost" data-fechar>Cancelar</button>`,
        aoMontar: (m) => m.querySelector('[data-sim]').addEventListener('click', () => {
          s.recebidoEm = u.$('#rcData', m).value || u.hoje();
          s.recebido = Number(u.$('#rcValor', m).value) || 0;
          st.guardar(); ui.fechar(); KA.app.render(true);
          u.toast('Saque marcado como recebido.');
        })
      });
    }
  };
})(window.KA = window.KA || {});
