/* ==========================================================================
   VISTA — MODELOS E ATIVOS
   O lugar onde o estudante escreve o que opera, antes de o operar.
   Cada modelo mostra o desempenho real das operações que o usaram.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, ui = KA.ui, st = KA.state;

  let aba = 'modelos';

  const TIPOS = ['Continuação', 'Reversão', 'Abertura', 'Rutura', 'Retorno à média', 'Notícia'];

  const tagEstado = (e) => `<span class="tag ${e === 'Validado' ? 'g' : e === 'Arquivado' ? '' : 'w'}">${u.esc(e)}</span>`;

  /* --- Cartão de modelo ---------------------------------------------------*/
  function cartaoModelo(m) {
    const usos = st.db.trades.filter((t) => t.modelo === m.nome);
    const d = st.desempenho(usos);
    const suficiente = usos.length >= 5;

    return `<article class="modelo" data-modelo="${m.id}">
      <div class="mh">
        <div>
          <h4>${u.esc(m.nome)}</h4>
          <div class="row mt-3">${tagEstado(m.estado)}<span class="tag">${u.esc(m.tipo)}</span></div>
        </div>
        <div class="mstats push">
          <div><span class="k">Operações</span><span class="v num">${usos.length}</span></div>
          <div><span class="k">Acerto</span><span class="v num">${suficiente ? u.fmt(d.winRate, 0) + '%' : '—'}</span></div>
          <div><span class="k">Por operação</span><span class="v num ${d.mediaR >= 0 ? 'win' : 'loss'}">${suficiente ? u.R(d.mediaR) : '—'}</span></div>
        </div>
      </div>
      ${m.tese ? `<p class="tese">${u.esc(m.tese)}</p>` : ''}
      <div class="mchips">
        ${(m.ativos || []).map((a) => `<span class="tag b">${u.esc(a)}</span>`).join('')}
        ${(m.timeframes || []).map((t) => `<span class="tag">${u.esc(t)}</span>`).join('')}
        ${(m.janelas || []).map((j) => `<span class="tag">${u.esc(j)}</span>`).join('')}
      </div>
      ${(() => {
        /* Quão escrito está o modelo. Um sem condições nem stop não se
           consegue seguir nem verificar, e vale a pena dizê-lo aqui. */
        const nr = (m.regras || []).length, nv = (m.vetos || []).length;
        const imgs = [(m.imagens || {}).exemplo, (m.imagens || {}).contra].filter(Boolean).length;
        const partes = [];
        if (nr) partes.push(`<span class="tag g">${u.plural(nr, 'condição', 'condições')} de entrada</span>`);
        if (nv) partes.push(`<span class="tag w">${nv} veto${nv === 1 ? '' : 's'}</span>`);
        if (m.rr) partes.push(`<span class="tag">mínimo ${u.esc(m.rr)}</span>`);
        if (imgs) partes.push(`<span class="tag b">${u.icon('image', 12)} ${imgs}</span>`);
        if (!nr) partes.push('<span class="tag r">sem condições escritas</span>');
        return `<div class="mchips">${partes.join('')}</div>`;
      })()}
      ${!suficiente ? `<div class="am">Faltam ${5 - usos.length} operações para o desempenho ser legível.</div>` : ''}
    </article>`;
  }

  /* --- Cartão de ativo ----------------------------------------------------*/
  function cartaoAtivo(a) {
    const usos = st.db.trades.filter((t) => t.ativo === a.codigo);
    const d = st.desempenho(usos);
    return `<article class="doc" data-ativo="${a.id}" style="cursor:pointer">
      <span class="ic"><b class="num" style="font-size:12px">${u.esc(a.codigo)}</b></span>
      <span class="txt">
        <span class="t">${u.esc(a.nome || a.codigo)}</span>
        <span class="meta">${u.esc(a.classe)} · ${usos.length} operações${usos.length >= 5 ? ' · ' + u.R(d.mediaR) + ' por operação' : ''}</span>
        ${a.notas ? `<span class="meta">${u.esc(a.notas)}</span>` : ''}
      </span>
    </article>`;
  }

  KA.views.modelos = {
    titulo: 'Modelos e Ativos',
    sub: () => `${st.db.modelos.length} modelos · ${st.db.ativos.length} ativos`,
    acoes: () => `<button class="btn pri" data-acao="${aba === 'modelos' ? 'novoModelo' : 'novoAtivo'}">
      ${u.icon('plus')}${aba === 'modelos' ? 'Novo modelo' : 'Novo ativo'}</button>`,

    render() {
      const abas = `<div class="seg mb-3" id="abas">
        <button type="button" data-aba="modelos" class="${aba === 'modelos' ? 'on' : ''}">Modelos operacionais</button>
        <button type="button" data-aba="ativos" class="${aba === 'ativos' ? 'on' : ''}">Ativos</button>
      </div>`;

      if (aba === 'modelos') {
        const lista = st.db.modelos.slice().sort((a, b) =>
          KA.ESTADO_MODELO.indexOf(a.estado) - KA.ESTADO_MODELO.indexOf(b.estado));
        return abas + (lista.length
          ? `<div class="modelos">${lista.map(cartaoModelo).join('')}</div>
             <p class="small mt-4">Um modelo escrito é o que permite comparar desempenho na Análise.
             Enquanto estiver "Em teste", opera-o com metade do tamanho.</p>`
          : ui.vazio({
              titulo: 'Ainda não escreveste nenhum modelo',
              texto: 'Um modelo é a descrição do que procuras: em que contexto entras, o que invalida a ideia e onde sais. Sem isso, não há como saber o que funciona.',
              acao: `<button class="btn pri" data-acao="novoModelo">${u.icon('plus')}Escrever o primeiro modelo</button>`
            }));
      }

      const lista = st.db.ativos.slice().sort((a, b) => a.codigo.localeCompare(b.codigo));
      return abas + (lista.length
        ? `<div class="libgrid">${lista.map(cartaoAtivo).join('')}</div>`
        : ui.vazio({
            titulo: 'Sem ativos registados',
            texto: 'Regista os instrumentos que operas para os teres à mão no journal e para veres o desempenho por ativo.',
            acao: `<button class="btn pri" data-acao="novoAtivo">${u.icon('plus')}Registar ativo</button>`
          }));
    },

    montar(el) {
      el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-aba]');
        if (b) { aba = b.dataset.aba; KA.app.render(); return; }
        const m = e.target.closest('[data-modelo]');
        if (m) { this.formModelo(st.db.modelos.find((x) => x.id === m.dataset.modelo)); return; }
        const a = e.target.closest('[data-ativo]');
        if (a) this.formAtivo(st.db.ativos.find((x) => x.id === a.dataset.ativo));
      });
    },

    acao(nome) {
      if (nome === 'novoModelo') this.formModelo(null);
      if (nome === 'novoAtivo') this.formAtivo(null);
    },

    /**
     * O formulário de um modelo operacional.
     *
     * Um modelo escrito em prosa não se consegue verificar. "Entrar quando o
     * preço mostrar força" não diz a ninguém — nem a quem o escreveu, três
     * semanas depois — se uma entrada respeitou o modelo ou não. Por isso o
     * que decide uma entrada está partido em condições, uma por linha, cada
     * uma verificável com um sim ou um não, e há uma lista do que impede a
     * entrada mesmo com tudo o resto verdadeiro. Os campos de prosa ficam
     * para o que é mesmo explicação.
     */
    formModelo(m) {
      const novo = !m;
      m = m || { nome: '', tipo: TIPOS[0], estado: 'Em teste', tese: '', contexto: '',
                 entrada: '', regras: [], vetos: [], invalidacao: '', alvo: '',
                 rr: '', riscoMax: '', gestao: '', imagens: {},
                 janelas: [], timeframes: [], ativos: [] };

      /* Estado vivo do formulário: as listas e as imagens mudam sem gravar. */
      const rasc = {
        regras: (m.regras || []).slice(),
        vetos: (m.vetos || []).slice(),
        ativos: (m.ativos || []).slice(),
        imagens: Object.assign({ exemplo: null, contra: null }, m.imagens || {})
      };

      const grupo = (id, lista, selecionados) => `<div class="picks" id="${id}">
        ${lista.map((x) => `<button type="button" class="chip ${selecionados.includes(x) ? 'on' : ''}" data-v="${u.esc(x)}">${u.esc(x)}</button>`).join('')}
      </div>`;

      ui.modal({
        titulo: novo ? 'Novo modelo operacional' : m.nome,
        sub: 'Escreve-o de forma a que outra pessoa consiga segui-lo sem te perguntar nada.',
        corpo: `
          <div class="three">
            <div class="fgroup"><label for="mNome">Nome</label>
              <input id="mNome" class="inp" value="${u.esc(m.nome)}" placeholder="Varrimento de liquidez"></div>
            <div class="fgroup"><label for="mTipo">Tipo</label>
              <select id="mTipo" class="inp">${ui.opcoes(TIPOS, m.tipo)}</select></div>
            <div class="fgroup"><label for="mEstado">Estado</label>
              <select id="mEstado" class="inp">${ui.opcoes(KA.ESTADO_MODELO, m.estado)}</select></div>
          </div>

          <div class="fgroup"><label for="mTese">Tese: porque é que isto funciona</label>
            <textarea id="mTese" class="inp" placeholder="Que comportamento do mercado estás a explorar, e porque é que se repete.">${u.esc(m.tese)}</textarea></div>

          <span class="flabel">Quando é que existe uma entrada</span>

          <div class="fgroup"><label for="mContexto">Contexto: o que tem de já estar no gráfico</label>
            <textarea id="mContexto" class="inp" placeholder="A leitura mais ampla que tem de estar montada antes de procurares a entrada.">${u.esc(m.contexto || '')}</textarea></div>

          <div class="fgroup"><span class="flabel">Condições de entrada</span>
            <p class="small">Uma por linha, cada uma respondível com sim ou não. São estas que te dizem,
              depois, se cumpriste o modelo ou se te desviaste.</p>
            <div class="listaregras" id="mRegras"></div>
            <div class="row mt-3">
              <input id="mRegraNova" class="inp" style="flex:1;min-width:200px" placeholder="Ex.: o preço varreu a mínima anterior e fechou acima dela">
              <button type="button" class="btn sm" data-add="regras">${u.icon('plus')}Acrescentar</button>
            </div></div>

          <div class="fgroup"><span class="flabel">Quando não operar, mesmo com tudo o resto verdadeiro</span>
            <p class="small">O que te impede de entrar. É o que separa um modelo de uma intenção.</p>
            <div class="listaregras" id="mVetos"></div>
            <div class="row mt-3">
              <input id="mVetoNova" class="inp" style="flex:1;min-width:200px" placeholder="Ex.: há notícia de alto impacto nos próximos 30 minutos">
              <button type="button" class="btn sm" data-add="vetos">${u.icon('plus')}Acrescentar</button>
            </div></div>

          <span class="flabel">Risco e saída</span>

          <div class="two">
            <div class="fgroup"><label for="mInvalidacao">O que invalida a ideia</label>
              <textarea id="mInvalidacao" class="inp" placeholder="Onde fica o stop e porquê. É o preço que prova que estavas errado.">${u.esc(m.invalidacao)}</textarea></div>
            <div class="fgroup"><label for="mAlvo">Onde sais</label>
              <textarea id="mAlvo" class="inp" placeholder="Alvo, gestão parcial, regra de saída.">${u.esc(m.alvo)}</textarea></div>
          </div>

          <div class="three">
            <div class="fgroup"><label for="mRr">Relação mínima risco/retorno</label>
              <input id="mRr" class="inp" value="${u.esc(m.rr || '')}" placeholder="1:2"></div>
            <div class="fgroup"><label for="mRiscoMax">Risco máximo por operação</label>
              <input id="mRiscoMax" class="inp" value="${u.esc(m.riscoMax || '')}" placeholder="1% da conta"></div>
            <div class="fgroup"><label for="mGestao">Gestão depois de entrar</label>
              <input id="mGestao" class="inp" value="${u.esc(m.gestao || '')}" placeholder="Parcial a 1R, stop à entrada"></div>
          </div>

          <span class="flabel">Onde se aplica</span>

          <div class="fgroup"><span class="flabel">Ativos</span>
            <div class="picks" id="mAtivos"></div>
            <div class="row mt-3">
              <input id="mAtivoNovo" class="inp" style="flex:1;min-width:200px" placeholder="Acrescentar um ativo (XAUUSD, NAS100, MNQ)" autocomplete="off">
              <button type="button" class="btn sm" data-add-ativo>${u.icon('plus')}Acrescentar ativo</button>
            </div>
            <p class="small mt-3">O que acrescentares aqui fica registado em Modelos e Ativos, e passa a
              aparecer nas outras listas do terminal.</p></div>

          <div class="fgroup"><span class="flabel">Timeframes</span>${grupo('mTfs', KA.TIMEFRAMES, m.timeframes || [])}</div>
          <div class="fgroup"><span class="flabel">Janelas</span>${grupo('mJanelas', KA.JANELAS, m.janelas || [])}</div>

          <span class="flabel">Exemplos no gráfico</span>
          <p class="small">Duas imagens valem mais do que a descrição toda: uma entrada que respeitou o
            modelo, e uma que se parece com ele mas não é. É o par que ensina a distinguir.</p>

          <div class="two">
            <div>${ui.campoImagem('mImgOk', rasc.imagens.exemplo)}
              <p class="small">Exemplo válido</p></div>
            <div>${ui.campoImagem('mImgNao', rasc.imagens.contra)}
              <p class="small">Parece mas não é</p></div>
          </div>`,
        rodape: `<button class="btn pri" data-guardar>${novo ? 'Criar modelo' : 'Guardar alterações'}</button>
                 <button class="btn ghost" data-fechar>Cancelar</button>
                 ${novo ? '' : `<button class="btn danger push" data-apagar>${u.icon('trash')}Apagar</button>`}
                 <span class="err" id="mErro"></span>`,
        aoMontar: (mo) => {
          const q = (id) => u.$('#' + id, mo);

          ui.ligarImagem('mImgOk', rasc.imagens, 'exemplo');
          ui.ligarImagem('mImgNao', rasc.imagens, 'contra');

          /* --- Listas de condições ------------------------------------- */
          const desenharLista = (campo, alvoId) => {
            q(alvoId).innerHTML = rasc[campo].length
              ? rasc[campo].map((texto, i) => `<div class="regra">
                  <span class="regra-n num">${i + 1}</span>
                  <span>${u.esc(texto)}</span>
                  <button type="button" class="btn sm ghost push" data-rm="${campo}|${i}" aria-label="Remover">${u.icon('x', 12)}</button>
                </div>`).join('')
              : '<p class="small">Ainda sem nenhuma. Um modelo sem condições escritas não se consegue verificar depois.</p>';
          };
          const acrescentar = (campo, entradaId, alvoId) => {
            const texto = q(entradaId).value.trim();
            if (!texto) return;
            rasc[campo].push(texto);
            q(entradaId).value = '';
            q(entradaId).focus();
            desenharLista(campo, alvoId);
          };
          desenharLista('regras', 'mRegras');
          desenharLista('vetos', 'mVetos');

          mo.addEventListener('click', (e) => {
            const add = e.target.closest('[data-add]');
            if (add) {
              const campo = add.dataset.add;
              return acrescentar(campo, campo === 'regras' ? 'mRegraNova' : 'mVetoNova',
                                 campo === 'regras' ? 'mRegras' : 'mVetos');
            }
            const rm = e.target.closest('[data-rm]');
            if (rm) {
              const [campo, i] = rm.dataset.rm.split('|');
              rasc[campo].splice(+i, 1);
              return desenharLista(campo, campo === 'regras' ? 'mRegras' : 'mVetos');
            }
          });

          /* Enter acrescenta, em vez de submeter o formulário. */
          ['mRegraNova', 'mVetoNova'].forEach((id) => q(id).addEventListener('keydown', (e) => {
            if (e.key !== 'Enter') return;
            e.preventDefault();
            acrescentar(id === 'mRegraNova' ? 'regras' : 'vetos', id,
                        id === 'mRegraNova' ? 'mRegras' : 'mVetos');
          }));

          /* --- Ativos: escolher os que há, ou acrescentar um novo ------- */
          const desenharAtivos = () => {
            const todos = [...new Set(st.codigosAtivos().concat(rasc.ativos))].sort();
            q('mAtivos').innerHTML = todos.length
              ? todos.map((a) => `<button type="button" class="chip ${rasc.ativos.includes(a) ? 'on' : ''}" data-a="${u.esc(a)}">${u.esc(a)}</button>`).join('')
              : '<p class="small">Ainda não há ativos. Escreve o primeiro em baixo.</p>';
          };
          desenharAtivos();

          q('mAtivos').addEventListener('click', (e) => {
            const b = e.target.closest('[data-a]');
            if (!b) return;
            const cod = b.dataset.a;
            const i = rasc.ativos.indexOf(cod);
            if (i >= 0) rasc.ativos.splice(i, 1); else rasc.ativos.push(cod);
            desenharAtivos();
          });

          const novoAtivo = () => {
            const cod = q('mAtivoNovo').value.trim().toUpperCase();
            if (!cod) return;
            /* Fica registado na lista de ativos do estudante: assim aparece
               no journal, nos filtros e nos outros modelos, e não só aqui. */
            if (!st.codigosAtivos().includes(cod)) {
              st.guardarItem('ativos', { codigo: cod, nome: '', classe: KA.CLASSES[0], notas: '' });
            }
            if (!rasc.ativos.includes(cod)) rasc.ativos.push(cod);
            q('mAtivoNovo').value = '';
            q('mAtivoNovo').focus();
            desenharAtivos();
            u.toast(cod + ' acrescentado aos teus ativos.');
          };
          mo.querySelector('[data-add-ativo]').addEventListener('click', novoAtivo);
          q('mAtivoNovo').addEventListener('keydown', (e) => {
            if (e.key === 'Enter') { e.preventDefault(); novoAtivo(); }
          });

          /* --- Timeframes e janelas continuam a ser simples ------------- */
          ['mTfs', 'mJanelas'].forEach((id) => {
            const c = q(id);
            if (c) c.addEventListener('click', (e) => {
              const b = e.target.closest('[data-v]');
              if (b) b.classList.toggle('on');
            });
          });
          const marcados = (id) => u.$$('#' + id + ' .chip.on', mo).map((b) => b.dataset.v);

          mo.querySelector('[data-guardar]').addEventListener('click', () => {
            const v = (id) => q(id).value.trim();
            if (!v('mNome')) { q('mErro').textContent = 'Dá um nome ao modelo.'; return; }
            st.guardarItem('modelos', Object.assign(m, {
              nome: v('mNome'), tipo: v('mTipo'), estado: v('mEstado'),
              tese: v('mTese'), contexto: v('mContexto'),
              regras: rasc.regras, vetos: rasc.vetos,
              invalidacao: v('mInvalidacao'), alvo: v('mAlvo'),
              rr: v('mRr'), riscoMax: v('mRiscoMax'), gestao: v('mGestao'),
              imagens: { exemplo: rasc.imagens.exemplo, contra: rasc.imagens.contra },
              ativos: rasc.ativos, timeframes: marcados('mTfs'), janelas: marcados('mJanelas')
            }));
            ui.fechar(); KA.app.render();
            u.toast(novo ? 'Modelo criado.' : 'Modelo atualizado.');
          });

          const apagar = mo.querySelector('[data-apagar]');
          if (apagar) apagar.addEventListener('click', () => {
            ui.fechar();
            ui.confirmar('Apagar modelo', m.nome, () => {
              st.remover('modelos', m.id);
              KA.app.render();
              u.toast('Modelo apagado. As operações que o usaram mantêm o nome registado.');
            });
          });
        }
      });
    },

    /* --- Formulário de ativo ---------------------------------------------- */
    formAtivo(a) {
      const novo = !a;
      a = a || { codigo: '', nome: '', classe: KA.CLASSES[0], notas: '' };

      ui.modal({
        titulo: novo ? 'Novo ativo' : a.codigo,
        corpo: `
          <div class="three">
            <div class="fgroup"><label for="aCodigo">Código</label>
              <input id="aCodigo" class="inp num" value="${u.esc(a.codigo)}" placeholder="MNQ"></div>
            <div class="fgroup"><label for="aNome">Nome</label>
              <input id="aNome" class="inp" value="${u.esc(a.nome)}" placeholder="Micro Nasdaq 100"></div>
            <div class="fgroup"><label for="aClasse">Classe</label>
              <select id="aClasse" class="inp">${ui.opcoes(KA.CLASSES, a.classe)}</select></div>
          </div>
          <div class="fgroup" style="margin-bottom:0"><label for="aNotas">Notas</label>
            <textarea id="aNotas" class="inp" placeholder="Horário, comportamento, valor do tick, o que quiseres lembrar.">${u.esc(a.notas)}</textarea></div>`,
        rodape: `<button class="btn pri" data-guardar>${novo ? 'Registar ativo' : 'Guardar'}</button>
                 <button class="btn ghost" data-fechar>Cancelar</button>
                 ${novo ? '' : `<button class="btn danger push" data-apagar>${u.icon('trash')}Apagar</button>`}
                 <span class="err" id="aErro"></span>`,
        aoMontar: (mo) => {
          mo.querySelector('[data-guardar]').addEventListener('click', () => {
            const v = (id) => u.$('#' + id, mo).value.trim();
            if (!v('aCodigo')) { u.$('#aErro', mo).textContent = 'Indica o código do ativo.'; return; }
            st.guardarItem('ativos', Object.assign(a, {
              codigo: v('aCodigo').toUpperCase(), nome: v('aNome'), classe: v('aClasse'), notas: v('aNotas')
            }));
            ui.fechar(); KA.app.render();
            u.toast(novo ? 'Ativo registado.' : 'Ativo atualizado.');
          });
          const apagar = mo.querySelector('[data-apagar]');
          if (apagar) apagar.addEventListener('click', () => {
            ui.fechar();
            ui.confirmar('Apagar ativo', a.codigo, () => {
              st.remover('ativos', a.id);
              KA.app.render();
              u.toast('Ativo apagado.');
            });
          });
        }
      });
    }
  };
})(window.KA = window.KA || {});
