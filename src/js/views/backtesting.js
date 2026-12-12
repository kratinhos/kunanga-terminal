/* ==========================================================================
   VISTA — BACKTESTING
   Sessões de teste, estatísticas do conjunto e ficha de cada sessão.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, ui = KA.ui, st = KA.state;

  /* As estratégias testáveis são os modelos que o estudante escreveu. */
  const estrategias = () => {
    const nomes = st.nomesModelos();
    return nomes.length ? nomes.concat(['Outra']) : ['Outra'];
  };

  /* A sessao que esta a ser vista por dentro. Uma de cada vez. */
  let sessaoAberta = null;
  const aberta = () => sessaoAberta && st.db.sessoes.find((x) => x.id === sessaoAberta);

  function linha(s) {
    const total = (s.ganhos || 0) + (s.perdas || 0);
    const wr = total ? (s.ganhos / total * 100) : 0;
    return `<tr data-open="${s.id}" tabindex="0">
      <td class="num">${u.dataCurta(s.data)}</td>
      <td>${ui.ativo(s.ativo)}</td>
      <td><span class="tag">${u.esc(s.timeframe)}</span></td>
      <td>${u.esc(s.estrategia)}</td>
      <td>${ui.etiquetaR(s.r || 0)}</td>
      <td class="num">${s.ganhos}G / ${s.perdas}P <span class="small">${u.fmt(wr, 0)}%</span></td>
      <td>${(s.trades || []).length
            ? `<span class="tag b">${s.trades.length} registadas</span>`
            : '<span class="small">só totais</span>'}</td>
      <td>${s.imagem ? `<span class="tag b">${u.icon('image', 12)} sim</span>` : '<span class="small">—</span>'}</td>
      <td class="wrap"><span class="small">${u.esc(s.notas || '—').slice(0, 64)}</span></td>
    </tr>`;
  }


  /* --- Uma sessão por dentro ----------------------------------------------
     Uma sessão é um bloco de repetições do MESMO modelo — é por isso que o
     modelo se escolhe ao abri-la e não em cada trade. Trinta repetições da
     mesma ideia dizem alguma coisa; trinta repetições de cinco ideias
     diferentes não dizem nada sobre nenhuma delas. */

  const seta = (d) => d === 'Venda'
    ? '<span class="tag r">▼ venda</span>'
    : '<span class="tag g">▲ compra</span>';

  function linhaTrade(t, i) {
    return `<tr data-trade="${t.id}" tabindex="0">
      <td class="num">${i + 1}</td>
      <td>${seta(t.direcao)}</td>
      <td class="num">${t.entrada == null ? '—' : u.fmt(t.entrada, 2)}</td>
      <td class="num">${t.stop == null ? '—' : u.fmt(t.stop, 2)}</td>
      <td class="num">${t.saida == null ? '—' : u.fmt(t.saida, 2)}</td>
      <td>${ui.etiquetaR(t.r || 0)}</td>
      <td>${t.cumpriu
            ? '<span class="tag g">seguiu o plano</span>'
            : `<span class="tag r">desviou-se${t.checklist ? ' · ' + t.checklist.filter(Boolean).length + '/' + t.checklist.length : ''}</span>`}</td>
      <td>${t.imagem ? `<span class="tag b">${u.icon('image', 12)}</span>` : '<span class="small">—</span>'}</td>
      <td class="wrap"><span class="small">${u.esc((t.notas || '—')).slice(0, 60)}</span></td>
    </tr>`;
  }

  function detalheSessao(s) {
    const e = st.estatSessao(s);
    const trades = s.trades || [];

    const numeros = `
      <div class="stats mb-3">
        <div class="stat"><div class="k">Repetições</div><div class="v">${e.n}</div></div>
        <div class="stat"><div class="k">Taxa de acerto</div><div class="v">${u.fmt(e.winRate, 0)}%</div></div>
        <div class="stat"><div class="k">Resultado</div><div class="v ${e.r >= 0 ? 'win' : 'loss'}">${u.R(e.r)}</div></div>
        <div class="stat"><div class="k">Média por trade</div><div class="v ${e.mediaR >= 0 ? 'win' : 'loss'}">${u.R(e.mediaR)}</div></div>
        <div class="stat"><div class="k">Fator de lucro</div><div class="v">${
          e.fatorLucro === null ? '—' : u.fmt(e.fatorLucro, 2)}</div></div>
        <div class="stat"><div class="k">Seguiu o plano</div><div class="v ${
          e.disciplina === null ? '' : e.disciplina >= 80 ? 'win' : 'loss'}">${
          e.disciplina === null ? '—' : u.fmt(e.disciplina, 0) + '%'}</div></div>
      </div>`;

    /* O que a amostra já permite dizer — e o que ainda não permite. */
    const leitura = (() => {
      if (!trades.length) return '';
      if (trades.length < 20) return `<p class="small mt-3">${trades.length} repetições ainda não chegam
        para concluir nada sobre este modelo. Vinte é o mínimo para a taxa de acerto deixar de ser sorte,
        e trinta para o resultado médio querer dizer alguma coisa.</p>`;
      const desviadas = trades.filter((t) => !t.cumpriu);
      if (desviadas.length >= 3) {
        const rDesviadas = u.media(desviadas, (t) => t.r || 0);
        const rCumpridas = u.media(trades.filter((t) => t.cumpriu), (t) => t.r || 0);
        return `<p class="small mt-3">Quando seguiste o plano, ${u.R(rCumpridas)} por trade.
          Quando te desviaste, ${u.R(rDesviadas)} em ${desviadas.length} repetições.
          ${rCumpridas > rDesviadas
            ? 'A diferença é o que te custa desviar do plano. Mostra-a ao teu mentor.'
            : 'Aqui o desvio não custou. Vale a pena perceber se a regra que quebraste faz mesmo falta ao modelo.'}</p>`;
      }
      return '';
    })();

    const tabela = trades.length
      ? `<div class="tablewrap"><table>
          <thead><tr>
            <th>#</th><th>Direção</th><th>Entrada</th><th>Stop</th><th>Saída</th>
            <th>R</th><th>Plano</th><th>Gráfico</th><th>Observações</th>
          </tr></thead>
          <tbody>${trades.map(linhaTrade).join('')}</tbody>
        </table></div>`
      : `<div class="pbody">${ui.vazio({
          titulo: 'Sessão aberta, sem repetições ainda',
          texto: 'Regista cada entrada que fizeres no replay: direção, preços e se seguiste o plano. '
               + 'O resultado da sessão sai daqui, sem o escreveres à mão.',
          acao: `<button class="btn pri" data-nova-trade>${u.icon('plus')}Registar trade</button>`
        })}</div>`;

    return `
      <button class="btn ghost mb-3" data-voltar-sessoes>← Voltar às sessões</button>

      <section class="hero">
        <div class="hero-bg"></div>
        <div class="hero-in">
          <div class="hero-txt">
            <div class="eyebrow">Sessão de backtesting · ${u.dataLonga(s.data)}</div>
            <h3>${u.esc(s.estrategia || 'Sem modelo')}</h3>
            <div class="row mt-3">
              <span class="tag b">${u.esc(s.ativo)}</span>
              <span class="tag">${u.esc(s.timeframe)}</span>
              <span class="tag">${u.esc(s.janela || '—')}</span>
              ${e.aMao && e.n ? '<span class="tag w">totais escritos à mão</span>' : ''}
            </div>
          </div>
        </div>
      </section>

      <div class="row mt-4">
        <button class="btn pri" data-nova-trade>${u.icon('plus')}Registar trade</button>
        <span class="push"></span>
        <button class="btn danger" data-apagar-sessao>${u.icon('trash')}Apagar sessão</button>
      </div>

      <div class="mt-4">${numeros}</div>
      ${leitura}

      ${e.aMao && e.n ? `<div class="recado mt-4">
        <span class="eyebrow">Sessão antiga</span>
        <p>Esta sessão foi registada quando só se escreviam os totais: ${e.ganhos} ganhas,
          ${e.perdas} perdidas, ${u.R(e.r)}. Os números continuam a contar como sempre contaram.
          Assim que registares a primeira trade aqui dentro, passam a ser calculados a partir delas.</p>
      </div>` : ''}

      <div class="mt-4">${ui.panel({
        titulo: 'Repetições',
        meta: trades.length ? `${trades.length} registadas` : 'nenhuma ainda',
        flush: true,
        corpo: tabela
      })}</div>

      ${s.notas || s.imagem ? `<div class="mt-4">${ui.panel({
        titulo: 'Observações da sessão',
        corpo: `${s.imagem ? `<div class="shot mb-3">${KA.imagens.tag(s.imagem, 'Gráfico da sessão')}</div>` : ''}
          <p>${u.esc(s.notas || '—')}</p>`
      })}</div>` : ''}`;
  }

  KA.views.backtesting = {
    titulo: 'Backtesting',
    sub: () => {
      const s = aberta();
      if (!s) return `${st.db.sessoes.length} sessões registadas`;
      const e = st.estatSessao(s);
      return `${u.plural(e.n, 'repetição', 'repetições')} · ${u.R(e.r)}`;
    },
    acoes: () => aberta() ? '' :
      `<button class="btn pri" data-acao="nova">${u.icon('plus')}Nova sessão</button>`,

    render() {
      const emFoco = aberta();
      if (emFoco) return detalheSessao(emFoco);
      if (sessaoAberta) sessaoAberta = null;   // foi apagada entretanto

      const e = st.estatSessoes();
      const s = st.db.sessoes;

      const estat = `
        <div class="stats">
          ${ui.stat({ rotulo: 'Sessões', valor: e.n,
            dica: 'Cada sessão é um bloco de repetições da mesma estratégia sobre histórico.' })}
          ${ui.stat({ rotulo: 'Taxa de acerto', valor: u.fmt(e.winRate, 1) + '%',
            dica: 'Sobre o total de operações simuladas, não sobre o número de sessões.' })}
          ${ui.stat({ rotulo: 'Média por sessão', valor: u.R(e.mediaR), cor: e.mediaR >= 0 ? 'win' : 'loss',
            dica: 'Resultado médio de cada sessão, em R. Precisa de dez sessões por estratégia para dizer alguma coisa.' })}
          <div class="stat"><div class="k">Melhor estratégia</div><div class="v txt">${
            e.melhorEstrategia ? u.esc(e.melhorEstrategia.chave) : 'ainda sem amostra'}</div></div>
          <div class="stat"><div class="k">Melhor janela</div><div class="v txt">${
            e.melhorJanela ? u.esc(e.melhorJanela.chave) : 'ainda sem amostra'}</div></div>
        </div>`;

      // Desempenho por estratégia, ordenado pela média em R.
      const porEstrategia = Object.entries(u.agrupar(s, (x) => x.estrategia))
        .map(([nome, itens]) => ({ nome, valor: u.media(itens, (i) => i.r || 0), n: itens.length }))
        .sort((a, b) => b.valor - a.valor)
        .map((x) => ({ nome: x.nome, valor: x.valor, texto: `${u.R(x.valor)} · ${x.n} sessões` }));

      const tabela = s.length
        ? `<div class="tablewrap"><table>
            <thead><tr>
              <th>Data</th><th>Ativo</th><th>Timeframe</th><th>Modelo</th>
              <th>Resultado</th><th>Amostra</th><th>Repetições</th><th>Captura</th><th>Observações</th>
            </tr></thead>
            <tbody>${s.map(linha).join('')}</tbody>
          </table></div>`
        : ui.vazio({
            titulo: 'Sem sessões de backtesting',
            texto: 'O backtesting é onde se ganha confiança sem arriscar capital. Regista a primeira sessão com pelo menos dez repetições.',
            acao: `<button class="btn pri" data-acao="nova">${u.icon('plus')}Registar sessão</button>`
          });

      return `
        ${estat}
        <div class="grid g-main mt-4">
          ${ui.panel({ titulo: 'Sessões', meta: `${u.R(e.rTotal)} acumulado`, corpo: tabela, flush: true })}
          ${ui.panel({
            titulo: 'Desempenho por estratégia',
            corpo: porEstrategia.length
              ? KA.charts.barrasH(porEstrategia) +
                '<p class="small mt-3">Média em R por sessão. Duas sessões não chegam para concluir nada. Procura ter pelo menos dez por estratégia.</p>'
              : '<p class="small">Aparece aqui assim que registares sessões.</p>'
          })}
        </div>`;
    },

    montar(el) {
      const agir = (e) => {
        if (e.target.closest('[data-voltar-sessoes]')) { sessaoAberta = null; KA.app.render(); return; }
        if (e.target.closest('[data-nova-trade]')) { this.formTrade(sessaoAberta, null); return; }
        if (e.target.closest('[data-apagar-sessao]')) { this.apagarSessao(sessaoAberta); return; }
        const t = e.target.closest('[data-trade]');
        if (t) { this.formTrade(sessaoAberta, t.dataset.trade); return; }
        const tr = e.target.closest('[data-open]');
        if (tr) { sessaoAberta = tr.dataset.open; KA.app.render(); }
      };
      el.addEventListener('click', agir);
      el.addEventListener('keydown', (e) => { if (e.key === 'Enter') agir(e); });
    },

    acao(nome) { if (nome === 'nova') this.formulario(); },

    apagarSessao(id) {
      const s = st.db.sessoes.find((x) => x.id === id);
      if (!s) return;
      const n = (s.trades || []).length;
      ui.confirmar('Apagar sessão',
        `${s.estrategia} de ${u.dataCurta(s.data)}${n ? `, com as ${n} repetições que tem dentro` : ''}.`, () => {
          st.remover('sessoes', id);
          sessaoAberta = null;
          KA.app.render();
          u.toast('Sessão apagada.');
        });
    },

    ficha(id) {
      const s = st.db.sessoes.find((x) => x.id === id);
      if (!s) return;
      const total = (s.ganhos || 0) + (s.perdas || 0);
      ui.modal({
        titulo: `${s.estrategia} · ${s.ativo}`,
        sub: `${u.dataLonga(s.data)} · ${s.timeframe} · ${s.janela}`,
        corpo: `
          <div class="dl mb-3">
            <div><dt>Resultado</dt><dd>${ui.etiquetaR(s.r || 0)}</dd></div>
            <div><dt>Amostra</dt><dd class="num">${total} operações</dd></div>
            <div><dt>Taxa de acerto</dt><dd class="num">${total ? u.fmt(s.ganhos / total * 100, 1) : 0}%</dd></div>
            <div><dt>Média por operação</dt><dd class="num">${total ? u.R(s.r / total) : '—'}</dd></div>
          </div>
          ${s.imagem ? `<div class="shot mb-3">${KA.imagens.tag(s.imagem, 'Gráfico da sessão')}</div>` : ''}
          <div class="fgroup" style="margin-bottom:0"><span class="flabel">Observações</span>
            <p>${u.esc(s.notas || '—')}</p></div>`,
        rodape: `<button class="btn ghost" data-fechar>Fechar</button>
                 <button class="btn danger push" data-apagar>${u.icon('trash')}Apagar sessão</button>`,
        aoMontar: (m) => m.querySelector('[data-apagar]').addEventListener('click', () => {
          ui.fechar();
          ui.confirmar('Apagar sessão', `${s.estrategia} de ${u.dataCurta(s.data)}`, () => {
            st.remover('sessoes', id);
            KA.app.render();
            u.toast('Sessão apagada.');
          });
        })
      });
    },


    /**
     * Registar uma repetição dentro da sessão aberta.
     *
     * Os preços calculam o R sozinhos, com a mesma fórmula do journal — uma
     * operação simulada mede-se pela mesma régua que uma real, senão os dois
     * números nunca se poderiam comparar. A checklist também é a mesma: a do
     * pacote do estudante, ou a genérica se ele não tiver método próprio.
     */
    formTrade(sessaoId, tradeId) {
      const s = st.db.sessoes.find((x) => x.id === sessaoId);
      if (!s) return;
      const t = (s.trades || []).find((x) => x.id === tradeId) || null;
      const checks = KA.acesso.checklist(st.db);
      const dados = { imagem: t ? t.imagem : null };
      const val = (v) => (v == null ? '' : String(v).replace('.', ','));

      ui.modal({
        titulo: t ? 'Repetição ' + ((s.trades || []).indexOf(t) + 1) : 'Registar trade',
        sub: `${s.estrategia || 'sem modelo'} · ${s.ativo} · ${s.timeframe}`,
        corpo: `
          <div class="two">
            <div class="fgroup"><label for="kDirecao">Direção</label>
              <select id="kDirecao" class="inp">${ui.opcoes(['Compra', 'Venda'], t ? t.direcao : 'Compra')}</select></div>
            <div class="fgroup"><label for="kAlvo">Alvo planeado</label>
              <input type="text" inputmode="decimal" id="kAlvo" class="inp num" value="${val(t && t.alvo)}" placeholder="opcional"></div>
          </div>

          <span class="flabel">Preços (o R calcula-se sozinho)</span>
          <div class="three">
            <div class="fgroup"><label for="kEntrada">Entrada</label>
              <input type="text" inputmode="decimal" id="kEntrada" class="inp num" value="${val(t && t.entrada)}" placeholder="17250,25"></div>
            <div class="fgroup"><label for="kStop">Stop</label>
              <input type="text" inputmode="decimal" id="kStop" class="inp num" value="${val(t && t.stop)}" placeholder="17235,00"></div>
            <div class="fgroup"><label for="kSaida">Saída</label>
              <input type="text" inputmode="decimal" id="kSaida" class="inp num" value="${val(t && t.saida)}" placeholder="17281,50"></div>
          </div>

          <div class="calc" id="kCalc"></div>

          <div class="fgroup"><span class="flabel">Como acabou</span>
            <div class="seg" id="kRes">
              <button type="button" data-res="ganho">Ganho</button>
              <button type="button" data-res="perda">Perda</button>
              <button type="button" data-res="nulo">Nulo</button>
            </div>
            <p class="small mt-3">Preenche os preços e isto marca-se sozinho. A escrever à mão, diz aqui se ganhaste ou perdeste. O campo em baixo leva só o tamanho, sem sinal.</p></div>

          <div class="fgroup"><label for="kR">Tamanho em R</label>
            <input type="text" inputmode="decimal" id="kR" class="inp num" value="${val(t && t.r != null ? Math.abs(t.r) : null)}" placeholder="1,5"></div>

          <div class="fgroup"><span class="flabel">Seguiste o plano nesta entrada?</span>
            <div class="checks" id="kChecks">
              ${checks.map((c, i) => `<label class="check"><input type="checkbox" id="kC${i}"${
                t ? ((t.checklist || [])[i] ? ' checked' : '') : ' checked'}><span>${u.esc(c)}</span></label>`).join('')}
            </div>
            <p class="small mt-3">Desmarca o que não cumpriste. É a diferença entre estas duas colunas
              que mostra o que o desvio te custa, e é por isso que se registam uma a uma.</p></div>

          ${ui.campoImagem('kShot', t ? t.imagem : null)}
          <div class="fgroup" style="margin-bottom:0"><label for="kNotas">Observações</label>
            <textarea id="kNotas" class="inp" placeholder="O que viste, o que te fez entrar, o que farias diferente.">${u.esc(t ? (t.notas || '') : '')}</textarea></div>`,
        rodape: `<button class="btn pri" data-guardar>${t ? 'Guardar alterações' : 'Registar trade'}</button>
                 <button class="btn ghost" data-fechar>Cancelar</button>
                 ${t ? '<button class="btn danger push" data-apagar-trade>' + u.icon('trash') + 'Apagar</button>' : ''}
                 <span class="err push" id="kErro"></span>`,
        aoMontar: (m) => {
          const $ = (id) => u.$('#' + id, m);
          ui.ligarImagem('kShot', dados, 'imagem');

          /* O campo do R leva o tamanho; o sinal vem daqui. Assim uma
             perda regista-se num telemovel, onde nao ha tecla de menos. */
          const segk = $('kRes');
          const verRes = () => (segk.querySelector('.on') || {}).dataset ? segk.querySelector('.on').dataset.res : 'ganho';
          const porRes = (v) => u.$$('[data-res]', segk).forEach((b) => b.classList.toggle('on', b.dataset.res === v));
          segk.addEventListener('click', (ev) => {
            const b = ev.target.closest('[data-res]');
            if (!b) return;
            porRes(b.dataset.res);
            if (b.dataset.res === 'nulo') $('kR').value = '0';
          });
          /* O R assinado que sai do formulario. */
          const rAssinado = () => {
            const res = verRes();
            if (res === 'nulo') return 0;
            const n = u.num($('kR').value);
            return isNaN(n) ? NaN : (res === 'perda' ? -Math.abs(n) : Math.abs(n));
          };
          porRes(!t ? 'ganho' : (t.r > 0 ? 'ganho' : t.r < 0 ? 'perda' : 'nulo'));

          /* O mesmo cálculo do journal: o risco é a distância ao stop, e o R
             é quanto desse risco o movimento devolveu. */
          const calcular = () => {
            const e = u.num($('kEntrada').value), sp = u.num($('kStop').value), x = u.num($('kSaida').value);
            const caixa = $('kCalc');
            if (isNaN(e) || isNaN(sp)) {
              caixa.className = 'calc';
              caixa.innerHTML = '<span class="small">Preenche entrada e stop para o terminal calcular o risco e o R.</span>';
              return;
            }
            const compra = $('kDirecao').value === 'Compra';
            const risco = Math.abs(e - sp);
            const ladoErrado = compra ? sp > e : sp < e;
            if (!risco || ladoErrado) {
              caixa.className = 'calc erro';
              caixa.innerHTML = `<span>Stop do lado errado da entrada para uma ${compra ? 'compra' : 'venda'}. Confirma os preços.</span>`;
              return;
            }
            if (isNaN(x)) {
              caixa.className = 'calc';
              caixa.innerHTML = `<span>Risco por contrato: <b class="num">${u.fmt(risco, 2)}</b> pontos. Falta a saída para calcular o R.</span>`;
              return;
            }
            const r = ((x - e) * (compra ? 1 : -1)) / risco;
            $('kR').value = Math.abs(r).toFixed(2).replace('.', ',');
            porRes(r > 0 ? 'ganho' : r < 0 ? 'perda' : 'nulo');
            caixa.className = 'calc ' + (r >= 0 ? 'bom' : 'mau');
            caixa.innerHTML = `<span>Risco <b class="num">${u.fmt(risco, 2)}</b> pontos · movimento
              <b class="num">${u.fmt(Math.abs(x - e), 2)}</b> · resultado <b class="num">${u.R(r)}</b></span>`;
          };
          ['kEntrada', 'kStop', 'kSaida'].forEach((id) => $(id).addEventListener('input', calcular));
          $('kDirecao').addEventListener('change', calcular);
          calcular();

          if (t) m.querySelector('[data-apagar-trade]').addEventListener('click', () => {
            ui.fechar();
            ui.confirmar('Apagar repetição', 'Esta trade sai da sessão e os totais são recontados.', () => {
              st.removerTradeSessao(sessaoId, t.id);
              KA.app.render();
              u.toast('Repetição apagada.');
            });
          });

          m.querySelector('[data-guardar]').addEventListener('click', () => {
            const r = rAssinado();
            if (isNaN(r)) {
              $('kErro').textContent = 'Falta o tamanho em R. Preenche os preços ou escreve-o à mão.';
              return;
            }
            const marcas = checks.map((c, i) => $('kC' + i).checked);
            const numOuNulo = (id) => { const n = u.num($(id).value); return isNaN(n) ? null : n; };
            st.addTradeSessao(sessaoId, {
              id: t ? t.id : null,
              direcao: $('kDirecao').value,
              entrada: numOuNulo('kEntrada'),
              stop: numOuNulo('kStop'),
              alvo: numOuNulo('kAlvo'),
              saida: numOuNulo('kSaida'),
              r: r,
              checklist: marcas,
              cumpriu: marcas.every(Boolean),
              imagem: dados.imagem,
              notas: $('kNotas').value.trim()
            });
            ui.fechar();
            KA.app.render();
            u.toast(t ? 'Repetição atualizada.' : 'Repetição registada.');
          });
        }
      });
    },

    formulario() {
      const dados = { imagem: null };
      ui.modal({
        titulo: 'Nova sessão de backtesting',
        sub: 'Um bloco de repetições do mesmo modelo. As trades registam-se lá dentro.',
        corpo: `
          <div class="three">
            <div class="fgroup"><label for="bData">Data</label>
              <input type="date" id="bData" class="inp" value="${u.hoje()}"></div>
            <div class="fgroup"><label for="bAtivo">Ativo</label>
              <input list="dlAtivosBt" id="bAtivo" class="inp" placeholder="MNQ" autocomplete="off">
              <datalist id="dlAtivosBt">${st.codigosAtivos().map((a) => `<option value="${u.esc(a)}">`).join('')}</datalist></div>
            <div class="fgroup"><label for="bTf">Timeframe</label>
              <select id="bTf" class="inp">${ui.opcoes(KA.TIMEFRAMES, '5m')}</select></div>
          </div>
          <div class="two">
            <div class="fgroup"><label for="bEstrategia">Modelo testado</label>
              <select id="bEstrategia" class="inp">${ui.opcoes(estrategias())}</select>
              ${st.nomesModelos().length ? '' : '<span class="small">Escreve os teus modelos em Modelos e Ativos.</span>'}</div>
            <div class="fgroup"><label for="bJanela">Janela testada</label>
              <select id="bJanela" class="inp">${ui.opcoes(KA.JANELAS, 'Nova Iorque manhã')}</select></div>
          </div>
          <p class="small">Não escreves aqui o resultado. Abres a sessão e registas cada repetição
            lá dentro. Os totais, a taxa de acerto e a disciplina saem dessas repetições.</p>
          ${ui.campoImagem('bShot')}
          <div class="fgroup" style="margin-bottom:0"><label for="bNotas">Observações</label>
            <textarea id="bNotas" class="inp" placeholder="O que a amostra mostrou e o que ainda falta testar."></textarea></div>`,
        rodape: `<button class="btn pri" data-guardar>Guardar sessão</button>
                 <button class="btn ghost" data-fechar>Cancelar</button>
                 <span class="err push" id="bErro"></span>`,
        aoMontar: (m) => {
          ui.ligarImagem('bShot', dados, 'imagem');
          m.querySelector('[data-guardar]').addEventListener('click', () => {
            const v = (id) => u.$('#' + id, m).value.trim();
            const erro = u.$('#bErro', m);
            if (!v('bAtivo')) { erro.textContent = 'Indica o ativo.'; return; }
            const nova = st.addSessao({
              data: v('bData') || u.hoje(),
              ativo: v('bAtivo').toUpperCase(),
              timeframe: v('bTf'),
              estrategia: v('bEstrategia'),
              janela: v('bJanela'),
              ganhos: 0,
              perdas: 0,
              r: 0,
              trades: [],
              imagem: dados.imagem,
              notas: v('bNotas')
            });
            ui.fechar();
            /* Abre logo a sessão: o passo seguinte é registar a primeira
               repetição, e não voltar para uma lista. */
            sessaoAberta = nova.id;
            KA.app.render();
            u.toast('Sessão aberta. Regista a primeira trade.');
          });
        }
      });
    }
  };
})(window.KA = window.KA || {});
