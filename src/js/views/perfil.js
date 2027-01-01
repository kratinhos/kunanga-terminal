/* ==========================================================================
   VISTA — PERFIL
   A identidade do estudante, o nível, as distinções e o percurso.
   Tudo o que aparece aqui é consequência de trabalho registado — nenhuma
   distinção se ganha por estar inscrito.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, ui = KA.ui, st = KA.state;

  const iniciais = (nome) => (nome || 'E').trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase();

  /** Marcos reais, retirados dos dados. */
  function percurso() {
    const db = st.db, out = [];
    const primeira = db.trades.slice().sort((a, b) => a.data.localeCompare(b.data))[0];
    const primeiraSessao = db.sessoes.slice().sort((a, b) => a.data.localeCompare(b.data))[0];
    const primeiroDia = db.dias[0];

    out.push({ data: db.perfil.entrada, texto: 'Entrada na academia' });
    if (primeiroDia) out.push({ data: primeiroDia.data, texto: 'Primeiro dia de prática registado' });
    if (primeira) out.push({ data: primeira.data, texto: `Primeira operação documentada · ${primeira.ativo}` });
    if (primeiraSessao) out.push({ data: primeiraSessao.data, texto: `Primeira sessão de backtesting · ${primeiraSessao.estrategia}` });
    if (db.modelos.length) out.push({ data: db.perfil.entrada, texto: `${db.modelos.length} modelos operacionais escritos` });

    const melhor = db.trades.slice().sort((a, b) => (b.r || 0) - (a.r || 0))[0];
    if (melhor) out.push({ data: melhor.data, texto: `Melhor operação até hoje · ${u.R(melhor.r)} em ${melhor.ativo}` });

    return out.sort((a, b) => a.data.localeCompare(b.data));
  }

  KA.views.perfil = {
    titulo: 'Perfil',
    sub: () => 'Quem és no terminal, e o que já ficou registado.',
    acoes: () => `<button class="btn" data-acao="editar">${u.icon('edit')}Editar perfil</button>`,

    render() {
      const p = st.db.perfil;
      const m = st.metricas();
      const nv = st.nivel();
      const d = st.desempenho(st.db.trades);
      const conq = st.conquistas();
      const ganhas = conq.filter((c) => c.ok).length;

      const avatar = p.foto
        ? `<img class="ava" src="${u.src(p.foto)}" alt="">`
        : `<div class="ava">${u.esc(iniciais(p.nome))}</div>`;

      const hero = `
        <section class="hero">
          <div class="hero-bg"></div>
          <div class="hero-in">
            ${avatar}
            <div class="hero-txt">
              <div class="eyebrow">Nível ${u.esc(nv.nome)} · ${nv.pontos} pontos${st.db.username ? ' · ' + u.esc(st.db.username) : ''}</div>
              <h3>${u.esc(p.nome)}</h3>
              <p class="small">Na academia desde ${u.dataLonga(p.entrada)} · ${u.diffDias(p.entrada, u.hoje())} dias · conta ativa</p>
              <div class="levelbar">
                <span class="bar"><i style="width:${nv.progresso.toFixed(1)}%"></i></span>
                <div class="marks">${nv.todos.map((n, i) =>
                  `<span class="${i === nv.idx ? 'on' : ''}">${u.esc(n.nome)}</span>`).join('')}</div>
              </div>
              <p class="small mt-3">${nv.seguinte
                ? `Faltam ${nv.seguinte.min - nv.pontos} pontos para ${u.esc(nv.seguinte.nome)}.`
                : 'Nível máximo do programa. O trabalho agora é manter, não subir.'}</p>
            </div>
            <div class="hero-num">
              <div><span class="k">Operações</span><span class="v num">${m.trades}</span></div>
              <div><span class="k">Sessões</span><span class="v num">${m.sessoes}</span></div>
              <div><span class="k">Horas</span><span class="v num">${u.fmt(m.horas, 0)}</span></div>
              <div><span class="k">Consistência</span><span class="v num">${m.consistencia}%</span></div>
            </div>
          </div>
        </section>`;

      const est = KA.acesso.estado(st.db);
      const cfg = KA.acesso.doAluno(st.db);
      const expira = KA.acesso.expiraEm(st.db);
      const restantes = KA.acesso.diasRestantes(st.db);
      const aulas = KA.acesso.aulas(st.db);
      const pk = KA.programa.pacote((st.db.matricula || {}).pacoteId);
      const certs = st.db.certificados || [];

      const plano = `
        <div class="dl mb-3">
          <div><dt>Pacote</dt><dd>${pk ? u.esc(pk.nome) : 'sem pacote atribuído'}</dd></div>
          <div><dt>Estado da conta</dt><dd><span class="tag ${est.cor}">${u.esc(est.nome)}</span></dd></div>
          <div><dt>Acesso até</dt><dd>${expira ? u.dataLonga(expira) + (restantes !== null ? ` · ${u.plural(restantes, 'dia')}` : '') : 'sem prazo'}</dd></div>
          <div><dt>Aulas</dt><dd class="num">${aulas.dadas}${aulas.teto !== null ? ' de ' + aulas.teto : ''}</dd></div>
        </div>
        <span class="flabel">O que o teu pacote inclui</span>
        <div class="row mt-3">
          ${KA.acesso.RECURSOS.map(([k, nome]) => `<span class="tag ${cfg.recursos[k] === false ? '' : 'g'}"
            style="${cfg.recursos[k] === false ? 'opacity:.45' : ''}">${u.esc(nome)}</span>`).join('')}
        </div>
        <div class="row mt-4">
          <button class="btn" data-acao="senha">Mudar senha</button>
          <span class="small">Utilizador: <b class="num">${u.esc(st.db.username || '—')}</b></span>
        </div>`;

      const certificados = certs.length
        ? certs.map((c) => `<div class="cert">
            <b>${u.esc(c.pacote || c.curso)}</b>
            <div class="small">${u.dataLonga(c.data)} · ${c.horas} horas · ${c.temas} temas</div>
            <div class="codigo-cert num">${u.esc(c.codigo)}</div>
            <button class="btn sm mt-3" data-acao="cert:${u.esc(c.codigo)}">${u.icon('file')}Abrir certificado</button>
          </div>`).join('')
        : `<p class="small">Ainda sem certificados. O certificado é emitido pelo mentor quando
           dominares todos os temas do teu pacote, e é isso que lhe dá valor.</p>`;

      const objetivo = `
        <div class="objetivo">
          <span class="eyebrow">Objetivo atual</span>
          <p>${u.esc(p.objetivo || 'Ainda sem objetivo definido. Escreve um que se possa medir em quatro semanas.')}</p>
        </div>`;

      const distincoes = `<div class="badges">
        ${conq.map((c) => `<div class="badge ${c.ok ? 'on' : ''}" title="${u.esc(c.desc)}">
          <span class="bi">${u.icon(c.icone)}</span>
          <span class="bn">${u.esc(c.nome)}</span>
          <span class="bd">${u.esc(c.desc)}</span>
        </div>`).join('')}
      </div>`;

      const linha = `<ol class="timeline">
        ${percurso().map((x) => `<li><span class="td num">${u.dataCurta(x.data)}</span><span>${u.esc(x.texto)}</span></li>`).join('')}
      </ol>`;

      return `
        ${hero}
        <div class="mt-4">${objetivo}</div>

        <div class="mt-4">${ui.panel({
          titulo: 'Aparência',
          meta: 'só neste aparelho',
          corpo: (() => {
            const ap = KA.aparencia.atual, O = KA.aparencia.OPCOES;
            const grupo = (campo, rotulo, opcoes, atual) => `<div class="ap-linha"><span class="flabel">${rotulo}</span>
              <div class="seg" role="group" aria-label="${rotulo}">${opcoes.map(([v, t]) =>
                `<button type="button" data-ap="${campo}" data-v="${v}" class="${v === atual ? 'on' : ''}" aria-pressed="${v === atual}">${u.esc(t)}</button>`).join('')}</div></div>`;
            return grupo('tema', 'Tema', [['escuro', 'Escuro'], ['claro', 'Claro']], KA.tema.atual)
              + grupo('fundo', 'Fundo', O.fundo, ap.fundo)
              + grupo('letra', 'Tipo de letra', O.letra, ap.letra)
              + grupo('tamanho', 'Tamanho', O.tamanho, ap.tamanho)
              + `<div class="ap-linha"><label class="flabel" for="ap-moeda">Moeda das contas</label><div>
                  <select id="ap-moeda" class="inp" data-ap-moeda>${O.moeda.map(([v, t]) => `<option value="${v}"${v === ap.moeda ? ' selected' : ''}>${u.esc(t)}</option>`).join('')}</select>
                  <p class="small mt-3">Muda só o símbolo. Os valores são os da corretora, sem conversão.</p></div></div>`
              + `<div class="ap-linha"><span class="flabel" id="ap-ofertas">Ofertas de prop firms</span><div>
                  <div class="seg" role="group" aria-labelledby="ap-ofertas">${[['1', 'Mostrar'], ['0', 'Esconder']].map(([v, t]) =>
                    `<button type="button" data-ofertas="${v}" class="${(v === '1') === KA.avisos.querer() ? 'on' : ''}" aria-pressed="${(v === '1') === KA.avisos.querer()}">${t}</button>`).join('')}</div>
                  <p class="small mt-3">Descontos das mesas parceiras, num cartão no canto do ecrã. A Kunanga recebe uma comissão se comprares por eles.</p></div></div>`
              + `<div class="ap-linha"><span class="flabel">Foto</span><div><button class="btn sm" data-acao="editar">${u.icon('edit')}Mudar a foto no Editar perfil</button></div></div>`;
          })()
        })}</div>

        ${st.eTrader(st.db) ? `<div class="mt-4">${ui.panel({
          titulo: 'A tua ficha',
          acoes: '<button class="btn sm ghost" data-acao="ficha">Mudar</button>',
          corpo: KA.ficha.resumo(p.ficha) ? `<div class="dl">${KA.ficha.resumo(p.ficha)}</div>`
            : '<p class="small">Diz como operas e em que plataforma, para o terminal te mostrar por onde começar.</p>'
        })}</div>` : ''}

        <div class="grid g-2 mt-4">
          ${st.eTrader(st.db) ? '' : (() => {
            const pr = KA.programa.progresso(st.db);
            const cfg = KA.programa.config(pr.pacote);
            const dias = KA.contas.diasRestantes(st.db);
            const sa = KA.programa.saldoAulas(st.db);
            return ui.panel({
              titulo: 'O teu plano',
              meta: pr.pacote ? u.esc(pr.pacote.nome) : 'sem pacote',
              corpo: pr.pacote ? `
                <div class="row mb-3">
                  ${KA.contas.tagEstado(st.db)}
                  <span class="tag ${dias === null ? '' : dias < 15 ? 'w' : 'b'}">${
                    dias === null ? 'Sem prazo' : dias < 0 ? 'Expirado' : dias + ' dias restantes'}</span>
                  ${sa.limite ? `<span class="tag">${sa.usadas} de ${sa.limite} aulas</span>`
                              : '<span class="tag">Aulas ilimitadas</span>'}
                  ${cfg.sessoes ? `<span class="tag">${u.plural(cfg.sessoes, 'sessão individual', 'sessões individuais')}</span>` : ''}
                </div>
                <span class="bar"><i style="width:${pr.pct.toFixed(1)}%"></i></span>
                <p class="small mt-3">${pr.dados} de ${pr.total} temas · ${u.fmt(pr.pct, 0)}% do programa.
                  Vê o detalhe em <a href="#/percurso">Percurso</a>.</p>
                <div class="row mt-4">${KA.programa.RECURSOS.filter((r) => cfg.recursos[r.chave] !== false)
                  .map((r) => `<span class="tag g">${u.esc(r.nome)}</span>`).join('')}</div>`
                : '<p class="small">O teu mentor ainda não atribuiu um pacote.</p>'
            });
          })()}

          ${ui.panel({
            titulo: 'Acesso',
            corpo: `<div class="dl">
                <div><dt>Utilizador</dt><dd class="num">${u.esc(st.db.username || '—')}</dd></div>
                <div><dt>Conta criada</dt><dd>${u.dataCurta(st.db.criado || st.db.perfil.entrada)}</dd></div>
                <div><dt>Último acesso</dt><dd>${u.esc(KA.contas.ultimoAcessoTexto(st.db))}</dd></div>
              </div>
              <button class="btn mt-4" data-acao="senha">Mudar a minha senha</button>
              <p class="small mt-3">${st.eDemo() ? 'Na demonstração não há senha a mudar.'
                : 'Troca a senha temporária por uma tua: a temporária passou pelas mãos do mentor.'}</p>`
          })}
        </div>

        ${(st.db.certificados || []).length ? `<div class="mt-4">${ui.panel({
          titulo: 'Certificados',
          meta: `${st.db.certificados.length}`,
          corpo: `<div class="notas">${st.db.certificados.map((c) => `<div class="nota fixa">
            <div class="row"><b>${u.esc(c.pacote)}</b><span class="tag b push num">${u.esc(c.codigo)}</span></div>
            <p class="small mt-3">${u.esc(c.aluno)} · ${u.dataLonga(c.data)} · ${c.horas} horas ·
              ${u.fmt(c.progresso, 0)}% do programa · emitido por ${u.esc(c.emitidoPor)}</p>
          </div>`).join('')}</div>
          <p class="small mt-3">O código serve para validação: quem o receber pode confirmá-lo contigo.</p>`
        })}</div>` : ''}

        ${st.eTrader(st.db) ? '' : `<div class="grid g-2 mt-4">
          ${ui.panel({ titulo: 'O teu plano', corpo: plano })}
          ${ui.panel({ titulo: 'Certificados', meta: `${certs.length}`, corpo: certificados })}
        </div>`}

        <div class="grid g-2 mt-4">
          ${ui.panel({
            titulo: 'Metas do programa',
            meta: `${st.objetivos().filter((o) => o.done).length} de 4`,
            corpo: st.objetivos().map(ui.meta).join('')
          })}
          ${ui.panel({
            titulo: 'Como operas',
            corpo: `<div class="stats">
              <div class="stat"><div class="k">Taxa de acerto</div><div class="v">${u.fmt(d.winRate, 0)}%</div></div>
              <div class="stat"><div class="k">Por operação</div><div class="v ${d.mediaR >= 0 ? 'win' : 'loss'}">${u.R(d.mediaR)}</div></div>
              <div class="stat"><div class="k">Disciplina</div><div class="v">${u.fmt(d.disciplina, 0)}%</div></div>
              <div class="stat"><div class="k">Desvios ao plano</div><div class="v">${d.violacoes}</div></div>
            </div>
            <p class="small mt-4">A leitura completa destes números está em <a href="#/analise">Análise</a>.</p>`
          })}
        </div>

        <div class="mt-4">${ui.panel({
          titulo: 'Distinções',
          meta: `${ganhas} de ${conq.length}`,
          corpo: distincoes
        })}</div>

        <div class="grid g-2 mt-4">
          ${ui.panel({ titulo: 'Percurso', corpo: linha })}
          ${ui.panel({
            titulo: 'Os teus dados',
            corpo: `${(() => { const uso = KA.Store.uso(); return `
              <div class="fgroup">
                <div class="row"><span class="small">Registos (operações, sessões, percurso)</span>
                  <span class="small num push">${uso.kb} de ${uso.limiteKb} KB</span></div>
                <span class="bar ${uso.pct > 80 ? 'loss' : ''} mt-3"><i style="width:${Math.max(0.5, uso.pct).toFixed(1)}%"></i></span>
                <p class="small mt-3">${uso.pct > 80
                  ? 'Está quase cheio. Exporta uma cópia de segurança e fala com o teu mentor.'
                  : `Ainda cabem cerca de ${uso.operacoes.toLocaleString('pt-PT')} operações. Só texto conta para este limite.`}</p>

                <div class="mt-4" id="quotaImagens">
                  <span class="small">A calcular o espaço das imagens…</span>
                </div>
              </div>`; })()}
              <p class="small mb-3">Tudo o que registas fica guardado neste navegador (${KA.Store.modo}).
              Exporta uma cópia antes de mudar de computador.</p>
              <div class="row">
                <button class="btn pri" data-acao="mentor">${u.icon('download')}Enviar ao mentor</button>
                <button class="btn" data-acao="exportar">${u.icon('download')}Cópia de segurança</button>
                <button class="btn" data-acao="importar">Importar cópia</button>
                <button class="btn danger push" data-acao="limpar">${u.icon('trash')}Apagar tudo</button>
              </div>
              <div class="mt-4"><span class="flabel">Acompanhamento</span>
                <p class="small">Mentor: ${u.esc(st.root.mentor.nome)}. Ele vê os teus registos e o teu
                relatório de análise, para te ajudar com factos e não com impressões.</p>
              </div>
              <div class="mt-4"><span class="flabel">Metas semanais</span>
                <p class="small">${st.db.metas.horasSemana}h de prática · ${st.db.metas.tradesSemana} operações · ${st.db.metas.sessoesSemana} sessões</p>
              </div>`
          })}
        </div>`;
    },

    montar(el) {
      el.addEventListener('click', (e) => {
        const ap = e.target.closest('[data-ap]');
        if (ap) {
          if (ap.dataset.ap === 'tema') { KA.Store.set('tema-escolhido', true); KA.tema.aplicar(ap.dataset.v); }
          else KA.aparencia.mudar(ap.dataset.ap, ap.dataset.v);
          return;
        }
        const of = e.target.closest('[data-ofertas]');
        if (of) { KA.avisos.escolher(of.dataset.ofertas === '1'); KA.app.render(true); return; }
        const b = e.target.closest('[data-acao]');
        if (b) this.acao(b.dataset.acao);
      });
      el.addEventListener('change', (e) => {
        if (e.target.matches('[data-ap-moeda]')) KA.aparencia.mudar('moeda', e.target.value);
      });
      // O espaço das imagens vem do navegador e chega depois do desenho.
      KA.imagens.pintarQuota(el);
    },

    acao(nome) {
      if (nome.indexOf('cert:') === 0) {
        const c = (st.db.certificados || []).find((x) => x.codigo === nome.slice(5));
        if (c) KA.certificado.abrir(c, st.db);
        return;
      }
      if (nome === 'ficha')    return KA.ficha.editar();
      if (nome === 'senha')    return this.mudarSenha();
      if (nome === 'editar')   return this.editar();
      if (nome === 'exportar') return this.exportar();
      if (nome === 'mentor')   return this.exportarParaMentor();
      if (nome === 'importar') return this.importar();
      if (nome === 'limpar')   return this.limpar();
    },

    /** O aluno troca a senha temporária por uma sua. */
    mudarSenha() {
      const c = st.db;
      const eu = KA.sessao.utilizador();
      if (st.eDemo() || !eu) { u.toast('Na demonstração não há senha a mudar.'); return; }
      ui.modal({
        titulo: 'Mudar senha',
        sub: 'Utilizador: ' + (c.username || eu.email),
        corpo: `
          <div class="fgroup"><label for="sAtual">Senha atual</label>
            <input type="password" id="sAtual" class="inp" autocomplete="current-password"></div>
          <div class="fgroup" style="margin-bottom:0"><label for="sNova">Nova senha</label>
            <input type="password" id="sNova" class="inp" autocomplete="new-password" placeholder="mínimo 8 caracteres"></div>
          <p class="small mt-3">A senha é guardada e verificada pelo servidor. Não uses uma senha
          que uses noutro sítio.</p>`,
        rodape: `<button class="btn pri" data-guardar>Guardar</button>
                 <button class="btn ghost" data-fechar>Cancelar</button>
                 <span class="msg push" id="sErro" data-tom="erro"></span>`,
        aoMontar: (m) => m.querySelector('[data-guardar]').addEventListener('click', async () => {
          const atual = u.$('#sAtual', m).value, nova = u.$('#sNova', m).value;
          const estado = u.$('#sErro', m);
          const mostrar = (texto, tom) => { estado.dataset.tom = tom; estado.textContent = texto; };
          if (nova.length < 8) { mostrar('A nova senha precisa de 8 caracteres.', 'erro'); return; }
          mostrar('A guardar…', 'info');
          // Confirmar a senha atual é entrar outra vez com ela.
          try { await KA.sessao.entrar(eu.email, atual); } catch (e) { mostrar('Senha atual errada.', 'erro'); return; }
          try { await KA.sessao.mudarSenha(nova); } catch (e) { mostrar(e.message, 'erro'); return; }
          ui.fechar();
          u.toast('Senha alterada.');
        })
      });
    },

    /* --- Edição ----------------------------------------------------------- */
    editar() {
      const p = st.db.perfil, metas = st.db.metas;
      const dados = { foto: p.foto };

      ui.modal({
        titulo: 'Editar perfil',
        sub: 'A foto e o objetivo aparecem no topo do perfil.',
        corpo: `
          <div class="two">
            <div class="fgroup"><label for="pNome">Nome</label>
              <input id="pNome" class="inp" value="${u.esc(p.nome)}"></div>
            <div class="fgroup"><label for="pEntrada">Data de entrada</label>
              <input type="date" id="pEntrada" class="inp" value="${u.esc(p.entrada)}"></div>
          </div>
          ${ui.campoImagem('pFoto', p.foto)}
          <div class="fgroup"><label for="pObjetivo">Objetivo atual</label>
            <textarea id="pObjetivo" class="inp" placeholder="Uma frase, mensurável, para as próximas semanas.">${u.esc(p.objetivo)}</textarea></div>
          <span class="flabel">Metas semanais</span>
          <div class="three">
            <div class="fgroup"><label for="pHoras">Horas de prática</label>
              <input type="number" min="1" id="pHoras" class="inp num" value="${metas.horasSemana}"></div>
            <div class="fgroup"><label for="pTrades">Operações</label>
              <input type="number" min="1" id="pTrades" class="inp num" value="${metas.tradesSemana}"></div>
            <div class="fgroup" style="margin-bottom:0"><label for="pSessoes">Sessões</label>
              <input type="number" min="1" id="pSessoes" class="inp num" value="${metas.sessoesSemana}"></div>
          </div>
          <span class="flabel">Pausa por operações a mais</span>
          <div class="two">
            <div class="fgroup"><label for="pMaxDia">Máximo de operações por dia</label>
              <input type="number" min="1" id="pMaxDia" class="inp num" placeholder="vazio = sem máximo" value="${metas.maxDia || ''}"></div>
            <div class="fgroup" style="margin-bottom:0"><label for="pPausa">Minutos de pausa</label>
              <input type="number" min="1" id="pPausa" class="inp num" value="${metas.pausaMin || KA.habitos.PAUSA_MIN}"></div>
          </div>`,
        rodape: `<button class="btn pri" data-guardar>Guardar alterações</button>
                 <button class="btn ghost" data-fechar>Cancelar</button>`,
        aoMontar: (m) => {
          ui.ligarImagem('pFoto', dados, 'foto');
          m.querySelector('[data-guardar]').addEventListener('click', () => {
            const v = (id) => u.$('#' + id, m).value.trim();
            p.nome = v('pNome') || 'Estudante';
            p.entrada = v('pEntrada') || p.entrada;
            p.objetivo = v('pObjetivo');
            p.foto = dados.foto;
            metas.horasSemana = Math.max(1, +v('pHoras') || 10);
            metas.tradesSemana = Math.max(1, +v('pTrades') || 5);
            metas.sessoesSemana = Math.max(1, +v('pSessoes') || 3);
            metas.maxDia = +v('pMaxDia') > 0 ? Math.round(+v('pMaxDia')) : null;
            metas.pausaMin = Math.max(1, Math.round(+v('pPausa')) || KA.habitos.PAUSA_MIN);
            st.guardar();
            ui.fechar();
            KA.app.render();
            u.toast('Perfil atualizado.');
          });
        }
      });
    },

    /* --- Dados ------------------------------------------------------------ */
    exportar() {
      const blob = new Blob([JSON.stringify(st.db, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `kunanga-${u.hoje()}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 3000);
      u.toast('Cópia exportada.');
    },

    /**
     * Importa um ficheiro. Reconhece dois tipos:
     *  · pacote do mentor  → junta programa, aulas e feedback, sem tocar no journal
     *  · cópia de segurança → substitui tudo, depois de confirmar
     */
    async importar() {
      let dados;
      try { dados = await KA.sync.escolherFicheiro(); }
      catch (e) { u.toast(e.message); return; }

      const tipo = KA.sync.tipo(dados);

      if (tipo === 'mentor') {
        let r;
        try { r = KA.sync.importarDoMentor(dados); }
        catch (e) { u.toast(e.message); return; }
        KA.app.render();
        ui.modal({
          titulo: 'Atualização do mentor recebida',
          sub: u.dataLonga(dados.exportadoEm || u.hoje()),
          corpo: `<ul class="lista-mudancas">${r.mudancas.map((x) => `<li>${u.esc(x)}</li>`).join('')}</ul>
            <p class="small mt-3">O teu journal, backtesting e dias de prática não foram tocados.</p>`,
          rodape: '<button class="btn pri" data-fechar>Entendido</button>'
        });
        return;
      }

      if (!dados || !dados.versao) { u.toast('Este ficheiro não é uma cópia do terminal.'); return; }

      ui.confirmar('Restaurar cópia de segurança',
        'Tudo o que está neste navegador é substituído pelo conteúdo do ficheiro.', () => {
          try {
            const raiz = Array.isArray(dados.alunos) ? dados : null;
            if (raiz) { st.root = st.migrar(raiz); }
            else { st.db = KA.sync.extrairAluno(dados) || dados; }
            st.guardarJa();
            KA.app.render();
            u.toast('Cópia restaurada.');
          } catch (e) { u.toast('Não foi possível restaurar: ' + e.message); }
        });
    },

    /** Gera o ficheiro que o aluno envia ao mentor. */
    exportarParaMentor() {
      const nome = `kunanga-${(st.db.perfil.nome || 'aluno').toLowerCase().split(' ')[0]}-${u.hoje()}.json`;
      KA.sync.descarregar(KA.sync.exportarAluno(st.db), nome);
      ui.modal({
        titulo: 'Ficheiro gerado',
        sub: nome,
        corpo: `<p>Envia este ficheiro ao teu mentor. É com ele que ele vê o teu journal,
          o teu backtesting e o teu percurso na consola dele.</p>
          <ul class="lista-mudancas mt-3">
            <li>${(st.db.trades || []).length} operações</li>
            <li>${(st.db.sessoes || []).length} sessões de backtesting</li>
            <li>${(st.db.dias || []).length} dias de prática</li>
            <li>${(st.db.modelos || []).length} modelos operacionais</li>
          </ul>`,
        rodape: '<button class="btn pri" data-fechar>Entendido</button>'
      });
    },

    limpar() {
      ui.confirmar('Apagar todos os dados',
        'Operações, sessões, modelos, biblioteca e perfil voltam ao estado inicial.', () => {
          st.reiniciar(false);
          KA.app.render();
          u.toast('Terminal reiniciado.');
        });
    }
  };
})(window.KA = window.KA || {});
