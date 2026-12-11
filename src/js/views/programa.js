/* ==========================================================================
   VISTA — PROGRAMA (mentor)
   O currículo da academia: pacotes, fases e temas. Mostra também quantos
   alunos já receberam cada tema, para o mentor ver o que falta dar.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, ui = KA.ui, st = KA.state, pg = () => KA.programa;

  let pacoteAberto = null;

  /* --- Cartão de pacote ---------------------------------------------------- */
  function cartaoPacote(p) {
    const cfg = KA.programa.config(p);
    const temas = KA.programa.temasDe(p.id).length;
    const inscritos = st.root.alunos.filter((a) => (a.matricula || {}).pacoteId === p.id);
    const medio = inscritos.length
      ? u.media(inscritos, (a) => KA.programa.progresso(a).pct) : 0;

    return `<article class="modelo" data-pacote="${p.id}">
      <div class="mh">
        <div>
          <h4>${u.esc(p.nome)}</h4>
          <!-- Duas linhas, sem repetir nada: o que o pacote ensina e o que
               o aluno recebe. A configuração de acesso é uma só (acesso.js);
               antes saía duas vezes, e "40 aulas" aparecia em ambas. -->
          <div class="row mt-3">
            <span class="tag b">${u.plural((p.fases || []).length, 'fase')}</span>
            <span class="tag">${u.plural(u.soma(p.fases || [], (f) => (f.modulos || []).length), 'módulo')}</span>
            <span class="tag">${u.plural(temas, 'tema')}</span>
            ${p.duracao ? `<span class="tag">${u.esc(p.duracao)}</span>` : ''}
          </div>
          <div class="row mt-3">
            <span class="tag ${cfg.dias ? 'b' : ''}">${cfg.dias ? cfg.dias + ' dias de acesso' : 'Acesso sem prazo'}</span>
            <span class="tag">${cfg.aulas ? u.plural(cfg.aulas, 'aula') : 'Aulas ilimitadas'}</span>
            ${cfg.sessoes && cfg.recursos.sessoes !== false
              ? `<span class="tag">${u.plural(cfg.sessoes, 'sessão individual', 'sessões individuais')}</span>` : ''}
            ${KA.programa.RECURSOS.filter((r) => cfg.recursos[r.chave] === false)
              .map((r) => `<span class="tag r">sem ${u.esc(r.nome.toLowerCase())}</span>`).join('')}
            ${(() => { const n = KA.acesso.config(p).fasesBloqueadas.length;
               return n ? `<span class="tag w">${u.plural(n, 'fase bloqueada', 'fases bloqueadas')}</span>` : ''; })()}
          </div>
        </div>
        <div class="mstats push">
          <div><span class="k">Inscritos</span><span class="v num">${inscritos.length}</span></div>
          <div><span class="k">Progresso médio</span><span class="v num">${u.fmt(medio, 0)}%</span></div>
        </div>
      </div>
      ${p.descricao ? `<p class="tese">${u.esc(p.descricao)}</p>` : ''}

      <div class="eyebrow mt-4">Roadmap</div>
      <div class="roadmap">
        ${(p.fases || []).map((f, i) => {
          const nT = KA.programa.temasDaFase ? KA.programa.temasDaFase(f).length
                   : (f.modulos || []).reduce((n, mo) => n + (mo.temas || []).length, 0);
          const feito = inscritos.length
            ? u.media(inscritos, (a) => {
                const pr = KA.programa.progresso(a).fases.find((x) => x.fase.id === f.id);
                return pr ? pr.pct : 0;
              }) : 0;
          return `<div class="rm-f" title="${u.esc(f.objetivo || f.nome)}">
            <span class="rm-n">${String(i + 1).padStart(2, '0')}</span>
            <span class="rm-t">${u.esc(f.nome)}</span>
            <span class="rm-m">${(f.modulos || []).length} mód · ${nT} temas</span>
            <span class="bar"><i style="width:${feito.toFixed(1)}%"></i></span>
          </div>`;
        }).join('')}
      </div>
      <p class="small mt-3">Clica no pacote para abrir os módulos e os temas de cada fase.</p>
    </article>`;
  }

  /* --- Detalhe de um pacote ------------------------------------------------
     Só a primeira fase abre por omissão — a mesma regra de views/percurso.js
     ("um programa de 90 temas despejado de uma vez não se lê, assusta").
     Além de legibilidade, isto evita montar centenas de cartões de tema (cada
     um com uma consulta de cobertura) de um só golpe quando o currículo é
     grande — era isso que travava o separador ao abrir um pacote extenso. */
  const abertasProg = new Set();

  function detalhe(p) {
    const inscritos = st.root.alunos.filter((a) => (a.matricula || {}).pacoteId === p.id);

    const fases = (p.fases || []).map((f, i) => {
      const aberta = abertasProg.has(f.id) || (i === 0 && !abertasProg.size) || abertasProg.has('todas');
      const nMod = (f.modulos || []).length;
      const nTem = KA.programa.temasDaFase(f).length;

      return `
      <section class="fase ${aberta ? 'aberta' : ''}">
        <div class="fase-h">
          <span class="fase-n">Fase ${String(i + 1).padStart(2, '0')}</span>
          <div>
            <h4>${u.esc(f.nome)}</h4>
            ${f.objetivo ? `<p class="small">${u.esc(f.objetivo)}</p>` : ''}
            <p class="small">${nMod} módulo${nMod === 1 ? '' : 's'} · ${nTem} temas</p>
          </div>
          <div class="row push">
            <button class="btn sm" data-modulo-novo="${f.id}">${u.icon('plus')}Módulo</button>
            <button class="btn sm ghost" data-fase-editar="${f.id}">${u.icon('edit')}</button>
            <button class="btn sm ghost" data-fase-toggle="${f.id}" aria-expanded="${aberta}">${aberta ? '−' : '+'}</button>
          </div>
        </div>

        ${aberta ? (f.modulos || []).map((mo) => `
          <div class="modulo">
            <div class="mod-h">
              <span class="mod-n">M${mo.numero || '?'}</span>
              <b>${u.esc(mo.nome)}</b>
              <span class="small">${(mo.temas || []).length} temas</span>
              <div class="row push">
                <button class="btn sm ghost" data-tema-novo="${mo.id}">${u.icon('plus')}</button>
                <button class="btn sm ghost" data-modulo-editar="${mo.id}">${u.icon('edit')}</button>
              </div>
            </div>
            <div class="temas">
              ${(mo.temas || []).map((t) => {
                const c = KA.programa.coberturaTema(t.id);
                return `<div class="tema" data-tema="${t.id}" data-modulo="${mo.id}">
                  <div class="row">
                    <b>${u.esc(t.titulo)}</b>
                    ${t.duracao ? `<span class="tag push">${t.duracao} min</span>` : '<span class="push"></span>'}
                  </div>
                  ${t.descricao ? `<p class="small mt-3">${u.esc(t.descricao)}</p>` : ''}
                  <div class="cobertura">
                    <span class="bar"><i style="width:${c.pct.toFixed(1)}%"></i></span>
                    <span class="small">${c.com} de ${u.plural(c.total, 'aluno')} já ${c.total === 1 ? 'recebeu' : 'receberam'}</span>
                  </div>
                </div>`;
              }).join('') || '<p class="small">Módulo sem temas.</p>'}
            </div>
          </div>`).join('') || '<p class="small mt-4">Fase sem módulos. Acrescenta o primeiro.</p>' : ''}
      </section>`;
    }).join('');

    return `
      <button class="btn ghost mb-3" data-voltar>← Voltar aos pacotes</button>

      <section class="hero">
        <div class="hero-bg"></div>
        <div class="hero-in">
          <div class="hero-txt">
            <div class="eyebrow">Pacote${p.duracao ? ' · ' + u.esc(p.duracao) : ''}</div>
            <h3>${u.esc(p.nome)}</h3>
            <p class="small">${u.esc(p.descricao || '')}</p>
            ${p.progressao ? `<p class="small mt-3 accent">${u.esc(p.progressao)}</p>` : ''}
          </div>
          <div class="hero-num">
            <div><span class="k">Fases</span><span class="v num">${(p.fases || []).length}</span></div>
            <div><span class="k">Módulos</span><span class="v num">${u.soma(p.fases || [], (f) => (f.modulos || []).length)}</span></div>
            <div><span class="k">Temas</span><span class="v num">${KA.programa.temasDe(p.id).length}</span></div>
            <div><span class="k">Inscritos</span><span class="v num">${inscritos.length}</span></div>
            <div><span class="k">Horas</span><span class="v num">${u.fmt(u.soma(KA.programa.temasDe(p.id), (x) => (x.tema.duracao || 0) / 60), 0)}</span></div>
          </div>
        </div>
      </section>

      <div class="row mt-4">
        <button class="btn" data-fase-nova>${u.icon('plus')}Nova fase</button>
        <button class="btn ghost" data-pacote-editar>${u.icon('edit')}Editar pacote</button>
        <button class="btn danger push" data-pacote-apagar>${u.icon('trash')}Apagar pacote</button>
      </div>

      <div class="fases mt-4">${fases || '<p class="small">Este pacote ainda não tem fases.</p>'}</div>

      ${inscritos.length ? ui.panel({
        titulo: 'Quem está neste pacote',
        flush: true,
        corpo: `<div class="tablewrap"><table>
          <thead><tr><th>Aluno</th><th>Fase atual</th><th>Temas dados</th><th>Progresso</th><th>Pagamento</th></tr></thead>
          <tbody>${inscritos.map((a) => {
            const pr = KA.programa.progresso(a);
            const fa = KA.programa.faseAtual(a);
            return `<tr>
              <td><b>${u.esc(a.perfil.nome)}</b></td>
              <td>${fa ? u.esc(fa.fase.nome) : '—'}</td>
              <td class="num">${pr.dados} / ${pr.total}</td>
              <td style="min-width:160px"><span class="bar"><i style="width:${pr.pct.toFixed(1)}%"></i></span>
                <span class="small num">${u.fmt(pr.pct, 0)}%</span></td>
              <td>${ui.tagPagamento(a.matricula.pagamento)}</td>
            </tr>`;
          }).join('')}</tbody></table></div>`
      }) : ''}`;
  }

  /* ======================= VISTA ======================= */
  KA.views.programa = {
    titulo: 'Programa',
    sub: () => pacoteAberto ? 'Fases e temas do pacote' : `${st.root.pacotes.length} pacotes no catálogo`,
    acoes: () => pacoteAberto ? '' :
      `<button class="btn" data-acao="oficial">${u.icon('download')}Instalar programa oficial</button>
       <button class="btn pri" data-acao="novo">${u.icon('plus')}Novo pacote</button>`,

    render() {
      if (pacoteAberto) {
        const p = KA.programa.pacote(pacoteAberto);
        if (p) return detalhe(p);
        pacoteAberto = null;
      }
      const ps = st.root.pacotes;
      if (!ps.length) {
        return ui.vazio({
          titulo: 'Sem pacotes no catálogo',
          texto: 'Instala o programa oficial da Kunanga (Turma Principal, DRTK Mentoria e DRTK VIP Course), com todas as fases, módulos e temas já organizados. Ou cria um pacote de raiz.',
          acao: `<button class="btn pri" data-acao="oficial">${u.icon('download')}Instalar programa oficial</button>
                 <button class="btn" data-acao="novo">${u.icon('plus')}Criar pacote de raiz</button>`
        });
      }
      return `<div class="modelos">${ps.map(cartaoPacote).join('')}</div>
        <p class="small mt-4">O mesmo tema pode aparecer em vários pacotes, mas o progresso do aluno conta-o uma só vez.</p>`;
    },

    montar(el) {
      el.addEventListener('click', (e) => {
        if (e.target.closest('[data-voltar]')) { pacoteAberto = null; KA.app.render(); return; }
        const p = e.target.closest('[data-pacote]');
        if (p) { pacoteAberto = p.dataset.pacote; KA.app.render(); return; }
        if (e.target.closest('[data-pacote-editar]')) return this.formPacote(KA.programa.pacote(pacoteAberto));
        if (e.target.closest('[data-pacote-apagar]')) return this.apagarPacote();
        if (e.target.closest('[data-fase-nova]')) return this.formFase(null);
        const fe = e.target.closest('[data-fase-editar]');
        if (fe) return this.formFase(fe.dataset.faseEditar);
        const ft = e.target.closest('[data-fase-toggle]');
        if (ft) {
          const id = ft.dataset.faseToggle;
          if (abertasProg.has(id)) abertasProg.delete(id); else abertasProg.add(id);
          KA.app.render();
          return;
        }
        const mn = e.target.closest('[data-modulo-novo]');
        if (mn) return this.formModulo(mn.dataset.moduloNovo, null);
        const me = e.target.closest('[data-modulo-editar]');
        if (me) return this.formModulo(null, me.dataset.moduloEditar);
        const tn = e.target.closest('[data-tema-novo]');
        if (tn) return this.formTema(tn.dataset.temaNovo, null);
        const t = e.target.closest('[data-tema]');
        if (t) return this.formTema(t.dataset.modulo, t.dataset.tema);
      });
    },

    acao(nome) {
      if (nome === 'novo') return this.formPacote(null);
      if (nome === 'oficial') return this.instalarOficial();
    },

    /** Repõe os pacotes oficiais em falta, sem tocar nos que já existem. */
    instalarOficial() {
      const jaTem = st.root.pacotes.map((p) => p.nome);
      const emFalta = (KA.curriculos ? KA.curriculos() : []).filter((p) => !jaTem.includes(p.nome));

      if (!emFalta.length) {
        ui.modal({
          titulo: 'Programa oficial já instalado',
          corpo: `<p class="small">Os pacotes oficiais já estão todos no catálogo:
            ${u.esc(jaTem.join(', '))}. Se editaste algum e queres a versão original de volta,
            apaga-o primeiro e volta a instalar.</p>`,
          rodape: '<button class="btn ghost" data-fechar>Fechar</button>'
        });
        return;
      }

      ui.modal({
        titulo: 'Instalar programa oficial',
        sub: 'Acrescenta ao catálogo o que ainda falta.',
        corpo: `<div class="picks mb-3">${emFalta.map((p) =>
            `<span class="chip on">${u.esc(p.nome)}</span>`).join('')}</div>
          <p class="small">Vão ser criados ${emFalta.length} pacote(s) com todas as fases,
          módulos e temas já organizados. Os pacotes que já tens ficam intactos.</p>
          <p class="small mt-3">O DRTK VIP Course reutiliza as fases dos outros dois: um tema
          aprendido conta uma só vez, mesmo que o aluno mude de pacote.</p>`,
        rodape: `<button class="btn pri" data-guardar>Instalar</button>
                 <button class="btn ghost" data-fechar>Cancelar</button>`,
        aoMontar: (m) => m.querySelector('[data-guardar]').addEventListener('click', () => {
          const nomes = st.instalarProgramaOficial();
          ui.fechar();
          KA.app.render();
          u.toast(`Instalado: ${nomes.join(', ')}.`);
        })
      });
    },

    /* --- Pacote ------------------------------------------------------------ */
    formPacote(p) {
      const novo = !p;
      p = p || { id: u.uid(), nome: '', descricao: '', duracao: '', preco: '', fases: [], config: KA.programa.CONFIG_BASE() };
      const cfg = KA.programa.config(p);
      ui.modal({
        titulo: novo ? 'Novo pacote' : 'Editar pacote',
        corpo: `
          <div class="two">
            <div class="fgroup"><label for="pkNome">Nome</label>
              <input id="pkNome" class="inp" value="${u.esc(p.nome)}" placeholder="Programa Completo"></div>
            <div class="fgroup"><label for="pkDuracao">Duração</label>
              <input id="pkDuracao" class="inp" value="${u.esc(p.duracao || '')}" placeholder="6 meses"></div>
          </div>
          <div class="three">
            <div class="fgroup"><label for="pkPreco">Preço <span class="small">(opcional)</span></label>
              <input id="pkPreco" class="inp" value="${u.esc(p.preco || '')}" placeholder="referência do mentor"></div>
            <div class="fgroup"><label for="pkDias">Dias de acesso</label>
              <input type="number" min="0" id="pkDias" class="inp num" value="${cfg.dias}" placeholder="0 = sem prazo"></div>
            <div class="fgroup"><label for="pkAulas">Aulas incluídas</label>
              <input type="number" min="0" id="pkAulas" class="inp num" value="${cfg.aulas}" placeholder="0 = ilimitadas"></div>
          </div>
          <div class="two">
            <div class="fgroup"><label for="pkSessoes">Sessões individuais incluídas</label>
              <input type="number" min="0" id="pkSessoes" class="inp num" value="${cfg.sessoes}"></div>
            <div class="fgroup"><label for="pkMensal">Mensalidade (kz) <span class="small">(sugerida ao ligar a cobrança)</span></label>
              <input type="number" min="0" step="100" id="pkMensal" class="inp num" value="${cfg.mensalidade || ''}"></div>
          </div>

          <div class="fgroup">
            <span class="flabel">O que este pacote dá acesso</span>
            <div class="checks" id="pkRecursos">
              ${KA.programa.RECURSOS.map((r) => `<label class="check">
                <input type="checkbox" data-r="${r.chave}" ${cfg.recursos[r.chave] !== false ? 'checked' : ''}>
                <span>${u.esc(r.nome)}${r.vista ? '' : ' <span class="small">(informativo)</span>'}</span></label>`).join('')}
            </div>
            <p class="small mt-3">As secções desligadas desaparecem do menu do aluno.
            Os itens marcados como informativos servem para descrever o pacote. O conteúdo
            em si (vídeos, comunidade, lives) está fora deste terminal.</p>
          </div>
          <div class="fgroup"><label for="pkDesc">Descrição</label>
            <textarea id="pkDesc" class="inp" placeholder="O que o aluno leva deste pacote.">${u.esc(p.descricao || '')}</textarea></div>

          <span class="flabel">Limites do plano</span>
          <div class="two">
            <div class="fgroup"><label for="pkAulas">Aulas incluídas</label>
              <input type="number" min="0" id="pkAulas" class="inp num" value="${cfg.aulas === null ? '' : cfg.aulas}"
                placeholder="deixa vazio para sem limite"></div>
            <div class="fgroup"><label for="pkDias">Dias de acesso</label>
              <input type="number" min="0" id="pkDias" class="inp num" value="${cfg.dias === null ? '' : cfg.dias}"
                placeholder="deixa vazio para sem prazo"></div>
          </div>

          <div class="fgroup"><span class="flabel">Funcionalidades libertadas</span>
            <div class="checks" id="pkRecursos">
              ${KA.acesso.RECURSOS.map(([k, nome]) => `<label class="check">
                <input type="checkbox" data-r="${k}" ${cfg.recursos[k] === false ? '' : 'checked'}>
                <span>${u.esc(nome)}</span></label>`).join('')}
            </div>
            <p class="small mt-3">O que ficar desligado desaparece do menu do aluno.
            Esconder do menu organiza o produto, mas não protege os dados, que continuam
            no navegador dele.</p></div>

          <div class="fgroup" style="margin-bottom:0"><span class="flabel">Fases bloqueadas</span>
            <div class="picks" id="pkFases">
              ${(p.fases || []).map((f) => `<button type="button" class="chip ${cfg.fasesBloqueadas.includes(f.id) ? 'on' : ''}"
                data-f="${f.id}">${u.esc(f.nome)}</button>`).join('') || '<span class="small">Pacote ainda sem fases.</span>'}
            </div>
            <p class="small mt-3">As fases marcadas ficam fechadas para quem tiver este pacote.</p></div>`,
        rodape: `<button class="btn pri" data-guardar>${novo ? 'Criar pacote' : 'Guardar'}</button>
                 <button class="btn ghost" data-fechar>Cancelar</button><span class="err push" id="pkErro"></span>`,
        aoMontar: (m) => {
          const fases = u.$('#pkFases', m);
          if (fases) fases.addEventListener('click', (e) => {
            const b = e.target.closest('[data-f]');
            if (b) b.classList.toggle('on');
          });
          m.querySelector('[data-guardar]').addEventListener('click', () => {
          const v = (id) => u.$('#' + id, m).value.trim();
          if (!v('pkNome')) { u.$('#pkErro', m).textContent = 'Dá um nome ao pacote.'; return; }
          const recursos = {};
          u.$$('#pkRecursos [data-r]', m).forEach((c) => { recursos[c.dataset.r] = c.checked; });
          Object.assign(p, {
            nome: v('pkNome'), duracao: v('pkDuracao'), preco: v('pkPreco'), descricao: v('pkDesc'),
            config: { dias: +v('pkDias') || 0, aulas: +v('pkAulas') || 0, sessoes: +v('pkSessoes') || 0, mensalidade: +v('pkMensal') || 0, recursos }
          });
          if (novo) { st.root.pacotes.push(p); pacoteAberto = p.id; }
          st.guardarJa(); ui.fechar(); KA.app.render();
          u.toast(novo ? 'Pacote criado. Acrescenta as fases.' : 'Pacote atualizado.');
          });
        }
      });
    },

    apagarPacote() {
      const p = KA.programa.pacote(pacoteAberto);
      const inscritos = st.root.alunos.filter((a) => (a.matricula || {}).pacoteId === p.id).length;
      ui.confirmar('Apagar pacote',
        inscritos ? `${inscritos} aluno(s) estão matriculados neste pacote e ficam sem programa.` : p.nome, () => {
          st.root.pacotes = st.root.pacotes.filter((x) => x.id !== p.id);
          st.guardarJa(); pacoteAberto = null; KA.app.render();
          u.toast('Pacote apagado. O progresso dos alunos foi mantido.');
        });
    },

    /* --- Fase --------------------------------------------------------------- */
    formFase(faseId) {
      const p = KA.programa.pacote(pacoteAberto);
      const novo = !faseId;
      const f = novo ? { id: u.uid(), nome: '', objetivo: '', modulos: [] } : p.fases.find((x) => x.id === faseId);
      ui.modal({
        titulo: novo ? 'Nova fase' : 'Editar fase',
        sub: 'Uma fase é um degrau do percurso, com um objetivo claro.',
        corpo: `
          <div class="fgroup"><label for="faNome">Nome da fase</label>
            <input id="faNome" class="inp" value="${u.esc(f.nome)}" placeholder="Gestão de risco"></div>
          <div class="fgroup" style="margin-bottom:0"><label for="faObj">Objetivo</label>
            <textarea id="faObj" class="inp" placeholder="O que o aluno consegue fazer no fim desta fase.">${u.esc(f.objetivo || '')}</textarea></div>`,
        rodape: `<button class="btn pri" data-guardar>${novo ? 'Criar fase' : 'Guardar'}</button>
                 <button class="btn ghost" data-fechar>Cancelar</button>
                 ${novo ? '' : '<button class="btn danger push" data-apagar>Apagar fase</button>'}
                 <span class="err" id="faErro"></span>`,
        aoMontar: (m) => {
          m.querySelector('[data-guardar]').addEventListener('click', () => {
            const nome = u.$('#faNome', m).value.trim();
            if (!nome) { u.$('#faErro', m).textContent = 'Dá um nome à fase.'; return; }
            f.nome = nome; f.objetivo = u.$('#faObj', m).value.trim();
            if (novo) p.fases.push(f);
            st.guardarJa(); ui.fechar(); KA.app.render();
          });
          const ap = m.querySelector('[data-apagar]');
          if (ap) ap.addEventListener('click', () => {
            ui.fechar();
            ui.confirmar('Apagar fase', `"${f.nome}" e os seus ${(f.modulos || []).length} módulos.`, () => {
              p.fases = p.fases.filter((x) => x.id !== f.id);
              st.guardarJa(); KA.app.render();
            });
          });
        }
      });
    },

    /* --- Módulo -------------------------------------------------------------- */
    formModulo(faseId, moduloId) {
      const p = KA.programa.pacote(pacoteAberto);
      const novo = !moduloId;
      const f = novo ? p.fases.find((x) => x.id === faseId) : KA.programa.modulo(moduloId).fase;
      const mo = novo
        ? { id: u.uid(), numero: u.soma(p.fases, (x) => (x.modulos || []).length) + 1, nome: '', temas: [] }
        : KA.programa.modulo(moduloId).modulo;

      ui.modal({
        titulo: novo ? 'Novo módulo' : 'Editar módulo',
        sub: u.esc(f.nome),
        corpo: `
          <div class="two">
            <div class="fgroup"><label for="moNumero">Número</label>
              <input type="number" min="1" id="moNumero" class="inp num" value="${mo.numero || 1}"></div>
            <div class="fgroup" style="margin-bottom:0"><label for="moNome">Nome do módulo</label>
              <input id="moNome" class="inp" value="${u.esc(mo.nome)}" placeholder="Liquidez Institucional"></div>
          </div>`,
        rodape: `<button class="btn pri" data-guardar>${novo ? 'Criar módulo' : 'Guardar'}</button>
                 <button class="btn ghost" data-fechar>Cancelar</button>
                 ${novo ? '' : '<button class="btn danger push" data-apagar>Apagar módulo</button>'}
                 <span class="err" id="moErro"></span>`,
        aoMontar: (m) => {
          m.querySelector('[data-guardar]').addEventListener('click', () => {
            const nome = u.$('#moNome', m).value.trim();
            if (!nome) { u.$('#moErro', m).textContent = 'Dá um nome ao módulo.'; return; }
            mo.nome = nome; mo.numero = +u.$('#moNumero', m).value || 1;
            if (novo) f.modulos.push(mo);
            st.guardarJa(); ui.fechar(); KA.app.render();
          });
          const ap = m.querySelector('[data-apagar]');
          if (ap) ap.addEventListener('click', () => {
            ui.fechar();
            ui.confirmar('Apagar módulo', `"${mo.nome}" e os seus ${(mo.temas || []).length} temas.`, () => {
              f.modulos = f.modulos.filter((x) => x.id !== mo.id);
              st.guardarJa(); KA.app.render();
            });
          });
        }
      });
    },

    /* --- Tema ---------------------------------------------------------------- */
    formTema(moduloId, temaId) {
      const loc = KA.programa.modulo(moduloId);
      if (!loc) return;
      const mo = loc.modulo;
      const novo = !temaId;
      const t = novo ? { id: u.uid(), titulo: '', descricao: '', duracao: 45 } : mo.temas.find((x) => x.id === temaId);
      const c = novo ? null : KA.programa.coberturaTema(t.id);

      ui.modal({
        titulo: novo ? 'Novo tema' : 'Editar tema',
        sub: `${u.esc(loc.fase.nome)} · Módulo ${mo.numero || ''} ${u.esc(mo.nome)}${c ? ` · ${c.com} de ${u.plural(c.total, 'aluno')} já ${c.total === 1 ? 'recebeu' : 'receberam'}` : ''}`,
        corpo: `
          <div class="two">
            <div class="fgroup"><label for="tmTitulo">Título</label>
              <input id="tmTitulo" class="inp" value="${u.esc(t.titulo)}" placeholder="Dimensionar a posição"></div>
            <div class="fgroup"><label for="tmDuracao">Duração prevista (min)</label>
              <input type="number" min="0" step="15" id="tmDuracao" class="inp num" value="${t.duracao || 60}"></div>
          </div>
          <div class="fgroup" style="margin-bottom:0"><label for="tmDesc">O que se dá neste tema</label>
            <textarea id="tmDesc" class="inp">${u.esc(t.descricao || '')}</textarea></div>`,
        rodape: `<button class="btn pri" data-guardar>${novo ? 'Acrescentar tema' : 'Guardar'}</button>
                 <button class="btn ghost" data-fechar>Cancelar</button>
                 ${novo ? '' : '<button class="btn danger push" data-apagar>Apagar tema</button>'}
                 <span class="err" id="tmErro"></span>`,
        aoMontar: (m) => {
          m.querySelector('[data-guardar]').addEventListener('click', () => {
            const titulo = u.$('#tmTitulo', m).value.trim();
            if (!titulo) { u.$('#tmErro', m).textContent = 'Dá um título ao tema.'; return; }
            Object.assign(t, { titulo, descricao: u.$('#tmDesc', m).value.trim(), duracao: +u.$('#tmDuracao', m).value || 0 });
            if (novo) mo.temas.push(t);
            st.guardarJa(); ui.fechar(); KA.app.render();
          });
          const ap = m.querySelector('[data-apagar]');
          if (ap) ap.addEventListener('click', () => {
            ui.fechar();
            ui.confirmar('Apagar tema', t.titulo, () => {
              mo.temas = mo.temas.filter((x) => x.id !== t.id);
              st.guardarJa(); KA.app.render();
            });
          });
        }
      });
    }
  };
})(window.KA = window.KA || {});
