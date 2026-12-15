/* ==========================================================================
   VISTA — AULAS (mentor)
   Regista o que foi dado, a quem, e quando. Marcar uma aula como dada faz
   avançar automaticamente os temas dos alunos presentes.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, ui = KA.ui, st = KA.state;

  let filtro = 'todas';
  const PAGINA = 100;      // linhas por página — ver `mostrar` em render()
  let mostrar = PAGINA;    // quantas linhas do filtro atual já estão à vista

  const tagEstadoAula = (e) => `<span class="tag ${e === 'Dada' ? 'g' : e === 'Cancelada' ? 'r' : 'w'}">${u.esc(e)}</span>`;

  function linha(a) {
    const nomes = (a.alunos || []).map((id) => {
      const al = st.root.alunos.find((x) => x.id === id);
      return al ? al.perfil.nome.split(' ')[0] : '?';
    });
    const temas = (a.temas || []).map((id) => {
      const r = KA.programa.tema(id);
      return r ? r.tema.titulo : null;
    }).filter(Boolean);

    return `<tr data-aula="${a.id}" tabindex="0">
      <td class="num">${u.dataCurta(a.data)}${a.hora ? ` <span class="small">${u.esc(a.hora)}</span>` : ''}</td>
      <td>${u.esc(a.titulo || '—')}</td>
      <td><span class="tag">${u.esc(a.tipo)}</span></td>
      <td class="wrap"><span class="small">${u.esc(temas.join(' · ') || '—')}</span></td>
      <td class="num">${(a.alunos || []).length} <span class="small">${u.esc(nomes.slice(0, 3).join(', '))}</span></td>
      <td class="num">${a.duracao || 0} min</td>
      <td>${tagEstadoAula(a.estado)}${a.estado === 'Agendada'
        ? ` <button class="btn sm" data-concluir="${a.id}" title="Marcar como dada">${u.icon('check', 13)}Concluir</button>`
        : ''}</td>
    </tr>`;
  }

  KA.views.aulas = {
    titulo: 'Aulas',
    sub: () => `${KA.programa.estatAulas().dadas} aulas dadas`,
    acoes: () => `<button class="btn pri" data-acao="nova">${u.icon('plus')}Registar aula</button>`,

    render() {
      const e = KA.programa.estatAulas();
      const todas = KA.programa.aulas();
      const aulas = filtro === 'todas' ? todas : todas.filter((a) => a.estado === filtro);

      const assiduidade = st.estudantes().map((a) => ({ a, s: KA.programa.assiduidade(a) }))
        .sort((x, y) => x.s.pct - y.s.pct);

      const contar = (est) => todas.filter((a) => a.estado === est).length;
      const chips = `<div class="filters">
        ${[['todas', 'Todas', todas.length], ['Dada', 'Dadas', contar('Dada')],
           ['Agendada', 'Por dar', contar('Agendada')], ['Cancelada', 'Canceladas', contar('Cancelada')]]
          .map(([v, nome, n]) => `<button class="chip ${filtro === v ? 'on' : ''}" data-f="${v}">
            ${nome} <span class="num">${n}</span></button>`).join('')}
      </div>`;

      // Só a página atual entra no DOM — com muitas centenas de aulas,
      // construir todas as linhas de uma vez era o que travava o separador.
      const visiveis = aulas.slice(0, mostrar);
      const tabela = aulas.length
        ? `<div class="tablewrap"><table>
            <thead><tr><th>Data</th><th>Aula</th><th>Tipo</th><th>Temas dados</th><th>Presenças</th><th>Duração</th><th>Estado</th></tr></thead>
            <tbody>${visiveis.map(linha).join('')}</tbody>
          </table></div>
          ${aulas.length > visiveis.length ? `<div class="row mt-3" style="padding:0 var(--sp-4) var(--sp-4)">
            <button class="btn ghost" data-mostrar-mais>Mostrar mais ${Math.min(PAGINA, aulas.length - visiveis.length)}
              <span class="small">(${visiveis.length} de ${aulas.length})</span></button>
          </div>` : ''}`
        : ui.vazio({
            titulo: filtro === 'todas' ? 'Ainda não há aulas registadas' : 'Nenhuma aula neste estado',
            texto: 'Regista o que deste, os temas que cobriste e quem esteve presente. O progresso dos alunos avança sozinho.',
            acao: `<button class="btn pri" data-acao="nova">${u.icon('plus')}Registar a primeira</button>`
          });

      const pedidos = KA.programa.pedidosPendentes();
      const painelPedidos = pedidos.length ? `
        <div class="mb-3">${ui.panel({
          titulo: 'Aulas pedidas pelos alunos',
          meta: `${pedidos.length} por responder`,
          flush: true,
          corpo: `<div class="tablewrap"><table>
            <thead><tr><th>Aluno</th><th>Dia e hora</th><th>Tipo</th><th>Temas pedidos</th><th>Porquê</th><th></th></tr></thead>
            <tbody>${pedidos.map(({ aluno, pedido }) => `<tr>
              <td><b>${u.esc(aluno.perfil.nome)}</b></td>
              <td class="num">${u.dataCurta(pedido.data)}${pedido.hora ? ' · ' + u.esc(pedido.hora) : ''}
                <span class="small">${pedido.duracao} min</span></td>
              <td><span class="tag">${u.esc(pedido.tipo)}</span></td>
              <td class="wrap"><span class="small">${u.esc((pedido.temas || []).map((t) => {
                  const r = KA.programa.tema(t); return r ? r.tema.titulo : null;
                }).filter(Boolean).join(' · ') || '—')}</span></td>
              <td class="wrap"><span class="small">${u.esc((pedido.motivo || '—').slice(0, 70))}</span></td>
              <td><div class="row">
                <button class="btn sm pri" data-aceitar="${aluno.id}|${pedido.id}">Aceitar</button>
                <button class="btn sm ghost" data-recusar="${aluno.id}|${pedido.id}">Recusar</button>
              </div></td>
            </tr>`).join('')}</tbody>
          </table></div>`
        })}</div>` : '';

      return `
        ${KA.pensador ? KA.pensador.topo() : ''}
        ${painelPedidos}
        ${chips}
        <div class="stats mb-3">
          <div class="stat"><div class="k">Aulas dadas</div><div class="v">${e.dadas}</div></div>
          <div class="stat"><div class="k">Horas lecionadas</div><div class="v">${u.fmt(e.horas, 0)}h</div></div>
          <div class="stat"><div class="k">Agendadas</div><div class="v">${e.agendadas}</div></div>
          <div class="stat"><div class="k">Presenças médias</div><div class="v">${u.fmt(e.presencasMedias, 1)}</div></div>
          <div class="stat"><div class="k">Próxima aula</div><div class="v txt">${
            e.proxima ? u.dataCurta(e.proxima.data) + ' · ' + u.esc(e.proxima.titulo || e.proxima.tipo) : 'nenhuma'}</div></div>
        </div>

        <div class="grid g-main">
          ${ui.panel({ titulo: 'Registo de aulas', meta: 'clica para editar', corpo: tabela, flush: true })}
          ${ui.panel({
            titulo: 'Assiduidade',
            corpo: assiduidade.map(({ a, s }) => `
              <div class="goal ${s.pct >= 90 ? 'done' : ''}">
                <div class="top"><b>${u.esc(a.perfil.nome)}</b>
                  <span class="n">${s.presencas} de ${s.total}${s.faltas.length
                    ? ` · <span class="loss">${s.faltas.length} falta(s)</span>` : ''}</span></div>
                <span class="bar ${s.pct >= 90 ? 'win' : s.pct < 50 ? 'loss' : ''}">
                  <i style="width:${s.pct.toFixed(1)}%"></i></span>
              </div>`).join('')
              + '<p class="small mt-3">Conta só as aulas do pacote em que cada aluno está matriculado. Abre o dossiê para ver quais perdeu.</p>'
          })}
        </div>`;
    },

    montar(el) {
      el.addEventListener('click', (e) => {
        const ac = e.target.closest('[data-aceitar]');
        if (ac) { e.stopPropagation(); return this.responder(ac.dataset.aceitar, true); }
        const re = e.target.closest('[data-recusar]');
        if (re) { e.stopPropagation(); return this.responder(re.dataset.recusar, false); }

        const f = e.target.closest('[data-f]');
        if (f) { filtro = f.dataset.f; mostrar = PAGINA; KA.app.render(true); return; }

        if (e.target.closest('[data-mostrar-mais]')) { mostrar += PAGINA; KA.app.render(true); return; }
      });

      el.addEventListener('click', (e) => {
        const c = e.target.closest('[data-concluir]');
        if (c) { e.stopPropagation(); this.concluir(c.dataset.concluir); }
      }, true);

      const abrir = (e) => {
        if (e.target.closest('[data-concluir]')) return;
        const tr = e.target.closest('[data-aula]');
        if (tr && (e.type === 'click' || e.key === 'Enter'))
          this.formulario(st.root.aulas.find((x) => x.id === tr.dataset.aula));
      };
      el.addEventListener('click', abrir);
      el.addEventListener('keydown', abrir);
    },

    acao(nome) { if (nome === 'nova') this.formulario(null); },

    /** Responde a um pedido do aluno — aceita (com ajustes) ou recusa. */
    responder(par, aceitar) {
      const [alunoId, pedidoId] = par.split('|');
      const aluno = st.root.alunos.find((x) => x.id === alunoId);
      const pedido = (aluno.pedidos || []).find((x) => x.id === pedidoId);
      if (!pedido) return;

      const temas = (pedido.temas || []).map((t) => {
        const r = KA.programa.tema(t); return r ? r.tema.titulo : null;
      }).filter(Boolean);

      if (!aceitar) {
        ui.modal({
          titulo: 'Recusar pedido',
          sub: `${aluno.perfil.nome} · ${u.dataCurta(pedido.data)}${pedido.hora ? ' às ' + pedido.hora : ''}`,
          corpo: `<div class="fgroup" style="margin-bottom:0"><label for="rcMotivo">Motivo</label>
              <textarea id="rcMotivo" class="inp" placeholder="Propõe outra data, ou explica porquê."></textarea></div>
            <p class="small mt-3">O aluno recebe uma notificação com o motivo.</p>`,
          rodape: `<button class="btn danger" data-sim>Recusar</button>
                   <button class="btn ghost" data-fechar>Voltar</button>`,
          aoMontar: (m) => m.querySelector('[data-sim]').addEventListener('click', () => {
            KA.programa.recusarPedido(alunoId, pedido, u.$('#rcMotivo', m).value.trim());
            ui.fechar(); KA.app.render();
            u.toast('Pedido recusado. O aluno foi notificado.');
          })
        });
        return;
      }

      ui.modal({
        titulo: 'Confirmar aula',
        sub: `${aluno.perfil.nome} pediu ${u.dataLonga(pedido.data)}${pedido.hora ? ' às ' + pedido.hora : ''}`,
        corpo: `
          <div class="fgroup"><span class="flabel">Temas pedidos</span>
            <div class="row">${temas.map((t) => `<span class="tag b">${u.esc(t)}</span>`).join('') || '<span class="small">—</span>'}</div></div>
          ${pedido.motivo ? `<div class="fgroup"><span class="flabel">Porquê</span>
            <p class="small">${u.esc(pedido.motivo)}</p></div>` : ''}
          <span class="flabel">Podes ajustar antes de confirmar</span>
          <div class="three">
            <div class="fgroup"><label for="acData">Dia</label>
              <input type="date" id="acData" class="inp" value="${u.esc(pedido.data)}"></div>
            <div class="fgroup"><label for="acHora">Hora</label>
              <input type="time" id="acHora" class="inp" value="${u.esc(pedido.hora || '')}"></div>
            <div class="fgroup" style="margin-bottom:0"><label for="acDuracao">Duração (min)</label>
              <input type="number" min="15" step="15" id="acDuracao" class="inp num" value="${pedido.duracao || 60}"></div>
          </div>`,
        rodape: `<button class="btn pri" data-sim>${u.icon('check')}Confirmar aula</button>
                 <button class="btn ghost" data-fechar>Voltar</button>`,
        aoMontar: (m) => m.querySelector('[data-sim]').addEventListener('click', () => {
          KA.programa.aceitarPedido(alunoId, pedido, {
            data: u.$('#acData', m).value || pedido.data,
            hora: u.$('#acHora', m).value,
            duracao: +u.$('#acDuracao', m).value || pedido.duracao
          });
          ui.fechar(); KA.app.render();
          u.toast('Aula confirmada e marcada na agenda do aluno.');
        })
      });
    },

    /**
     * Marca uma aula agendada como dada — e faz avançar os temas de quem
     * esteve presente. Confirma antes, porque mexe no percurso dos alunos.
     */
    concluir(id) {
      const a = st.root.aulas.find((x) => x.id === id);
      if (!a) return;
      const nomes = (a.alunos || []).map((aid) => {
        const al = st.root.alunos.find((x) => x.id === aid);
        return al ? al.perfil.nome : null;
      }).filter(Boolean);

      ui.modal({
        titulo: 'Concluir aula',
        sub: `${u.dataCurta(a.data)}${a.hora ? ' · ' + u.esc(a.hora) : ''} · ${u.esc(a.titulo || a.tipo)}`,
        corpo: `<p>${(a.temas || []).length} tema(s) passam a <b>Dado</b> para
            ${nomes.length} aluno(s): ${u.esc(nomes.join(', ')) || '—'}.</p>
          <p class="small mt-3">Quem faltou não avança. Se a lista de presenças
          não estiver certa, cancela e edita a aula primeiro.</p>`,
        rodape: `<button class="btn pri" data-sim>${u.icon('check')}Marcar como dada</button>
                 <button class="btn ghost" data-fechar>Cancelar</button>
                 <button class="btn push" data-editar>Editar presenças</button>`,
        aoMontar: (m) => {
          m.querySelector('[data-sim]').addEventListener('click', () => {
            a.estado = 'Dada';
            KA.programa.guardarAula(a);
            ui.fechar(); KA.app.render();
            u.toast(`Aula concluída. ${nomes.length} aluno(s) avançaram no percurso.`);
          });
          m.querySelector('[data-editar]').addEventListener('click', () => {
            ui.fechar();
            this.formulario(a);
          });
        }
      });
    },

    /* --- Formulário --------------------------------------------------------- */
    formulario(a) {
      const novo = !a;
      a = a || {
        id: u.uid(), data: u.hoje(), hora: '18:00', duracao: 90, tipo: 'Grupo',
        pacoteId: (st.root.pacotes[0] || {}).id || null, titulo: '', temas: [], alunos: [], estado: 'Dada', notas: ''
      };
      const escolhidos = new Set(a.temas || []);
      const presentes = new Set(a.alunos || []);

      const listaTemas = (pacoteId) => {
        const p = KA.programa.pacote(pacoteId);
        if (!p) return '<p class="small">Escolhe um pacote para ver os temas.</p>';
        return (p.fases || []).map((f) => `
          <div class="grupo-temas">
            <div class="eyebrow">${u.esc(f.nome)}</div>
            ${(f.modulos || []).map((mo) => `
              <div class="mt-3">
                <span class="small"><b>M${mo.numero || '?'}</b> ${u.esc(mo.nome)}</span>
                <div class="picks mt-3">
                  ${(mo.temas || []).map((t) => `<button type="button" class="chip ${escolhidos.has(t.id) ? 'on' : ''}"
                    data-t="${t.id}">${u.esc(t.titulo)}</button>`).join('') || '<span class="small">Sem temas.</span>'}
                </div>
              </div>`).join('') || '<span class="small">Fase sem módulos.</span>'}
          </div>`).join('');
      };

      ui.modal({
        titulo: novo ? 'Registar aula' : 'Editar aula',
        sub: 'Marcar como dada faz avançar os temas dos alunos presentes.',
        corpo: `
          <div class="three">
            <div class="fgroup"><label for="auData">Data</label>
              <input type="date" id="auData" class="inp" value="${u.esc(a.data)}"></div>
            <div class="fgroup"><label for="auHora">Hora</label>
              <input type="time" id="auHora" class="inp" value="${u.esc(a.hora || '')}"></div>
            <div class="fgroup"><label for="auDuracao">Duração (min)</label>
              <input type="number" min="0" step="15" id="auDuracao" class="inp num" value="${a.duracao || 90}"></div>
          </div>
          <div class="three">
            <div class="fgroup"><label for="auTitulo">Título</label>
              <input id="auTitulo" class="inp" value="${u.esc(a.titulo || '')}" placeholder="Gestão de risco · aula 2"></div>
            <div class="fgroup"><label for="auTipo">Tipo</label>
              <select id="auTipo" class="inp">${ui.opcoes(KA.programa.TIPOS_AULA, a.tipo)}</select></div>
            <div class="fgroup"><label for="auEstado">Estado</label>
              <select id="auEstado" class="inp">${ui.opcoes(KA.programa.ESTADOS_AULA, a.estado)}</select></div>
          </div>
          <div class="fgroup"><label for="auPacote">Pacote</label>
            <select id="auPacote" class="inp">
              <option value="">Sem pacote</option>
              ${st.root.pacotes.map((p) => `<option value="${p.id}"${p.id === a.pacoteId ? ' selected' : ''}>${u.esc(p.nome)}</option>`).join('')}
            </select></div>

          <div class="fgroup"><span class="flabel">Temas dados nesta aula</span>
            <div id="auTemas">${listaTemas(a.pacoteId)}</div></div>

          <div class="fgroup"><span class="flabel">Presenças</span>
            <div class="picks" id="auAlunos">
              ${st.estudantes().map((al) => `<button type="button" class="chip ${presentes.has(al.id) ? 'on' : ''}"
                data-a="${al.id}">${u.esc(al.perfil.nome)}</button>`).join('')}
            </div>
            <p class="small mt-3">Só os presentes recebem os temas no percurso.</p>
            <div id="auAviso"></div></div>

          <div class="fgroup" style="margin-bottom:0"><label for="auNotas">Notas da aula</label>
            <textarea id="auNotas" class="inp" placeholder="O que correu bem, o que ficou por consolidar, trabalho de casa.">${u.esc(a.notas || '')}</textarea></div>`,
        rodape: `<button class="btn pri" data-guardar>${novo ? 'Registar aula' : 'Guardar'}</button>
                 <button class="btn ghost" data-fechar>Cancelar</button>
                 ${novo ? '' : `<button class="btn danger push" data-apagar>${u.icon('trash')}Apagar</button>`}
                 <span class="err" id="auErro"></span>`,
        aoMontar: (m) => {
          const temasEl = u.$('#auTemas', m);

          u.$('#auPacote', m).addEventListener('change', (e) => {
            escolhidos.clear();
            temasEl.innerHTML = listaTemas(e.target.value);
          });
          temasEl.addEventListener('click', (e) => {
            const b = e.target.closest('[data-t]');
            if (!b) return;
            const id = b.dataset.t;
            if (escolhidos.has(id)) escolhidos.delete(id); else escolhidos.add(id);
            b.classList.toggle('on');
          });
          /* Avisa quando algum presente já gastou as aulas do pacote dele. */
          const rever = () => {
            const cheios = [...presentes].map((id) => st.root.alunos.find((x) => x.id === id))
              .filter(Boolean)
              .map((al) => ({ al, b: KA.programa.balancoAulas(al) }))
              .filter(({ b }) => b.teto !== null && b.porDar === 0);
            u.$('#auAviso', m).innerHTML = cheios.length
              ? `<div class="nota-amostra mt-3">${cheios.map(({ al, b }) =>
                  `${u.esc(al.perfil.nome)} já usou as ${b.teto} aulas do pacote.`).join(' ')}
                 Podes dar a aula na mesma, mas convém renovar a matrícula.</div>`
              : '';
          };

          u.$('#auAlunos', m).addEventListener('click', (e) => {
            const b = e.target.closest('[data-a]');
            if (!b) return;
            const id = b.dataset.a;
            if (presentes.has(id)) presentes.delete(id); else presentes.add(id);
            b.classList.toggle('on');
            rever();
          });
          rever();

          m.querySelector('[data-guardar]').addEventListener('click', () => {
            const v = (id) => u.$('#' + id, m).value.trim();
            if (!escolhidos.size && v('auEstado') === 'Dada') {
              u.$('#auErro', m).textContent = 'Escolhe pelo menos um tema dado.'; return;
            }
            // Lê tudo antes de fechar: depois de ui.fechar() o formulário já não existe.
            const estado = v('auEstado');
            KA.programa.guardarAula(Object.assign(a, {
              data: v('auData') || u.hoje(), hora: v('auHora'), duracao: +v('auDuracao') || 0,
              titulo: v('auTitulo'), tipo: v('auTipo'), estado,
              pacoteId: v('auPacote') || null,
              temas: [...escolhidos], alunos: [...presentes], notas: v('auNotas')
            }));
            ui.fechar(); KA.app.render();
            u.toast(estado === 'Dada'
              ? `Aula registada. ${presentes.size} aluno(s) avançaram no percurso.`
              : 'Aula guardada.');
          });

          const ap = m.querySelector('[data-apagar]');
          if (ap) ap.addEventListener('click', () => {
            ui.fechar();
            ui.confirmar('Apagar aula', u.dataCurta(a.data) + ' · ' + (a.titulo || a.tipo), () => {
              KA.programa.apagarAula(a.id);
              KA.app.render();
              u.toast('Aula apagada. O progresso já registado mantém-se.');
            });
          });
        }
      });
    }
  };
})(window.KA = window.KA || {});
