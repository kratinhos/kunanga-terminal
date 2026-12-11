/* ==========================================================================
   VISTA — PAINEL (mentor)
   A monitorização de tudo: o que a turma fez nos últimos dias, quem está a
   trabalhar, quem parou, e o que foi dado.

   O feed é construído a partir dos registos reais — operações, sessões,
   horas de prática, temas concluídos e presenças. Não há eventos inventados:
   se nada aparece, é porque ninguém registou nada.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, ui = KA.ui, st = KA.state;

  /* --- Construção do feed -------------------------------------------------- */
  function eventos(dias) {
    const limite = u.diasAtras(dias);
    const out = [];

    st.root.alunos.forEach((a) => {
      const nome = a.perfil.nome;

      (a.trades || []).filter((t) => t.data >= limite).forEach((t) => out.push({
        data: t.data, hora: t.hora || '', aluno: a, tipo: 'operação', icone: 'journal',
        tom: (t.r || 0) >= 0 ? 'ok' : 'aviso',
        texto: `${nome} registou ${t.ativo} ${t.direcao.toLowerCase()} · ${u.R(t.r || 0)}`,
        extra: t.plano && t.plano !== 'seguido' ? 'assumiu desvio ao plano' : ''
      }));

      (a.sessoes || []).filter((s) => s.data >= limite).forEach((s) => out.push({
        data: s.data, hora: '', aluno: a, tipo: 'backtesting', icone: 'backtest', tom: 'ok',
        texto: `${nome} fez uma sessão de backtesting · ${u.esc(s.estrategia)} · ${u.R(s.r || 0)}`
      }));

      (a.dias || []).filter((d) => d.data >= limite && d.horas > 0).forEach((d) => out.push({
        data: d.data, hora: '', aluno: a, tipo: 'prática', icone: 'clock', tom: 'neutro',
        texto: `${nome} praticou ${d.horas}h`
      }));

      Object.entries(a.progresso || {}).forEach(([tid, reg]) => {
        if (reg.data < limite) return;
        const r = KA.programa.tema(tid);
        if (!r) return;
        out.push({
          data: reg.data, hora: '', aluno: a, tipo: 'programa', icone: 'mapa',
          tom: reg.estado === 'Dominado' ? 'ok' : 'neutro',
          texto: `${nome}: ${u.esc(r.tema.titulo)} está ${reg.estado.toLowerCase()}`,
          extra: `M${r.modulo.numero || '?'} · ${r.fase.nome}`
        });
      });
    });

    st.root.aulas.filter((x) => x.estado === 'Dada' && x.data >= limite).forEach((x) => out.push({
      data: x.data, hora: x.hora || '', aluno: null, tipo: 'aula', icone: 'calendar', tom: 'aula',
      texto: `Aula dada · ${u.esc(x.titulo || x.tipo)}`,
      extra: `${(x.alunos || []).length} presentes · ${(x.temas || []).length} temas`
    }));

    return out.sort((x, y) => (y.data + y.hora).localeCompare(x.data + x.hora));
  }

  /* --- Ritmo da turma: atividade por dia ----------------------------------- */
  function ritmo(dias) {
    const out = [];
    for (let i = dias - 1; i >= 0; i--) {
      const d = u.diasAtras(i);
      let n = 0;
      st.root.alunos.forEach((a) => {
        n += (a.trades || []).filter((t) => t.data === d).length;
        n += (a.sessoes || []).filter((s) => s.data === d).length;
        n += (a.dias || []).filter((x) => x.data === d && x.horas > 0).length;
      });
      out.push({ data: d, n });
    }
    return out;
  }

  KA.views.painel = {
    titulo: 'Painel',
    sub: () => `Monitorização de ${u.plural(st.estudantes().length, 'aluno')}`,

    render() {
      const alunos = st.estudantes();
      if (!alunos.length) {
        return ui.vazio({
          titulo: 'Sem alunos para monitorizar',
          texto: 'Inscreve o primeiro aluno na Turma e a atividade dele passa a aparecer aqui.',
          acao: `<button class="btn pri" data-ir="turma">Ir para a turma</button>`
        });
      }

      const feed = eventos(14);
      const semana = u.diasAtras(7);

      /* --- Agregados ------------------------------------------------------- */
      const ativosHoje = alunos.filter((a) => st.comAluno(a.id, () => st.atividade(u.hoje()).ativo)).length;
      const opsSemana = u.soma(alunos, (a) => (a.trades || []).filter((t) => t.data >= semana).length);
      const sessSemana = u.soma(alunos, (a) => (a.sessoes || []).filter((s) => s.data >= semana).length);
      const horasSemana = u.soma(alunos, (a) => u.soma((a.dias || []).filter((d) => d.data >= semana), (d) => d.horas));
      const temasSemana = u.soma(alunos, (a) => Object.values(a.progresso || {}).filter((r) => r.data >= semana).length);
      const aulasSemana = st.root.aulas.filter((x) => x.estado === 'Dada' && x.data >= semana).length;

      const parados = alunos.map((a) => {
        const datas = (a.dias || []).map((x) => x.data)
          .concat((a.trades || []).map((x) => x.data))
          .concat((a.sessoes || []).map((x) => x.data)).sort();
        return { a, dias: datas.length ? u.diffDias(datas[datas.length - 1], u.hoje()) : 999 };
      }).filter((x) => x.dias >= 3).sort((x, y) => y.dias - x.dias);

      const proxima = KA.programa.estatAulas().proxima;

      /* --- Ritmo ----------------------------------------------------------- */
      const r = ritmo(21);
      const max = Math.max(1, ...r.map((x) => x.n));
      const barras = `<div class="ritmo">
        ${r.map((x) => `<i style="height:${Math.max(6, x.n / max * 100)}%" title="${u.dataCurta(x.data)}: ${x.n} registos"></i>`).join('')}
      </div>
      <div class="row mt-3"><span class="small">${u.dataCurta(r[0].data)}</span>
        <span class="small push">hoje</span></div>`;

      /* --- Progresso no programa -------------------------------------------- */
      const porAluno = alunos.map((a) => ({ a, pr: KA.programa.progresso(a) }))
        .sort((x, y) => y.pr.pct - x.pr.pct);

      return `
        <div class="stats mb-3">
          <div class="stat"><div class="k">Ativos hoje</div><div class="v">${ativosHoje}<span class="small"> / ${alunos.length}</span></div></div>
          <div class="stat"><div class="k">Operações (7 dias)</div><div class="v">${opsSemana}</div></div>
          <div class="stat"><div class="k">Sessões (7 dias)</div><div class="v">${sessSemana}</div></div>
          <div class="stat"><div class="k">Horas da turma</div><div class="v">${u.fmt(horasSemana, 0)}h</div></div>
          <div class="stat"><div class="k">Temas avançados</div><div class="v">${temasSemana}</div></div>
          <div class="stat"><div class="k">Aulas dadas</div><div class="v">${aulasSemana}</div></div>
        </div>

        <div class="grid g-main">
          <div>
            ${ui.panel({
              titulo: 'Atividade dos últimos 14 dias',
              meta: `${feed.length} registos`,
              corpo: feed.length ? `<div class="feed">
                ${feed.slice(0, 40).map((e) => `
                  <div class="ev ${e.tom}" ${e.aluno ? `data-aluno="${e.aluno.id}"` : ''}>
                    <span class="ev-i">${u.icon(e.icone)}</span>
                    <div class="ev-t">
                      <p>${u.esc(e.texto)}</p>
                      ${e.extra ? `<span class="small">${u.esc(e.extra)}</span>` : ''}
                    </div>
                    <span class="ev-d small num push">${u.dataCurta(e.data)}${e.hora ? ' ' + u.esc(e.hora) : ''}</span>
                  </div>`).join('')}
                ${feed.length > 40 ? `<p class="small mt-3">Mostrados os 40 mais recentes de ${feed.length}.</p>` : ''}
              </div>` : '<p class="small">Nenhum registo nos últimos 14 dias.</p>'
            })}

            <div class="mt-4">${ui.panel({
              titulo: 'Progresso no programa',
              meta: 'por aluno',
              corpo: porAluno.map(({ a, pr }) => {
                const fa = KA.programa.faseAtual(a);
                return `<div class="goal" data-aluno="${a.id}" style="cursor:pointer">
                  <div class="top"><b>${u.esc(a.perfil.nome)}</b>
                    <span class="n">${fa ? u.esc(fa.fase.nome) : 'sem pacote'} · ${pr.dados}/${pr.total}</span></div>
                  <span class="bar"><i style="width:${pr.pct.toFixed(1)}%"></i></span>
                </div>`;
              }).join('')
            })}</div>
          </div>

          <div>
            ${ui.panel({ titulo: 'Ritmo da turma', meta: '21 dias', corpo: barras })}

            <div class="mt-4">${ui.panel({
              titulo: 'Sem registos há 3+ dias',
              meta: `${parados.length}`,
              corpo: parados.length ? `<div class="alertas">
                ${parados.map((x) => `<div class="alerta ${x.dias >= 7 ? 'risco' : ''}" data-aluno="${x.a.id}" style="cursor:pointer">
                  <b>${u.esc(x.a.perfil.nome)}</b>
                  <span class="small push">${x.dias === 999 ? 'nunca registou' : 'há ' + x.dias + ' dias'}</span>
                </div>`).join('')}</div>`
                : '<p class="small">Toda a turma registou alguma coisa nos últimos três dias.</p>'
            })}</div>

            ${(() => { const pd = KA.programa.pedidosPendentes(); return pd.length ? `
              <div class="mt-4">${ui.panel({
                titulo: 'Aulas pedidas pelos alunos',
                meta: `${pd.length} por responder`,
                corpo: `<ol class="timeline">${pd.slice(0, 5).map(({ aluno, pedido }) => `<li>
                    <span class="td num">${u.dataCurta(pedido.data)}${pedido.hora ? ' · ' + u.esc(pedido.hora) : ''}</span>
                    <span><b>${u.esc(aluno.perfil.nome)}</b> · ${u.esc(pedido.tipo)}</span>
                  </li>`).join('')}</ol>
                  <button class="btn mt-3" data-ir="aulas">Responder em Aulas</button>`
              })}</div>` : ''; })()}

            ${(() => { const m = KA.imagens.porMigrar(); return m.n ? `
              <div class="mt-4">${ui.panel({
                titulo: 'Manutenção das imagens',
                meta: `${m.kb} KB`,
                corpo: `<p class="small">${m.n} captura(s) de ecrã ainda estão dentro dos registos,
                    a ocupar ${m.kb} KB do limite de 5 MB. Movidas, passam para o armazenamento de
                    imagens do navegador${KA.nuvem.ativa() ? ' e para o Storage da nuvem' : ''},
                    onde o limite é o espaço do dispositivo e não 5 MB.</p>
                  <button class="btn mt-3" data-acao="migrar-imagens">${u.icon('image')}Mover ${m.n} captura(s)</button>`
              })}</div>` : ''; })()}

            <div class="mt-4">${ui.panel({
              titulo: 'Próxima aula',
              corpo: proxima ? `<p><b>${u.esc(proxima.titulo || proxima.tipo)}</b></p>
                <p class="small mt-3">${u.dataLonga(proxima.data)}${proxima.hora ? ' às ' + u.esc(proxima.hora) : ''} ·
                ${u.plural((proxima.alunos || []).length, 'aluno')} · ${u.plural((proxima.temas || []).length, 'tema')}</p>
                <button class="btn sm mt-4" data-ir="aulas">Ver agenda de aulas</button>`
                : `<p class="small">Não há aulas marcadas.</p>
                   <button class="btn sm mt-3" data-ir="aulas">Marcar aula</button>`
            })}</div>

            <div class="mt-4">${ui.panel({
              titulo: 'Matrículas e pagamentos',
              meta: `${st.estudantes().filter((a) => (a.matricula || {}).pagamento === 'Pago').length} de ${st.estudantes().length} regularizados`,
              corpo: st.estudantes().length ? `<div class="matriculas">
                ${st.estudantes().map((a) => {
                  const m = a.matricula || {};
                  const pk = m.pacoteId ? KA.programa.pacote(m.pacoteId) : null;
                  return `<div class="matricula" data-aluno="${a.id}">
                    <div class="row">
                      <b>${u.esc(a.perfil.nome)}</b>
                      ${ui.tagPagamento(m.pagamento)}
                    </div>
                    <span class="small">${pk ? u.esc(pk.nome) : 'sem pacote'}${
                      m.inicio ? ' · desde ' + u.dataCurta(m.inicio) : ''}${
                      m.valor ? ' · ' + u.esc(m.valor) : ''}</span>
                  </div>`;
                }).join('')}
              </div>
              <p class="small mt-3">Clica num aluno para abrir o dossiê e editar a matrícula.</p>`
                : '<p class="small">Sem alunos inscritos.</p>'
            })}</div>
          </div>
        </div>`;
    },

    acao(nome) {
      if (nome === 'migrar-imagens') return this.migrarImagens();
    },

    /**
     * Move as capturas antigas para fora do estado. Corre sobre o que este
     * terminal tem: as capturas de cada aluno vivem no navegador dele até
     * subirem para a nuvem.
     */
    migrarImagens() {
      const m = KA.imagens.porMigrar();
      ui.modal({
        titulo: 'Mover capturas de ecrã',
        sub: `${m.n} imagens · ${m.kb} KB`,
        corpo: `<p>Saem do armazenamento com limite de 5 MB e passam para a base de imagens do
            navegador.${KA.nuvem.ativa() ? ' Com a nuvem ligada, sobem também para o Storage, e assim ficam visíveis para toda a gente.' : ''}</p>
          <p class="small mt-3">Continuam a aparecer no journal como antes. Pode demorar alguns segundos.</p>
          <div id="miProg" class="mt-3"></div>`,
        rodape: `<button class="btn pri" data-sim>Mover ${m.n} captura(s)</button>
                 <button class="btn ghost" data-fechar>Agora não</button>`,
        aoMontar: (mo) => mo.querySelector('[data-sim]').addEventListener('click', async () => {
          const prog = u.$('#miProg', mo);
          mo.querySelector('[data-sim]').disabled = true;
          prog.innerHTML = '<span class="small">A mover…</span>';
          try {
            const r = await KA.imagens.migrar((n) => {
              prog.innerHTML = `<span class="small">${n} de ${m.n}…</span>`;
            });
            ui.fechar(); KA.app.render();
            u.toast(`${r.movidas} captura(s) movidas. Libertados ${r.kb} KB.`);
          } catch (e) {
            prog.innerHTML = `<span class="err">Falhou: ${u.esc(e.message)}</span>`;
            mo.querySelector('[data-sim]').disabled = false;
          }
        })
      });
    },

    montar(el) {
      el.addEventListener('click', (e) => {
        const a = e.target.closest('[data-aluno]');
        if (a) {
          KA.views.turma.abrirDossie(a.dataset.aluno);
          KA.app.ir('turma');
        }
      });
    }
  };
})(window.KA = window.KA || {});
