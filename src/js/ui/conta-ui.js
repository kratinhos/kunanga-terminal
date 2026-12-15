/* ==========================================================================
   CONTA · ECRÃ — a ligação MT5 e a conciliação, onde o aluno as vê.

   · No journal: a faixa da conta (registo, precisão, o que falta), o selo
     de cada operação (bate certo / diferente da conta) e a lista do que só
     existe na conta, para acrescentar ao journal.
   · Na ficha de uma operação: os números da corretora ao lado dos do journal,
     com "Corrigir com a conta".
   · A janela "Conta MT5": escolher o modo, descarregar o EA, gerar o código.
   · Na Análise: o painel "Conta vs journal".
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, ui = KA.ui, st = KA.state;
  /* O que se descarrega e os passos de cada plataforma. Todas enviam o mesmo formato. */
  const PASSOS = {
    MT5: {
      ficheiro: 'mt5/KunangaTerminal.mq5', rotulo: 'Descarregar o EA para MT5', programa: 'o MT5',
      passos: (url) => [
        'Abre o ficheiro no MetaEditor (no MT5: Ferramentas → MetaQuotes Language Editor) e carrega em <b>Compilar</b>.',
        `No MT5: Ferramentas → Opções → Expert Advisors → marca <b>Permitir WebRequest para os URL listados</b> e acrescenta <code>${url}</code>.`,
        'Arrasta o EA para um gráfico qualquer, cola o código de ligação no parâmetro <b>CodigoLigacao</b> e ativa o <b>Algo Trading</b>.'
      ]
    },
    MT4: {
      ficheiro: 'mt4/KunangaTerminal.mq4', rotulo: 'Descarregar o EA para MT4', programa: 'o MT4',
      passos: (url) => [
        'No MT4: Ficheiro → Abrir pasta de dados → MQL4 → Experts. Copia o ficheiro para lá, abre-o no MetaEditor e carrega em <b>Compilar</b>.',
        `No MT4: Ferramentas → Opções → Expert Advisors → marca <b>Permitir WebRequest para os URL listados</b> e acrescenta <code>${url}</code>.`,
        'Arrasta o EA para um gráfico qualquer, cola o código de ligação no parâmetro <b>CodigoLigacao</b> e ativa o <b>AutoTrading</b>.'
      ]
    },
    cTrader: {
      ficheiro: 'ctrader/KunangaTerminal.cs', rotulo: 'Descarregar o cBot para cTrader', programa: 'o cTrader',
      passos: () => [
        'No cTrader: Algo → cBots → <b>Novo</b>. Chama-lhe KunangaTerminal, apaga o código que vem por defeito, cola o do ficheiro e carrega em <b>Build</b>.',
        'Adiciona uma instância num gráfico qualquer e cola o código de ligação no parâmetro <b>Código de ligação</b>.',
        'Carrega em <b>Start</b>. O cTrader pede acesso à internet: aceita, é por aí que as posições seguem para o terminal.'
      ]
    },
    NinjaTrader: {
      ficheiro: 'ninjatrader/KunangaTerminal.cs', rotulo: 'Descarregar o robô para NinjaTrader 8', programa: 'o NinjaTrader',
      robo: 'O robô', desligado: 'O que fechar com o NinjaTrader desligado pode não chegar: nesse caso, importa o CSV no journal.',
      passos: () => [
        'Copia o ficheiro para <code>Documentos\\NinjaTrader 8\\bin\\Custom\\AddOns</code>.',
        'No NinjaTrader: <b>New → NinjaScript Editor</b> e carrega em <b>F5</b> para compilar.',
        'No Control Center: <b>Tools → Kunanga Terminal</b>, cola o código de ligação e carrega em <b>Guardar</b>.'
      ]
    }
  };
  const URL_SERVIDOR = () => KA.sessao.NUVEM.url;

  const pct = (v) => (v == null ? '—' : Math.round(v) + '%');
  /* O robô manda um sinal de vida de cinco em cinco minutos: um quarto de hora
     sem nada quer dizer que parou (MT5 fechado, sem internet, código trocado). */
  const SEM_SINAL_MIN = 15;
  const INTERVALO_MS = 60000;           // uma ida ao servidor por minuto, com a aba à vista
  const ESPERA_MAX_MS = 10 * 60000;     // depois de falhas seguidas, nunca mais de 10 minutos
  const VISTAS_DA_CONTA = ['journal', 'dashboard', 'painel', 'contas', 'mesas', 'ligar', 'analise', 'calendario', 'diario', 'semanal'];
  const quando = (iso) => {
    if (!iso) return 'ainda sem contacto';
    const min = Math.round((Date.now() - Date.parse(iso)) / 60000);
    return min < 2 ? 'agora mesmo' : min < 60 ? `há ${min} min` : min < 1440 ? `há ${Math.round(min / 60)} h` : `a ${u.dataCurta(iso.slice(0, 10))}`;
  };
  const TIPO = { real: 'conta real', demo: 'conta demo', concurso: 'conta de concurso' };

  let porTrade = new Map();   // id da operação → par da conciliação (do último render)
  let verTodas = false;
  /* A tabela "só na conta" começa fechada: o journal abre nas operações do trader. */
  let abrirSoConta = false;

  const contaUi = {
    /** Prepara o render do journal: devolve a conciliação (ou null). */
    preparar() {
      const c = KA.conta.conciliacao();
      porTrade = new Map(c ? c.pares.map((p) => [p.trade.id, p]) : []);
      return c;
    },

    /** O selo de uma operação na tabela do journal. */
    selo(t) {
      const p = porTrade.get(t.id);
      if (!p) return '';
      const graves = p.diferencas.filter((d) => d.tom !== 'info');
      return graves.length
        ? ` <span class="tag w" title="${u.esc(graves.map((d) => d.texto).join(' '))}">≠ conta</span>`
        : ' <span class="tag g" title="Os números batem certo com a conta ligada.">conta ✓</span>';
    },

    /** A faixa por cima da tabela do journal. */
    faixa(c) {
      if (!c) return '';
      const s = c.resumo, est = KA.conta.estado() || {};
      const lista = c.soNaConta.slice().reverse();
      const mostrar = verTodas ? lista : lista.slice(0, 6);
      const podeEscrever = !(KA.Auth.eMentor() && !st.eDemo());
      return `
        <section class="panel mb-3 conta-faixa">
          <div class="phead"><h3>${u.icon('ligar')} Conta ligada${KA.conta.estados().length === 1 && est.conta ? ' · ' + u.esc(est.conta) : ''}</h3>
            <span class="meta">${u.esc(TIPO[est.tipo] || '')} · modo ${KA.conta.modo() === 'automatico' ? 'automático' : 'manual'} ${this.estadoHtml()}</span>
            <div class="row push"><button class="btn sm" data-acao="conta">Ligação</button></div></div>
          <div class="pbody">
            <div class="stats">
              ${ui.stat({ rotulo: 'Registadas', valor: pct(s.taxaRegisto), cor: s.taxaRegisto >= 95 ? 'win' : s.taxaRegisto < 75 ? 'loss' : '',
                dica: 'Que parte das posições fechadas na conta tem uma operação no journal.' })}
              ${ui.stat({ rotulo: 'Batem certo', valor: pct(s.precisao), cor: s.precisao >= 90 ? 'win' : s.precisao < 70 ? 'loss' : '',
                dica: 'Das operações emparelhadas, quantas têm a entrada, o stop, o lote e o resultado iguais aos da conta.' })}
              ${ui.stat({ rotulo: 'Só na conta', valor: String(s.soNaConta), cor: s.soNaConta ? 'loss' : 'win',
                dica: 'Posições que a corretora executou e que não estão no journal.' })}
              ${ui.stat({ rotulo: 'Journal vs conta', valor: `${u.R(s.rJournal)} · ${u.R(s.rConta)}`, cor: s.desvio > 1.5 ? 'loss' : '',
                dica: 'A soma em R das operações emparelhadas: primeiro como estão no journal, depois como fecharam na conta.' })}
            </div>
            ${lista.length ? `
              <div class="row mt-4 so-conta-aviso">
                <span class="tag r">${lista.length}</span>
                <span class="small">${lista.length === 1 ? 'posição fechada na conta que não está' : 'posições fechadas na conta que não estão'} no journal.</span>
                <div class="row push">
                  <button class="btn sm ghost" data-conta-rever aria-expanded="${abrirSoConta}">${abrirSoConta ? 'Fechar a lista' : 'Rever'}</button>
                  ${podeEscrever ? `<button class="btn sm pri" data-conta-add="*">Adicionar ${lista.length === 1 ? 'ao journal' : `as ${lista.length} ao journal`}</button>` : ''}
                </div>
              </div>
              ${abrirSoConta ? `
              <div class="tablewrap mt-3"><table>
                <thead><tr><th>Fecho</th><th>Ativo</th><th>Direção</th><th>Lote</th><th>Resultado</th><th></th></tr></thead>
                <tbody>${mostrar.map((op) => {
                  const f = KA.conciliar.local(op.fecho), r = KA.conciliar.rReal(op);
                  return `<tr><td class="num">${u.dataCurta(f.data)} <span class="small">${f.hora}</span></td>
                    <td>${u.esc(op.ativo)}</td>
                    <td><span class="tag ${op.direcao === 'Compra' ? 'g' : 'r'}">${u.esc(op.direcao)}</span></td>
                    <td class="num">${u.fmt(op.volume, 2)}</td>
                    <td>${r == null ? '' : ui.etiquetaR(r)} <span class="small num">${u.usd(op.lucro)}</span>${op.slInicial ? '' : ' <span class="tag r">sem stop</span>'}</td>
                    <td>${podeEscrever ? `<button class="btn sm" data-conta-add="${u.esc(op.ticket)}">Adicionar ao journal</button>` : ''}</td></tr>`;
                }).join('')}</tbody></table></div>
              ${lista.length > 6 ? `<div class="row mt-3">
                <button class="btn sm ghost" data-conta-todas>${verTodas ? 'Mostrar menos' : `Ver as ${lista.length}`}</button>
              </div>` : ''}` : ''}` : ''}
          </div>
        </section>`;
    },

    /** Liga os botões da faixa (chamado pelo montar do journal). */
    montarJournal(el) {
      el.addEventListener('click', (e) => {
        const add = e.target.closest('[data-conta-add]');
        if (add) {
          const c = KA.conta.conciliacao();
          if (!c) return;
          const k = add.dataset.contaAdd;
          const ops = k === '*' ? c.soNaConta : c.soNaConta.filter((x) => String(x.ticket) === k);
          const rMon = KA.conciliar.rMonetario(KA.conta.ops());
          KA.conta.associarContas();
          const ids = new Set(st.db.trades.map((t) => t.id));
          const n = st.importarTrades(ops.filter((op) => !ids.has(KA.conta.idDe(op)))
            .map((op) => Object.assign(KA.conciliar.paraTrade(op, rMon), { id: KA.conta.idDe(op), contaId: KA.conta.contaDe(op) })));
          KA.conta.invalidar();
          KA.app.render(true);
          u.toast(`${n} operação(ões) da conta acrescentadas. Completa o modelo, o plano e a emoção.`);
        }
        if (e.target.closest('[data-conta-todas]')) { verTodas = !verTodas; KA.app.render(true); }
        if (e.target.closest('[data-conta-rever]')) { abrirSoConta = !abrirSoConta; KA.app.render(true); }
      });
      this.talvezAtualizar();
    },

    /**
     * Liga a sincronização com a conta: uma ida ao servidor por minuto enquanto
     * a aba está à vista, outra logo que a aba volta a ficar à vista ou a rede
     * volta. Antes só se ia buscar ao abrir o journal; no painel, em Contas ou
     * com a página parada, os números ficavam como estavam.
     */
    iniciar() {
      if (this._relogio) return;
      this._relogio = setInterval(() => { if (document.visibilityState !== 'hidden') this.sincronizar(); }, 15000);
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') this.sincronizar(); });
      window.addEventListener('online', () => this.sincronizar({ forcar: true }));
    },

    /** Compatível com as páginas que já chamavam isto ao abrir. */
    talvezAtualizar() { this.iniciar(); return this.sincronizar(); },

    /**
     * Uma ida ao servidor: posições novas, journal no modo automático, cópias
     * repetidas. Uma falha não se cala: fica no estado da ligação, há um aviso
     * e a próxima tentativa espera o dobro (1, 2, 4… até 10 minutos).
     */
    sincronizar(opc = {}) {
      if (st.eDemo() || !KA.nuvem.ativa() || !KA.conta.alunoId() || (st.root.sessao && st.root.sessao.bloqueado)) return Promise.resolve();
      if (this._aCorrer) return this._aCorrer;
      if (!opc.forcar && Date.now() < (this._proxima || 0)) return Promise.resolve();
      this._aCorrer = (async () => {
        try {
          await KA.conta.atualizar();
          const s = KA.conta.sincronizacao() || {};
          KA.conta.associarContas();
          const novas = KA.conta.aplicarAutomatico();
          const tiradas = KA.conta.limparRepetidas();
          const { fechadas = 0, juntadas = 0 } = KA.conta.ultimas || {};
          const partes = [novas && `${novas} operação(ões) novas da conta entraram no journal`,
            fechadas && `${fechadas} das que registaste fecharam com os números da conta`,
            juntadas && `${juntadas} duplicada(s) juntaram-se à que já tinhas registado`,
            tiradas && `${tiradas} cópia(s) repetida(s) da mesma posição saíram do journal`].filter(Boolean);
          if (partes.length) u.toast(partes.join('. ') + '.');
          const voltou = this._falhas > 0;
          this._falhas = 0;
          this._proxima = Date.now() + INTERVALO_MS;
          if (voltou) u.toast('A ligação ao servidor voltou: as posições da conta estão em dia.');
          if (partes.length || s.mudou || voltou) this.redesenhar();
        } catch (e) {
          this._falhas = (this._falhas || 0) + 1;
          const espera = Math.min(ESPERA_MAX_MS, INTERVALO_MS * 2 ** (this._falhas - 1));
          this._proxima = Date.now() + espera;
          /* Avisa à primeira falha e depois de vez em quando, sem encher o ecrã. */
          if (this._falhas === 1 || this._falhas % 5 === 0) {
            u.toast(`Não consegui atualizar as posições da conta (${e.message}). Tento outra vez dentro de ${Math.round(espera / 60000)} min.`);
          }
          if (this._falhas === 1) this.redesenhar();
        } finally { this._aCorrer = null; }
      })();
      return this._aCorrer;
    },

    /** Volta a desenhar a página aberta, se mostrar dados da conta e o aluno não estiver a escrever nela. */
    redesenhar() {
      if (!KA.app || !VISTAS_DA_CONTA.includes(KA.app.atual)) return;
      const f = document.activeElement;
      if (f && f.closest && f.closest('#view') && /^(INPUT|TEXTAREA|SELECT)$/.test(f.tagName)) return;
      KA.app.render(true);
    },

    /** A linha do estado da ligação: quando se atualizou e o sinal de cada conta que envia. */
    estadoHtml() {
      const s = KA.conta.sincronizacao();
      const partes = [];
      if (s && s.erro) partes.push(`<span class="tag r" title="${u.esc(s.erro)}">sem atualizar${s.em ? ' desde ' + quando(new Date(s.em).toISOString()) : ''}</span>`);
      else if (s && s.em) partes.push(`atualizado ${quando(new Date(s.em).toISOString())}`);
      KA.conta.estados().forEach((e) => {
        const min = e.ultimo_contacto ? (Date.now() - Date.parse(e.ultimo_contacto)) / 60000 : Infinity;
        const tom = min <= SEM_SINAL_MIN ? 'g' : min <= 24 * 60 ? 'w' : 'r';
        const dinheiro = (v) => (v == null ? '' : Number(v).toLocaleString('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + (e.moeda ? ' ' + e.moeda : ''));
        const valores = e.capital != null ? ` Saldo ${dinheiro(e.saldo)}, capital ${dinheiro(e.capital)}${e.lido_em ? ' (lido ' + quando(e.lido_em) + ')' : ''}.` : '';
        const dica = (min <= SEM_SINAL_MIN ? 'O robô desta conta está a enviar.'
          : 'O robô desta conta não dá sinal. Confirma que a plataforma está aberta, com internet e com o robô ativo.') + valores;
        partes.push(`<span class="tag ${tom}" title="${dica}">${u.esc(e.conta || 'conta')} · ${quando(e.ultimo_contacto)}</span>`);
      });
      return partes.join(' ');
    },

    /** A secção "Na conta MT5" da ficha de uma operação. */
    fichaHtml(t) {
      const p = porTrade.get(t.id);
      if (!p) return '';
      const op = p.op, ini = KA.conciliar.local(op.abertura), fim = KA.conciliar.local(op.fecho);
      const graves = p.diferencas.filter((d) => d.tom !== 'info');
      return `<div class="fgroup conta-ficha">
        <span class="flabel">${u.icon('ligar', 13)} Na conta ligada · posição ${u.esc(op.ticket)}</span>
        <div class="dl">
          <div><dt>Abertura · fecho</dt><dd class="num">${ini.hora} · ${fim.data === ini.data ? fim.hora : u.dataCurta(fim.data) + ' ' + fim.hora}</dd></div>
          <div><dt>Entrada / stop / saída</dt><dd class="num">${op.precoEntrada} · ${op.slInicial || 'sem stop'} · ${op.precoSaida}</dd></div>
          <div><dt>Lote</dt><dd class="num">${u.fmt(op.volume, 2)}</dd></div>
          <div><dt>Resultado</dt><dd>${p.rReal == null ? '' : ui.etiquetaR(p.rReal)} <span class="num small">${u.usd(op.lucro)}</span></dd></div>
        </div>
        ${p.diferencas.length ? `<ul class="conta-difs">${p.diferencas.map((d) =>
          `<li class="dif-${d.tom}">${u.esc(d.texto)}</li>`).join('')}</ul>`
          : '<p class="small mt-3">Bate certo com a conta.</p>'}
        ${graves.length && !(KA.Auth.eMentor() && !st.eDemo()) ? '<button class="btn sm mt-3" data-corrigir-conta>Corrigir com a conta</button>' : ''}
      </div>`;
    },

    /** "A mesma operação?": as operações que podem ser esta, para juntar as duas. */
    juntarHtml(t) {
      if (KA.Auth.eMentor() && !st.eDemo()) return '';
      const lista = KA.conta.candidatasJuntar(t).slice(0, 4);
      if (!lista.length) return '';
      const veio = !!KA.conciliar.ticketDe(t);
      return `<div class="fgroup conta-juntar">
        <span class="flabel">${u.icon('ligar', 13)} A mesma operação?</span>
        <p class="small">${veio ? 'Esta entrou pela conta ligada.' : 'Esta foi registada por ti.'}
          Se for a mesma que uma destas, junta as duas: fica a que registaste, com os números da conta, e a cópia sai do journal.</p>
        <div class="row mt-2">${lista.map((o) => `<button class="btn sm" data-juntar="${u.esc(o.id)}">
          ${u.dataCurta(o.data)}${o.hora ? ' ' + u.esc(o.hora) : ''} · ${o.aberta ? 'por fechar' : u.R(o.r || 0)}
          · ${KA.conciliar.ticketDe(o) ? 'veio da conta' : u.esc(o.modelo || 'registada por ti')}</button>`).join('')}</div>
      </div>`;
    },

    montarFicha(m, t) {
      const b = m.querySelector('[data-corrigir-conta]');
      const p = porTrade.get(t.id);
      if (b && p) b.addEventListener('click', () => {
        st.guardarTrade(KA.conciliar.corrigir(t, p.op));
        KA.conta.invalidar();
        ui.fechar(); KA.app.render(true);
        u.toast('Operação corrigida com os números da conta.');
      });
      m.querySelectorAll('[data-juntar]').forEach((bt) => bt.addEventListener('click', () => {
        const o = st.db.trades.find((x) => x.id === bt.dataset.juntar);
        if (!o) return;
        const c = KA.conciliar;
        const [manter, tirar] = c.ticketDe(t) ? [o, t] : [t, o];
        const op = KA.conta.posicaoDe(tirar);
        const hora = (x) => `${u.dataCurta(x.data)}${x.hora ? ' às ' + x.hora : ''}`;
        let texto = `Fica a operação de ${hora(manter)}, com o que escreveste e as capturas, e passa a ter os números da posição ${c.ticketDe(tirar)} da conta`
          + (op ? ` (abertura às ${c.local(op.abertura).hora}, ${u.usd(op.lucro)})` : '') + `. A cópia de ${hora(tirar)} sai do journal.`;
        /* A registada à mão pode estar a ser comparada com outra posição, pela hora. */
        const antes = porTrade.get(manter.id);
        if (antes && String(antes.op.ticket) !== String(c.ticketDe(tirar))) {
          texto += ` Até agora, a operação de ${hora(manter)} estava a ser comparada com outra posição da conta, a ${antes.op.ticket},`
            + ` aberta às ${c.local(antes.op.abertura).hora} (${u.usd(antes.op.lucro)}). Essa passa a aparecer à parte.`;
        }
        ui.fechar();
        ui.confirmar('Juntar as duas operações', `${t.ativo} · ${t.direcao}`, () => {
          KA.conta.juntarOperacoes(manter, tirar);
          KA.app.render(true);
          u.toast('As duas operações ficaram numa só, com os números da conta.');
        }, { botao: 'Juntar', classe: 'pri', corpo: texto, manter: 'Cancelar' });
      }));
    },

    /* --- A janela da ligação -------------------------------------------------- */
    modal(plataforma) {
      const est = KA.conta.estado();
      const demo = st.eDemo();
      const modo = KA.conta.modo();
      let plat = PASSOS[plataforma] ? plataforma : 'MT5';
      const passosHtml = () => {
        const p = PASSOS[plat];
        return `<ol class="small conta-passos">
            <li><a class="btn sm" href="${p.ficheiro}" download>${u.icon('download')}${p.rotulo}</a></li>
            ${p.passos(u.esc(URL_SERVIDOR())).map((x) => `<li>${x}</li>`).join('')}
          </ol>
          <p class="small">${p.robo || (plat === 'cTrader' ? 'O cBot' : 'O EA')} só lê o histórico: não abre, não fecha e não altera operações. Envia cada posição quando fecha,
            enquanto ${p.programa} estiver aberto. ${p.desligado || `O que fechar com ${p.programa} desligado segue da próxima vez.`}</p>`;
      };
      ui.modal({
        titulo: 'Ligar a conta',
        sub: 'MT5, MT4, cTrader ou NinjaTrader: o terminal compara o journal com o que a corretora executou.',
        corpo: `
          <span class="flabel">Como entram as operações</span>
          <div class="conta-modos mb-3" role="radiogroup">
            <button type="button" class="conta-modo${modo === 'automatico' ? ' on' : ''}" data-modo="automatico" role="radio" aria-checked="${modo === 'automatico'}">
              <b>Automático</b><span>Cada posição que fecha na conta entra sozinha no journal. Tu completas o modelo, o plano e a emoção.</span></button>
            <button type="button" class="conta-modo${modo === 'manual' ? ' on' : ''}" data-modo="manual" role="radio" aria-checked="${modo === 'manual'}">
              <b>Manual</b><span>Registas tu cada operação, de preferência ao entrar. A conta não escreve nada: só confere o que registaste.</span></button>
          </div>
          <p class="small mb-3">Nos dois modos, o terminal compara o journal com a conta e mostra as diferenças: operações por registar, stops afastados ou ausentes, resultados escritos de memória.</p>

          ${est && est.conta ? `<p class="msg" data-tom="ok">Ligada à conta ${u.esc(est.conta)}${est.corretora ? ' · ' + u.esc(est.corretora) : ''}${est.tipo ? ' · ' + u.esc(TIPO[est.tipo] || est.tipo) : ''} · último envio ${quando(est.ultimo_contacto)}.</p>
            ${KA.conta._podeEscrever() ? `<div class="mt-3">${KA.contaEscolha.html('mt5', (KA.contasTrading.porNumero(est.conta) || {}).id || '',
              { rotulo: `No terminal, as operações da conta ${est.conta} vão para`, semConta: 'Escolher conta' })}</div>` : ''}`
            : est ? '<p class="msg" data-tom="aviso">Código gerado, à espera do primeiro envio da plataforma.</p>' : ''}

          <span class="flabel mt-4">A tua plataforma (grátis)</span>
          <div class="seg conta-plats mb-3" role="tablist" aria-label="Plataforma">
            ${Object.keys(PASSOS).map((k) => `<button type="button" role="tab" data-plat="${k}" class="${k === plat ? 'on' : ''}" aria-selected="${k === plat}">${KA.views.ligar.icone(k, 20)}${k}</button>`).join('')}
          </div>
          <div id="contaPassos">${passosHtml()}</div>
          <p class="small"><a href="#/ligar" data-guia>Ver o guia passo a passo, com imagens</a></p>
          <p class="small">O mesmo código de ligação serve para todas as tuas contas e plataformas: cada conta chega ao terminal com o seu número.</p>

          <div class="conta-codigo mt-3" id="contaCodigo" hidden>
            <span class="flabel">O teu código de ligação</span>
            <div class="row"><input class="inp num" id="contaCodigoTxt" readonly><button class="btn sm" data-copiar>Copiar</button></div>
            <p class="small mt-3">Só aparece agora. Se o perderes, gera outro: o anterior deixa de funcionar.</p>
          </div>
          ${demo ? '<p class="msg mt-3" data-tom="aviso">Esta é a demonstração: os traders de exemplo já têm uma conta simulada. Para ligar a tua, entra com a conta da academia.</p>' : ''}
          <div id="contaErro" aria-live="polite"></div>`,
        rodape: `${demo ? '' : `<button class="btn pri" data-gerar>${est ? 'Gerar código novo' : 'Gerar código de ligação'}</button>`}
                 <button class="btn ghost" data-fechar>Fechar</button>
                 ${est && !demo ? '<button class="btn danger push" data-desligar>Desligar</button>' : ''}`,
        aoMontar: (m) => {
          const guia = m.querySelector('[data-guia]');
          if (guia) guia.addEventListener('click', (e) => { e.preventDefault(); ui.fechar(); KA.views.ligar.abrir(plat); });
          m.querySelectorAll('[data-plat]').forEach((b) => b.addEventListener('click', () => {
            plat = b.dataset.plat;
            m.querySelectorAll('[data-plat]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', String(x === b)); });
            u.$('#contaPassos', m).innerHTML = passosHtml();
          }));
          /* Associar o número da conta ligada a uma conta do terminal (nova ou existente). */
          if (est && est.conta) KA.contaEscolha.ligar(m, 'mt5', (id) => {
            if (!id) return;
            const num = (x) => String(x || '').replace(/\s/g, '');
            KA.contasTrading.lista().forEach((c) => { if (c.id !== id && num(c.numero) === num(est.conta)) c.numero = ''; });
            const alvo = KA.contasTrading.porId(id);
            alvo.numero = num(est.conta);
            if (!alvo.corretora && est.corretora) alvo.corretora = est.corretora;
            /* As operações automáticas desta conta passam para a conta escolhida. */
            st.db.trades.forEach((t) => { if (t.conta && num(t.conta.conta) === num(est.conta)) t.contaId = id; });
            st.guardar(); KA.conta.invalidar(); KA.app.render(true);
            u.toast(`As operações da conta ${est.conta} vão para "${alvo.nome}".`);
          });
          m.querySelectorAll('[data-modo]').forEach((b) => b.addEventListener('click', () => {
            KA.conta.definirModo(b.dataset.modo);
            m.querySelectorAll('[data-modo]').forEach((x) => {
              x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b));
            });
            const n = KA.conta.aplicarAutomatico();
            KA.app.render(true);
            u.toast(b.dataset.modo === 'automatico'
              ? `Modo automático${n ? `: ${n} operação(ões) da conta entraram no journal` : ''}.`
              : 'Modo manual: a conta só confere o que registas.');
          }));
          const erro = (e) => { u.$('#contaErro', m).innerHTML = `<p class="msg mt-3" data-tom="erro">${u.esc(e.message)}</p>`; };
          const g = m.querySelector('[data-gerar]');
          if (g) g.addEventListener('click', async () => {
            g.disabled = true;
            try {
              const codigo = await KA.conta.gerarCodigo();
              u.$('#contaCodigo', m).hidden = false;
              u.$('#contaCodigoTxt', m).value = codigo;
              u.$('#contaCodigoTxt', m).select();
              KA.conta.atualizar().catch(() => {});
            } catch (e) { erro(e); } finally { g.disabled = false; }
          });
          const c = m.querySelector('[data-copiar]');
          if (c) c.addEventListener('click', () => {
            const v = u.$('#contaCodigoTxt', m).value;
            if (navigator.clipboard) navigator.clipboard.writeText(v).then(() => u.toast('Código copiado.'));
          });
          const d = m.querySelector('[data-desligar]');
          if (d) d.addEventListener('click', () => {
            ui.fechar();
            ui.confirmar('Desligar a ligação', 'O robô deixa de conseguir enviar. As posições já recebidas ficam.', async () => {
              try { await KA.conta.desligar(); u.toast('Conta desligada.'); KA.app.render(true); }
              catch (e) { u.toast(e.message); }
            });
          });
        }
      });
    },

    /* --- Análise ------------------------------------------------------------- */
    analiseHtml(c, fonte) {
      if (!c) return '';
      const s = c.resumo;
      return `
        <section class="panel mt-4 conta-analise">
          <div class="phead"><h3>Conta vs journal</h3>
            <span class="meta">${s.posicoes} posições da conta ligada · confiança dos dados ${pct(s.confianca)}</span>
            <div class="seg push" role="group" aria-label="Calcular com">
              <button type="button" data-fonte="conta" class="${fonte === 'conta' ? 'on' : ''}">Dados da conta</button>
              <button type="button" data-fonte="journal" class="${fonte === 'journal' ? 'on' : ''}">Só o journal</button>
            </div></div>
          <div class="pbody">
            <div class="stats ind">
              ${[
                { rotulo: 'Registadas no journal', valor: pct(s.taxaRegisto), cor: s.taxaRegisto >= 95 ? 'win' : s.taxaRegisto < 75 ? 'loss' : '',
                  dica: 'Que parte das posições fechadas na conta tem uma operação no journal. Abaixo de 95%, a Análise está a ver só uma parte do que fazes.' },
                { rotulo: 'Batem certo', valor: pct(s.precisao), cor: s.precisao >= 90 ? 'win' : s.precisao < 70 ? 'loss' : '',
                  dica: 'Operações cujo stop, lote e resultado no journal são os da conta.' },
                { rotulo: 'R no journal · na conta', valor: `${u.R(s.rJournal)} <small>·</small> ${u.R(s.rConta)}`, cor: s.desvio > 1.5 ? 'loss' : '',
                  dica: 'A mesma amostra de operações somada duas vezes: como está escrita no journal e como fechou na corretora.' },
                { rotulo: 'Fora do journal', valor: `${s.soNaConta} <small>· ${u.R(s.rForaJournal)}</small>`, cor: s.soNaConta ? 'loss' : 'win',
                  dica: 'Posições que nunca foram registadas, e o que deram em R. Costumam ser as operações impulsivas.' },
                { rotulo: 'Sem stop na conta', valor: String(s.semStop), cor: s.semStop ? 'loss' : 'win',
                  dica: 'Posições que abriram sem stop na plataforma.' },
                { rotulo: 'Stop afastado', valor: String(s.stopMovido), cor: s.stopMovido ? 'loss' : 'win',
                  dica: 'Posições em que o stop estava mais longe no fecho do que na abertura.' },
                { rotulo: 'Movimento capturado', valor: pct(s.eficiencia), cor: s.eficiencia != null && s.eficiencia < 45 ? 'loss' : '',
                  dica: 'Nas ganhadoras, que parte do movimento máximo a favor ficou no resultado. Mede-se com as velas de 1 minuto da vida de cada posição.' },
                { rotulo: 'Recuo das ganhadoras', valor: s.maeGanhas == null ? '—' : `−${u.fmt(s.maeGanhas, 2)}R`, cor: s.maeGanhas > 0.75 ? 'loss' : '',
                  dica: 'Quanto as ganhadoras andaram contra antes de dar certo, em média. Perto de −1R, a entrada está cedo demais.' }
              ].map(ui.stat).join('')}
            </div>
            <p class="small mt-3">${fonte === 'conta'
              ? 'Os indicadores e as descobertas desta página estão calculados com os números da conta: cada operação do journal emparelhada usa a entrada, a saída e o resultado reais, e as posições que só existem na conta também contam. As descobertas marcadas "Comparação com a conta" vêm do cruzamento das duas.'
              : 'Os indicadores desta página estão calculados só com o que escreveste no journal. As descobertas da comparação com a conta continuam abaixo.'}</p>
          </div>
        </section>`;
    }
  };

  KA.contaUi = contaUi;
})(window.KA = window.KA || {});
