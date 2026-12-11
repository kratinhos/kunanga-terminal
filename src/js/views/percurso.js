/* ==========================================================================
   VISTA — PERCURSO (aluno)
   O programa da academia visto de dentro: a progressão em cima, as fases
   por baixo, e dentro de cada fase os módulos com os seus temas.

   Só a fase em curso abre por omissão. As outras ficam recolhidas — um
   programa de 90 temas despejado de uma vez não se lê, assusta.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, ui = KA.ui, st = KA.state;

  const cor = (estado) => (KA.programa.ESTADOS_TEMA.find((e) => e.nome === estado) || {}).cor || '';
  const abertas = new Set();          // fases que o aluno abriu à mão

  KA.views.percurso = {
    titulo: 'Percurso',
    sub: () => {
      const pr = KA.programa.progresso(st.db);
      return pr.pacote ? `${pr.pacote.nome} · ${u.fmt(pr.pct, 0)}% concluído` : 'Sem pacote atribuído';
    },

    render() {
      const aluno = st.db;
      const pr = KA.programa.progresso(aluno);

      if (!pr.pacote) {
        // Sem pacote, o aluno vê na mesma o catálogo — para saber o que existe.
        const catalogo = st.root.pacotes.map((pk) => `
          <article class="modelo" style="cursor:default">
            <div class="mh">
              <div><h4>${u.esc(pk.nome)}</h4>
                <div class="row mt-3">
                  <span class="tag b">${(pk.fases || []).length} fases</span>
                  <span class="tag">${KA.programa.temasDe(pk.id).length} temas</span>
                  ${pk.duracao ? `<span class="tag">${u.esc(pk.duracao)}</span>` : ''}
                </div></div>
            </div>
            ${pk.descricao ? `<p class="tese">${u.esc(pk.descricao)}</p>` : ''}
            <div class="roadmap">
              ${(pk.fases || []).map((f, i) => `<div class="rm-f">
                <span class="rm-n">${String(i + 1).padStart(2, '0')}</span>
                <span class="rm-t">${u.esc(f.nome)}</span>
                <span class="rm-m">${(f.modulos || []).length} mód · ${KA.programa.temasDaFase(f).length} temas</span>
              </div>`).join('')}
            </div>
          </article>`).join('');

        return `${ui.vazio({
          titulo: 'Ainda não tens um pacote atribuído',
          texto: 'O teu mentor atribui o pacote e o percurso aparece aqui: as fases, os módulos de cada fase e o que já foi dado. Entretanto, estes são os programas da academia.'
        })}
        <div class="modelos mt-4">${catalogo}</div>`;
      }

      const atual = KA.programa.faseAtual(aluno);
      const moAtual = KA.programa.moduloAtual(aluno);
      const ass = KA.programa.assiduidade(aluno);
      const proximas = KA.programa.proximasAulas(aluno.id);

      /* --- Barra de progressão: as fases como degraus ---------------------- */
      const degraus = `<div class="progressao">
        ${pr.fases.map((f, i) => {
          const eAtual = atual && atual.fase.id === f.fase.id;
          return `<div class="degrau ${f.completa ? 'feito' : eAtual ? 'agora' : ''}" title="${u.esc(f.fase.nome)}: ${u.fmt(f.pct, 0)}%">
            <span class="d-n">${i + 1}</span>
            <span class="d-t">${u.esc(f.fase.nome)}</span>
          </div>`;
        }).join('')}
      </div>`;

      /* --- Fases -------------------------------------------------------------- */
      const trilho = pr.fases.map((f, i) => {
        const eAtual = atual && atual.fase.id === f.fase.id;
        const aberta = abertas.has(f.fase.id) || (eAtual && !abertas.size) || abertas.has('todas');
        const nModulos = f.modulos.length;

        return `<section class="fase ${f.completa ? 'completa' : eAtual ? 'atual' : ''} ${aberta ? 'aberta' : ''}">
          <button class="fase-h" data-fase="${f.fase.id}" aria-expanded="${aberta}">
            <span class="fase-n">Fase ${String(i + 1).padStart(2, '0')}</span>
            <div>
              <h4>${u.esc(f.fase.nome)}${eAtual ? ' <span class="tag b">estás aqui</span>' : ''}${f.completa ? ' <span class="tag g">concluída</span>' : ''}</h4>
              ${f.fase.objetivo ? `<p class="small">${u.esc(f.fase.objetivo)}</p>` : ''}
              <p class="small">${nModulos} módulo${nModulos === 1 ? '' : 's'} · ${f.total} temas</p>
            </div>
            <div class="push" style="min-width:150px">
              <span class="bar ${f.completa ? 'win' : ''}"><i style="width:${f.pct.toFixed(1)}%"></i></span>
              <span class="small num">${f.dados} de ${f.total} dados</span>
            </div>
            <span class="chev">${aberta ? '−' : '+'}</span>
          </button>

          ${aberta ? `<div class="bloco-acoes">
            ${f.completa
              ? `<span class="tag g">Fase concluída</span>
                 <button class="btn sm ghost" data-reabrir-fase="${f.fase.id}">Reabrir fase</button>`
              : `<button class="btn sm" data-concluir-fase="${f.fase.id}">${u.icon('check')}Concluir fase inteira</button>`}
            <span class="small push">${f.dados} de ${f.total} temas · ${u.fmt(f.pct, 0)}%</span>
          </div>` : ''}

          ${aberta ? f.modulos.map((mo) => `
            <div class="modulo ${mo.completo ? 'completo' : moAtual && moAtual.modulo.id === mo.modulo.id ? 'atual' : ''}">
              <div class="mod-h">
                <span class="mod-n">M${mo.modulo.numero || '?'}</span>
                <b>${u.esc(mo.modulo.nome)}</b>
                <span class="small num push">${mo.dados}/${mo.total}</span>
                ${mo.completo
                  ? `<button class="btn sm ghost" data-reabrir-modulo="${mo.modulo.id}" title="Reabrir módulo">${u.icon('edit', 13)}</button>`
                  : `<button class="btn sm" data-concluir-modulo="${mo.modulo.id}">${u.icon('check', 13)}Concluir módulo</button>`}
              </div>
              <div class="temas">
                ${(mo.modulo.temas || []).map((t) => {
                  const e = KA.programa.estadoTema(aluno, t.id);
                  const reg = (aluno.progresso || {})[t.id];
                  return `<div class="tema ${e === 'Por dar' ? 'espera' : ''}" data-tema="${t.id}">
                    <div class="row">
                      <b>${u.esc(t.titulo)}</b>
                      <span class="tag ${cor(e)} push">${u.esc(e)}</span>
                    </div>
                    ${t.descricao ? `<p class="small mt-3">${u.esc(t.descricao)}</p>` : ''}
                    ${reg ? `<div class="am">${u.esc(e)} desde ${u.dataCurta(reg.data)}</div>` : ''}
                  </div>`;
                }).join('')}
              </div>
            </div>`).join('') : ''}
        </section>`;
      }).join('');

      return `
        <section class="hero">
          <div class="hero-bg"></div>
          <div class="hero-in">
            <div class="hero-txt">
              <div class="eyebrow">Pacote${pr.pacote.duracao ? ' · ' + u.esc(pr.pacote.duracao) : ''}</div>
              <h3>${u.esc(pr.pacote.nome)}</h3>
              <p class="small">${u.esc(pr.pacote.descricao || '')}</p>
              ${moAtual ? `<p class="small mt-3">A trabalhar agora em
                <b class="accent">Módulo ${moAtual.modulo.numero} · ${u.esc(moAtual.modulo.nome)}</b></p>` : ''}
            </div>
            <div class="hero-num">
              <div><span class="k">Progresso</span><span class="v num">${u.fmt(pr.pct, 0)}%</span></div>
              <div><span class="k">Temas dados</span><span class="v num">${pr.dados}/${pr.total}</span></div>
              <div><span class="k">Dominados</span><span class="v num">${pr.dominados}</span></div>
              <div><span class="k">Assiduidade</span><span class="v num">${u.fmt(ass.pct, 0)}%</span></div>
            </div>
          </div>
        </section>

        <div class="mt-4">${degraus}</div>

        ${proximas.length ? `<div class="recado mt-4">
          <span class="eyebrow">Próxima aula</span>
          <p>${u.dataLonga(proximas[0].data)}${proximas[0].hora ? ' às ' + u.esc(proximas[0].hora) : ''} ·
            ${u.esc(proximas[0].titulo || proximas[0].tipo)}</p>
          <div class="am">Vê tudo em Agenda</div>
        </div>` : ''}

        <div class="row mt-4">
          <span class="eyebrow">Programa</span>
          <button class="btn sm ghost push" data-todas>${abertas.has('todas') ? 'Recolher tudo' : 'Abrir todas as fases'}</button>
        </div>
        <div class="fases mt-3">${trilho}</div>`;
    },

    montar(el) {
      el.addEventListener('click', (e) => {
        if (e.target.closest('[data-todas]')) {
          if (abertas.has('todas')) abertas.clear();
          else { abertas.clear(); abertas.add('todas'); }
          KA.app.render(true);
          return;
        }
        // Conclusão em bloco — módulo e fase.
        const cm = e.target.closest('[data-concluir-modulo]');
        if (cm) { e.stopPropagation(); return this.concluir('modulo', cm.dataset.concluirModulo); }
        const rm = e.target.closest('[data-reabrir-modulo]');
        if (rm) { e.stopPropagation(); return this.reabrir('modulo', rm.dataset.reabrirModulo); }
        const cf = e.target.closest('[data-concluir-fase]');
        if (cf) { e.stopPropagation(); return this.concluir('fase', cf.dataset.concluirFase); }
        const rf = e.target.closest('[data-reabrir-fase]');
        if (rf) { e.stopPropagation(); return this.reabrir('fase', rf.dataset.reabrirFase); }

        const f = e.target.closest('[data-fase]');
        if (f) {
          abertas.delete('todas');
          const id = f.dataset.fase;
          if (abertas.has(id)) abertas.delete(id); else abertas.add(id);
          KA.app.render(true);
          return;
        }
        const t = e.target.closest('[data-tema]');
        if (t) this.formTema(t.dataset.tema);
      });
    },

    /**
     * Conclui um módulo ou uma fase inteira.
     * O mentor marca "Dominado"; o aluno só chega a "Em prática" — quem avalia
     * o domínio é quem corrige o journal, não quem o escreve.
     */
    concluir(tipo, id) {
      const aluno = st.db;
      const mentor = KA.Auth.eMentor();
      const estado = mentor ? 'Dominado' : 'Em prática';
      const alvo = tipo === 'modulo' ? KA.programa.modulo(id) : null;
      const nome = tipo === 'modulo'
        ? (alvo ? alvo.modulo.nome : 'módulo')
        : (KA.programa.progresso(aluno).fases.find((x) => x.fase.id === id) || { fase: {} }).fase.nome || 'fase';

      ui.modal({
        titulo: `Concluir ${tipo === 'modulo' ? 'módulo' : 'fase'}`,
        sub: nome,
        corpo: `<p>Todos os temas ${tipo === 'modulo' ? 'deste módulo' : 'desta fase'} passam a
            <b>${u.esc(estado)}</b>${mentor ? '' : '. O teu mentor confirma depois o domínio'}.</p>
          <p class="small mt-3">Podes reabrir a qualquer momento, ou ajustar tema a tema depois.</p>`,
        rodape: `<button class="btn pri" data-sim>${u.icon('check')}Concluir</button>
                 <button class="btn ghost" data-fechar>Cancelar</button>`,
        aoMontar: (m) => m.querySelector('[data-sim]').addEventListener('click', () => {
          const n = tipo === 'modulo'
            ? KA.programa.marcarModulo(aluno, id, estado)
            : KA.programa.marcarFase(aluno, id, estado);
          ui.fechar();
          KA.app.render(true);
          u.toast(n ? `${n} tema(s) marcados como ${estado.toLowerCase()}.` : 'Já estava tudo nesse estado.');
        })
      });
    },

    /** Devolve um módulo ou fase ao estado "Dado" — desfaz a conclusão. */
    reabrir(tipo, id) {
      const aluno = st.db;
      const n = tipo === 'modulo'
        ? KA.programa.marcarModulo(aluno, id, 'Dado')
        : KA.programa.marcarFase(aluno, id, 'Dado');
      KA.app.render(true);
      u.toast(n ? `Reaberto: ${n} tema(s) voltaram a "Dado".` : 'Nada para reabrir.');
    },

    formTema(temaId) {
      const aluno = st.db;
      const r = KA.programa.tema(temaId);
      if (!r) return;
      const atual = KA.programa.estadoTema(aluno, temaId);
      const mentor = KA.Auth.eMentor();

      // O aluno não se auto-avalia como "Dominado" — essa marca é do mentor.
      const opcoes = KA.programa.ESTADOS_TEMA
        .filter((e) => mentor || e.nome !== 'Dominado')
        .filter((e) => mentor || atual !== 'Por dar' || e.nome === 'Por dar');

      const aula = st.root.aulas.find((a) => (a.temas || []).includes(temaId) &&
        (a.alunos || []).includes(aluno.id) && a.estado === 'Dada');

      ui.modal({
        titulo: r.tema.titulo,
        sub: `${r.fase.nome} · Módulo ${r.modulo.numero || ''} ${r.modulo.nome}${r.tema.duracao ? ' · ' + r.tema.duracao + ' min' : ''}`,
        corpo: `
          ${r.tema.descricao ? `<p class="mb-3">${u.esc(r.tema.descricao)}</p>` : ''}
          ${aula ? `<p class="small mb-3">Dado na aula de ${u.dataCurta(aula.data)}${aula.hora ? ' às ' + u.esc(aula.hora) : ''}.</p>` : ''}
          <div class="fgroup" style="margin-bottom:0">
            <span class="flabel">Estado</span>
            <div class="seg" id="estTema">
              ${opcoes.map((e) => `<button type="button" data-e="${u.esc(e.nome)}"
                class="${e.nome === atual ? 'on' : ''}">${u.esc(e.nome)}</button>`).join('')}
            </div>
            ${!mentor && atual === 'Por dar'
              ? '<p class="small mt-3">Este tema ainda não foi dado. Aparece automaticamente depois da aula em que for lecionado.</p>'
              : !mentor ? '<p class="small mt-3">"Dominado" é marcado pelo teu mentor, depois de rever o teu journal.</p>' : ''}
          </div>`,
        rodape: `<button class="btn ghost" data-fechar>Fechar</button>`,
        aoMontar: (m) => {
          const seg = u.$('#estTema', m);
          if (seg) seg.addEventListener('click', (e) => {
            const b = e.target.closest('[data-e]');
            if (!b) return;
            KA.programa.marcarTema(aluno, temaId, b.dataset.e);
            u.$$('#estTema button', m).forEach((x) => x.classList.toggle('on', x === b));
            u.toast(`"${r.tema.titulo}" marcado como ${b.dataset.e.toLowerCase()}.`);
            KA.app.render(true);
          });
        }
      });
    }
  };
})(window.KA = window.KA || {});
