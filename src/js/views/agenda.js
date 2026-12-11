/* ==========================================================================
   VISTA — AGENDA (aluno)
   As aulas marcadas pelo mentor: o que vem aí, e o que já foi dado.
   O aluno pode propor uma aula — dia, hora e temas. Quem confirma é o mentor:
   o pedido fica à espera até ele responder.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, ui = KA.ui, st = KA.state;

  const DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];

  function quando(a) {
    const d = u.diffDias(u.hoje(), a.data);
    if (d === 0) return 'hoje';
    if (d === 1) return 'amanhã';
    if (d > 1 && d <= 7) return 'esta ' + DIAS[new Date(a.data).getDay()];
    if (d > 7) return 'daqui a ' + d + ' dias';
    return u.dataCurta(a.data);
  }

  function temasDe(a) {
    return (a.temas || []).map((id) => {
      const r = KA.programa.tema(id);
      return r ? r.tema.titulo : null;
    }).filter(Boolean);
  }

  function cartao(a, futura) {
    const temas = temasDe(a);
    const r0 = (a.temas || []).map((id) => KA.programa.tema(id)).find(Boolean);
    const d = new Date(a.data);

    return `<article class="aula ${futura ? 'futura' : ''}" data-aula="${a.id}">
      <div class="a-data">
        <span class="dia num">${d.getDate()}</span>
        <span class="mes">${u.dataCurta(a.data).split(' ')[1]}</span>
        ${a.hora ? `<span class="hora num">${u.esc(a.hora)}</span>` : ''}
      </div>
      <div class="a-txt">
        <div class="row">
          <b>${u.esc(a.titulo || a.tipo)}</b>
          <span class="tag ${futura ? 'b' : 'g'}">${futura ? quando(a) : 'dada'}</span>
        </div>
        <p class="small mt-3">${r0 ? u.esc(r0.fase.nome) + ' · ' : ''}${u.esc(a.tipo)} · ${a.duracao || 0} min</p>
        ${temas.length ? `<div class="mchips">${temas.map((x) => `<span class="tag">${u.esc(x)}</span>`).join('')}</div>` : ''}
        ${a.notas && !futura ? `<p class="small mt-3">${u.esc(a.notas)}</p>` : ''}
      </div>
    </article>`;
  }

  KA.views.agenda = {
    titulo: 'Agenda',
    sub: () => {
      const p = KA.programa.proximasAulas(st.db.id);
      return p.length ? `Próxima aula ${quando(p[0])}${p[0].hora ? ' às ' + p[0].hora : ''}` : 'Sem aulas marcadas';
    },

    acoes: () => `<button class="btn pri" data-acao="pedir">${u.icon('plus')}Pedir aula</button>`,

    render() {
      const aluno = st.db;
      const pedidos = (st.db.pedidos || []).map((p) => ({ p, estado: KA.programa.estadoPedido(p) }));
      const proximas = KA.programa.proximasAulas(aluno.id);
      const dadas = KA.programa.aulasDe(aluno.id).filter((a) => a.estado === 'Dada');
      const ass = KA.programa.assiduidade(aluno);
      const horas = u.soma(dadas, (a) => (a.duracao || 0) / 60);
      const bal = KA.programa.balancoAulas(aluno);

      if (!proximas.length && !dadas.length) {
        return ui.vazio({
          titulo: 'Ainda não tens aulas na agenda',
          texto: 'O teu mentor marca as aulas e elas aparecem aqui com o dia e a hora. Também podes propor uma: escolhes o dia, a hora e os temas, e ele confirma.',
          acao: `<button class="btn pri" data-acao="pedir">${u.icon('plus')}Pedir uma aula</button>`
        });
      }

      return `
        <div class="stats mb-3">
          <div class="stat"><div class="k">Marcadas</div><div class="v">${proximas.length}</div></div>
          <div class="stat"><div class="k">Aulas assistidas</div><div class="v">${dadas.length}</div></div>
          <div class="stat"><div class="k">Horas de aula</div><div class="v">${u.fmt(horas, 0)}h</div></div>
          <div class="stat"><div class="k">Faltaste a</div><div class="v ${ass.faltas.length ? 'loss' : ''}">${ass.faltas.length}</div></div>
          <div class="stat"><div class="k">Assiduidade</div><div class="v">${u.fmt(ass.pct, 0)}%</div></div>
          <div class="stat"><div class="k">Restam no pacote</div><div class="v">${bal.porDar === null ? '—' : bal.porDar}</div></div>
          <div class="stat"><div class="k">Próxima</div><div class="v txt">${
            proximas.length ? u.dataCurta(proximas[0].data) + (proximas[0].hora ? ' · ' + u.esc(proximas[0].hora) : '') : 'nenhuma'}</div></div>
        </div>

        <div class="grid g-main">
          <div>
            <div class="eyebrow mb-3">O que vem aí</div>
            <div class="aulas">${proximas.map((a) => cartao(a, true)).join('')
              || '<p class="small">Não tens aulas marcadas. O teu mentor marca-as no painel dele.</p>'}</div>

            <div class="eyebrow mb-3 mt-4">Aulas já dadas</div>
            <div class="aulas">${dadas.slice(0, 12).map((a) => cartao(a, false)).join('')
              || '<p class="small">Ainda não assististe a nenhuma aula registada.</p>'}</div>
          </div>

          <div>
            ${ui.panel({
              titulo: 'Assiduidade',
              meta: `${ass.presencas} de ${ass.total}`,
              corpo: `<span class="bar ${ass.pct >= 90 ? 'win' : ''}"><i style="width:${ass.pct.toFixed(1)}%"></i></span>
                <p class="small mt-3">Conta as aulas do teu pacote. Faltar a uma aula não te tira o tema do
                percurso, mas ele fica por dar até a recuperares com o mentor.</p>`
            })}
            ${bal.teto !== null && bal.porDar <= 3 ? `<div class="nota-amostra mb-3">
              ${bal.porDar === 0
                ? `Já usaste as ${bal.teto} aulas do teu pacote. Fala com o teu mentor para renovares.`
                : `Restam-te ${bal.porDar} aula(s) das ${bal.teto} do teu pacote.`}
            </div>` : ''}

            ${ass.faltas.length ? `<div class="mt-4">${ui.panel({
              titulo: 'Aulas a que faltaste',
              meta: `${ass.faltas.length}`,
              corpo: `<ol class="timeline">${ass.faltas.slice(0, 6).map((x) => `<li>
                  <span class="td num">${u.dataCurta(x.data)}${x.hora ? ' · ' + u.esc(x.hora) : ''}</span>
                  <span class="loss">${u.esc(x.titulo || x.tipo)}</span>
                  ${temasDe(x).length ? `<span class="small" style="display:block">${u.esc(temasDe(x).join(' · '))}</span>` : ''}
                </li>`).join('')}</ol>
                <p class="small mt-3">Os temas destas aulas continuam por dar no teu percurso.
                Podes pedir uma aula de recuperação com esses temas.</p>
                <button class="btn mt-3" data-acao="pedir">${u.icon('plus')}Pedir recuperação</button>`
            })}</div>` : ''}

            <div class="mt-4">${ui.panel({
              titulo: 'Aulas que pediste',
              meta: `${pedidos.filter((x) => x.estado === 'À espera').length} à espera`,
              corpo: pedidos.length ? `<div class="pedidos">
                ${pedidos.slice(0, 8).map(({ p, estado }) => `<div class="pedido ${estado === 'Aceite' ? 'aceite' : estado === 'Recusado' ? 'recusado' : ''}">
                  <div class="row">
                    <b>${u.dataCurta(p.data)}${p.hora ? ' · ' + u.esc(p.hora) : ''}</b>
                    <span class="tag ${estado === 'Aceite' ? 'g' : estado === 'Recusado' ? 'r' : 'w'} push">${estado}</span>
                  </div>
                  <span class="small">${u.esc(p.tipo)} · ${u.esc(temasDe(p).join(', ') || 'sem tema definido')}</span>
                  ${estado === 'À espera' ? `<button class="btn sm ghost mt-3" data-cancelar="${p.id}">Cancelar pedido</button>` : ''}
                </div>`).join('')}</div>`
                : `<p class="small">Ainda não pediste nenhuma aula. Usa o botão no topo para propor
                   um dia, uma hora e os temas que queres trabalhar.</p>`
            })}</div>

            <div class="mt-4">${ui.panel({
              titulo: 'Como funciona',
              corpo: `<p class="small">O mentor marca a aula com o dia, a hora e os temas a dar. Quando a
                aula é marcada como dada, esses temas passam a <b>Dado</b> no Percurso de todos os
                que estiveram presentes.</p>
                <p class="small mt-3">Se vires uma aula errada aqui, fala com o mentor: só ele altera a agenda.</p>`
            })}</div>
          </div>
        </div>`;
    },

    montar(el) {
      el.addEventListener('click', (e) => {
        const c = e.target.closest('[data-cancelar]');
        if (c) {
          KA.programa.cancelarPedido(st.db, c.dataset.cancelar);
          KA.app.render(true);
          u.toast('Pedido cancelado.');
          return;
        }
        const a = e.target.closest('[data-aula]');
        if (a) this.ficha(a.dataset.aula);
      });
    },

    acao(nome) { if (nome === 'pedir') this.pedir(); },

    /** Formulário de pedido: dia, hora e temas que o aluno quer trabalhar. */
    pedir() {
      const aluno = st.db;
      const pr = KA.programa.progresso(aluno);
      const escolhidos = new Set();

      if (!pr.pacote) {
        u.toast('Ainda não tens pacote atribuído. Fala com o teu mentor.');
        return;
      }

      const listaTemas = (pr.pacote.fases || []).map((f) => `
        <div class="grupo-temas">
          <div class="eyebrow">${u.esc(f.nome)}</div>
          <div class="picks mt-3">
            ${(f.modulos || []).flatMap((mo) => (mo.temas || []).map((t) => {
              const e = KA.programa.estadoTema(aluno, t.id);
              return `<button type="button" class="chip" data-t="${t.id}"
                title="${u.esc(e)}">${u.esc(t.titulo)}</button>`;
            })).join('')}
          </div>
        </div>`).join('');

      const amanha = u.iso(new Date(Date.now() + 864e5));

      ui.modal({
        titulo: 'Pedir uma aula',
        sub: 'Propões o dia, a hora e os temas. O teu mentor confirma.',
        corpo: `
          <div class="three">
            <div class="fgroup"><label for="pdData">Dia</label>
              <input type="date" id="pdData" class="inp" value="${amanha}" min="${u.hoje()}"></div>
            <div class="fgroup"><label for="pdHora">Hora</label>
              <input type="time" id="pdHora" class="inp" value="18:00"></div>
            <div class="fgroup"><label for="pdDuracao">Duração (min)</label>
              <input type="number" min="15" step="15" id="pdDuracao" class="inp num" value="60"></div>
          </div>
          <div class="fgroup"><label for="pdTipo">Tipo de aula</label>
            <select id="pdTipo" class="inp">${ui.opcoes(KA.programa.TIPOS_AULA, 'Individual')}</select></div>

          <div class="fgroup"><span class="flabel">Temas que queres trabalhar</span>
            <div id="pdTemas" style="max-height:260px;overflow-y:auto">${listaTemas}</div></div>

          <div class="fgroup" style="margin-bottom:0"><label for="pdMotivo">Porquê</label>
            <textarea id="pdMotivo" class="inp" placeholder="O que te está a travar, ou o que queres rever."></textarea></div>`,
        rodape: `<button class="btn pri" data-guardar>Enviar pedido</button>
                 <button class="btn ghost" data-fechar>Cancelar</button>
                 <span class="err push" id="pdErro"></span>`,
        aoMontar: (m) => {
          u.$('#pdTemas', m).addEventListener('click', (e) => {
            const b = e.target.closest('[data-t]');
            if (!b) return;
            const id = b.dataset.t;
            if (escolhidos.has(id)) escolhidos.delete(id); else escolhidos.add(id);
            b.classList.toggle('on');
          });

          m.querySelector('[data-guardar]').addEventListener('click', () => {
            const v = (id) => u.$('#' + id, m).value.trim();
            if (!v('pdData')) { u.$('#pdErro', m).textContent = 'Escolhe o dia.'; return; }
            if (!escolhidos.size) { u.$('#pdErro', m).textContent = 'Escolhe pelo menos um tema.'; return; }

            KA.programa.pedirAula(aluno, {
              data: v('pdData'), hora: v('pdHora'), duracao: +v('pdDuracao') || 60,
              tipo: v('pdTipo'), temas: [...escolhidos], motivo: v('pdMotivo')
            });
            ui.fechar();
            KA.app.render();
            u.toast(KA.nuvem.ativa()
              ? 'Pedido enviado. Sincroniza para o teu mentor o receber.'
              : 'Pedido registado. Envia a tua cópia ao mentor para ele o ver.');
          });
        }
      });
    },

    ficha(id) {
      const a = st.root.aulas.find((x) => x.id === id);
      if (!a) return;
      const temas = (a.temas || []).map((tid) => KA.programa.tema(tid)).filter(Boolean);

      ui.modal({
        titulo: a.titulo || a.tipo,
        sub: `${u.dataLonga(a.data)}${a.hora ? ' às ' + u.esc(a.hora) : ''} · ${u.esc(a.tipo)} · ${a.duracao || 0} min`,
        corpo: `
          <div class="fgroup">
            <span class="flabel">Temas desta aula</span>
            ${temas.length ? temas.map((r) => `<div class="tema" style="cursor:default;margin-bottom:8px">
              <div class="row"><b>${u.esc(r.tema.titulo)}</b>
                <span class="tag push">M${r.modulo.numero || '?'}</span></div>
              <p class="small mt-3">${u.esc(r.fase.nome)} · ${u.esc(r.modulo.nome)}</p>
            </div>`).join('') : '<p class="small">Sem temas associados.</p>'}
          </div>
          ${a.notas ? `<div class="fgroup" style="margin-bottom:0"><span class="flabel">Notas da aula</span>
            <p>${u.esc(a.notas)}</p></div>` : ''}`,
        rodape: `<button class="btn ghost" data-fechar>Fechar</button>`
      });
    }
  };
})(window.KA = window.KA || {});
