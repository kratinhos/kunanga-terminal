/* ==========================================================================
   VISTA — TRADING JOURNAL
   Rascunhos por guardar, tabela de operações e ficha completa. O registo tem
   janela própria, em ui/registo-ui.js.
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
            ? `<button class="btn sm pri" data-fechar-op="${t.id}">${t.planeada ? 'Abrir' : 'Fechar'}</button>`
            : `${ui.etiquetaR(t.r || 0)}${t.usd ? ` <span class="small num">${u.usd(t.usd)}</span>` : ''}`}</td>
      <td>${u.esc(t.modelo || '—')}</td>
      <td>${t.janela ? `<span class="small">${u.esc(t.janela)}</span>` : '—'}</td>
      <td>${t.checklist && t.checklist.length
            ? `<span class="tag ${disc === checks().length ? 'g' : disc >= checks().length - 1 ? '' : 'r'}">${disc}/${checks().length}</span>`
            : '<span class="small">—</span>'}${t.plano && t.plano !== 'seguido'
              ? ` <span class="tag r">${t.plano === 'parcial' ? 'parcial' : 'desvio'}</span>` : ''}${
              t.aberta ? ` <span class="tag w">${t.planeada ? 'planeada' : 'por fechar'}</span>` : ''}${KA.contaUi.selo(t)}</td>
      <td>${imgs ? `<span class="tag b">${u.icon('image', 12)} ${imgs}</span>` : '<span class="small">—</span>'}</td>
      <td class="j-acao">${st.root.sessao.papel === 'mentor' ? ''
        : `<button class="btn sm ghost ic" data-editar-op="${t.id}" aria-label="Editar a operação de ${u.esc(t.ativo)}" title="Editar">${u.icon('edit', 15)}</button>`}</td>
    </tr>`;
  }

  KA.views.journal = {
    titulo: 'Trading Journal',
    sub: () => `${st.db.trades.length} operações documentadas`,
    /** Os separadores do cabeçalho, comuns às operações, ao diário e à semana. */
    abas: () => `<nav class="seg" aria-label="Journal">${[['journal', 'journal', 'Operações'], ['diario', 'caderno', 'Diário'], ['semanal', 'colunas', 'Semanal'], ['calendario', 'calendar', 'Calendário']]
      .map(([id, icone, nome]) => `<button data-ir="${id}">${u.icon(icone)}${nome}</button>`).join('')}</nav>`,
    acoes: () => `<button class="btn" data-acao="conta">${u.icon('ligar')}Ligar conta</button>
      <button class="btn" data-acao="importar">${u.icon('download')}Importar<span class="so-largo"> histórico</span></button>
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
            <th>Modelo</th><th>Janela</th><th>Processo</th><th>Registo</th><th><span class="sr-only">Editar</span></th>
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
        ${KA.registoUi.rascunhos()}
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

        ${KA.registoUi.diasSemOperar()}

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
        const btn = e.target.closest('[data-fechar-op], [data-editar-op]');
        if (btn && e.type === 'click') {
          e.stopPropagation();
          const t = st.db.trades.find((x) => x.id === (btn.dataset.fecharOp || btn.dataset.editarOp));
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
      /* O journal é de quem opera: o mentor lê-o, não o corrige. */
      const meu = st.root.sessao.papel !== 'mentor';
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
            <div><dt>Resultado</dt><dd>${t.aberta ? `<span class="tag w">${t.planeada ? 'planeada, ainda sem entrada' : 'por fechar'}</span>` : ui.etiquetaR(t.r || 0)}${t.usd ? ` <span class="num small">${u.usd(t.usd)}</span>` : ''}</dd></div>
            <div><dt>Modelo</dt><dd>${u.esc(t.modelo || '—')}</dd></div>
            ${t.precoAlvo != null ? `<div><dt>Alvo</dt><dd class="num">${u.esc(String(t.precoAlvo))}${t.precoEntrada != null && t.precoStop != null && t.precoEntrada !== t.precoStop
              ? ` · ${u.R(Math.abs((t.precoAlvo - t.precoEntrada) / (t.precoEntrada - t.precoStop)))} planeado` : ''}</dd></div>` : ''}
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
          ${KA.contaUi.juntarHtml(t)}

          ${t.motivo ? `<div class="fgroup"><span class="flabel">Porque entraste</span><p>${u.esc(t.motivo)}</p></div>` : ''}
          <div class="fgroup"><span class="flabel">O que aconteceu</span><p>${u.esc(t.licao || '—')}</p></div>

          <div class="fgroup" style="margin-bottom:0">
            <span class="flabel">Registo visual</span>
            ${galeria}
          </div>`,
        rodape: `${meu ? `<button class="btn pri" data-corrigir>${u.icon('edit')}${t.planeada ? 'Atualizar o plano' : t.aberta ? 'Fechar operação' : 'Editar operação'}</button>` : ''}
                 <button class="btn ghost" data-fechar>${t.aberta ? 'Voltar' : 'Fechar'}</button>
                 ${meu ? `<button class="btn danger push" data-apagar>${u.icon('trash')}Apagar operação</button>` : ''}`,
        aoMontar: (m) => {
          KA.contaUi.montarFicha(m, t);
          if (!meu) return;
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

    /** A janela de registo é a mesma para registar, fechar e corrigir (ui/registo-ui.js). */
    formulario(existente) { KA.registoUi.abrir({ operacao: existente }); }
  };
})(window.KA = window.KA || {});
