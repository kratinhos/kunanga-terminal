/* ==========================================================================
   JANELA DE REGISTO: uma operação, ou um dia em que não se operou.

   À esquerda os cartões, à direita as imagens, o botão de guardar sempre à
   vista. Básico e Avançado mostram a mesma operação com menos ou mais campos.

   Tudo o que se escreve vai para o estado `e` (core/registo.js) e daí para o
   rascunho. Fechar a janela não perde nada. Os campos ligam-se pelo atributo
   `data-c`; os botões de escolha levam também `data-v`.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, ui = KA.ui, st = KA.state, rg = KA.registo;
  const MODO = 'registo-modo', MAX_IMAGENS = 4;
  const AREA = /^(operacao|dia)$/;

  const checks = () => KA.acesso.checklist(st.db);
  const quando = (iso) => {
    const d = new Date(iso), h = [d.getHours(), d.getMinutes()].map((x) => String(x).padStart(2, '0')).join(':');
    return `${u.iso(d) === u.hoje() ? 'hoje' : u.dataCurta(u.iso(d))} às ${h}`;
  };

  /* --- Peças --------------------------------------------------------------- */
  const cartao = (titulo, corpo, o) => `<section class="rg-cartao ${(o && o.classe) || ''}">
    ${titulo ? `<h4>${titulo}</h4>` : ''}${corpo}</section>`;

  const campo = (c, rotulo, attr, classe) => `<div class="fgroup ${classe || ''}"><label for="rg-${c}">${rotulo}</label>
    <input id="rg-${c}" data-c="${c}" class="inp" autocomplete="off" ${attr || ''}></div>`;
  const numero = (c, rotulo, exemplo, classe) => campo(c, rotulo, `type="text" inputmode="decimal" placeholder="${exemplo}"`, 'num ' + (classe || ''));
  const texto = (c, rotulo, exemplo, classe) => `<div class="fgroup ${classe || ''}"><label for="rg-${c}">${rotulo}</label>
    <textarea id="rg-${c}" data-c="${c}" class="inp" placeholder="${exemplo}"></textarea></div>`;
  const lista = (c, rotulo, vazio, opcoes, classe) => `<div class="fgroup ${classe || ''}"><label for="rg-${c}">${rotulo}</label>
    <select id="rg-${c}" data-c="${c}" class="inp"><option value="">${vazio}</option>${ui.opcoes(opcoes)}</select></div>`;

  /** Um grupo de botões em que se escolhe. `opcoes` são pares [valor, texto]. */
  const escolha = (c, rotulo, opcoes, classe) => `<div class="${classe || 'seg'}" role="group" aria-label="${u.esc(rotulo)}">
    ${opcoes.map(([v, t, extra]) => `<button type="button" class="${extra || ''}" data-c="${c}" data-v="${u.esc(v)}">${t}</button>`).join('')}</div>`;
  const pastilhas = (c, rotulo, nomes) => escolha(c, rotulo, nomes.map((n) => [n, u.esc(n)]), 'rg-pils');

  /** As emoções em dois grupos: as que ajudam e as que pedem cuidado. */
  const emocoes = (c, l) => [[0, 'Bem'], [1, 'Com cuidado']].map(([neg, nome]) => `<div class="rg-emo">
    <small>${nome}</small>${escolha(c, nome, l.filter((x) => +x[1] === neg).map(([n]) => [n, u.esc(n), neg ? 'neg' : '']), 'rg-pils')}</div>`).join('');

  /* --- Os cartões ---------------------------------------------------------- */
  function cartoesOperacao(edicao) {
    const modelos = st.nomesModelos(), contas = KA.contasTrading.lista();
    const fecho = cartao('O resultado', `
      <div class="rg-fecho" data-fecho><div>
        <div class="two">${numero('saida', 'Preço de saída', '17281,50')}${numero('usd', 'Resultado em USD', 'opcional')}</div>
        <div class="two rg-res">
          <div class="fgroup"><span class="flabel">Ganho ou perda</span>
            ${escolha('res', 'Ganho ou perda', [['ganho', 'Ganho'], ['perda', 'Perda'], ['nulo', 'Nulo']], 'seg cheio')}</div>
          ${numero('r', 'Tamanho em R', '1,5')}
        </div>
        <div class="calc" data-calc-r aria-live="polite"></div>
        <div class="fgroup"><span class="flabel">Seguiste o plano?</span>
          ${escolha('plano', 'Seguiste o plano', [['seguido', 'Sim'], ['parcial', 'Em parte'], ['abandonado', 'Não']], 'seg cheio')}
          <p class="small">"Em parte" é para quando entraste bem e geriste mal: alargaste o stop, cortaste antes do alvo ou acrescentaste a uma perda.</p></div>
        <div class="rg-av">${campo('tempo', 'Tempo em posição (min)', 'type="text" inputmode="numeric" placeholder="30"')}
          <div class="fgroup"><span class="flabel">Como ficaste à saída</span>${emocoes('emocaoSaida', KA.EMOCOES_SAIDA)}</div></div>
        ${texto('licao', 'O que aconteceu', 'Uma frase. Exemplo: saí antes do alvo por medo de devolver o lucro.')}
      </div></div>`);

    const resto = [
      cartao('A operação', `
        <div class="fgroup rg-ponto"><span class="flabel">Em que ponto estás</span>
          ${escolha('fechada', 'Em que ponto estás', [['p', 'A planear'], ['', 'Já entrei'], ['1', 'Já fechou']], 'seg cheio')}
          <p class="small" data-estado-nota></p></div>
        <div class="rg-linha">
          ${campo('ativo', 'Ativo', 'placeholder="Escreve ou escolhe" autocapitalize="characters" spellcheck="false"')}
          ${campo('data', 'Data', 'type="date"')}${campo('hora', 'Hora', 'type="time"')}
        </div>
        ${escolha('direcao', 'Direção', [['Compra', '<i aria-hidden="true">↑</i>Compra'], ['Venda', '<i aria-hidden="true">↓</i>Venda']], 'seg cheio rg-sentido')}
        <p class="rg-aviso" data-plano-dia hidden></p>
        <div class="fgroup"><span class="flabel">Janela do mercado</span>${pastilhas('janela', 'Janela do mercado', KA.JANELAS)}
          <p class="small" data-janela-nota></p></div>
        <div class="${contas.length ? 'rg-conta' : ''}">
          ${contas.length ? `<span class="flabel">Conta</span><div class="rg-pils" role="group" aria-label="Conta" data-contas></div><p class="small" data-contas-nota></p>` : ''}
          ${KA.contaEscolha.html('rg', '')}</div>
        ${modelos.length ? lista('modelo', 'Modelo operacional', 'Sem modelo definido', modelos)
          : '<p class="small">Ainda não tens modelos escritos. Cria-os em Modelos e Ativos para comparares o desempenho de cada um.</p>'}
        ${lista('condicao', 'Condição de mercado', 'Escolher', KA.CONDICOES, 'rg-av')}`),
      cartao('Preços', `
        <div class="three">${numero('entrada', 'Entrada', '17250,25')}${numero('stop', 'Stop', '17235,00')}${numero('contratos', 'Contratos', '1')}</div>
        <p class="small rg-calc"><a href="/ferramentas/calculadora-de-risco/" target="_blank" rel="noopener">Calcular o tamanho pelo risco</a></p>
        <div class="two rg-av">${numero('alvo', 'Alvo', '17281,00')}${numero('risco', 'Risco (% da conta)', '0,5')}</div>
        <div class="calc" data-calc-risco aria-live="polite"></div>`),
      cartao(`Checklist de disciplina<span data-checks-n></span>`, `<div class="rg-checks">
        ${checks().map((c, i) => `<label class="check"><input type="checkbox" data-chk="${i}"><span>${u.esc(c)}</span></label>`).join('')}</div>`),
      cartao('Como estás à entrada', `${emocoes('emocao', KA.EMOCOES)}
        <p class="small">Uma só. Se hesitares entre duas, escolhe a que te teria feito não entrar.</p>
        <div class="rg-av"><div class="fgroup"><label for="rg-confianca">Confiança: <b data-conf></b></label>
          <input type="range" id="rg-confianca" data-c="confianca" min="1" max="10"></div>
          ${texto('motivo', 'Porque entras', 'Uma frase. Exemplo: varrimento da liquidez de venda e confirmação no 1m.')}</div>`)
    ];
    /* À operação que está por fechar só falta o fecho: vem primeiro. */
    return edicao && edicao.aberta && !edicao.planeada ? [fecho, ...resto] : [...resto, fecho];
  }

  const cartoesDia = () => [
    cartao('O dia', `${campo('dData', 'Data', 'type="date"')}
      <span class="flabel">Como foi?</span>
      ${escolha('dComo', 'Como foi o dia', KA.dia.COMO.map(([v, t, d]) => [v, `<b>${t}</b><small>${d}</small>`]), 'rg-ops')}`),
    cartao('Porque não operaste', `${pastilhas('dMotivos', 'Motivos', KA.dia.MOTIVOS)}<p class="small">Podes marcar mais do que um.</p>`, { classe: 'rg-motivos' }),
    cartao('Como te sentiste', emocoes('dEmocao', KA.EMOCOES)),
    cartao('', texto('dNota', 'Notas do dia', 'O que viste no mercado e o que decidiste.'))
  ];

  const direita = () => `<aside class="rg-dir"><div class="rg-cartao rg-imagens">
      <h4>Imagens<span data-img-n></span></h4>
      <div class="rg-fases">${escolha('fase', 'Fase da operação', KA.FASES.map(([n]) => [n, u.esc(n)]), 'seg cheio')}</div>
      <p class="small" data-fase-nota></p>
      <label class="rg-zona" data-zona tabindex="0">${u.icon('image', 26)}
        <span class="rg-rato"><b>Larga aqui os teus gráficos</b><span>ou escolhe no aparelho. Ctrl+V também cola.</span></span>
        <span class="rg-toque"><b>Junta os teus gráficos</b><span>Toca para escolher as imagens.</span></span>
        <input type="file" accept="image/*" multiple hidden></label>
      <div class="rg-thumbs" data-thumbs></div>
    </div></aside>`;

  /* --- A pausa: passado o máximo do dia, a operação seguinte espera uns minutos --- */
  const mmss = (ms) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  function pausar(o) {
    const p = KA.habitos.pausa(st.db, { comecar: true });
    if (p.livre) return false;
    ui.modal({
      titulo: 'Uma pausa antes da próxima',
      sub: `Já registaste ${u.plural(p.n, 'operação', 'operações')} hoje. O teu máximo é ${p.max}.`,
      corpo: `<div class="pausa">
          <div class="pausa-relogio" data-pausa-t aria-live="off">${mmss(p.falta)}</div>
          <p data-pausa-txt>O registo abre quando o relógio chegar a zero. Usa estes ${u.plural(p.minutos, 'minuto', 'minutos')} para rever as operações de hoje e o plano.</p>
        </div>`,
      rodape: `<button class="btn pri" data-pausa-ok disabled>Registar a operação</button>
               <button class="btn ghost" data-fechar>Agora não</button>`,
      aoMontar: (m) => {
        const t = m.querySelector('[data-pausa-t]'), ok = m.querySelector('[data-pausa-ok]');
        const passo = () => {
          if (!m.isConnected) return clearInterval(id);
          const q = KA.habitos.pausa(st.db);
          t.textContent = mmss(q.falta || 0);
          if (q.livre) {
            clearInterval(id);
            ok.disabled = false;
            m.querySelector('[data-pausa-txt]').textContent = 'A pausa acabou. Se a operação ainda cumpre o plano, regista-a.';
          }
        };
        const id = setInterval(passo, 1000);
        ok.addEventListener('click', () => { ui.fechar(); abrir(o); });
      }
    });
    return true;
  }

  /* --- A janela ------------------------------------------------------------ */
  function abrir(o) {
    const edicao = o.operacao || null, dia = o.dia || null, nova = !edicao && !dia;
    if (nova && (o.aba || 'operacao') === 'operacao' && pausar(o)) return;
    const id = edicao ? edicao.id : dia ? 'dia:' + dia.id : 'novo';
    const base = () => (edicao ? rg.deOperacao(edicao) : dia ? rg.deDia(dia) : rg.novo({ conta: KA.contasTrading.ultima() }));
    const rascunho = rg.rascunhos.ler(id);
    let e = rascunho ? rg.novo(rascunho.estado) : base();
    let fase = edicao && edicao.aberta && !edicao.planeada ? 'Saída' : KA.FASES[0][0], aCarregar = 0, folha = null;
    /* `mudou`: há rascunho por guardar. `rever`: a página de trás ficou desatualizada. */
    let mudou = !!rascunho, rever = false;
    /* Uma operação nova pode ir para várias contas de uma vez (a mesma entrada
       copiada em várias mesas). Corrigir uma que já existe mexe só nessa. */
    const variasContas = !edicao && !dia;
    const escolhidas = () => (Array.isArray(e.contas) ? e.contas : e.conta ? [e.conta] : []);
    const marcarContas = (l) => { e.contas = l; e.conta = l[0] || ''; const s = $('#rgConta'); if (s) s.value = e.conta; };
    if (o.aba) e.aba = o.aba;
    e.modo = KA.Store.get(MODO) === 'avancado' ? 'avancado' : 'basico';

    const $ = (s) => folha.querySelector(s), $$ = (s) => [...folha.querySelectorAll(s)];
    const viva = () => folha.closest('#modal');
    const imagens = () => (e.aba === 'dia' ? e.dImagens : e.fases[fase]);

    /* --- Pintar: do estado para o ecrã --- */
    const valor = (c) => (c === 'fase' ? fase : c === 'fechada' ? (e.planeada ? 'p' : e.fechada ? '1' : '') : e[c]);
    const pintarEscolha = (c) => $$(`button[data-c="${c}"]`).forEach((b) => {
      const v = valor(c), on = Array.isArray(v) ? v.includes(b.dataset.v) : v === b.dataset.v;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    });
    const porCampo = (c) => { const x = $(`#rg-${c}`); if (x) x.value = c === 'confianca' ? e[c] || 5 : e[c]; };

    const pintarJanela = () => {
      const auto = rg.janelaDaHora(e.data, e.hora);
      pintarEscolha('janela');
      $('[data-janela-nota]').textContent = !auto ? '' : e.janela === auto ? `Às ${e.hora} é esta a janela aberta.` : `Às ${e.hora} a janela aberta é ${auto}.`;
    };
    const pintarPlanoDia = () => {
      const d = KA.dia.de(e.data), p = $('[data-plano-dia]'), contra = { Alta: 'Venda', Baixa: 'Compra' }[d.vies] === e.direcao;
      p.hidden = !d.vies && !d.regra;
      p.classList.toggle('contra', contra);
      p.textContent = contra ? `No plano deste dia escreveste viés de ${d.vies.toLowerCase()}. Esta operação vai contra ele.`
        : [d.vies && `Viés do dia: ${d.vies.toLowerCase()}`, d.regra && `Regra: ${d.regra}`].filter(Boolean).join(' · ');
    };
    const pintarContas = () => {
      const onde = $('[data-contas]');
      if (!onde) return;
      const l = variasContas ? escolhidas() : [e.conta].filter(Boolean);
      onde.innerHTML = [['', 'Sem conta'], ...KA.contasTrading.lista().map((c) => [c.id, c.nome])].map(([v, t]) => {
        const on = v ? l.includes(v) : !l.length;
        return `<button type="button" data-conta="${u.esc(v)}" class="${on ? 'on' : ''}" aria-pressed="${on}">${u.esc(t)}</button>`;
      }).join('') + `<button type="button" data-conta="__nova">${u.icon('plus', 13)}Nova conta</button>`;
      pintarTamanho(l);
      const nota = $('[data-contas-nota]');
      if (nota) {
        nota.textContent = !variasContas ? '' : l.length > 1
          ? `Fica registada em ${l.length} contas, uma operação em cada, com os mesmos dados.`
          : 'Podes marcar várias contas se entraste na mesma operação em todas.';
      }
    };
    /* Futuros em contratos, CFD em lotes: o rótulo segue as contas escolhidas. */
    const pintarTamanho = (l) => {
      const rot = $('label[for="rg-contratos"]'), inp = $('#rg-contratos');
      if (!rot || !inp) return;
      const un = new Set((l.length ? l : ['']).map((id) => KA.contasTrading.unidade(id)));
      const lotes = un.size === 1 && un.has('lotes');
      rot.textContent = un.size > 1 ? 'Contratos ou lotes' : lotes ? 'Lotes' : 'Contratos';
      inp.placeholder = lotes ? '0,10' : '1';
      rot.title = un.size > 1 ? 'Escolheste contas de futuros e de CFD: o mesmo número vai para todas.' : '';
    };
    const pintarChecks = () => {
      $$('[data-chk]').forEach((x) => { x.checked = !!e.checks[x.dataset.chk]; });
      $('[data-checks-n]').textContent = `${e.checks.filter(Boolean).length} de ${checks().length}`;
    };
    /** `escrever`: só quando um preço muda. Abrir uma operação antiga não lhe mexe no R guardado. */
    const pintarContasDoR = (escrever) => {
      const c = rg.calcular(e), risco = $('[data-calc-risco]'), res = $('[data-calc-r]');
      risco.className = 'calc' + (c.erro ? ' erro' : '');
      risco.innerHTML = c.erro ? u.esc(c.erro) : c.risco == null ? 'Com a entrada e o stop, o terminal calcula o risco e o R.'
        : `Risco de <b>${u.fmt(c.risco, 2)}</b> pontos por contrato${c.planeado ? ` · alvo a <b>${u.R(c.planeado)}</b>` : ''}`;
      if (escrever && c.r != null) {
        e.r = u.fmt(Math.abs(c.r), 2).replace(/\s/g, ''); e.res = c.r > 0 ? 'ganho' : c.r < 0 ? 'perda' : 'nulo';
        porCampo('r'); pintarEscolha('res');
      }
      res.className = 'calc' + (c.r == null ? '' : c.r >= 0 ? ' bom' : ' mau');
      res.innerHTML = c.r == null ? 'Escreve o preço de saída e o resultado em R marca-se sozinho. Se o escreveres à mão, vai só o tamanho, sem sinal.'
        : `Movimento de <b>${u.fmt(Math.abs(c.movimento), 2)}</b> pontos · resultado <b>${u.R(c.r)}</b>`;
    };
    const pintarFecho = () => {
      pintarEscolha('fechada');
      const f = $('[data-fecho]');
      /* O cartão do resultado só existe para a operação que já fechou. */
      f.closest('.rg-cartao').hidden = !e.fechada;
      requestAnimationFrame(() => f.classList.toggle('aberto', e.fechada));
      $('[data-fecho] > div').inert = !e.fechada;
      $('[data-estado-nota]').textContent = e.planeada
        ? 'Escreve o plano antes de entrar: ativo, direção, entrada, stop e alvo. Fica no journal como planeada e não conta para as estatísticas. Quando entrares, abre-a e marca "Já entrei".'
        : '';
    };
    const pintarConfianca = () => { $('[data-conf]').textContent = e.confianca ? `${e.confianca} em 10` : 'por dizer'; };
    const pintarImagens = () => {
      const l = imagens(), cheio = l.length >= MAX_IMAGENS;
      pintarEscolha('fase');
      $('.rg-fases').hidden = e.aba === 'dia';
      $('[data-fase-nota]').textContent = e.aba === 'dia' ? 'O gráfico de um dia parado também ensina.' : KA.FASES.find(([n]) => n === fase)[1];
      $$('.rg-fases button').forEach((b) => b.classList.toggle('tem', e.fases[b.dataset.v].length > 0));
      $('[data-img-n]').textContent = l.length ? `${l.length} de ${MAX_IMAGENS}` : '';
      $('[data-zona]').hidden = cheio;
      $('[data-thumbs]').innerHTML = l.map((src, i) => `<div class="thumb">${KA.imagens.tag(src, `Imagem ${i + 1}`)}
        <button type="button" data-rm="${i}" aria-label="Remover a imagem ${i + 1}">${u.icon('x', 12)}</button></div>`).join('');
      KA.imagens.pintar($('[data-thumbs]'));
    };
    const pintarMotivos = () => { $('.rg-motivos').hidden = e.dComo === 'folga'; };
    const pintarPe = () => {
      $('[data-guardar]').textContent = e.aba === 'dia' ? 'Guardar o dia'
        : e.planeada ? (edicao ? 'Guardar alterações' : 'Guardar plano')
          : edicao && edicao.planeada ? (e.fechada ? 'Guardar operação' : 'Guardar entrada')
          : edicao && (!edicao.aberta || !e.fechada) ? 'Guardar alterações'
            : e.fechada ? (edicao ? 'Fechar operação' : 'Guardar operação') : 'Guardar entrada';
      $('[data-sair-registo]').textContent = mudou ? 'Continuar depois' : 'Cancelar';
      $('[data-estado]').textContent = mudou ? 'Rascunho guardado neste aparelho' : '';
      const hist = $('[data-importar-hist]');
      if (hist) hist.hidden = e.aba === 'dia';
      $('.shead h3').textContent = e.aba === 'dia' ? 'Registar um dia sem operar' : edicao ? (edicao.planeada ? 'Operação planeada' : edicao.aberta ? 'Fechar operação' : 'Editar operação') : 'Registar operação';
      folha.setAttribute('aria-label', $('.shead h3').textContent);
    };
    const pintarAbas = () => {
      const aba = e.aba === 'dia' ? 'dia' : e.modo;
      $$('[data-aba]').forEach((b) => { b.classList.toggle('on', b.dataset.aba === aba); b.setAttribute('aria-pressed', String(b.dataset.aba === aba)); });
      $('.rg').dataset.modo = e.modo;
      $$('[data-area]').forEach((x) => { x.hidden = x.dataset.area !== e.aba; });
    };

    const desenhar = (retomado) => {
      const abas = [['basico', 'Básico'], ['avancado', 'Avançado']].concat(nova ? [['dia', 'Dia sem operar']] : []);
      $('.sbody').innerHTML = `
        ${retomado ? `<div class="rg-retomado"><span>Retomaste o rascunho de ${quando(rascunho.alterado)}.</span>
          <button type="button" class="lig" data-zero>${nova ? 'Começar do zero' : 'Voltar ao que estava registado'}</button></div>` : ''}
        <div class="rg"><div class="rg-esq">
          ${dia ? '' : `<div class="seg cheio rg-abas">${abas.map(([v, t]) => `<button type="button" data-aba="${v}">${t}</button>`).join('')}</div>`}
          <div data-area="operacao">${dia ? '' : cartoesOperacao(edicao).join('')}</div>
          <div data-area="dia">${edicao ? '' : cartoesDia().join('')}</div>
        </div>${direita()}</div>`;
      $$('input[data-c], select[data-c], textarea[data-c]').forEach((x) => porCampo(x.dataset.c));
      new Set($$('button[data-c]').map((b) => b.dataset.c)).forEach(pintarEscolha);
      if (!dia) {
        KA.listaAtivos.ligar($('#rg-ativo'), rg.gruposAtivos(st.codigosAtivos()));
        $('#rgConta').value = e.conta;
        KA.contaEscolha.ligar(folha, 'rg', (c) => {
          if (variasContas) { const l = escolhidas(); marcarContas(!c ? [] : l.includes(c) ? l : [...l, c]); } else e.conta = c;
          pintarContas(); guardarRascunho();
        });
        pintarJanela(); pintarPlanoDia(); pintarContas(); pintarChecks(); pintarContasDoR(false); pintarFecho(); pintarConfianca();
        /* Um modelo ou uma condição que já não está na lista continua a ser o que ficou registado. */
        ['modelo', 'condicao'].forEach((c) => { const s = $(`#rg-${c}`); if (s && e[c] && s.value !== e[c]) { s.add(new Option(e[c], e[c])); s.value = e[c]; } });
      }
      if (!edicao) pintarMotivos();
      if (!dia) pintarAbas();
      pintarImagens(); pintarPe();
    };

    /* --- Do ecrã para o estado --- */
    const guardarRascunho = () => {
      rg.rascunhos.guardar(id, e);
      rever = true;
      if (!mudou) { mudou = true; pintarPe(); }
    };
    const limparErro = () => { $('[data-erro]').textContent = ''; $$('.mal').forEach((x) => x.classList.remove('mal')); };

    const reagir = (c) => {
      if (c === 'data' || c === 'hora') {
        if (!e.janelaManual) e.janela = rg.janelaDaHora(e.data, e.hora) || e.janela;
        pintarJanela(); pintarPlanoDia();
      }
      if (c === 'janela') { e.janelaManual = true; pintarJanela(); }
      if (c === 'direcao') pintarPlanoDia();
      if (/^(entrada|stop|alvo|saida|direcao|fechada)$/.test(c)) pintarContasDoR(!/^(alvo|fechada)$/.test(c));
      if (c === 'res' && e.res === 'nulo') { e.r = '0'; porCampo('r'); }
      if (c === 'fechada') { pintarFecho(); pintarPe(); if (e.fechada) mostrarFecho(); }
      if (c === 'confianca') pintarConfianca();
      if (c === 'dComo') pintarMotivos();
    };
    const mostrarFecho = () => setTimeout(() => {
      if (viva()) $('[data-fecho]').closest('.rg-cartao').scrollIntoView({ block: 'nearest', behavior: KA.movimento.calmo() ? 'auto' : 'smooth' });
    }, 300);

    const escolher = (b) => {
      const c = b.dataset.c, v = b.dataset.v;
      if (c === 'fase') { fase = v; pintarImagens(); KA.movimento.trocar($('[data-thumbs]')); return; }
      if (c === 'dMotivos') e.dMotivos = e.dMotivos.includes(v) ? e.dMotivos.filter((x) => x !== v) : e.dMotivos.concat(v);
      else if (c === 'fechada') { e.fechada = v === '1'; e.planeada = v === 'p'; }
      /* Quem não sabe o que sentiu não é obrigado a inventar: tocar outra vez desmarca. */
      else if (/^(emocao|emocaoSaida|dEmocao)$/.test(c)) e[c] = e[c] === v ? '' : v;
      else e[c] = v;
      limparErro(); pintarEscolha(c); reagir(c); guardarRascunho();
    };

    const mudarAba = (v) => {
      const antes = e.aba;
      e.aba = v === 'dia' ? 'dia' : 'operacao';
      if (v !== 'dia') { e.modo = v; KA.Store.set(MODO, v); }
      limparErro(); pintarAbas(); pintarPe();
      if (antes !== e.aba) { pintarImagens(); KA.movimento.trocar($('.rg-imagens')); if (mudou) guardarRascunho(); }
      $('.sbody').scrollTop = 0;
      KA.movimento.trocar($(`[data-area="${e.aba}"]`));
    };

    /* --- Imagens --- */
    const receber = async (ficheiros) => {
      const l = imagens(), fotos = [...ficheiros].filter((f) => /^image\//.test(f.type)), cabem = MAX_IMAGENS - l.length;
      if (!fotos.length) return;
      if (fotos.length > cabem) u.toast(`Cabem ${MAX_IMAGENS} imagens em cada sítio.`);
      aCarregar++;
      $('[data-zona]').classList.add('a-carregar');
      for (const f of fotos.slice(0, Math.max(0, cabem))) {
        try { l.push(await KA.imagens.guardar(await u.lerImagem(f, 900))); } catch (err) { u.toast(err.message); }
      }
      aCarregar--;
      if (!viva()) return;
      $('[data-zona]').classList.toggle('a-carregar', aCarregar > 0);
      pintarImagens(); guardarRascunho();
      KA.movimento.trocar($('[data-thumbs]'));
    };
    const colar = (ev) => {
      if (!viva()) return document.removeEventListener('paste', colar);
      const f = (ev.clipboardData || {}).files;
      if (f && f.length) { ev.preventDefault(); receber(f); }
      return undefined;
    };

    /* --- Guardar --- */
    const falhar = (mal) => {
      $('[data-erro]').textContent = mal.texto;
      const x = mal.campo && ($(`#rg-${mal.campo}`) || $(`[data-c="${mal.campo}"]`));
      if (!x) return;
      (x.matches('button') ? x.parentElement : x).classList.add('mal');
      x.focus();
    };
    const guardar = () => {
      limparErro();
      if (aCarregar) return falhar({ texto: 'Ainda há uma imagem a entrar. Tenta outra vez daqui a um instante.' });
      const mal = rg.validar(e);
      if (mal) return falhar(mal);
      let aviso = e.aba === 'dia' ? 'Dia guardado.' : edicao && !edicao.aberta ? 'Operação editada.'
        : e.planeada ? 'Plano guardado. Quando entrares, abre-o no journal e marca "Já entrei".'
        : e.fechada ? 'Operação guardada.' : 'Entrada guardada. Fecha-a no journal quando a operação acabar.';
      if (e.aba === 'dia') {
        if (dia && dia.id !== e.dData) KA.dia.apagarSemOperar(dia.id);
        KA.dia.guardar({ semOperar: rg.semOperar(e) }, e.dData);
      } else if (variasContas && escolhidas().length > 1) {
        const l = escolhidas();
        l.forEach((c) => {
          KA.contasTrading.lembrar(c);
          const fases = Object.fromEntries(Object.entries(e.fases).map(([k, v]) => [k, (v || []).slice()]));
          st.guardarTrade(rg.operacao(Object.assign({}, e, { conta: c, fases }), null));
        });
        aviso = aviso.replace(/^(Plano|Operação|Entrada) guardad([ao])\./, `$1 guardad$2 em ${l.length} contas.`);
      } else {
        if (e.conta) KA.contasTrading.lembrar(e.conta);
        st.guardarTrade(rg.operacao(e, edicao));
      }
      rg.rascunhos.apagar(id);
      rever = true;
      ui.fechar();
      u.toast(aviso);
      return undefined;
    };

    ui.modal({
      titulo: 'Registar operação', classe: 'registo', olho: 'Journal', corpo: '',
      acoes: nova ? `<button type="button" class="btn ghost sm" data-importar-hist>${u.icon('download', 14)}Importar histórico</button>` : '',
      rodape: `<button type="button" class="btn pri" data-guardar></button><button type="button" class="btn ghost" data-sair-registo data-fechar></button>
        <span class="err" data-erro role="alert"></span><span class="rg-estado" data-estado></span>`,
      /* Ao fechar, o rascunho e a operação têm de aparecer na página de trás. */
      aoFechar: () => { document.removeEventListener('paste', colar); if (rever) KA.app.render(true); },
      aoMontar: (m) => {
        folha = m.querySelector('.sheet');
        desenhar(!!rascunho);
        KA.movimento.cartoes(folha);
        document.addEventListener('paste', colar);

        folha.addEventListener('input', (ev) => {
          const x = ev.target, c = x.dataset.c;
          if (x.dataset.chk) {
            e.checks = checks().map((_, i) => (i === +x.dataset.chk ? x.checked : !!e.checks[i]));
            pintarChecks();
          } else if (c) { e[c] = x.value; limparErro(); reagir(c); } else return;
          guardarRascunho();
        });
        folha.addEventListener('change', (ev) => {
          if (ev.target.type !== 'file') return;
          receber(ev.target.files);
          ev.target.value = '';
        });
        folha.addEventListener('click', (ev) => {
          const em = (s) => ev.target.closest(s);
          const aba = em('[data-aba]'), b = em('button[data-c]'), rm = em('[data-rm]'), conta = em('[data-conta]');
          if (aba) mudarAba(aba.dataset.aba);
          else if (b) escolher(b);
          else if (rm) { imagens().splice(+rm.dataset.rm, 1); pintarImagens(); guardarRascunho(); }
          else if (conta && variasContas && conta.dataset.conta !== '__nova') {
            const v = conta.dataset.conta, l = escolhidas();
            marcarContas(!v ? [] : l.includes(v) ? l.filter((x) => x !== v) : [...l, v]);
            limparErro(); pintarContas(); guardarRascunho();
          } else if (conta) { const s = $('#rgConta'); s.value = conta.dataset.conta; s.dispatchEvent(new Event('change')); }
          else if (em('[data-guardar]')) guardar();
          else if (em('[data-zero]')) {
            rg.rascunhos.apagar(id); const aqui = e.aba, modo = e.modo;
            e = Object.assign(base(), { aba: aqui, modo }); mudou = false; rever = true; desenhar();
            KA.movimento.trocar($('.rg'));
          } else if (em('[data-importar-hist]')) { ui.fechar(); KA.views.journal.importar(); }
        });
        folha.addEventListener('keydown', (ev) => {
          if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches('[data-zona]')) { ev.preventDefault(); $('[data-zona] input').click(); }
        });
        /* Largar em qualquer parte da janela serve: fora dela o navegador abria a imagem. */
        const zona = (on) => $('[data-zona]').classList.toggle('over', on);
        folha.addEventListener('dragover', (ev) => { if ([...ev.dataTransfer.types].includes('Files')) { ev.preventDefault(); zona(true); } });
        folha.addEventListener('dragleave', (ev) => { if (!folha.contains(ev.relatedTarget)) zona(false); });
        folha.addEventListener('drop', (ev) => { if (!ev.dataTransfer.files.length) return; ev.preventDefault(); zona(false); receber(ev.dataTransfer.files); });
      }
    });
  }

  /* --- O que aparece fora da janela ---------------------------------------- */

  /** Os rascunhos por guardar, no topo do journal. */
  function rascunhos() {
    const l = rg.rascunhos.lista();
    if (!l.length) return '';
    return `<section class="rascunhos"><h3>Rascunhos</h3><small>por guardar, só neste aparelho</small>
      <ul>${l.map((x) => `<li><span><b>${u.esc(rg.rascunhos.titulo(x))}</b><small>Alterado ${quando(x.alterado)}</small></span>
        <button class="btn sm" data-rascunho="${u.esc(x.id)}">Continuar</button>
        <button class="btn sm ghost" data-rascunho-rm="${u.esc(x.id)}" aria-label="Apagar o rascunho ${u.esc(rg.rascunhos.titulo(x))}">${u.icon('trash', 15)}</button></li>`).join('')}</ul></section>`;
  }

  /** Os dias em que se escolheu não operar, ou em que se ficou a ver passar. */
  function diasSemOperar() {
    const l = KA.dia.semOperar();
    if (!l.length) return '';
    const conta = KA.dia.COMO.map(([v, t]) => [l.filter((d) => d.semOperar.como === v).length, t.toLowerCase()]).filter(([n]) => n);
    return `<details class="panel sem-op"><summary><h3>Dias sem operar</h3>
        <span class="small">${conta.map(([n, t]) => `${n} · ${t}`).join('<i></i>')}</span></summary>
      <ul>${l.map((d) => `<li><span class="num">${u.dataCurta(d.id)}</span><span><b>${u.esc(KA.dia.como(d.semOperar.como))}</b>
        <small>${u.esc([...(d.semOperar.motivos || []), d.semOperar.nota].filter(Boolean).join(' · '))}</small></span>
        ${(d.semOperar.imagens || []).length ? `<span class="tag b">${u.icon('image', 12)} ${d.semOperar.imagens.length}</span>` : ''}
        <button class="btn sm ghost" data-dia-ver="${d.id}">Abrir</button>
        <button class="btn sm ghost" data-dia-rm="${d.id}" aria-label="Apagar o registo de ${u.dataCurta(d.id)}">${u.icon('trash', 15)}</button></li>`).join('')}</ul></details>`;
  }

  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-rascunho], [data-rascunho-rm], [data-dia-ver], [data-dia-rm], [data-registo]');
    if (!b) return;
    const d = b.dataset;
    if (d.registo) abrir({ aba: AREA.test(d.registo) ? d.registo : 'operacao' });
    else if (d.rascunho) {
      if (d.rascunho === 'novo') abrir({});
      else if (d.rascunho.startsWith('dia:')) abrir({ dia: KA.dia.de(d.rascunho.slice(4)) });
      else abrir({ operacao: st.db.trades.find((t) => t.id === d.rascunho) });
    } else if (d.diaVer) abrir({ dia: KA.dia.de(d.diaVer) });
    else if (d.rascunhoRm) {
      const x = rg.rascunhos.ler(d.rascunhoRm);
      ui.confirmar('Apagar rascunho', x ? rg.rascunhos.titulo(x) : '', () => { rg.rascunhos.apagar(d.rascunhoRm); KA.app.render(true); });
    } else if (d.diaRm) {
      ui.confirmar('Apagar dia sem operar', u.dataLonga(d.diaRm), () => { KA.dia.apagarSemOperar(d.diaRm); KA.app.render(true); u.toast('Registo apagado.'); });
    }
  });

  KA.registoUi = { abrir, rascunhos, diasSemOperar };
})(window.KA = window.KA || {});
