/* ==========================================================================
   VISTA — TRADING JOURNAL
   Tabela de operações, painel de registo em dois passos e ficha completa.

   O formulário separa execução de revisão: a execução regista-se no momento,
   a revisão pode esperar pelo fim do dia. São dois estados mentais diferentes.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, ui = KA.ui, st = KA.state;

  const filtro = { texto: '', ativo: '', modelo: '', resultado: '', conta: '' };

  /**
   * As operações por fechar sobem ao topo, seja qual for a ordenação.
   * Não é estética: uma entrada registada e nunca fechada é a única coisa
   * nesta lista que exige uma ação, e enterrada por data desaparecia.
   */
  /* A lista cresce à medida que se desce: centenas de linhas de uma vez
     travavam a entrada na página em telemóveis modestos. */
  const PASSO = 40;
  let mostradas = PASSO;

  const abertasPrimeiro = (lista) => [
    ...lista.filter((t) => t.aberta),
    ...lista.filter((t) => !t.aberta)
  ];

  /* A checklist depende do programa do aluno: o Prime Setup 2 traz a sua. */
  const checks = () => KA.acesso.checklist(st.db);

  /* Rascunho do formulário aberto. */
  let rascunho = null;

  function filtradas() {
    return KA.contasTrading.filtrar(st.db.trades, filtro.conta).filter((t) => {
      if (filtro.ativo && t.ativo !== filtro.ativo) return false;
      if (filtro.modelo && t.modelo !== filtro.modelo) return false;
      if (filtro.resultado === 'ganho' && (t.r || 0) < 0) return false;
      if (filtro.resultado === 'perda' && (t.r || 0) >= 0) return false;
      if (filtro.resultado === 'violou' && (!t.plano || t.plano === 'seguido')) return false;
      if (filtro.resultado === 'aberta' && !t.aberta) return false;
      /* Uma operação aberta não tem resultado, por isso nunca é ganho nem
         perda — aparecer nesses filtros só confundiria a contagem. */
      if (t.aberta && (filtro.resultado === 'ganho' || filtro.resultado === 'perda')) return false;
      if (filtro.texto) {
        const alvo = [t.ativo, t.modelo, t.condicao, t.emocao, t.licao].join(' ').toLowerCase();
        if (!alvo.includes(filtro.texto.toLowerCase())) return false;
      }
      return true;
    });
  }

  function linha(t) {
    const imgs = st.imagensDe(t).length;
    const disc = (t.checklist || []).filter(Boolean).length;
    return `<tr data-open="${t.id}" tabindex="0" class="${t.aberta ? 'porfechar' : ''}">
      <td class="num">${u.dataCurta(t.data)}${t.hora ? ` <span class="small">${u.esc(t.hora)}</span>` : ''}</td>
      <td>${ui.ativo(t.ativo)}${t.contaId && KA.contasTrading.lista().length > 1
        ? `<br><span class="small">${u.esc(KA.contasTrading.nome(t.contaId))}</span>` : ''}</td>
      <td><span class="tag ${t.direcao === 'Compra' ? 'g' : 'r'}">${u.esc(t.direcao)}</span></td>
      <td>${t.aberta
            ? `<button class="btn sm pri" data-fechar-op="${t.id}">Fechar</button>`
            : `${ui.etiquetaR(t.r || 0)}${t.usd ? ` <span class="small num">${u.usd(t.usd)}</span>` : ''}`}</td>
      <td>${u.esc(t.modelo || '—')}</td>
      <td>${t.janela ? `<span class="small">${u.esc(t.janela)}</span>` : '—'}</td>
      <td>${t.checklist && t.checklist.length
            ? `<span class="tag ${disc === checks().length ? 'g' : disc >= checks().length - 1 ? '' : 'r'}">${disc}/${checks().length}</span>`
            : '<span class="small">—</span>'}${t.plano && t.plano !== 'seguido'
              ? ` <span class="tag r">${t.plano === 'parcial' ? 'parcial' : 'desvio'}</span>` : ''}${
              t.aberta ? ' <span class="tag w">por fechar</span>' : ''}${KA.contaUi.selo(t)}</td>
      <td>${imgs ? `<span class="tag b">${u.icon('image', 12)} ${imgs}</span>` : '<span class="small">—</span>'}</td>
    </tr>`;
  }

  KA.views.journal = {
    titulo: 'Trading Journal',
    sub: () => `${st.db.trades.length} operações documentadas`,
    acoes: () => `<button class="btn" data-acao="conta">${u.icon('ligar')}Ligar conta</button>
      <button class="btn" data-acao="importar">${u.icon('download')}Importar histórico</button>
      <button class="btn pri" data-acao="nova">${u.icon('plus')}Nova operação</button>`,

    render() {
      const conciliacao = KA.contaUi.preparar();
      const lista = abertasPrimeiro(filtradas());
      const d = st.desempenho(lista);
      // Ao entrar na página recomeça; um redesenho no mesmo sítio guarda o que já se via.
      if (KA.app._entrada) mostradas = PASSO;
      const faltam = lista.length - mostradas;

      const corpo = lista.length ? `
        <div class="tablewrap"><table>
          <thead><tr>
            <th>Data</th><th>Ativo</th><th>Direção</th><th>Resultado</th>
            <th>Modelo</th><th>Janela</th><th>Processo</th><th>Registo</th>
          </tr></thead>
          <tbody>${lista.slice(0, mostradas).map(linha).join('')}</tbody>
        </table></div>
        ${faltam > 0 ? `<div class="mais-linhas"><button class="btn ghost sm" data-mais-linhas>Mostrar mais ${Math.min(PASSO, faltam)}</button></div>` : ''}`
        : ui.vazio({
            titulo: st.db.trades.length ? 'Nenhuma operação corresponde ao filtro' : 'O journal está vazio',
            texto: st.db.trades.length
              ? 'Ajusta a pesquisa ou limpa os filtros para ver tudo.'
              : 'Cada operação registada é uma decisão que podes rever com calma mais tarde.',
            acao: `<button class="btn pri" data-acao="nova">${u.icon('plus')}Registar a primeira</button>`
          });

      return `
        <div class="filters">
          <input type="search" id="fTexto" placeholder="Procurar modelo, ativo ou nota" value="${u.esc(filtro.texto)}" style="min-width:230px">
          <select id="fAtivo"><option value="">Todos os ativos</option>${ui.opcoes(st.codigosAtivos(), filtro.ativo)}</select>
          <select id="fModelo"><option value="">Todos os modelos</option>${ui.opcoes(st.nomesModelos(), filtro.modelo)}</select>
          ${KA.contasTrading.lista().length ? `<select id="fConta"><option value="">Todas as contas</option>
            ${KA.contasTrading.lista().map((c) => `<option value="${u.esc(c.id)}"${filtro.conta === c.id ? ' selected' : ''}>${u.esc(c.nome)}</option>`).join('')}
            <option value="-"${filtro.conta === '-' ? ' selected' : ''}>Sem conta</option></select>` : ''}
          <select id="fResultado">
            <option value="">Tudo</option>
            <option value="ganho"${filtro.resultado === 'ganho' ? ' selected' : ''}>Só ganhos</option>
            <option value="perda"${filtro.resultado === 'perda' ? ' selected' : ''}>Só perdas</option>
            <option value="violou"${filtro.resultado === 'violou' ? ' selected' : ''}>Desvios ao plano</option>
            <option value="aberta"${filtro.resultado === 'aberta' ? ' selected' : ''}>Por fechar</option>
          </select>
          <span class="small push">${lista.length} de ${st.db.trades.length}</span>
        </div>

        <div class="stats mb-3">
          ${ui.stat({ rotulo: 'Resultado', valor: u.R(d.rTotal), cor: d.rTotal >= 0 ? 'win' : 'loss',
            dica: 'Soma em múltiplos de risco. 1R é o que arriscas por operação.' })}
          ${ui.stat({ rotulo: 'Por operação', valor: u.R(d.mediaR),
            dica: 'Quanto rende, em média, cada entrada. É esta a métrica que diz se o modelo paga.' })}
          ${ui.stat({ rotulo: 'Taxa de acerto', valor: u.fmt(d.winRate, 0) + '%',
            dica: 'Percentagem de operações positivas. Sozinha não diz nada: 40% com ganhos grandes bate 70% com ganhos pequenos.' })}
          ${ui.stat({ rotulo: 'Ganho / perda média', valor: u.fmt(d.ganhoMedio, 1) + ' / ' + u.fmt(Math.abs(d.perdaMedia), 1),
            dica: 'O ganho médio contra a perda média, em R. Se o primeiro não for maior, a taxa de acerto tem de ser muito alta para compensar.' })}
          ${ui.stat({ rotulo: 'Disciplina', valor: u.fmt(d.disciplina, 0) + '%',
            dica: 'Percentagem dos critérios da checklist cumpridos antes de entrar. Mede como operas, não quanto ganhas.' })}
        </div>

        ${KA.contaUi.faixa(conciliacao)}

        ${ui.panel({ titulo: 'Operações', corpo, flush: true })}`;
    },

    montar(el) {
      const liga = (id, campo) => {
        const c = u.$('#' + id, el);
        if (!c) return;
        const aplicar = () => {
          filtro[campo] = c.value;
          mostradas = PASSO;
          KA.app.render(true);
          const novo = u.$('#' + id);
          if (novo && novo.tagName !== 'SELECT') {
            novo.focus();
            novo.setSelectionRange(novo.value.length, novo.value.length);
          }
        };
        // Escrever redesenha depois da pausa; escolher numa lista é imediato.
        c.addEventListener(c.tagName === 'SELECT' ? 'change' : 'input',
          c.tagName === 'SELECT' ? aplicar : u.adiar(aplicar, 200));
      };
      ['fTexto|texto', 'fAtivo|ativo', 'fModelo|modelo', 'fResultado|resultado', 'fConta|conta']
        .forEach((p) => liga(p.split('|')[0], p.split('|')[1]));

      const abrir = (e) => {
        /* O botão "Fechar" vive dentro da linha, e a linha abre a ficha. Sem
           isto, fechar uma operação abria a ficha por cima do formulário. */
        const btn = e.target.closest('[data-fechar-op]');
        if (btn && e.type === 'click') {
          e.stopPropagation();
          const t = st.db.trades.find((x) => x.id === btn.dataset.fecharOp);
          if (t) this.formulario(t);
          return;
        }
        const tr = e.target.closest('[data-open]');
        if (tr && (e.type === 'click' || e.key === 'Enter')) this.ficha(tr.dataset.open);
      };
      el.addEventListener('click', abrir);
      el.addEventListener('keydown', abrir);
      KA.contaUi.montarJournal(el);

      const mais = u.$('[data-mais-linhas]', el);
      if (!mais) return;
      const acrescentar = () => {
        const lista = abertasPrimeiro(filtradas()), tbody = u.$('tbody', mais.closest('.panel') || el);
        tbody.insertAdjacentHTML('beforeend', lista.slice(mostradas, mostradas + PASSO).map(linha).join(''));
        mostradas += PASSO;
        const faltam = lista.length - mostradas;
        if (faltam > 0) mais.textContent = `Mostrar mais ${Math.min(PASSO, faltam)}`;
        else { vigia.disconnect(); mais.parentElement.remove(); }
      };
      const vigia = new IntersectionObserver((l) => {
        if (!mais.isConnected) return vigia.disconnect();
        if (!l.some((x) => x.isIntersecting)) return;
        acrescentar();
        /* Observar de novo obriga a avisar outra vez se o botão continuar à vista. */
        if (mais.isConnected) { vigia.unobserve(mais); vigia.observe(mais); }
      }, { root: u.$('#main'), rootMargin: '600px 0px' });
      vigia.observe(mais);
      mais.addEventListener('click', acrescentar);
    },

    acao(nome) {
      if (nome === 'nova') this.formulario();
      if (nome === 'importar') this.importar();
      if (nome === 'conta') KA.contaUi.modal();
    },

    /**
     * O histórico de uma plataforma: escolher o ficheiro, ver o que entra e
     * confirmar. Nada é gravado antes da confirmação.
     */
    importar() {
      let leitura = null;
      ui.modal({
        titulo: 'Importar histórico',
        sub: 'MetaTrader, cTrader, NinjaTrader, Tradovate, TradingView ou CSV',
        corpo: `
          <ol class="small" style="padding-left:18px;line-height:1.7">
            <li><b>MetaTrader 5:</b> separador Histórico → botão direito → Relatório → HTML.</li>
            <li><b>MetaTrader 4:</b> Histórico da conta → botão direito → Guardar como relatório.</li>
            <li><b>cTrader:</b> Histórico → exportar CSV.</li>
            <li><b>NinjaTrader:</b> New → Trade Performance → separador Trades ou Executions → botão direito → Export.</li>
            <li><b>Tradovate:</b> relatório da conta → Performance ou Orders → descarregar CSV. O de Performance não traz as comissões.</li>
            <li><b>TradingView:</b> painel de negociação → Histórico → exportar o histórico de saldo.</li>
            <li><b>Outra plataforma:</b> um CSV com data, ativo, direção (compra/venda) e, se houver, lote, entrada, saída, stop e lucro.</li>
          </ol>
          <div class="mt-3">${KA.contaEscolha.html('imp', KA.contasTrading.ultima(), { rotulo: 'Para que conta é este histórico' })}</div>
          <div class="fgroup"><label for="impFicheiro">Ficheiro</label>
            <input id="impFicheiro" type="file" class="inp" accept=".htm,.html,.csv,.txt,text/html,text/csv"></div>
          <div id="impRes" aria-live="polite"></div>`,
        rodape: `<button class="btn pri" data-importar disabled>Importar</button>
                 <button class="btn ghost" data-fechar>Cancelar</button>`,
        aoMontar: (m) => {
          const res = u.$('#impRes', m), botao = m.querySelector('[data-importar]');
          KA.contaEscolha.ligar(m, 'imp');
          u.$('#impFicheiro', m).addEventListener('change', async (e) => {
            const f = e.target.files[0];
            leitura = null; botao.disabled = true;
            if (!f) return;
            try {
              leitura = KA.importar.ler(await f.text(), st.db.trades);
            } catch (err) {
              res.innerHTML = `<p class="msg mt-3" data-tom="erro">${u.esc(err.message)}</p>`;
              return;
            }
            const n = leitura.novas, estimados = n.filter((t) => t.rEstimado).length;
            res.innerHTML = `
              <p class="msg mt-3" data-tom="ok">${u.esc(leitura.nome)}: ${n.length} operação(ões) novas${leitura.repetidas ? ` · ${leitura.repetidas} já importadas antes` : ''}.</p>
              ${leitura.contas.length > 1 ? `<p class="msg mt-3" data-tom="aviso">O ficheiro junta ${leitura.contas.length} contas (${u.esc(leitura.contas.join(', '))}) e vão todas para a conta escolhida em cima. Para as separar, exporta uma de cada vez.</p>` : ''}
              ${n.length ? `<div class="tablewrap mt-3" style="max-height:220px;overflow:auto"><table>
                <thead><tr><th>Data</th><th>Ativo</th><th>Direção</th><th>R</th><th>Resultado</th></tr></thead>
                <tbody>${n.slice(0, 50).map((t) => `<tr><td>${u.dataCurta(t.data)} ${u.esc(t.hora)}</td><td>${u.esc(t.ativo)}</td>
                  <td>${u.esc(t.direcao)}</td><td class="num">${t.r == null ? '—' : u.R(t.r)}${t.rEstimado ? '*' : ''}</td>
                  <td class="num">${t.usd == null ? '—' : u.esc(String(t.usd))}</td></tr>`).join('')}</tbody></table></div>` : ''}
              ${estimados ? `<p class="small mt-3">* Sem stop no ficheiro: o R destas ${estimados} foi estimado pela perda média. Corrige o stop na operação para o R exato.</p>` : ''}
              <p class="small mt-3">A emoção, o plano e a checklist ficam por preencher. São eles que dão valor ao journal.</p>`;
            botao.disabled = !n.length;
          });
          botao.addEventListener('click', () => {
            if (!leitura || !leitura.novas.length) return;
            const contaId = KA.contaEscolha.valor(m, 'imp');
            if (contaId) { leitura.novas.forEach((t) => { t.contaId = contaId; }); KA.contasTrading.lembrar(contaId); }
            const n = st.importarTrades(leitura.novas);
            ui.fechar(); KA.app.render();
            u.toast(`${n} operação(ões) importadas de ${leitura.nome}.`);
          });
        }
      });
    },

    /* ====================== FICHA ======================= */
    ficha(id) {
      const t = st.db.trades.find((x) => x.id === id);
      if (!t) return;
      const imgs = st.imagensDe(t);
      const disc = (t.checklist || []).filter(Boolean).length;

      const galeria = imgs.length
        ? KA.FASES.map(([n]) => {
            const lista = (t.fases && t.fases[n]) || [];
            if (!lista.length) return '';
            return `<div class="fase-bloco">
              <div class="eyebrow mb-3">${u.esc(n)}</div>
              ${lista.map((src) => `<div class="shot mb-3">${KA.imagens.tag(src, "Fase " + n)}</div>`).join('')}
            </div>`;
          }).join('')
        : '<p class="small">Sem registo visual. As operações com gráfico são as únicas que se podem rever a sério.</p>';

      ui.modal({
        titulo: `${t.ativo} · ${t.direcao}`,
        sub: `${u.dataLonga(t.data)}${t.hora ? ' · ' + t.hora : ''}${t.janela ? ' · ' + t.janela : ''}`,
        corpo: `
          <div class="dl mb-3">
            <div><dt>Resultado</dt><dd>${ui.etiquetaR(t.r || 0)}${t.usd ? ` <span class="num small">${u.usd(t.usd)}</span>` : ''}</dd></div>
            <div><dt>Modelo</dt><dd>${u.esc(t.modelo || '—')}</dd></div>
            <div><dt>Entrada / stop / saída</dt><dd class="num">${
              [t.precoEntrada, t.precoStop, t.precoSaida].every((x) => x != null && x !== '')
                ? `${t.precoEntrada} · ${t.precoStop} · ${t.precoSaida}` : '—'}</dd></div>
            <div><dt>Tempo em posição</dt><dd class="num">${t.tempo ? t.tempo + ' min' : '—'}</dd></div>
            <div><dt>Condição de mercado</dt><dd>${u.esc(t.condicao || '—')}</dd></div>
            <div><dt>Confiança à entrada</dt><dd class="num">${t.confianca ? t.confianca + '/10' : '—'}</dd></div>
          </div>

          ${t.checklist && t.checklist.length ? `
            <div class="fgroup">
              <span class="flabel">Processo · ${disc} de ${checks().length} critérios${
                t.plano === 'abandonado' ? ' · plano abandonado'
                : t.plano === 'parcial' ? ' · plano seguido em parte' : ''}</span>
              <span class="bar ${disc === checks().length ? 'win' : disc < 5 ? 'loss' : ''}">
                <i style="width:${disc / checks().length * 100}%"></i></span>
              <div class="row mt-3">${checks().map((c, i) =>
                `<span class="tag ${t.checklist[i] ? 'g' : 'r'}">${t.checklist[i] ? '' : 'falhou: '}${u.esc(c)}</span>`).join('')}</div>
            </div>` : ''}

          ${t.emocao ? `<div class="fgroup"><span class="flabel">Estado à entrada e à saída</span>
            <div class="row">${[t.emocao, t.emocaoSaida].filter(Boolean).map((e) => {
              const neg = KA.EMOCOES.find(([n]) => n === e);
              return `<span class="tag ${neg && neg[1] ? 'r' : 'g'}">${u.esc(e)}</span>`;
            }).join('')}</div></div>` : ''}

          ${KA.contaUi.fichaHtml(t)}

          <div class="fgroup"><span class="flabel">O que aconteceu</span><p>${u.esc(t.licao || '—')}</p></div>

          <div class="fgroup" style="margin-bottom:0">
            <span class="flabel">Registo visual</span>
            ${galeria}
          </div>`,
        rodape: `<button class="btn pri" data-corrigir>${u.icon('edit')}Corrigir</button>
                 <button class="btn ghost" data-fechar>Fechar</button>
                 <button class="btn danger push" data-apagar>${u.icon('trash')}Apagar operação</button>`,
        aoMontar: (m) => {
          KA.contaUi.montarFicha(m, t);
          /* Corrigir abre o mesmo formulário do registo, já preenchido. */
          m.querySelector('[data-corrigir]').addEventListener('click', () => {
            ui.fechar();
            this.formulario(t);
          });
          m.querySelector('[data-apagar]').addEventListener('click', () => {
            ui.fechar();
            ui.confirmar('Apagar operação', `${t.ativo} de ${u.dataCurta(t.data)}`, () => {
              st.remover('trades', id);
              KA.app.render();
              u.toast('Operação apagada.');
            });
          });
        }
      });
    },

    /* ====================== FORMULÁRIO ======================= */
    formulario(existente) {
      /* O mesmo formulário serve para registar e para corrigir. O HTML é um
         só; os valores de uma operação existente entram depois de montado,
         em `preencher()`. */
      rascunho = existente
        ? { fases: JSON.parse(JSON.stringify(existente.fases || KA.fasesVazias())),
            emocao: existente.emocao || '', emocaoSaida: existente.emocaoSaida || '',
            plano: existente.plano || '' }
        : { fases: KA.fasesVazias(), emocao: '', emocaoSaida: '', plano: '' };
      const agora = new Date();
      const hora = String(agora.getHours()).padStart(2, '0') + ':' + String(agora.getMinutes()).padStart(2, '0');
      const modelos = st.nomesModelos();
      const ativos = st.codigosAtivos();

      ui.modal({
        titulo: existente ? 'Corrigir operação' : 'Nova operação',
        sub: existente
          ? 'O que mudares aqui substitui o que estava registado.'
          : 'Grava a entrada agora. O fecho preenche-se quando a operação acabar, para o que escreves sobre o teu estado não ser influenciado pelo resultado.',
        corpo: `
        <div class="seg mb-3" id="passos">
          <button type="button" class="on" data-passo="1">1 · Entrada</button>
          <button type="button" data-passo="2">2 · Fecho</button>
        </div>

        <!-- ---------- PASSO 1 · ENTRADA ----------
             Tudo o que se sabe antes de existir resultado. Grava-se sozinho. -->
        <div id="pane1">
          ${KA.contaEscolha.html('tc', existente ? (existente.contaId || '') : KA.contasTrading.ultima())}
          <div class="three">
            <div class="fgroup"><label for="tData">Data</label>
              <input type="date" id="tData" class="inp" value="${u.hoje()}"></div>
            <div class="fgroup"><label for="tHora">Hora</label>
              <input type="time" id="tHora" class="inp" value="${hora}"></div>
            <div class="fgroup"><label for="tJanela">Janela</label>
              <select id="tJanela" class="inp">${ui.opcoes(KA.JANELAS, 'Nova Iorque manhã')}</select></div>
          </div>

          <div class="three">
            <div class="fgroup"><label for="tAtivo">Ativo</label>
              <input list="dlAtivos" id="tAtivo" class="inp" placeholder="MNQ" autocomplete="off">
              <datalist id="dlAtivos">${ativos.map((a) => `<option value="${u.esc(a)}">`).join('')}</datalist>
              ${ativos.length ? '' : '<span class="small">Regista os teus ativos em Modelos e Ativos.</span>'}</div>
            <div class="fgroup"><label for="tDirecao">Direção</label>
              <select id="tDirecao" class="inp">${ui.opcoes(['Compra', 'Venda'])}</select></div>
            <div class="fgroup"><label for="tContratos">Contratos</label>
              <input type="number" min="1" step="1" id="tContratos" class="inp num" value="1"></div>
          </div>

          <div class="two">
            <div class="fgroup"><label for="tModelo">Modelo operacional</label>
              <select id="tModelo" class="inp">
                <option value="">Sem modelo definido</option>
                ${ui.opcoes(modelos)}
              </select>
              ${modelos.length ? '' : '<span class="small">Ainda não tens modelos escritos. Cria-os em Modelos e Ativos para poderes comparar desempenho.</span>'}
            </div>
            <div class="fgroup"><label for="tCondicao">Condição de mercado</label>
              <select id="tCondicao" class="inp"><option value="">Selecionar</option>${ui.opcoes(KA.CONDICOES)}</select></div>
          </div>

          <span class="flabel">Preços de entrada</span>
          <div class="three">
            <div class="fgroup"><label for="tEntrada">Entrada</label>
              <input type="text" inputmode="decimal" id="tEntrada" class="inp num" placeholder="17250,25"></div>
            <div class="fgroup"><label for="tStop">Stop</label>
              <input type="text" inputmode="decimal" id="tStop" class="inp num" placeholder="17235,00"></div>
            <div class="fgroup"><label for="tRisco">Risco (% da conta)</label>
              <input type="text" inputmode="decimal" id="tRisco" class="inp num" placeholder="0,5"></div>
          </div>

          <div class="calc" id="tCalc"></div>

          <div class="fgroup"><span class="flabel">Checklist de disciplina</span>
            <div class="checks" id="tChecks">
              ${checks().map((c, i) => `<label class="check"><input type="checkbox" id="tC${i}" checked><span>${u.esc(c)}</span></label>`).join('')}
            </div>
          </div>

          <div class="fgroup"><label for="tConfianca">Confiança à entrada: <span id="tConfVal" class="num accent">5/10</span></label>
            <input type="range" id="tConfianca" min="1" max="10" value="5"></div>

          <div class="fgroup"><span class="flabel">Como estás agora</span>
            <div class="emos" id="tEmos">
              ${KA.EMOCOES.map(([n, neg]) => `<button type="button" class="emo ${neg ? 'neg' : ''}" data-e="${u.esc(n)}"><b></b>${u.esc(n)}</button>`).join('')}
            </div>
            <p class="small mt-3">Uma só. Se hesitares entre duas, escolhe a que te teria feito não entrar.</p>
          </div>

          <div class="fgroup" style="margin-bottom:0"><label for="tMotivo">Porque entras</label>
            <textarea id="tMotivo" class="inp" placeholder="Uma frase. Exemplo: varrimento da liquidez de venda e confirmação no 1m."></textarea></div>
        </div>

        <!-- ---------- PASSO 2 · FECHO ----------
             Só se preenche depois de a operação ter acabado. -->
        <div id="pane2" style="display:none">
          <span class="flabel">Como acabou</span>
          <div class="three">
            <div class="fgroup"><label for="tSaida">Preço de saída</label>
              <input type="text" inputmode="decimal" id="tSaida" class="inp num" placeholder="17281,50"></div>
            <div class="fgroup"><label for="tUsd">Resultado em USD</label>
              <input type="text" inputmode="decimal" id="tUsd" class="inp num" placeholder="opcional"></div>
            <div class="fgroup"><label for="tTempo">Tempo em posição (min)</label>
              <input type="number" min="0" step="1" id="tTempo" class="inp num" placeholder="30"></div>
          </div>

          <div class="two">
            <div class="fgroup"><span class="flabel">Ganho ou perda</span>
              <div class="seg" id="tRes">
                <button type="button" data-res="ganho">Ganho</button>
                <button type="button" data-res="perda">Perda</button>
                <button type="button" data-res="nulo">Nulo</button>
              </div></div>
            <div class="fgroup"><label for="tR">Tamanho em R</label>
              <input type="text" inputmode="decimal" id="tR" class="inp num" placeholder="1,5"></div>
          </div>
          <p class="small">Preenche o preço de saída e estes dois marcam-se sozinhos. A escrever à mão, o campo do R leva só o tamanho, sem sinal.</p>

          <div class="fgroup mt-4"><span class="flabel">Seguiste o plano?</span>
            <div class="seg" id="tPlano">
              <button type="button" data-p="seguido">Sim</button>
              <button type="button" data-p="parcial">Em parte</button>
              <button type="button" data-p="abandonado">Não</button>
            </div>
            <p class="small mt-3">"Em parte" é para quando entraste bem e geriste mal, por exemplo ao alargar o stop, cortar antes do alvo ou acrescentar a uma perda.</p>
          </div>

          <div class="fgroup"><span class="flabel">E como saíste</span>
            <div class="emos" id="tEmosSaida">
              ${KA.EMOCOES_SAIDA.map(([n, neg]) => `<button type="button" class="emo ${neg ? 'neg' : ''}" data-s="${u.esc(n)}"><b></b>${u.esc(n)}</button>`).join('')}
            </div>
          </div>

          <div class="fgroup"><label for="tLicao">O que aconteceu</label>
            <textarea id="tLicao" class="inp" placeholder="Uma frase. Exemplo: saí antes do alvo por medo de devolver o lucro."></textarea></div>

          <div class="fgroup" style="margin-bottom:0">
            <span class="flabel">Registo visual por fases</span>
            <div class="drops" id="tDrops">
              ${KA.FASES.map(([n, d], i) => `
                <div class="drop" data-fase="${u.esc(n)}">
                  <div class="dh"><span class="step">${String(i + 1).padStart(2, '0')}</span><span>${u.esc(n)}</span></div>
                  <div class="dd">${u.esc(d)}</div>
                  <label class="zone">
                    <span><span class="arrow">${u.icon('image', 18)}</span>Clica ou arrasta<br><span class="small">até 4 imagens</span></span>
                    <input type="file" accept="image/*" multiple hidden>
                  </label>
                  <div class="thumbs" data-thumbs="${u.esc(n)}"></div>
                </div>`).join('')}
            </div>
          </div>
        </div>`,

        rodape: `<button class="btn pri" data-guardar>Guardar entrada</button>
                 <button class="btn" id="btnRevisao">Já fechei esta operação</button>
                 <button class="btn ghost" data-fechar>Cancelar</button>
                 <span class="err push" id="tErro"></span>`,

        aoMontar: (m) => this.ligarFormulario(m, existente)
      });
    },

    /* --- Comportamento do formulário -------------------------------------- */
    ligarFormulario(m, edicao) {
      const $ = (id) => u.$('#' + id, m);
      KA.contaEscolha.ligar(m, 'tc');

      /* Passos */
      const irPasso = (n) => {
        $('pane1').style.display = n === 1 ? 'block' : 'none';
        $('pane2').style.display = n === 2 ? 'block' : 'none';
        u.$$('#passos button', m).forEach((b) => b.classList.toggle('on', +b.dataset.passo === n));
        $('btnRevisao').style.display = n === 1 ? '' : 'none';
        /* O botão diz o que vai mesmo acontecer. No passo 1 grava uma
           entrada e a operação fica aberta; no passo 2 fecha-a. */
        m.querySelector('[data-guardar]').textContent =
          n === 1 ? (edicao && !edicao.aberta ? 'Guardar alterações' : 'Guardar entrada')
                  : (edicao && !edicao.aberta ? 'Guardar alterações' : 'Fechar operação');
        m.querySelector('.sbody').scrollTop = 0;
      };
      $('passos').addEventListener('click', (e) => {
        const b = e.target.closest('[data-passo]');
        if (b) irPasso(+b.dataset.passo);
      });
      $('btnRevisao').addEventListener('click', () => irPasso(2));
      irPasso(1);

          /* O campo do R leva o tamanho; o sinal vem daqui. Assim uma
             perda regista-se num telemovel, onde nao ha tecla de menos. */
          const segt = $('tRes');
          const verRes = () => (segt.querySelector('.on') || {}).dataset ? segt.querySelector('.on').dataset.res : 'ganho';
          const porRes = (v) => u.$$('[data-res]', segt).forEach((b) => b.classList.toggle('on', b.dataset.res === v));
          segt.addEventListener('click', (ev) => {
            const b = ev.target.closest('[data-res]');
            if (!b) return;
            porRes(b.dataset.res);
            if (b.dataset.res === 'nulo') $('tR').value = '0';
          });
          /* O R assinado que sai do formulario. */
          const rAssinado = () => {
            const res = verRes();
            if (res === 'nulo') return 0;
            const n = u.num($('tR').value);
            return isNaN(n) ? NaN : (res === 'perda' ? -Math.abs(n) : Math.abs(n));
          };
      porRes('ganho');

      /* Cálculo automático do R a partir dos preços */
      const calcular = () => {
        const e = u.num($('tEntrada').value), s = u.num($('tStop').value), x = u.num($('tSaida').value);
        const caixa = $('tCalc');
        if (!isFinite(e) || !isFinite(s)) {
          caixa.className = 'calc';
          caixa.innerHTML = '<span class="small">Preenche entrada e stop para o terminal calcular o risco e o R.</span>';
          return;
        }
        const compra = $('tDirecao').value === 'Compra';
        const risco = Math.abs(e - s);
        const ladoErrado = compra ? s > e : s < e;
        if (!risco || ladoErrado) {
          caixa.className = 'calc erro';
          caixa.innerHTML = `<span>Stop do lado errado da entrada para uma ${compra ? 'compra' : 'venda'}. Confirma os preços.</span>`;
          return;
        }
        if (!isFinite(x)) {
          caixa.className = 'calc';
          caixa.innerHTML = `<span>Risco por contrato: <b class="num">${u.fmt(risco, 2)}</b> pontos. Falta a saída para calcular o R.</span>`;
          return;
        }
        const r = ((x - e) * (compra ? 1 : -1)) / risco;
        $('tR').value = Math.abs(r).toFixed(2);
        porRes(r > 0 ? 'ganho' : r < 0 ? 'perda' : 'nulo');
        caixa.className = 'calc ' + (r >= 0 ? 'bom' : 'mau');
        caixa.innerHTML = `<span>Risco <b class="num">${u.fmt(risco, 2)}</b> pontos · movimento <b class="num">${u.fmt(Math.abs(x - e), 2)}</b> ·
          resultado <b class="num">${u.R(r)}</b></span>`;
      };
      ['tEntrada', 'tStop', 'tSaida'].forEach((id) => $(id).addEventListener('input', calcular));
      $('tDirecao').addEventListener('change', calcular);
      calcular();

      /* Confiança */
      $('tConfianca').addEventListener('input', (e) => { $('tConfVal').textContent = e.target.value + '/10'; });

      /* Emoções — uma escolha por momento. Clicar na que já está escolhida
         desmarca-a: quem não sabe o que sentiu não deve ser obrigado a inventar. */
      const escolhaUnica = (idCaixa, attr, campo) => {
        $(idCaixa).addEventListener('click', (e) => {
          const b = e.target.closest('[' + attr + ']');
          if (!b) return;
          const n = b.getAttribute(attr);
          rascunho[campo] = rascunho[campo] === n ? '' : n;
          u.$$('#' + idCaixa + ' [' + attr + ']', m)
            .forEach((x) => x.classList.toggle('on', x.getAttribute(attr) === rascunho[campo]));
        });
      };
      escolhaUnica('tEmos', 'data-e', 'emocao');
      escolhaUnica('tEmosSaida', 'data-s', 'emocaoSaida');

      /* Seguiste o plano? */
      const pintarPlano = () => u.$$('#tPlano [data-p]', m)
        .forEach((b) => b.classList.toggle('on', b.dataset.p === rascunho.plano));
      $('tPlano').addEventListener('click', (e) => {
        const b = e.target.closest('[data-p]');
        if (!b) return;
        rascunho.plano = b.dataset.p;
        pintarPlano();
      });
      if (!edicao) { rascunho.plano = 'seguido'; pintarPlano(); }

      /* Abrir uma operação que está aberta cai direto no fecho: é a
         única coisa que falta fazer-lhe. */
      if (edicao && edicao.aberta) irPasso(2);

      /* Fases: seleção, arrastar e largar, remoção */
      const desenharThumbs = (fase) => {
        const alvo = m.querySelector(`[data-thumbs="${CSS.escape(fase)}"]`);
        alvo.innerHTML = rascunho.fases[fase].map((src, i) => `
          <div class="thumb">${KA.imagens.tag(src, "")}
            <button type="button" data-rm="${i}" data-fase="${u.esc(fase)}" aria-label="Remover">${u.icon('x', 11)}</button>
          </div>`).join('');
      };

      const receber = async (fase, files) => {
        const espaco = 4 - rascunho.fases[fase].length;
        if (espaco <= 0) return u.toast('Quatro imagens é o máximo por fase.');
        for (const f of Array.from(files).slice(0, espaco)) {
          try {
            // A imagem vai para o IndexedDB (e para a nuvem, se ligada);
            // no estado fica só a referência.
            const dataUrl = await u.lerImagem(f, 900);
            rascunho.fases[fase].push(await KA.imagens.guardar(dataUrl));
          } catch (err) { u.toast(err.message); }
        }
        desenharThumbs(fase);
      };

      u.$$('#tDrops .drop', m).forEach((dz) => {
        const fase = dz.dataset.fase;
        dz.querySelector('input[type=file]').addEventListener('change', (e) => receber(fase, e.target.files));
        ['dragenter', 'dragover'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add('over'); }));
        ['dragleave', 'drop'].forEach((ev) => dz.addEventListener(ev, () => dz.classList.remove('over')));
        dz.addEventListener('drop', (e) => { e.preventDefault(); receber(fase, e.dataTransfer.files); });
        dz.addEventListener('click', (e) => {
          const rm = e.target.closest('[data-rm]');
          if (!rm) return;
          e.preventDefault();
          rascunho.fases[rm.dataset.fase].splice(+rm.dataset.rm, 1);
          desenharThumbs(rm.dataset.fase);
        });
      });

      /* --- A corrigir: os valores da operação entram agora, com tudo já
         ligado, para o cálculo do R e as miniaturas reagirem sozinhos. --- */
      if (edicao) {
        const t = edicao;
        const pv = (id, valor) => { const el = $(id); if (el && valor != null && valor !== '') el.value = valor; };
        const dec = (n) => (n == null ? '' : String(n).replace('.', ','));

        pv('tData', t.data); pv('tHora', t.hora); pv('tJanela', t.janela);
        pv('tAtivo', t.ativo); pv('tDirecao', t.direcao); pv('tContratos', t.contratos);
        pv('tModelo', t.modelo); pv('tCondicao', t.condicao);
        pv('tEntrada', dec(t.precoEntrada)); pv('tStop', dec(t.precoStop)); pv('tSaida', dec(t.precoSaida));
        pv('tUsd', dec(t.usd)); pv('tTempo', t.tempo);
        pv('tLicao', t.licao); pv('tMotivo', t.motivo); pv('tRisco', dec(t.riscoPct));

        /* O R guardado é assinado; no ecrã separa-se em tamanho e resultado. */
        const rGuardado = t.r || 0;
        $('tR').value = dec(Math.abs(rGuardado).toFixed(2));
        porRes(rGuardado > 0 ? 'ganho' : rGuardado < 0 ? 'perda' : 'nulo');

        (t.checklist || []).forEach((marcado, i) => { const c = $('tC' + i); if (c) c.checked = !!marcado; });
        pintarPlano();
        if (t.confianca != null) { $('tConfianca').value = t.confianca; $('tConfVal').textContent = t.confianca + '/10'; }

        u.$$('#tEmos [data-e]', m).forEach((b) => b.classList.toggle('on', b.dataset.e === rascunho.emocao));
        u.$$('#tEmosSaida [data-s]', m).forEach((b) => b.classList.toggle('on', b.dataset.s === rascunho.emocaoSaida));
        KA.FASES.forEach(([nome]) => desenharThumbs(nome));
      }

      /* Guardar */
      m.querySelector('[data-guardar]').addEventListener('click', () => {
        const v = (id) => $(id).value.trim();
        const erro = $('tErro');
        /* Uma operação está fechada quando existe resultado. É o único
           critério: quem preenche o R ou o preço de saída já sabe como acabou. */
        const fechada = v('tR') !== '' || v('tSaida') !== '';

        if (!v('tAtivo')) { irPasso(1); $('tAtivo').focus(); erro.textContent = 'Indica o ativo.'; return; }
        if (!fechada && !v('tEntrada')) {
          irPasso(1); $('tEntrada').focus();
          erro.textContent = 'Indica o preço de entrada. Sem ele a operação aberta não diz nada.';
          return;
        }
        if (fechada && isNaN(rAssinado())) {
          irPasso(2); $('tR').focus();
          erro.textContent = 'O tamanho em R tem de ser um número, por exemplo 1,5.';
          return;
        }

        const contaId = KA.contaEscolha.valor(m, 'tc');
        if (contaId) KA.contasTrading.lembrar(contaId);
        /* Corrigir mantém o que o formulário não mostra: a origem da operação
           (importada, da ligação MT5) e a ligação à posição da conta. */
        st.guardarTrade(Object.assign({}, edicao || {}, {
          id: edicao ? edicao.id : null,
          contaId,
          data: v('tData') || u.hoje(),
          hora: v('tHora'),
          ativo: v('tAtivo').toUpperCase(),
          direcao: v('tDirecao'),
          modelo: v('tModelo'),
          janela: v('tJanela'),
          contratos: +v('tContratos') || 1,
          precoEntrada: isNaN(u.num(v('tEntrada'))) ? null : u.num(v('tEntrada')),
          precoStop: isNaN(u.num(v('tStop'))) ? null : u.num(v('tStop')),
          precoSaida: isNaN(u.num(v('tSaida'))) ? null : u.num(v('tSaida')),
          r: rAssinado(),
          usd: isNaN(u.num(v('tUsd'))) ? null : u.num(v('tUsd')),
          tempo: v('tTempo') ? +v('tTempo') : null,
          aberta: !fechada,
          /* Uma operação registada de uma assentada já nasceu com o resultado
             à vista. Não se proíbe — há quem registe a semana ao sábado — mas
             fica marcado, porque nessas o estado à entrada vale menos. */
          emDiferido: edicao ? edicao.emDiferido : fechada,
          checklist: checks().map((_, i) => $('tC' + i).checked),
          plano: fechada ? (rascunho.plano || 'seguido') : '',
          condicao: v('tCondicao'),
          riscoPct: isNaN(u.num(v('tRisco'))) ? null : u.num(v('tRisco')),
          emocao: rascunho.emocao,
          motivo: v('tMotivo'),
          emocaoSaida: fechada ? rascunho.emocaoSaida : '',
          confianca: +$('tConfianca').value,
          licao: fechada ? v('tLicao') : '',
          fases: rascunho.fases
        }));

        ui.fechar();
        KA.app.render();
        u.toast(edicao ? 'Operação corrigida.'
                : fechada ? 'Operação guardada.'
                : 'Entrada guardada. Fecha-a no journal quando a operação acabar.');
      });
    }
  };
})(window.KA = window.KA || {});
