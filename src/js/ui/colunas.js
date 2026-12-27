/* ==========================================================================
   COLUNAS: a moldura do terminal de quem opera.

   Menu em cima, as contas à esquerda, o dia à direita e a secção no meio. As
   duas colunas ficam paradas quando se muda de secção. Num ecrã largo recolhem
   para uma faixa estreita; num mais estreito abrem por cima, uma de cada lado.

   O mentor, e quem tem o acesso suspenso, continuam com o menu à esquerda.
   Aqui vivem também os menus que caem de um botão (conta, Mais, período) e o
   botão que esconde os valores.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, ui = KA.ui, st = KA.state;
  const LARGO = matchMedia('(min-width: 1340px)'), MOVEL = matchMedia('(max-width: 860px)');
  const DA_CONTA = ['perfil', 'planos', 'pagamentos'];

  const dinheiro = (v, moeda) =>
    `${v < 0 ? '−' : ''}${Math.round(Math.abs(v)).toLocaleString('pt-PT', { useGrouping: 'always' })} ${moeda || 'USD'}`;
  const duracao = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}`);

  let cai = null, relogio = null;
  const pintado = { contas: {}, dia: {} };

  /* --- As contas ---------------------------------------------------------- */

  /** Um medidor fino, com o que falta por extenso. */
  const medidor = (nome, pct, texto, tom) => `<span class="cc-med"><span>${u.esc(nome)}</span><b data-priv>${texto}</b>
    <span class="bar ${tom || ''}"><i style="width:${u.clamp(pct, 0, 100).toFixed(1)}%"></i></span></span>`;

  function cartaoConta(c) {
    const ops = (KA.conta && KA.conta.operacoesDaConta ? KA.conta.operacoesDaConta(c).trades
      : st.db.trades.filter((t) => t.contaId === c.id)).filter((t) => !t.aberta);
    const r = c.desafio ? KA.desafio.calcular(c.desafio, ops) : null;
    const usd = u.soma(ops, (t) => Number(t.usd) || 0), m = c.moeda || 'USD';
    const saldo = r ? r.saldo : c.saldoInicial ? c.saldoInicial + usd : null;
    const tom = !r ? '' : r.estado === 'violada' ? 'mau' : r.perdaMaxima.pct >= 70 || (r.perdaDiaria && r.perdaDiaria.pct >= 70) ? 'atencao' : 'bom';
    const linhas = [];
    if (r) {
      if (r.alvo) linhas.push(medidor('Objetivo', r.alvo.pct, r.alvo.falta > 0 ? `faltam ${dinheiro(r.alvo.falta, m)}` : 'cumprido', 'win'));
      linhas.push(medidor('Perda máxima', r.perdaMaxima.pct, `resta ${dinheiro(Math.max(0, r.perdaMaxima.distancia), m)}`, r.perdaMaxima.pct >= 70 ? 'loss' : ''));
      if (r.perdaDiaria) linhas.push(medidor('Perda de hoje', r.perdaDiaria.pct, `resta ${dinheiro(r.perdaDiaria.resta, m)}`, r.perdaDiaria.pct >= 70 ? 'loss' : ''));
    }
    const nota = !r ? `${u.plural(ops.length, 'operação', 'operações')}`
      : r.estado === 'violada' ? 'Regra violada: confirma com a mesa'
        : r.saque ? (r.saque.elegivel ? 'Podes pedir saque' : r.saque.diasFaltam ? `Saque em ${u.plural(r.saque.diasFaltam, 'dia')}` : 'Saque: faltam requisitos')
          : '';
    return `<button class="cc" data-ir="contas" data-conta-ver="${u.esc(c.id)}" data-tom="${tom}">
      <span class="cc-nome"><b>${u.esc(c.nome)}</b><small>${u.esc([c.tipo, r && r.fase.nome !== c.tipo && r.fase.nome].filter(Boolean).join(' · '))}</small></span>
      <span class="cc-saldo" data-priv data-conta>${saldo != null ? dinheiro(saldo, m) : u.R(u.soma(ops, (t) => t.r || 0))}</span>
      ${linhas.join('')}${nota ? `<small class="cc-nota">${u.esc(nota)}</small>` : ''}
    </button>`;
  }

  function contasHtml() {
    /* As que têm regras de mesa vêm primeiro: é nelas que o limite aperta. */
    const l = KA.contasTrading.lista(), regras = (c) => (c.desafio ? 0 : 1);
    const m = st.metricas(), metas = st.db.metas;
    const linha = (nome, feito, alvo) => `<li><span>${nome}</span><b>${u.fmt(feito, 0)} de ${u.fmt(alvo, 0)}</b></li>`;
    return `<div class="col-corpo">
      ${l.length ? l.slice().sort((a, b) => regras(a) - regras(b)).map(cartaoConta).join('')
        : `<div class="col-vazio"><p>Cria uma conta para cada sítio onde operas. O saldo e os limites ficam sempre à vista aqui.</p>
            <button class="btn sm" data-ir="contas">${u.icon('plus', 14)}Criar conta</button></div>`}
    </div>
    <div class="col-pe">
      <div class="col-rot"><span>Meta da semana</span><b data-conta>${m.meta}%</b></div>
      <span class="bar ${m.meta >= 100 ? 'win' : ''}"><i style="width:${m.meta}%"></i></span>
      <ul class="col-metas">${linha('Horas', m.semana.horas, metas.horasSemana)}${linha('Operações', m.semana.trades, metas.tradesSemana)}${linha('Backtesting', m.semana.sessoes, metas.sessoesSemana)}</ul>
    </div>`;
  }

  /* --- O dia -------------------------------------------------------------- */
  function diaHtml() {
    const d = KA.dia.de(), lista = KA.dia.checklist(), feitos = lista.filter((x) => x.feito).length, rg = KA.dia.regras();
    const ult = st.db.trades.slice().sort((a, b) => (b.data + (b.hora || '')).localeCompare(a.data + (a.hora || ''))).slice(0, 4);
    const temJournal = KA.app.menu().some((m) => m.id === 'journal');
    const parado = d.semOperar && !KA.dia.semOperar().every((x) => x.id !== d.id);
    const semOperar = !temJournal || st.db.trades.some((t) => t.data === d.id) ? ''
      : parado ? `<p class="cd-parado"><span>Dia sem operar: ${u.esc(KA.dia.como(d.semOperar.como).toLowerCase())}</span><button class="lig" data-dia-ver="${d.id}">Abrir</button></p>`
        : '<p class="cd-parado"><span>Hoje não vais operar?</span><button class="lig" data-registo="dia">Registar o dia</button></p>';
    const bloco = (id, titulo, lado, corpo) => `<section class="cd ${fechados()[id] ? 'fechado' : ''}" data-bloco="${id}">
      <div class="cd-t"><button data-dobrar="${id}" aria-expanded="${!fechados()[id]}"><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>${titulo}</button>${lado}</div>
      <div class="cd-c"><div>${corpo}</div></div></section>`;
    const estado = d.inicio && !d.fim ? `<p class="cd-sessao a-decorrer"><i></i><span data-minutos>Em sessão há ${duracao(KA.dia.minutos(d))}</span></p>
        <button class="btn sm" data-sessao="fim">Terminar sessão</button>`
      : d.fim ? `<p class="cd-sessao"><span>Sessão de ${duracao(KA.dia.minutos(d))}</span></p><button class="btn sm ghost" data-sessao="inicio">Voltar a abrir</button>`
        : '<button class="btn sm" data-sessao="inicio">Começar sessão</button>';

    return `<div class="col-corpo">
      ${bloco('plano', 'O plano', `<button class="lig" data-plano>${KA.dia.temPlano(d) ? 'Editar' : 'Escrever'}</button>`,
        KA.dia.temPlano(d) ? `<dl class="cd-plano">
          ${d.vies ? `<div><dt>Viés</dt><dd><span class="tag ${d.vies === 'Alta' ? 'g' : d.vies === 'Baixa' ? 'r' : ''}">${u.esc(d.vies)}</span></dd></div>` : ''}
          ${d.niveis ? `<div><dt>Níveis</dt><dd>${u.esc(d.niveis)}</dd></div>` : ''}
          ${d.regra ? `<div><dt>Regra de hoje</dt><dd>${u.esc(d.regra)}</dd></div>` : ''}</dl>`
          : '<p class="small">Ainda sem plano para hoje.</p>')}
      ${bloco('checklist', 'Checklist', `<span class="cd-n" data-feitos>${feitos} de ${lista.length}</span>`,
        `<span class="bar ${feitos === lista.length ? 'win' : ''}"><i style="width:${lista.length ? feitos / lista.length * 100 : 0}%"></i></span>
        <div class="cd-checks">${lista.map((x, i) => `<label class="check"><input type="checkbox" data-ponto="${i}" ${x.feito ? 'checked' : ''}><span>${u.esc(x.texto)}</span></label>`).join('')}</div>`)}
      ${bloco('sessao', 'Sessão', '', `${estado}
        <p class="cd-regras"><span>Operações de hoje dentro do plano</span><b>${rg.total ? `${rg.seguidas} de ${rg.total}` : 'nenhuma ainda'}</b></p>
        ${semOperar}
        ${temJournal && d.fim && !d.revisao ? `<p class="cd-parado"><span>Acabaste por hoje?</span><button class="lig" data-rever="${d.id}">Rever o dia</button></p>` : ''}`)}
      ${temJournal ? bloco('ultimas', 'Últimas operações', '<button class="lig" data-ir="journal">Todas</button>',
        ult.length ? `<ul class="cd-ops">${ult.map((t) => `<li><b>${u.esc(t.ativo || '')}</b><small>${u.dataCurta(t.data)}</small>
          ${t.aberta ? `<span class="tag w">${t.planeada ? 'planeada' : 'aberta'}</span>` : `<span data-priv class="${(t.r || 0) >= 0 ? 'win' : 'loss'}">${u.R(t.r || 0)}</span>`}</li>`).join('')}</ul>`
          : '<p class="small">Nada registado ainda.</p>') : ''}
    </div>`;
  }

  /* Dinheiro e R, com ou sem sinal: "+1,56R", "27 251 USD", "$320". */
  const VALOR = /\d[\d\s.,]*R(?![a-zà-ú])|\d[\d\s.,]*(?:USD|EUR|GBP)|\$\s?\d/;

  /** Marca o que é resultado nesta parte da página, para o CSS o poder tapar. */
  function marcarValores(raiz) {
    if (!raiz || !raiz.closest || raiz.closest('#gate, [data-priv], option, textarea')) return;
    const nos = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT), achados = [];
    while (nos.nextNode()) if (VALOR.test(nos.currentNode.textContent)) achados.push(nos.currentNode);
    achados.forEach((no) => {
      const pai = no.parentElement;
      if (pai.closest('[data-priv], option, textarea, button')) return;
      if (!pai.childElementCount) { pai.setAttribute('data-priv', ''); return; }
      const s = document.createElement('span');
      s.setAttribute('data-priv', '');
      no.replaceWith(s);
      s.appendChild(no);
    });
  }

  const fechados = () => KA.Store.get('dia-fechados') || {};

  const colunas = {
    DA_CONTA,

    /** Só quem opera tem as três colunas. */
    existe() {
      const s = st.root && st.root.sessao;
      return !!s && s.papel === 'aluno' && !s.bloqueado;
    },

    iniciar() {
      const rever = () => { this.arrumar(); KA.movimento.marcarMenu(); };
      LARGO.addEventListener('change', rever);
      MOVEL.addEventListener('change', rever);
      if (window.ResizeObserver) new ResizeObserver(() => { this.arrumarMenu(); KA.movimento.marcarMenu(); }).observe(u.$('#navcaixa'));
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(rever);
      u.$$('.abre-col').forEach((b) => { b.innerHTML = u.icon(b.dataset.coluna === 'contas' ? 'cofre' : 'caderno', 17); });
      document.body.classList.toggle('oculto', !!KA.Store.get('oculto'));
      /* Com os valores escondidos, tudo o que se desenha de novo passa por aqui. */
      new MutationObserver((l) => {
        if (document.body.classList.contains('oculto')) l.forEach((x) => x.addedNodes.forEach((n) => { if (n.nodeType === 1) marcarValores(n); }));
      }).observe(document.body, { childList: true, subtree: true });

      document.addEventListener('click', (e) => this.clique(e));
      document.addEventListener('change', (e) => {
        const p = e.target.closest('[data-ponto]');
        if (p) this.marcarPonto(p);
      });
      document.addEventListener('keydown', (e) => this.teclas(e));
      window.addEventListener('resize', () => this.recolherMenu());
      u.$('#main').addEventListener('scroll', () => this.recolherMenu(), { passive: true });
    },

    /** Põe a moldura certa: três colunas ou o menu à esquerda. */
    arrumar() {
      const shell = u.$('#shell'), tres = this.existe(), g = KA.Store.get('colunas') || {};
      shell.classList.toggle('tres', tres);
      shell.classList.toggle('sem-contas', tres && !KA.app.menu().some((m) => m.id === 'contas'));
      shell.classList.toggle('fecha-contas', !!g.contas);
      shell.classList.toggle('fecha-dia', !!g.dia);
      /* A nuvem e o tema vivem no topo com as três colunas; no telemóvel, no cabeçalho. */
      const casa = tres && !MOVEL.matches ? u.$('#railextra') : u.$('#topextra');
      ['#nuvemBtn', '#temaBtn'].forEach((s) => { const x = u.$(s); if (x && x.parentElement !== casa) casa.appendChild(x); });
      this.estadoBotoes();
      this.arrumarMenu();
    },

    estadoBotoes() {
      const g = KA.Store.get('colunas') || {};
      u.$$('[data-coluna]').forEach((b) => {
        const id = b.dataset.coluna, nome = id === 'contas' ? 'as contas' : 'o dia';
        const aberta = LARGO.matches ? !g[id] : u.$(id === 'contas' ? '#colContas' : '#colDia').classList.contains('aberta');
        b.setAttribute('aria-expanded', String(aberta));
        b.setAttribute('aria-label', `${aberta ? 'Recolher' : 'Mostrar'} ${nome}`);
        b.title = b.getAttribute('aria-label');
      });
    },

    /** As secções que não cabem no topo passam para o botão Mais. */
    arrumarMenu() {
      const lista = u.$('#navlist'), mais = lista.querySelector('[data-mais]');
      if (!mais) return;
      const itens = u.$$('.nav[data-ir]', lista).filter((b) => !b.classList.contains('da-conta'));
      itens.forEach((b) => b.classList.remove('fora'));
      mais.classList.add('fora');
      if (this.existe() && !MOVEL.matches) {
        const cabe = u.$('#navcaixa').clientWidth - 2;
        const larguras = itens.map((b) => b.offsetWidth + 2);
        let soma = u.soma(larguras);
        if (soma > cabe) {
          mais.classList.remove('fora');
          soma += mais.offsetWidth;
          for (let i = itens.length - 1; i > 0 && soma > cabe; i--) { itens[i].classList.add('fora'); soma -= larguras[i]; }
        }
      }
      this.marcarFora();
    },

    /** Se a secção aberta está num menu recolhido, é o botão desse menu que se marca. */
    marcarFora() {
      const ativo = u.$('#navlist .nav.on[data-ir]'), mais = u.$('#navlist [data-mais]'), eu = u.$('#railfoot [data-menu-conta]');
      if (mais) mais.classList.toggle('on', !!ativo && ativo.classList.contains('fora'));
      if (eu) eu.classList.toggle('on', !!ativo && ativo.classList.contains('da-conta'));
    },

    /** Desenha as duas colunas. Só mexe na página se alguma coisa mudou. */
    pintar() {
      if (!this.existe()) return;
      u.$('[data-hoje]').textContent = u.dataLonga(u.hoje()).replace(/ de \d{4}$/, '');
      this.pintarUma('contas', '#contasCorpo', contasHtml);
      this.pintarUma('dia', '#diaCorpo', diaHtml);
      clearInterval(relogio);
      relogio = setInterval(() => {
        const el = u.$('[data-minutos]');
        if (el) el.textContent = `Em sessão há ${duracao(KA.dia.minutos(KA.dia.de()))}`;
      }, 30000);
    },

    pintarUma(id, onde, fazer) {
      const el = u.$(onde), quem = (st.alunoAtivo() || {}).id + u.hoje();
      const html = fazer(), antigo = pintado[id], nova = antigo.quem !== quem;
      if (!nova && antigo.html === html) return;
      const antes = nova ? null : KA.movimento.lembrar(el), corpo = el.querySelector('.col-corpo'), desceu = corpo ? corpo.scrollTop : 0;
      el.innerHTML = html;
      pintado[id] = { quem, html };
      if (nova) KA.movimento.coluna(el); else { el.querySelector('.col-corpo').scrollTop = desceu; KA.movimento.atualizar(el, antes); }
    },

    fecharGavetas() {
      u.$$('.coluna.aberta').forEach((c) => c.classList.remove('aberta'));
      if (this.existe()) this.estadoBotoes();
    },

    mudarColuna(id) {
      if (LARGO.matches) {
        const g = KA.Store.get('colunas') || {};
        g[id] = !g[id];
        KA.Store.set('colunas', g);
        u.$('#shell').classList.toggle('fecha-' + id, g[id]);
      } else {
        const c = u.$(id === 'contas' ? '#colContas' : '#colDia'), abrir = !c.classList.contains('aberta');
        this.fecharGavetas();
        c.classList.toggle('aberta', abrir);
        u.$('#railscrim').classList.toggle('on', abrir);
      }
      this.estadoBotoes();
    },

    clique(e) {
      const em = (s) => e.target.closest(s);
      /* O cartão de uma conta leva à página Contas, já nessa conta. */
      const ver = em('[data-conta-ver]');
      if (ver && KA.views.contas) KA.views.contas.foco = ver.dataset.contaVer;
      const antigo = cai && cai.botao;
      if (cai && !em('.cai')) this.recolherMenu();
      const col = em('[data-coluna]');
      if (col) return this.mudarColuna(col.dataset.coluna);
      const dobra = em('[data-dobrar]');
      if (dobra) {
        const f = fechados(), id = dobra.dataset.dobrar, s = dobra.closest('.cd');
        f[id] = !f[id];
        KA.Store.set('dia-fechados', f);
        s.classList.toggle('fechado', f[id]);
        dobra.setAttribute('aria-expanded', String(!f[id]));
        pintado.dia.html = '';
        return undefined;
      }
      const pl = em('[data-plano]');
      if (pl) return this.escreverPlano(pl.dataset.plano);
      const ses = em('[data-sessao]');
      if (ses) { if (ses.dataset.sessao === 'fim') KA.dia.terminar(); else KA.dia.comecar(); this.pintar(); const b = u.$('[data-sessao]'); if (b) b.focus({ preventScroll: true }); return undefined; }
      if (em('[data-oculto]')) return this.esconderValores();
      const conta = em('[data-menu-conta]');
      if (conta) return antigo === conta ? undefined : this.cair(conta, this.menuConta(), { lado: 'direita' });
      const mais = em('[data-mais]');
      if (mais) {
        if (antigo === mais) return undefined;
        return this.cair(mais, u.$$('#navlist .nav.fora[data-ir]').map((b) => {
          const m = KA.app.menu().find((x) => x.id === b.dataset.ir);
          return this.item(`data-ir="${m.id}"`, m.icone, m.nome, b.classList.contains('on'));
        }).join(''), { lado: 'direita' });
      }
      return undefined;
    },

    item: (attr, icone, nome, on) => `<button role="menuitem" class="cai-i ${on ? 'on' : ''}" ${attr}>${u.icon(icone, 15)}<span>${u.esc(nome)}</span></button>`,

    menuConta() {
      const menu = KA.app.menu().filter((m) => DA_CONTA.includes(m.id)), instalar = u.$('#navlist [data-instalar]');
      return `<div class="cai-eu"><b>${u.esc(st.db.perfil.nome)}</b><small>Nível ${u.esc(st.nivel().nome)}</small></div>
        ${menu.map((m) => this.item(`data-ir="${m.id}"`, m.icone, m.nome, KA.app.atual === m.id)).join('')}
        ${this.item('data-oculto', KA.Store.get('oculto') ? 'olho' : 'olhofechado', KA.Store.get('oculto') ? 'Mostrar valores' : 'Esconder valores')}
        <a role="menuitem" class="cai-i" href="/ferramentas/calculadora-de-risco/" target="_blank" rel="noopener">${u.icon('calculadora', 15)}<span>Calculadora de risco</span></a>
        ${this.item('data-guia', 'mapa', 'Guia do terminal')}
        ${instalar && !instalar.hidden ? this.item('data-instalar', 'download', 'Instalar aplicação') : ''}
        <hr>${this.item('data-sair', 'sair', 'Sair')}`;
    },

    /**
     * Um menu que cai de um botão. Com `aoEscolher`, cada opção leva
     * `data-valor` e a escolha volta por aí; sem ele, as opções usam os
     * atalhos de sempre (data-ir, data-sair).
     */
    cair(botao, html, opc) {
      const o = opc || {}, r = botao.getBoundingClientRect(), el = document.createElement('div');
      this.recolherMenu();
      el.className = 'cai';
      el.setAttribute('role', 'menu');
      el.innerHTML = html;
      document.body.appendChild(el);
      const cima = r.bottom + el.offsetHeight + 12 > innerHeight && r.top > el.offsetHeight;
      const x = o.lado === 'direita' ? r.right - el.offsetWidth : r.left + r.width / 2 - el.offsetWidth / 2;
      el.style.left = u.clamp(x, 8, innerWidth - el.offsetWidth - 8) + 'px';
      el.style.top = (cima ? r.top - el.offsetHeight - 6 : r.bottom + 6) + 'px';
      botao.setAttribute('aria-expanded', 'true');
      cai = { el, botao };
      KA.movimento.cair(el, cima);
      el.addEventListener('click', (e) => {
        const b = e.target.closest('.cai-i');
        if (!b) return;
        if (o.aoEscolher && b.dataset.valor != null) o.aoEscolher(b.dataset.valor);
        this.recolherMenu();
      });
      const primeiro = el.querySelector('.cai-i.on') || el.querySelector('.cai-i');
      if (primeiro) primeiro.focus({ preventScroll: true });
    },

    recolherMenu(devolver) {
      if (!cai) return;
      const { el, botao } = cai;
      cai = null;
      botao.setAttribute('aria-expanded', 'false');
      if (devolver && botao.isConnected) botao.focus({ preventScroll: true });
      el.inert = true;
      KA.movimento.recolher(el);
    },

    teclas(e) {
      if (e.key === 'Escape' && !cai && u.$('.coluna.aberta')) { this.fecharGavetas(); u.$('#railscrim').classList.remove('on'); return; }
      if (!cai) return;
      const itens = u.$$('.cai-i', cai.el), i = itens.indexOf(document.activeElement);
      if (e.key === 'Escape') { e.preventDefault(); this.recolherMenu(true); }
      else if (e.key === 'Tab') this.recolherMenu();
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        itens[(i + (e.key === 'ArrowDown' ? 1 : -1) + itens.length) % itens.length].focus();
      }
    },

    esconderValores() {
      const on = !KA.Store.get('oculto');
      KA.Store.set('oculto', on);
      if (on) marcarValores(document.body);
      document.body.classList.toggle('oculto', on);
      u.$$('[data-oculto-rot]').forEach((b) => { b.innerHTML = this.rotuloOculto(); });
    },
    rotuloOculto: () => (KA.Store.get('oculto') ? u.icon('olho', 14) + 'Mostrar valores' : u.icon('olhofechado', 14) + 'Esconder valores'),

    marcarPonto(p) {
      KA.dia.marcar(+p.dataset.ponto, p.checked);
      const bloco = p.closest('.cd'), todos = u.$$('[data-ponto]', bloco), n = todos.filter((x) => x.checked).length;
      bloco.querySelector('[data-feitos]').textContent = `${n} de ${todos.length}`;
      bloco.querySelector('.bar i').style.width = n / todos.length * 100 + '%';
      bloco.querySelector('.bar').classList.toggle('win', n === todos.length);
      pintado.dia.html = '';
    },

    /** O plano de um dia: o de hoje, ou o do próximo dia útil. */
    escreverPlano(data) {
      const d = KA.dia.de(data || undefined), nome = d.id === u.hoje() ? 'hoje' : KA.diarioUi.semana(d.id);
      let vies = d.vies;
      ui.modal({
        titulo: `O plano de ${nome}`,
        sub: u.dataLonga(d.id),
        corpo: `<div class="fgroup"><span class="flabel">Viés</span>
            <div class="seg" id="plVies">${KA.dia.VIES.map((v) => `<button type="button" data-v="${v}" class="${v === vies ? 'on' : ''}">${v}</button>`).join('')}</div></div>
          <div class="fgroup"><label for="plNiveis">Níveis a vigiar</label>
            <textarea id="plNiveis" class="inp" rows="3" placeholder="Máximo de ontem, mínimo da Ásia, zona das 9h30…">${u.esc(d.niveis)}</textarea></div>
          <div class="fgroup" style="margin-bottom:0"><label for="plRegra">A regra do dia</label>
            <input id="plRegra" class="inp" value="${u.esc(d.regra)}" placeholder="Duas operações no máximo"></div>`,
        rodape: `<button class="btn pri" data-sim>Guardar plano</button><button class="btn ghost" data-fechar>Cancelar</button>`,
        aoMontar: (m) => {
          m.querySelector('#plVies').addEventListener('click', (e) => {
            const b = e.target.closest('[data-v]');
            if (!b) return;
            vies = b.dataset.v;
            u.$$('#plVies button', m).forEach((x) => x.classList.toggle('on', x === b));
          });
          m.querySelector('[data-sim]').addEventListener('click', () => {
            KA.dia.guardar({ vies, niveis: u.$('#plNiveis', m).value.trim(), regra: u.$('#plRegra', m).value.trim() }, d.id);
            ui.fechar();
            KA.app.render(true);
            u.toast(`Plano de ${nome} guardado.`);
          });
        }
      });
    }
  };

  KA.colunas = colunas;
})(window.KA = window.KA || {});
