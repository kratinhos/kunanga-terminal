/* ==========================================================================
   VISTA — TURMA (consola do mentor)
   Lista de alunos com sinais de alerta, e o dossiê completo de cada um.
   O mentor lê os mesmos números que o aluno vê: não há duas verdades.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, ui = KA.ui, st = KA.state;

  let abertoId = null;      // aluno ou trader cujo dossiê está aberto

  /* As duas listas da consola — Turma e Traders — partilham este `abertoId`,
     porque só uma delas está à vista de cada vez. Cada vista só honra o
     dossiê se a pessoa aberta lhe pertencer; sem isto, trocar de separador
     mostrava um trader dentro da Turma. */
  const abertoDoTipo = (trader) => {
    const a = abertoId && st.root.alunos.find((x) => x.id === abertoId);
    return a && st.eTrader(a) === trader ? a : null;
  };
  const estudanteAberto = () => abertoDoTipo(false);
  const traderAberto = () => abertoDoTipo(true);

  /* --- Leitura de um aluno ------------------------------------------------ */
  function resumo(a) {
    return st.comAluno(a.id, () => {
      const m = st.metricas();
      const d = st.desempenho(st.db.trades);
      const nv = st.nivel(m);
      const nota = KA.insights.nota(st.db.trades, d, m);

      const datas = st.db.dias.map((x) => x.data)
        .concat(st.db.trades.map((x) => x.data))
        .concat(st.db.sessoes.map((x) => x.data)).sort();
      const ultima = datas[datas.length - 1] || a.criado;
      const parado = u.diffDias(ultima, u.hoje());

      return { m, d, nv, nota, ultima, parado };
    });
  }

  /** Sinais que merecem a atenção do mentor. */
  function alertas(a, r) {
    const out = [];
    if (r.parado >= 4) out.push({ tom: 'risco', texto: `Sem atividade há ${r.parado} dias.` });
    else if (r.parado >= 2) out.push({ tom: 'aviso', texto: `Sem registo há ${r.parado} dias.` });

    if (r.m.trades === 0) out.push({ tom: 'aviso', texto: 'Nenhuma operação documentada.' });
    else if (r.m.streakJournal === 0) out.push({ tom: 'aviso', texto: 'Journal parado.' });

    if (r.m.trades >= 5 && r.d.disciplina < 70)
      out.push({ tom: 'risco', texto: `Disciplina em ${u.fmt(r.d.disciplina, 0)}%.` });
    if (r.m.trades >= 5 && r.d.violacoes / r.m.trades > 0.2)
      out.push({ tom: 'risco', texto: `${r.d.violacoes} desvios ao plano em ${r.m.trades} operações.` });
    if (!st.comAluno(a.id, () => st.db.modelos.length))
      out.push({ tom: 'aviso', texto: 'Ainda não escreveu nenhum modelo.' });
    const bal = KA.programa.balancoAulas(a);
    if (bal.teto !== null && bal.porDar === 0)
      out.push({ tom: 'risco', texto: `Esgotou as ${bal.teto} aulas do pacote.` });
    else if (bal.teto !== null && bal.porDar <= 2)
      out.push({ tom: 'aviso', texto: `Restam ${bal.porDar} aula(s) do pacote.` });

    if (r.m.consistencia < 40)
      out.push({ tom: 'aviso', texto: `Consistência de ${r.m.consistencia}% nos últimos 30 dias.` });
    return out;
  }

  const pior = (as) => as.some((x) => x.tom === 'risco') ? 'risco' : as.length ? 'aviso' : 'ok';

  /* --- Linha da turma ----------------------------------------------------- */
  function linha(a) {
    const r = resumo(a);
    const al = alertas(a, r);
    const estado = pior(al);
    const nome = u.esc(a.perfil.nome);
    return `<tr data-aluno="${a.id}" tabindex="0">
      <td>
        <span class="symb"><i>${u.esc(a.perfil.nome.trim().split(/\s+/).slice(0, 2).map((x) => x[0]).join('').toUpperCase())}</i>
        <span><b>${nome}</b><br><span class="small num">${u.esc(a.username || '')}</span></span></span>
      </td>
      <td><span class="sinal ${estado}" title="${u.esc(al.map((x) => x.texto).join(' '))}"></span></td>
      <td>${a.matricula && a.matricula.pacoteId
            ? `<span class="tag b">${u.esc((KA.programa.pacote(a.matricula.pacoteId) || {}).nome || '—')}</span>
               <br><span class="small num">${u.fmt(KA.programa.progresso(a).pct, 0)}% do programa</span>`
            : '<span class="small">sem pacote</span>'}</td>
      <td>${ui.tagPagamento((a.matricula || {}).pagamento)}</td>
      <td>${(() => { const e = KA.acesso.estado(a); return `<span class="tag ${e.cor}">${u.esc(e.nome)}</span>`; })()}</td>
      <td class="small">${a.ultimoAcesso ? u.dataCurta(a.ultimoAcesso) : 'nunca'}</td>
      <td class="num">${r.m.trades}</td>
      <td class="num">${r.m.sessoes}</td>
      <td class="num">${u.fmt(r.m.horas, 0)}h</td>
      <td class="num">${r.m.streakEstudo}</td>
      <td class="num">${r.m.consistencia}%</td>
      <td><span class="tag ${r.nota.letra === 'A' ? 'g' : r.nota.letra === 'D' ? 'r' : ''}">${r.nota.letra} · ${r.nota.valor}</span></td>
      <td class="small">${r.parado === 0 ? 'hoje' : r.parado === 1 ? 'ontem' : 'há ' + r.parado + ' dias'}</td>
      <td class="wrap"><span class="small">${al.length ? u.esc(al[0].texto) : 'Sem sinais de alerta.'}</span></td>
    </tr>`;
  }

  /* --- Dossiê de um aluno -------------------------------------------------- */
  function dossie(a) {
    /* O mesmo dossiê serve alunos e traders. Ao trader faltam-lhe as partes
       que só fazem sentido dentro do curso — programa, aulas, matrícula,
       certificado — e no lugar delas ficam os números de como opera. */
    const eTrader = st.eTrader(a);
    const quem = eTrader ? 'trader' : 'aluno';
    const r = resumo(a);
    const al = alertas(a, r);
    const analise = st.comAluno(a.id, () => KA.insights.analisar());
    const ultimas = st.comAluno(a.id, () => st.db.trades.slice(0, 8));
    const notas = a.notas || [];

    const cartaoDescoberta = (d) => `<div class="find ${d.tom === 'risco' ? 'bad' : d.tom === 'aviso' ? 'warn' : 'ok'}">
      <div class="ft"><span class="dot"></span>${u.esc(d.titulo)}</div>
      <p>${u.esc(d.texto)}</p>
      <div class="sug"><span class="eyebrow">Sugerido ao aluno</span><p>${u.esc(d.sugestao)}</p></div>
      <div class="am">Baseado em ${d.amostra} operações</div>
    </div>`;

    const pr = KA.programa.progresso(a);
    const fa = KA.programa.faseAtual(a);
    const ass = KA.programa.assiduidade(a);
    const mat = a.matricula || {};

    return `
      <button class="btn ghost mb-3" data-voltar>← Voltar à turma</button>

      <section class="hero">
        <div class="hero-bg"></div>
        <div class="hero-in">
          ${a.perfil.foto ? `<img class="ava" src="${u.src(a.perfil.foto)}" alt="">`
            : `<div class="ava">${u.esc(a.perfil.nome.trim().split(/\s+/).slice(0, 2).map((x) => x[0]).join('').toUpperCase())}</div>`}
          <div class="hero-txt">
            <div class="eyebrow">Nível ${u.esc(r.nv.nome)} · ${u.esc(a.username || '')}${a.ativo === false ? ' · suspenso' : ''}</div>
            <h3>${u.esc(a.perfil.nome)}</h3>
            <p class="small">Na academia desde ${u.dataLonga(a.perfil.entrada)} ·
              última atividade ${r.parado === 0 ? 'hoje' : 'há ' + r.parado + ' dias'} ·
              último acesso ${KA.contas.ultimoAcessoTexto(a)}</p>
            <div class="row mt-3">${KA.contas.tagEstado(a)}
              ${(() => { const d = KA.contas.diasRestantes(a);
                 return d === null ? '<span class="tag">Acesso sem prazo</span>'
                   : `<span class="tag ${d < 0 ? 'r' : d < 15 ? 'w' : ''}">${d < 0 ? 'Expirou há ' + (-d) + ' dias' : d + ' dias restantes'}</span>`; })()}
              ${(() => { const sa = KA.programa.saldoAulas(a);
                 return sa.limite ? `<span class="tag">${sa.usadas}/${sa.limite} aulas usadas</span>` : ''; })()}
            </div>
            <p class="small mt-3">${u.esc(a.perfil.objetivo || 'Sem objetivo definido.')}</p>
          </div>
          <div class="hero-num">
            <div><span class="k">Operações</span><span class="v num">${r.m.trades}</span></div>
            <div><span class="k">Sessões</span><span class="v num">${r.m.sessoes}</span></div>
            <div><span class="k">Disciplina</span><span class="v num">${u.fmt(r.d.disciplina, 0)}%</span></div>
            <div><span class="k">Nota</span><span class="v num">${r.nota.letra}</span></div>
            ${eTrader
              ? `<div><span class="k">Taxa de acerto</span><span class="v num">${u.fmt(r.m.winRate, 0)}%</span></div>
                 <div><span class="k">Resultado</span><span class="v num ${r.m.rTotal >= 0 ? 'win' : 'loss'}">${u.R(r.m.rTotal)}</span></div>`
              : `<div><span class="k">Programa</span><span class="v num">${u.fmt(pr.pct, 0)}%</span></div>
                 <div><span class="k">Assiduidade</span><span class="v num">${u.fmt(ass.pct, 0)}%</span></div>`}
          </div>
        </div>
      </section>

      <div class="row mt-4">
        <button class="btn pri" data-abrir="${a.id}">Abrir o terminal deste ${quem}</button>
        <button class="btn" data-nota="${a.id}">Escrever feedback</button>
        ${eTrader ? '' : `<button class="btn" data-matricula="${a.id}">Matrícula e pacote</button>`}
        <button class="btn" data-enviar="${a.id}">${u.icon('download')}Exportar para o ${quem}</button>
        ${eTrader ? '' : `<button class="btn" data-certificado="${a.id}">${u.icon('file')}Emitir certificado</button>
        <button class="btn" data-marcar="${a.id}">Marcar aula</button>`}
        <button class="btn" data-codigo="${a.id}">${u.icon('user')}Credenciais</button>
        <span class="push"></span>
        <button class="btn ${a.ativo === false ? '' : 'danger'}" data-suspender="${a.id}">
          ${u.icon(a.ativo === false ? 'check' : 'x')}${a.ativo === false ? 'Reativar conta' : 'Suspender conta'}</button>
        <button class="btn danger" data-remover="${a.id}">${u.icon('trash')}Eliminar aluno</button>
      </div>

      ${(() => {
        const tf = KA.programa.tarefas(a);
        const linha = (t, feita) => `<div class="tarefa ${feita ? 'feita' : (t.prazo && t.prazo < u.hoje() ? 'atrasada' : '')}">
          <div class="row">
            <b>${u.esc(t.titulo)}</b>
            ${feita ? `<span class="tag g push">Concluída ${u.dataCurta(feita.data)}</span>`
                    : `<span class="tag ${t.prazo && t.prazo < u.hoje() ? 'r' : 'w'} push">
                        ${t.prazo ? 'Prazo ' + u.dataCurta(t.prazo) : 'Sem prazo'}</span>`}
          </div>
          ${t.descricao ? `<span class="small">${u.esc(t.descricao)}</span>` : ''}
          ${feita && feita.nota ? `<span class="small accent">Resposta: ${u.esc(feita.nota)}</span>` : ''}
          <div class="row mt-3">
            ${feita ? `<button class="btn sm ghost" data-reabrir-tarefa="${a.id}|${t.id}">Reabrir</button>` : ''}
            <button class="btn sm ghost" data-apagar-tarefa="${a.id}|${t.id}">Apagar</button>
          </div>
        </div>`;

        return `<div class="mt-4">${ui.panel({
          titulo: 'Tarefas',
          meta: `${tf.concluidas} de ${tf.dadas} concluídas`,
          acoes: `<button class="btn sm pri" data-nova-tarefa="${a.id}">${u.icon('plus')}Dar tarefa</button>`,
          corpo: tf.dadas ? `
            <div class="stats mb-3">
              <div class="stat"><div class="k">Dadas</div><div class="v">${tf.dadas}</div></div>
              <div class="stat"><div class="k">Concluídas</div><div class="v win">${tf.concluidas}</div></div>
              <div class="stat"><div class="k">Por fazer</div><div class="v">${tf.porFazer.length}</div></div>
              <div class="stat"><div class="k">Fora de prazo</div><div class="v ${tf.atrasadas.length ? 'loss' : ''}">${tf.atrasadas.length}</div></div>
            </div>
            <span class="bar ${tf.pct === 100 ? 'win' : ''}"><i style="width:${tf.pct.toFixed(1)}%"></i></span>
            ${tf.porFazer.length ? `<div class="fgroup mt-4"><span class="flabel">Por fazer</span>
              <div class="tarefas">${tf.porFazer.map((t) => linha(t, null)).join('')}</div></div>` : ''}
            ${tf.feitas.length ? `<div class="fgroup" style="margin-bottom:0"><span class="flabel">Concluídas</span>
              <div class="tarefas">${tf.feitas.map((t) => linha(t, KA.programa.feita(a, t.id))).join('')}</div></div>` : ''}`
            : `<p class="small">Ainda não deste nenhuma tarefa a este aluno. Serve para trabalho entre
               aulas: repetições em backtesting, leituras, revisão do journal.</p>`
        })}</div>`;
      })()}

      ${eTrader ? '' : (() => {
        const b = KA.programa.balancoAulas(a);
        const linha = (au, tom) => `<li>
          <span class="td num">${u.dataCurta(au.data)}${au.hora ? ' · ' + u.esc(au.hora) : ''}</span>
          <span class="${tom}">${u.esc(au.titulo || au.tipo)}${au.duracao ? ' · ' + au.duracao + ' min' : ''}</span>
        </li>`;
        return `<div class="mt-4">${ui.panel({
          titulo: 'Aulas deste aluno',
          meta: b.teto !== null ? `${b.dadas} de ${b.teto} do pacote` : `${b.dadas} dadas`,
          corpo: `
            <div class="stats mb-3">
              <div class="stat"><div class="k">Assistiu</div><div class="v win">${b.dadas}</div></div>
              <div class="stat"><div class="k">Faltou</div><div class="v ${b.faltas ? 'loss' : ''}">${b.faltas}</div></div>
              <div class="stat"><div class="k">Marcadas</div><div class="v">${b.agendadas}</div></div>
              <div class="stat"><div class="k">Por dar no pacote</div><div class="v">${b.porDar === null ? '—' : b.porDar}</div></div>
              <div class="stat"><div class="k">Horas de aula</div><div class="v">${u.fmt(b.horas, 0)}h</div></div>
              <div class="stat"><div class="k">Assiduidade</div><div class="v">${u.fmt(b.pct, 0)}%</div></div>
            </div>
            ${b.lista.agendadas.length ? `<div class="fgroup">
              <span class="flabel">Marcadas, por dar</span>
              <ol class="timeline">${b.lista.agendadas.map((x) => linha(x, 'accent')).join('')}</ol></div>` : ''}
            ${b.lista.faltas.length ? `<div class="fgroup">
              <span class="flabel">Aulas que perdeu</span>
              <ol class="timeline">${b.lista.faltas.map((x) => linha(x, 'loss')).join('')}</ol>
              <p class="small mt-3">Se afinal esteve presente, abre a aula em Aulas e corrige as presenças.</p></div>` : ''}
            ${b.lista.assistidas.length ? `<div class="fgroup" style="margin-bottom:0">
              <span class="flabel">Aulas que teve</span>
              <ol class="timeline">${b.lista.assistidas.slice(0, 8).map((x) => linha(x, '')).join('')}</ol></div>`
              : '<p class="small">Ainda não assistiu a nenhuma aula.</p>'}
            <div class="row mt-4"><button class="btn" data-marcar="${a.id}">${u.icon('calendar')}Marcar aula</button></div>`
        })}</div>`;
      })()}

      ${!eTrader && KA.programa.proximasAulas(a.id).length ? `<div class="recado mt-4">
        <span class="eyebrow">Aulas marcadas</span>
        ${KA.programa.proximasAulas(a.id).slice(0, 3).map((x) => `<p>${u.dataLonga(x.data)}${x.hora ? ' às ' + u.esc(x.hora) : ''} · ${u.esc(x.titulo || x.tipo)}</p>`).join('')}
      </div>` : ''}

      ${al.length ? `<div class="alertas mt-4">
        ${al.map((x) => `<div class="alerta ${x.tom}">${u.esc(x.texto)}</div>`).join('')}
      </div>` : ''}

      ${eTrader ? '' : `<div class="mt-4">${ui.panel({
        titulo: 'Percurso no programa',
        meta: pr.pacote ? u.esc(pr.pacote.nome) : 'sem pacote',
        corpo: pr.pacote ? `
          <div class="row mb-3">
            ${ui.tagPagamento(mat.pagamento)}
            <span class="tag">Início ${u.dataCurta(mat.inicio || a.criado)}</span>
            ${fa ? `<span class="tag b">Fase atual: ${u.esc(fa.fase.nome)}</span>` : ''}
            <span class="tag">${pr.dados} de ${pr.total} temas dados</span>
            <span class="tag ${pr.dominados ? 'g' : ''}">${pr.dominados} dominados</span>
            <span class="small push">Presenças: ${ass.presencas} de ${ass.total}</span>
          </div>
          ${mat.notas ? `<p class="small mb-3">${u.esc(mat.notas)}</p>` : ''}
          <div class="trilho">
            ${pr.fases.map((f, i) => `<div class="trilho-f ${f.completa ? 'completa' : fa && fa.fase.id === f.fase.id ? 'atual' : ''}">
              <div class="row"><span class="fase-n">${String(i + 1).padStart(2, '0')}</span>
                <b>${u.esc(f.fase.nome)}</b>
                <span class="small num push">${f.dados}/${f.total}</span></div>
              <span class="bar ${f.completa ? 'win' : ''}"><i style="width:${f.pct.toFixed(1)}%"></i></span>
            </div>`).join('')}
          </div>
          <p class="small mt-3">Abre o terminal do aluno para marcar temas como dominados.</p>`
          : `<p class="small">Este aluno ainda não tem pacote atribuído.
             <button class="btn sm mt-3" data-matricula="${a.id}">Atribuir pacote</button></p>`
      })}</div>`}

      <div class="grid g-main mt-4">
        <div>
          <div class="eyebrow mb-3">O que a análise deste aluno mostra</div>
          <div class="finds">${analise.descobertas.slice(0, 6).map(cartaoDescoberta).join('')
            || '<p class="small">Ainda sem amostra para analisar.</p>'}</div>

          <div class="mt-4">${ui.panel({
            titulo: 'Últimas operações',
            meta: `${r.m.trades} no total`,
            flush: true,
            corpo: ultimas.length ? `<div class="tablewrap"><table>
              <thead><tr><th>Data</th><th>Ativo</th><th>Modelo</th><th>Resultado</th><th>Processo</th><th>Registo</th></tr></thead>
              <tbody>${ultimas.map((t) => {
                /* O denominador é a checklist da própria operação, não a
                   genérica: um aluno do Prime Setup 2 responde a nove
                   critérios, e comparar nove contra sete dava "8/7". */
                const total = (t.checklist || []).length || KA.CHECKS.length;
                const disc = (t.checklist || []).filter(Boolean).length;
                const imgs = st.comAluno(a.id, () => st.imagensDe(t).length);
                return `<tr data-op="${t.id}" tabindex="0">
                  <td class="num">${u.dataCurta(t.data)}</td>
                  <td>${ui.ativo(t.ativo)}</td>
                  <td>${u.esc(t.modelo || '—')}</td>
                  <td>${ui.etiquetaR(t.r || 0)}</td>
                  <td><span class="tag ${disc === total ? 'g' : disc >= total - 1 ? '' : 'r'}">${disc}/${total}</span>${t.plano && t.plano !== 'seguido' ? ` <span class="tag r">${t.plano === 'parcial' ? 'parcial' : 'desvio'}</span>` : ''}</td>
                  <td>${imgs ? `<span class="tag b">${imgs}</span>` : '<span class="small">—</span>'}</td>
                </tr>`;
              }).join('')}</tbody></table></div>`
              : '<div class="pbody"><p class="small">Sem operações registadas.</p></div>'
          })}</div>
        </div>

        <div>
          ${ui.panel({
            titulo: 'Feedback do mentor',
            meta: `${notas.length}`,
            corpo: notas.length ? `<div class="notas">
              ${notas.map((n) => `<div class="nota ${n.fixada ? 'fixa' : ''}">
                ${n.fixada ? '<span class="tag b mb-3">Fixada no painel do aluno</span>' : ''}
                <p>${u.esc(n.texto)}</p>
                <div class="am">${u.esc(n.autor)} · ${u.dataCurta(n.data)}</div>
              </div>`).join('')}</div>`
              : '<p class="small">Ainda não escreveste feedback para este aluno. A nota fixada aparece no painel principal dele, mal ele entre.</p>'
          })}

          <div class="mt-4">${ui.panel({
            titulo: 'Plano sugerido a este aluno',
            corpo: `<ol class="plano">${analise.plano.map((p) =>
              `<li><b>${u.esc(p.titulo)}</b><span>${u.esc(p.acao)}</span></li>`).join('')}</ol>`
          })}</div>
        </div>
      </div>`;
  }

  /* ======================= VISTA ======================= */
  KA.views.turma = {
    titulo: 'Turma',
    sub: () => estudanteAberto() ? 'Dossiê do aluno' : `${u.plural(st.estudantes().length, 'aluno')} ${st.estudantes().length === 1 ? 'inscrito' : 'inscritos'}`,
    acoes: () => estudanteAberto() ? '' :
      `${st.root.alunos.some((a) => ['KA-ANA1', 'KA-BRU2', 'KA-CAT3'].includes(a.codigo))
          ? `<button class="btn danger" data-acao="limpar-demo">${u.icon('trash')}Limpar demonstração</button>` : ''}
       ${KA.nuvem.ativa() ? `<button class="btn" data-acao="contas">${u.icon('user')}Contas na nuvem</button>` : ''}
       <button class="btn" data-acao="importar">${u.icon('download')}Importar aluno</button>
       <button class="btn" data-acao="validar">${u.icon('check')}Validar certificado</button>
       <button class="btn pri" data-acao="novo">${u.icon('plus')}Inscrever aluno</button>`,

    render() {
      const aberto = estudanteAberto();
      if (aberto) return dossie(aberto);

      const alunos = st.estudantes();
      if (!alunos.length) {
        return ui.vazio({
          titulo: 'A turma está vazia',
          texto: 'Inscreve o primeiro aluno. O terminal cria-lhe a conta e dá-te a mensagem pronta a enviar.',
          acao: `<button class="btn pri" data-acao="novo">${u.icon('plus')}Inscrever aluno</button>`
        });
      }

      const resumos = alunos.map((a) => ({ a, r: resumo(a), al: alertas(a, resumo(a)) }));
      const emRisco = resumos.filter((x) => pior(x.al) === 'risco');
      const paradosHa3 = resumos.filter((x) => x.r.parado >= 3);
      const mediaNota = u.media(resumos, (x) => x.r.nota.valor);
      const totalOps = u.soma(resumos, (x) => x.r.m.trades);

      return `
        <div class="stats mb-3">
          <div class="stat"><div class="k">Alunos</div><div class="v">${alunos.length}</div></div>
          <div class="stat"><div class="k">Precisam de atenção</div><div class="v ${emRisco.length ? 'loss' : ''}">${emRisco.length}</div></div>
          <div class="stat"><div class="k">Parados há 3+ dias</div><div class="v">${paradosHa3.length}</div></div>
          <div class="stat"><div class="k">Nota média da turma</div><div class="v">${u.fmt(mediaNota, 0)}</div></div>
          <div class="stat"><div class="k">Operações registadas</div><div class="v">${totalOps}</div></div>
        </div>

        <div class="row mb-3">
          <span class="small">Os diagnósticos que os alunos fazem no site ficam no painel do consultor, com a mesma conta de mentor.</span>
          <a class="btn sm ghost push" href="https://www.kunangacourse.com/painel/diagnosticos" target="_blank" rel="noopener">Ver diagnósticos</a>
        </div>

        ${emRisco.length ? `<div class="alertas mb-3">
          ${emRisco.map((x) => `<div class="alerta risco">
            <b>${u.esc(x.a.perfil.nome)}:</b> ${u.esc(x.al.filter((y) => y.tom === 'risco').map((y) => y.texto).join(' '))}
            <button class="btn sm push" data-aluno="${x.a.id}">Abrir dossiê</button>
          </div>`).join('')}
        </div>` : ''}

        ${ui.panel({
          titulo: 'Alunos',
          meta: 'clica numa linha para abrir o dossiê',
          flush: true,
          corpo: `<div class="tablewrap"><table>
            <thead><tr>
              <th>Aluno</th><th>Sinal</th><th>Pacote</th><th>Pagamento</th><th>Conta</th><th>Último acesso</th><th>Ops</th><th>Sessões</th>
              <th>Horas</th><th>Sequência</th><th>Consistência</th><th>Processo</th>
              <th>Última atividade</th><th>Sinal principal</th>
            </tr></thead>
            <tbody>${alunos.map(linha).join('')}</tbody>
          </table></div>`
        })}

        ${st.eDemo() ? `<div class="nota-amostra mt-4">
          Isto é a demonstração: os alunos são fictícios e nada sai deste navegador. Para uma turma
          real, entra com a tua conta de mentor. Cada aluno recebe a sua conta, e o servidor só lhe
          deixa ver o que é dele.
        </div>` : ''}`;
    },

    montar(el) {
      el.addEventListener('click', (e) => {
        if (e.target.closest('[data-voltar]')) { abertoId = null; KA.app.render(); return; }

        const abrir = e.target.closest('[data-abrir]');
        if (abrir) { KA.app.abrirAluno(abrir.dataset.abrir); return; }

        const nota = e.target.closest('[data-nota]');
        if (nota) { this.formNota(nota.dataset.nota); return; }

        const mc = e.target.closest('[data-marcar]');
        if (mc) {
          const al = st.root.alunos.find((x) => x.id === mc.dataset.marcar);
          KA.views.aulas.formulario({
            id: u.uid(), data: u.hoje(), hora: '18:00', duracao: 90, tipo: 'Individual',
            pacoteId: (al.matricula || {}).pacoteId || null, titulo: '', temas: [],
            alunos: [al.id], estado: 'Agendada', notas: ''
          });
          return;
        }

        const cert = e.target.closest('[data-certificado]');
        if (cert) { this.certificado(cert.dataset.certificado); return; }

        const nt = e.target.closest('[data-nova-tarefa]');
        if (nt) { this.formTarefa(nt.dataset.novaTarefa); return; }
        const rt = e.target.closest('[data-reabrir-tarefa]');
        if (rt) {
          const [aid, tid] = rt.dataset.reabrirTarefa.split('|');
          KA.programa.reabrirTarefa(st.root.alunos.find((x) => x.id === aid), tid);
          KA.app.render(true); u.toast('Tarefa reaberta.');
          return;
        }
        const at = e.target.closest('[data-apagar-tarefa]');
        if (at) {
          const [aid, tid] = at.dataset.apagarTarefa.split('|');
          KA.programa.apagarTarefa(st.root.alunos.find((x) => x.id === aid), tid);
          KA.app.render(true); u.toast('Tarefa apagada.');
          return;
        }

        const rm = e.target.closest('[data-remover]');
        if (rm) { this.removerAluno(rm.dataset.remover); return; }

        const en = e.target.closest('[data-enviar]');
        if (en) { this.exportarParaAluno(en.dataset.enviar); return; }

        const mt = e.target.closest('[data-matricula]');
        if (mt) { this.formMatricula(mt.dataset.matricula); return; }

        const cod = e.target.closest('[data-codigo]');
        if (cod) { this.credenciais(cod.dataset.codigo); return; }

        const susp = e.target.closest('[data-suspender]');
        if (susp) { this.suspender(susp.dataset.suspender); return; }

        const op = e.target.closest('[data-op]');
        if (op && abertoId) { st.comAluno(abertoId, () => KA.views.journal.ficha(op.dataset.op)); return; }

        const al = e.target.closest('[data-aluno]');
        if (al) { abertoId = al.dataset.aluno; KA.app.render(); }
      });
      el.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter') return;
        const al = e.target.closest('[data-aluno]');
        if (al) { abertoId = al.dataset.aluno; KA.app.render(); }
      });
    },

    acao(nome) {
      if (nome === 'novo') this.inscrever();
      if (nome === 'validar') this.validarCertificado();
      if (nome === 'importar') this.importarAluno();
      if (nome === 'limpar-demo') this.limparDemo();
      if (nome === 'contas') this.contasNuvem();
    },

    /* --- Contas na nuvem ---------------------------------------------------- */

    /** Cria a conta de um aluno no servidor e guarda a senha para a mostrar uma vez. */
    async criarConta(a) {
      KA.contas.garantirCredenciais(a);
      const r = await KA.nuvem.contas('criar-aluno', { aluno_id: a.id, username: a.username, nome: a.perfil.nome });
      KA.contas.lembrarSenha(a.id, r.senha);
      return r.senha;
    },

    /**
     * Quem da turma ainda não tem conta, e criá-las todas de uma vez. É o
     * caminho para uma turma que já existia antes das contas reais: os
     * journals ficam, cada um recebe um utilizador e uma senha temporária.
     */
    async contasNuvem() {
      let membros;
      try { membros = await KA.nuvem.membros(); } catch (e) { u.toast('Sem ligação à nuvem: ' + e.message); return; }
      const comConta = new Set(membros.map((m) => m.aluno_id));
      const sem = st.root.alunos.filter((a) => !comConta.has(a.id));

      ui.modal({
        titulo: 'Contas na nuvem',
        sub: `${comConta.size} com conta · ${sem.length} sem conta`,
        corpo: sem.length
          ? `<p>Estes ainda não conseguem entrar: falta-lhes a conta.</p>
             <ul class="lista-mudancas">${sem.map((a) => `<li>${u.esc(a.perfil.nome)} <span class="small num">${u.esc(a.username || '')}</span></li>`).join('')}</ul>
             <p class="small mt-3">Cada um recebe um utilizador e uma senha temporária. As senhas só
               aparecem uma vez, no fim. Copia-as logo para as entregares.</p>
             <div id="cRes" class="mt-3"></div>`
          : '<p>Todos os alunos têm conta.</p>',
        rodape: sem.length
          ? `<button class="btn pri" data-criar-todas>Criar ${sem.length} conta(s)</button>
             <button class="btn ghost" data-fechar>Fechar</button>`
          : '<button class="btn pri" data-fechar>Fechar</button>',
        aoMontar: (m) => {
          const b = m.querySelector('[data-criar-todas]');
          if (!b) return;
          b.addEventListener('click', async () => {
            b.disabled = true;
            const res = u.$('#cRes', m);
            const linhas = [];
            for (const a of sem) {
              res.innerHTML = `<span class="small">A criar a conta de ${u.esc(a.perfil.nome)}…</span>`;
              try { linhas.push({ a, senha: await this.criarConta(a) }); }
              catch (e) { linhas.push({ a, erro: e.message }); }
            }
            st.guardarJa();
            const site = KA.nuvem.linkLigacao();
            const texto = linhas.filter((l) => l.senha)
              .map((l) => `${l.a.perfil.nome}\nUtilizador: ${l.a.username}\nSenha temporária: ${l.senha}`).join('\n\n');
            res.innerHTML = `
              <div class="fgroup"><span class="flabel">Link para todos ligarem o terminal</span>
                <input class="inp num" readonly value="${u.esc(site)}"></div>
              <div class="fgroup"><span class="flabel">Credenciais (só agora)</span>
                <textarea class="inp num" id="cTexto" style="min-height:160px" readonly>${u.esc(texto)}</textarea></div>
              ${linhas.filter((l) => l.erro).map((l) => `<p class="err">${u.esc(l.a.perfil.nome)}: ${u.esc(l.erro)}</p>`).join('')}
              <button class="btn" data-copiar>Copiar credenciais</button>`;
            res.querySelector('[data-copiar]').addEventListener('click', () => {
              const t = u.$('#cTexto', m);
              if (navigator.clipboard) navigator.clipboard.writeText(t.value).then(() => u.toast('Copiado.'));
              else { t.select(); u.toast('Seleciona e copia com Ctrl+C.'); }
            });
            b.remove();
            try { await KA.nuvem.sincronizar(); } catch (e) { /* as contas já existem; a ficha sobe na próxima */ }
          });
        }
      });
    },

    /* --- Inscrição --------------------------------------------------------- */
    inscrever() {
      ui.modal({
        titulo: 'Inscrever aluno',
        sub: 'O terminal gera o código de acesso.',
        corpo: `
          <div class="fgroup"><label for="nNome">Nome do aluno</label>
            <input id="nNome" class="inp" placeholder="Nome completo"></div>
          <div class="fgroup"><label for="nPacote">Pacote</label>
            <select id="nPacote" class="inp">
              <option value="">Atribuir depois</option>
              ${st.root.pacotes.map((pk) => `<option value="${pk.id}">${u.esc(pk.nome)}</option>`).join('')}
            </select></div>
          <div class="fgroup" style="margin-bottom:0"><label for="nObjetivo">Objetivo inicial</label>
            <textarea id="nObjetivo" class="inp" placeholder="O que este aluno deve conseguir nas próximas quatro semanas."></textarea></div>`,
        rodape: `<button class="btn pri" data-guardar>Inscrever</button>
                 <button class="btn ghost" data-fechar>Cancelar</button>
                 <span class="err push" id="nErro"></span>`,
        aoMontar: (m) => m.querySelector('[data-guardar]').addEventListener('click', () => {
          const nome = u.$('#nNome', m).value.trim();
          if (!nome) { u.$('#nErro', m).textContent = 'Indica o nome.'; return; }
          const a = st.criarAluno(nome, u.$('#nObjetivo', m).value.trim());
          const pkId = u.$('#nPacote', m).value;
          if (pkId) {
            a.matricula.pacoteId = pkId;
            a.matricula.inicio = u.hoje();
            a.matricula.expira = KA.acesso.expiraEm(a);
          }
          KA.contas.garantirCredenciais(a);
          KA.acesso.notificar(a, `Bem-vindo à ${KA.marca.nome()}. Começa por registar o teu dia de estudo.`, 'ok');
          st.guardarJa();
          ui.fechar();
          KA.app.render();
          if (!KA.nuvem.ativa()) { this.mostrarCodigo(a); return; }
          u.toast('A criar a conta…');
          this.criarConta(a)
            .then(() => KA.nuvem.sincronizar().catch(() => {}))
            .then(() => this.mostrarCodigo(a))
            .catch((e) => { u.toast('O aluno ficou inscrito, mas a conta não foi criada: ' + e.message); this.mostrarCodigo(a); });
        })
      });
    },

    mostrarCodigo(a) { this.credenciais(a.id, true); },

    /**
     * Painel de credenciais do aluno: o utilizador, a senha temporária (só
     * no instante em que o servidor a devolve) e a mensagem pronta a enviar,
     * com o link que liga o terminal dele à academia.
     */
    async credenciais(id, acabadoDeInscrever) {
      const a = st.root.alunos.find((x) => x.id === id);
      if (!a) return;
      if (KA.contas.garantirCredenciais(a)) st.guardarJa();

      const nv = KA.nuvem;
      let temConta = null;           // null = sem nuvem, não se sabe
      if (nv.ativa()) {
        try { temConta = (await nv.membros()).some((m) => m.aluno_id === a.id); } catch (e) { temConta = null; }
      }

      // A senha só existe em texto simples em memória, no instante em que o
      // servidor a devolve — ver core/contas.js. Depois disso, só uma nova.
      const senhaPlano = KA.contas.senhaPlanoDe(a.id);
      const eTrader = st.eTrader(a);
      /* Um trader não tem pacote nem matrícula: o que conta é o período de teste ou o plano. */
      let membro = null;
      if (eTrader && nv.ativa()) {
        try { membro = (await KA.pagamentos.membros()).find((x) => x.aluno_id === a.id) || null; } catch (e) { membro = null; }
      }
      const acessoTrader = !membro ? 'sem limite'
        : membro.teste_ate ? `período de teste até ${u.dataCurta(membro.teste_ate)}`
        : membro.plano ? `plano ${KA.pagamentos.nomePlano(membro.plano).toLowerCase()}${membro.acesso_ate ? ' até ' + u.dataCurta(membro.acesso_ate) : ''}`
        : membro.acesso_ate ? `até ${u.dataCurta(membro.acesso_ate)}` : 'sem limite';
      const est = KA.acesso.estado(a);
      const expira = KA.acesso.expiraEm(a);
      const pk = KA.programa.pacote((a.matricula || {}).pacoteId);
      const link = nv.linkLigacao();

      const linhaSenha = senhaPlano
        ? `Senha temporária: ${senhaPlano}\n`
        : `Senha: já foi entregue antes. Se a perdeste, pede uma nova ao mentor.\n`;

      const mensagem = `Olá ${a.perfil.nome}, bem-vindo à ${KA.marca.nome()}.\n\n` +
        (link ? `1. Abre este link (liga o terminal à academia):\n${link}\n\n2. Entra com:\n` : 'Acesso ao Kunanga Terminal\n') +
        `Utilizador: ${a.username}\n` + linhaSenha + `\n` +
        (eTrader
          ? (membro && membro.teste_ate ? `Período de teste até: ${u.dataLonga(membro.teste_ate)}\n` : '') +
            `\nEntra, muda a senha no Perfil e regista a tua primeira operação no Trading Journal.`
          : (pk ? `Pacote: ${pk.nome}\n` : '') +
            (expira ? `Acesso válido até: ${u.dataLonga(expira)}\n` : '') +
            `\nEntra, muda a senha no Perfil e começa por registar o teu dia de estudo.`);

      const estadoConta = temConta === null ? (nv.ativa() ? 'não foi possível confirmar' : 'só neste navegador (sem nuvem)')
        : temConta ? 'criada' : 'ainda não criada';

      ui.modal({
        titulo: acabadoDeInscrever ? (eTrader ? 'Trader criado' : 'Estudante criado') : 'Credenciais de ' + a.perfil.nome,
        sub: acabadoDeInscrever ? 'Guarda ou envia estes dados agora.' : 'Entrega-lhe estes dados.',
        corpo: `
          <div class="cred-grid">
            <div><dt>Utilizador</dt><dd class="num">${u.esc(a.username)}</dd></div>
            <div><dt>Senha temporária</dt><dd class="num">${senhaPlano ? u.esc(senhaPlano) : 'gera uma nova para a veres'}</dd></div>
            <div><dt>Conta na nuvem</dt><dd>${u.esc(estadoConta)}</dd></div>
            <div><dt>Criado em</dt><dd>${u.dataCurta(a.criado)}</dd></div>
            ${eTrader
              ? `<div><dt>Perfil</dt><dd><span class="tag b">Trader</span></dd></div>
                 <div><dt>Acesso</dt><dd>${u.esc(acessoTrader)}</dd></div>`
              : `<div><dt>Pacote</dt><dd>${pk ? u.esc(pk.nome) : 'sem pacote'}</dd></div>
                 <div><dt>Expira</dt><dd>${expira ? u.dataCurta(expira) : 'sem prazo'}</dd></div>`}
            <div><dt>Estado</dt><dd><span class="tag ${est.cor}">${u.esc(est.nome)}</span></dd></div>
          </div>

          <div class="row mt-4 mb-3">
            <button class="btn" data-copiar-msg>Copiar mensagem completa</button>
            <span class="small push">Último acesso: ${a.ultimoAcesso ? u.dataCurta(a.ultimoAcesso) : 'nunca entrou'}</span>
          </div>

          <div class="fgroup">
            <span class="flabel">Mensagem pronta a enviar</span>
            <textarea class="inp" id="credMsg" style="min-height:170px" readonly>${u.esc(mensagem)}</textarea>
          </div>

          <p class="small">A senha é guardada e verificada pelo servidor; o terminal só a vê no
            instante em que é gerada. Se ${eTrader ? 'o trader' : 'o aluno'} a perdeu, gera uma nova.</p>
          <div class="err" id="credErro" aria-live="polite"></div>`,
        rodape: `<button class="btn ghost" data-fechar>Fechar</button>
                 ${temConta === false ? '<button class="btn pri" data-criar-conta>Criar conta</button>' : ''}
                 ${temConta ? '<button class="btn" data-nova-senha>Nova senha</button>' : ''}`,
        aoMontar: (m) => {
          m.querySelector('[data-copiar-msg]').addEventListener('click', () => {
            if (navigator.clipboard && navigator.clipboard.writeText)
              navigator.clipboard.writeText(mensagem).then(() => u.toast('Mensagem copiada.')).catch(() => m.querySelector('#credMsg').select());
            else { m.querySelector('#credMsg').select(); u.toast('Seleciona e copia com Ctrl+C.'); }
          });
          const erro = m.querySelector('#credErro');
          const criar = m.querySelector('[data-criar-conta]');
          if (criar) criar.addEventListener('click', async () => {
            criar.disabled = true; erro.textContent = '';
            try {
              await this.criarConta(a);
              st.guardarJa();
              ui.fechar(); this.credenciais(a.id);
              KA.nuvem.sincronizar().catch(() => {});
            } catch (e) { erro.textContent = e.message; criar.disabled = false; }
          });
          const nova = m.querySelector('[data-nova-senha]');
          if (nova) nova.addEventListener('click', async () => {
            nova.disabled = true; erro.textContent = '';
            try {
              const r = await KA.nuvem.contas('nova-senha', { aluno_id: a.id });
              KA.contas.lembrarSenha(a.id, r.senha);
              ui.fechar(); this.credenciais(a.id);
              u.toast('Nova senha temporária gerada. A anterior deixou de funcionar.');
            } catch (e) { erro.textContent = e.message; nova.disabled = false; }
          });
        }
      });
    },

    /** Verifica um código de certificado apresentado por terceiros. */
    validarCertificado() {
      ui.modal({
        titulo: 'Validar certificado',
        sub: 'Introduz o código impresso no certificado.',
        corpo: `<div class="fgroup" style="margin-bottom:0">
            <input id="vCod" class="inp num" placeholder="KA-2026-XXXX-XXXX" style="text-transform:uppercase">
          </div>
          <div id="vRes" class="mt-4"></div>`,
        rodape: `<button class="btn pri" data-ver>Verificar</button>
                 <button class="btn ghost" data-fechar>Fechar</button>`,
        aoMontar: (m) => m.querySelector('[data-ver]').addEventListener('click', async () => {
          const codigo = u.$('#vCod', m).value;
          const local = KA.acesso.validar(codigo);
          /* Fora desta consola, a resposta é a do registo público: a mesma que
             vê quem lê o QR do certificado. */
          let r = local ? { aluno: local.certificado.aluno, curso: local.certificado.curso, emitido_em: local.certificado.data,
            horas: local.certificado.horas, valido: true } : null;
          if (!r && KA.nuvem.ativa()) { try { r = await KA.nuvem.verificarCertificado(codigo); } catch (e) { r = null; } }
          u.$('#vRes', m).innerHTML = r
            ? `<div class="find ${r.valido ? 'ok' : 'bad'}"><div class="ft"><span class="dot"></span>${r.valido ? 'Certificado válido' : 'Certificado revogado'}</div>
               <p>${u.esc(r.aluno)}, ${u.esc(r.curso)},
               emitido a ${u.dataLonga(r.emitido_em)}${r.horas ? `, ${r.horas} horas` : ''}.</p></div>`
            : `<div class="find bad"><div class="ft"><span class="dot"></span>Código não encontrado</div>
               <p>Nenhum certificado corresponde a esse código.</p></div>`;
        })
      });
    },

    formNota(id) {
      const a = st.root.alunos.find((x) => x.id === id);
      ui.modal({
        titulo: 'Feedback para ' + a.perfil.nome,
        sub: 'A nota fixada aparece no painel principal do aluno.',
        corpo: `
          <div class="fgroup"><label for="fTexto">Mensagem</label>
            <textarea id="fTexto" class="inp" style="min-height:140px"
              placeholder="Concreto e verificável. Uma ou duas ações, não uma lista."></textarea></div>
          <label class="check" style="margin-bottom:0"><input type="checkbox" id="fFixar" checked>
            <span>Fixar no painel do aluno</span></label>`,
        rodape: `<button class="btn pri" data-guardar>Enviar feedback</button>
                 <button class="btn ghost" data-fechar>Cancelar</button>
                 <span class="err push" id="fErro"></span>`,
        aoMontar: (m) => m.querySelector('[data-guardar]').addEventListener('click', () => {
          const texto = u.$('#fTexto', m).value.trim();
          if (!texto) { u.$('#fErro', m).textContent = 'Escreve a mensagem.'; return; }
          st.addNota(id, texto, u.$('#fFixar', m).checked);
          KA.acesso.notificar(st.root.alunos.find((x) => x.id === id), 'O teu mentor deixou-te uma mensagem.', 'info');
          ui.fechar(); KA.app.render();
          u.toast('Feedback enviado.');
        })
      });
    },

    /* --- Certificado -------------------------------------------------------- */
    certificado(id) {
      const a = st.root.alunos.find((x) => x.id === id);
      const pr = KA.programa.progresso(a);
      const cfg = KA.programa.config(pr.pacote);
      const horas = Math.round(u.soma(KA.programa.temasDe((a.matricula || {}).pacoteId),
        (x) => (x.tema.duracao || 0) / 60));
      const emitidos = a.certificados || [];

      if (!pr.pacote) {
        ui.modal({ titulo: 'Sem pacote atribuído',
          corpo: '<p class="small">Atribui um pacote antes de emitir o certificado.</p>',
          rodape: '<button class="btn ghost" data-fechar>Fechar</button>' });
        return;
      }

      ui.modal({
        titulo: 'Emitir certificado',
        sub: `${a.perfil.nome} · ${pr.pacote.nome}`,
        corpo: `
          <div class="dl mb-3">
            <div><dt>Progresso no programa</dt><dd class="num">${u.fmt(pr.pct, 0)}% · ${pr.dados} de ${pr.total} temas</dd></div>
            <div><dt>Temas dominados</dt><dd class="num">${pr.dominados}</dd></div>
            <div><dt>Carga horária do pacote</dt><dd class="num">${horas} horas</dd></div>
            <div><dt>Certificados já emitidos</dt><dd class="num">${emitidos.length}</dd></div>
          </div>
          ${cfg.recursos.certificado === false
            ? '<p class="err">Este pacote está configurado sem certificado. Podes emitir na mesma, mas confirma que é o que queres.</p>' : ''}
          ${pr.pct < 100
            ? `<p class="small">O aluno está a ${u.fmt(pr.pct, 0)}% do programa. Um certificado emitido agora
               diz o que ele fez até aqui, e é isso que fica registado no código de validação.</p>`
            : '<p class="small">Programa concluído. O certificado regista as horas e a data.</p>'}
          <div class="ass-bloco mt-4">
            <div class="row"><b>Assinatura</b>
              <button type="button" class="btn sm ghost push" data-assinar>${KA.assinatura.atual() ? 'Mudar assinatura' : 'Adicionar assinatura'}</button></div>
            ${KA.assinatura.previa()}
          </div>
          ${emitidos.length ? `<div class="notas mt-4">${emitidos.map((c) => `<div class="nota">
            <p class="num">${u.esc(c.codigo)}</p>
            <div class="am">${u.esc(c.pacote)} · ${u.dataCurta(c.data)} · ${c.horas}h · ${u.fmt(c.progresso, 0)}%</div>
            <button class="btn sm mt-3" data-ver-cert="${a.id}|${c.codigo}">${u.icon('file')}Ver certificado</button>
          </div>`).join('')}</div>` : ''}`,
        rodape: `<button class="btn pri" data-sim>${u.icon('check')}Emitir</button>
                 <button class="btn ghost" data-fechar>Cancelar</button>`,
        aoMontar: (m) => {
          m.addEventListener('click', (e) => {
            // A assinatura abre noutra janela; ao guardar, volta-se aqui.
            if (e.target.closest('[data-assinar]')) { KA.assinatura.editar(() => this.certificado(id)); return; }
            const b = e.target.closest('[data-ver-cert]');
            if (!b) return;
            const cod = b.dataset.verCert.split('|')[1];
            const cert = (a.certificados || []).find((c) => c.codigo === cod);
            if (cert) { ui.fechar(); KA.certificado.abrir(cert, a); }
          });
          m.querySelector('[data-sim]').addEventListener('click', () => {
          // u.uid() usa o relógio: chamado duas vezes no mesmo milissegundo
          // dava blocos iguais. O gerador de acesso.js é aleatório e evita
          // caracteres que se confundem (0/O, 1/I).
          const codigo = KA.acesso.codigoCertificado();
          a.certificados = a.certificados || [];
          a.certificados.unshift({
            id: u.uid(), codigo, aluno: a.perfil.nome, pacote: pr.pacote.nome,
            data: u.hoje(), horas, progresso: pr.pct, emitidoPor: st.root.mentor.nome,
            // A assinatura é copiada para o certificado: chega ao aluno com ele.
            assinatura: KA.assinatura.atual()
          });
          st.guardarJa();
          ui.fechar();
          KA.app.render();
          u.toast('Certificado emitido: ' + codigo);
          // Mostra logo o documento — é o que o mentor quer ver a seguir.
          KA.certificado.abrir(a.certificados[0], a);
          });
        }
      });
    },

    /**
     * Remove um aluno da academia — e da nuvem. Sem apagar lá, ele voltava
     * na sincronização seguinte e continuava a conseguir entrar.
     */
    removerAluno(id) {
      const a = st.root.alunos.find((x) => x.id === id);
      if (!a) return;
      const naNuvem = KA.nuvem.ativa();

      ui.confirmar('Remover ' + a.perfil.nome,
        `Apaga o journal, o percurso e as credenciais${naNuvem ? ', aqui e na nuvem' : ''}.`, async () => {
          st.root.alunos = st.root.alunos.filter((x) => x.id !== id);
          st.root.aulas.forEach((au) => { au.alunos = (au.alunos || []).filter((x) => x !== id); });
          st.guardarJa();
          abertoId = null;
          KA.app.render();
          if (naNuvem) {
            try { await KA.nuvem.apagarAluno(id); u.toast('Aluno removido, aqui e na nuvem.'); }
            catch (e) { u.toast('Removido localmente. Falhou na nuvem: ' + e.message); }
          } else u.toast('Aluno removido.');
        });
    },

    /** Apaga os alunos de exemplo que vêm com o terminal. */
    limparDemo() {
      const demo = st.root.alunos.filter((a) => ['KA-ANA1', 'KA-BRU2', 'KA-CAT3'].includes(a.codigo));
      if (!demo.length) {
        u.toast('Já não há alunos de demonstração nesta academia.');
        return;
      }
      ui.modal({
        titulo: 'Limpar a demonstração',
        sub: `${demo.length} aluno(s) fictícios`,
        corpo: `<ul class="lista-mudancas">${demo.map((a) => `<li>${u.esc(a.perfil.nome)}</li>`).join('')}</ul>
          <p class="mt-3">São apagados${KA.nuvem.ativa() ? ' aqui e na nuvem' : ''}, com o journal e as
          credenciais deles. O programa, os pacotes e as tuas definições ficam intactos.</p>
          <p class="small mt-3">Faz isto antes de inscreveres alunos a sério. Depois disso, os de exemplo vão parar
          à nuvem e aparecem na turma de toda a gente.</p>`,
        rodape: `<button class="btn danger" data-sim>${u.icon('trash')}Apagar os fictícios</button>
                 <button class="btn ghost" data-fechar>Manter</button>`,
        aoMontar: (m) => m.querySelector('[data-sim]').addEventListener('click', async () => {
          const ids = demo.map((a) => a.id);
          st.root.alunos = st.root.alunos.filter((a) => !ids.includes(a.id));
          st.root.aulas.forEach((au) => { au.alunos = (au.alunos || []).filter((x) => !ids.includes(x)); });
          st.guardarJa();
          ui.fechar(); KA.app.render();
          if (KA.nuvem.ativa()) {
            try { for (const id of ids) await KA.nuvem.apagarAluno(id); } catch (e) { /* fica o aviso abaixo */ }
          }
          u.toast('Demonstração apagada. A academia está tua.');
        })
      });
    },

    /** Dar trabalho a um aluno: título, o que fazer e até quando. */
    formTarefa(alunoId) {
      const a = st.root.alunos.find((x) => x.id === alunoId);
      if (!a) return;
      const daqui = (d) => u.iso(new Date(Date.now() + d * 864e5));

      ui.modal({
        titulo: 'Dar tarefa',
        sub: a.perfil.nome,
        corpo: `
          <div class="fgroup"><label for="tfTitulo">Tarefa</label>
            <input id="tfTitulo" class="inp" placeholder="30 repetições do varrimento de liquidez"></div>
          <div class="fgroup"><label for="tfDesc">O que tem de fazer</label>
            <textarea id="tfDesc" class="inp" placeholder="Concreto e verificável: quantas, onde, com que critério."></textarea></div>
          <div class="fgroup" style="margin-bottom:0"><label for="tfPrazo">Prazo</label>
            <input type="date" id="tfPrazo" class="inp" value="${daqui(7)}"></div>`,
        rodape: `<button class="btn pri" data-guardar>Dar tarefa</button>
                 <button class="btn ghost" data-fechar>Cancelar</button>
                 <span class="err push" id="tfErro"></span>`,
        aoMontar: (m) => m.querySelector('[data-guardar]').addEventListener('click', () => {
          const titulo = u.$('#tfTitulo', m).value.trim();
          if (!titulo) { u.$('#tfErro', m).textContent = 'Escreve a tarefa.'; return; }
          KA.programa.darTarefa(a, {
            titulo,
            descricao: u.$('#tfDesc', m).value.trim(),
            prazo: u.$('#tfPrazo', m).value
          });
          ui.fechar(); KA.app.render();
          u.toast(KA.nuvem.ativa() ? 'Tarefa dada. Sincroniza para lhe chegar.' : 'Tarefa dada.');
        })
      });
    },

    /* --- Sincronização por ficheiro --------------------------------------- */

    /** Recebe a cópia que um aluno exportou e junta-a à turma. */
    async importarAluno() {
      let dados;
      try { dados = await KA.sync.escolherFicheiro(); }
      catch (e) { u.toast(e.message); return; }

      let r;
      try { r = KA.sync.importarAluno(dados); }
      catch (e) {
        ui.modal({ titulo: 'Não foi possível importar', sub: e.message,
          corpo: `<p class="small">Pede ao aluno o ficheiro gerado em
            <b>Perfil → Os teus dados → Exportar cópia</b>.</p>`,
          rodape: '<button class="btn ghost" data-fechar>Fechar</button>' });
        return;
      }

      KA.app.render();
      ui.modal({
        titulo: r.novo ? 'Aluno acrescentado' : 'Aluno atualizado',
        sub: r.nome,
        corpo: `<ul class="lista-mudancas">${r.mudancas.map((x) => `<li>${u.esc(x)}</li>`).join('')}</ul>
          <p class="small mt-3">O journal, o backtesting e os dias de prática vieram do ficheiro dele.
          As tuas notas, a matrícula e as credenciais ficaram como estavam.</p>`,
        rodape: '<button class="btn pri" data-fechar>Entendido</button>'
      });
    },

    /** Devolve ao aluno o programa, as aulas dele e o feedback. */
    exportarParaAluno(id) {
      const a = st.root.alunos.find((x) => x.id === id);
      if (!a) return;
      const pacote = KA.sync.exportarParaAluno(a);
      const nome = `kunanga-para-${(a.perfil.nome || 'aluno').toLowerCase().split(' ')[0]}-${u.hoje()}.json`;
      KA.sync.descarregar(pacote, nome);

      ui.modal({
        titulo: 'Ficheiro gerado',
        sub: nome,
        corpo: `<p>Envia este ficheiro a ${u.esc(a.perfil.nome)}. Ele importa-o em
            <b>Perfil → Os teus dados → Importar</b>.</p>
          <ul class="lista-mudancas mt-3">
            <li>${st.root.pacotes.length} pacote(s) do programa</li>
            <li>${pacote.aulas.length} aula(s) em que ele está inscrito</li>
            <li>${(a.notas || []).length} mensagem(ns) de feedback</li>
            <li>matrícula, credenciais e percurso validado</li>
          </ul>
          <p class="small mt-3">O journal dele não vai neste ficheiro, porque ficaria desatualizado
          e substituiria o trabalho que ele fez entretanto.</p>`,
        rodape: '<button class="btn pri" data-fechar>Entendido</button>'
      });
    },

    /* --- Matrícula --------------------------------------------------------- */
    formMatricula(id) {
      const a = st.root.alunos.find((x) => x.id === id);
      const m0 = a.matricula || { pacoteId: null, inicio: a.criado, pagamento: 'Pendente', valor: '', notas: '' };

      ui.modal({
        titulo: 'Matrícula de ' + a.perfil.nome,
        sub: 'Pacote contratado, início e estado do pagamento.',
        corpo: `
          <div class="fgroup"><label for="mtPacote">Pacote</label>
            <select id="mtPacote" class="inp">
              <option value="">Sem pacote</option>
              ${st.root.pacotes.map((p) => `<option value="${p.id}"${p.id === m0.pacoteId ? ' selected' : ''}>${u.esc(p.nome)}${p.duracao ? ' · ' + u.esc(p.duracao) : ''}</option>`).join('')}
            </select>
            ${st.root.pacotes.length ? '' : '<span class="small">Ainda não há pacotes. Cria-os em Programa.</span>'}</div>
          <div class="three">
            <div class="fgroup"><label for="mtInicio">Início</label>
              <input type="date" id="mtInicio" class="inp" value="${u.esc(m0.inicio || a.criado)}"></div>
            <div class="fgroup"><label for="mtExpira">Expira em</label>
              <input type="date" id="mtExpira" class="inp" value="${u.esc(m0.expira || '')}">
              <span class="small">Em branco = sem prazo. Ao escolher pacote, é calculado.</span></div>
            <div class="fgroup"><label for="mtPagamento">Pagamento</label>
              <select id="mtPagamento" class="inp">${ui.opcoes(KA.programa.PAGAMENTOS, m0.pagamento)}</select></div>
            <div class="fgroup"><label for="mtValor">Valor acordado <span class="small">(opcional)</span></label>
              <input id="mtValor" class="inp" value="${u.esc(m0.valor || '')}" placeholder="deixa em branco se preferires"></div>
          </div>
          <div class="fgroup" style="margin-bottom:0"><label for="mtNotas">Notas da matrícula</label>
            <textarea id="mtNotas" class="inp" placeholder="Prestações combinadas, condições, o que precisares de lembrar.">${u.esc(m0.notas || '')}</textarea></div>`,
        rodape: `<button class="btn pri" data-guardar>Guardar matrícula</button>
                 <button class="btn ghost" data-fechar>Cancelar</button>`,
        aoMontar: (mo) => {
          // Escolher pacote propõe a data de expiração a partir dos dias de acesso.
          u.$('#mtPacote', mo).addEventListener('change', (e) => {
            const cfg = KA.programa.config(KA.programa.pacote(e.target.value));
            const campo = u.$('#mtExpira', mo);
            if (!cfg.dias) { campo.value = ''; return; }
            campo.value = KA.contas.calcularExpiracao(u.$('#mtInicio', mo).value, cfg.dias);
            u.toast(`${cfg.dias} dias de acesso, até ${u.dataCurta(campo.value)}.`);
          });

          mo.querySelector('[data-guardar]').addEventListener('click', () => {
          const v = (x) => u.$('#' + x, mo).value.trim();
          a.matricula = {
            pacoteId: v('mtPacote') || null,
            inicio: v('mtInicio') || a.criado,
            expira: v('mtExpira'),
            pagamento: v('mtPagamento'),
            valor: v('mtValor'),
            notas: v('mtNotas')
          };
          st.guardarJa(); ui.fechar(); KA.app.render();
          u.toast('Matrícula atualizada.');
          });
        }
      });
    },

    suspender(id) {
      const a = st.root.alunos.find((x) => x.id === id);
      if (!a) return;
      const aSuspender = a.ativo !== false;

      ui.modal({
        titulo: aSuspender ? 'Suspender conta' : 'Reativar conta',
        sub: a.perfil.nome,
        corpo: aSuspender
          ? `<p>${u.esc(a.perfil.nome)} deixa de conseguir entrar.</p>
             <p class="small mt-3">Os dados dele ficam todos guardados. Reativas quando quiseres,
             e ele volta a entrar com as mesmas credenciais.</p>`
          : `<p>${u.esc(a.perfil.nome)} volta a poder entrar com as credenciais de sempre.</p>`,
        rodape: `<button class="btn ${aSuspender ? 'danger' : 'pri'}" data-sim>
                   ${aSuspender ? 'Suspender' : 'Reativar'}</button>
                 <button class="btn ghost" data-fechar>Cancelar</button>`,
        aoMontar: (m) => m.querySelector('[data-sim]').addEventListener('click', async () => {
          /* Na nuvem, quem barra a entrada é o servidor: a conta fica
             bloqueada no Auth e deixa de ler os documentos da academia. */
          if (KA.nuvem.ativa()) {
            try { await KA.nuvem.contas('suspender', { aluno_id: a.id, ativo: !aSuspender }); }
            catch (e) {
              if (!/ainda não tem conta/.test(e.message)) { u.toast('Não foi possível: ' + e.message); return; }
            }
          }
          a.ativo = !aSuspender;
          st.guardarJa();
          ui.fechar();
          KA.app.render();
          u.toast(a.ativo ? 'Conta reativada.' : 'Conta suspensa. Deixa de conseguir entrar.');
          if (KA.nuvem.ativa()) KA.nuvem.sincronizar().catch(() => {});
        })
      });
    },

    /** Usado pelo app quando o mentor volta da vista de um aluno. */
    abrirDossie(id) { abertoId = id; }
  };

  /* ======================= VISTA — TRADERS ======================= */
  /* A consola do mentor tem duas listas porque são duas relações diferentes:
     a turma aprende um programa, os traders só querem operar melhor. O dossiê
     é o mesmo objeto — herda daqui os formulários, o feedback, as credenciais
     e a exportação — e é `dossie()` que sabe o que não mostrar a um trader. */
  const linhaTrader = (a) => {
    const r = resumo(a);
    const al = alertas(a, r);
    const estado = pior(al);
    const iniciais = a.perfil.nome.trim().split(/\s+/).slice(0, 2).map((x) => x[0]).join('').toUpperCase();
    return `<tr data-aluno="${a.id}" tabindex="0">
      <td>
        <span class="symb"><i>${u.esc(iniciais)}</i>
        <span><b>${u.esc(a.perfil.nome)}</b><br><span class="small num">${u.esc(a.username || '')}</span></span></span>
      </td>
      <td><span class="sinal ${estado}" title="${u.esc(al.map((x) => x.texto).join(' '))}"></span></td>
      <td>${(() => { const e = KA.acesso.estado(a); return `<span class="tag ${e.cor}">${u.esc(e.nome)}</span>`; })()}</td>
      <td class="small">${a.ultimoAcesso ? u.dataCurta(a.ultimoAcesso) : 'nunca'}</td>
      <td class="num">${r.m.trades}</td>
      <td class="num">${u.fmt(r.m.winRate, 0)}%</td>
      <td class="num ${r.m.rTotal >= 0 ? 'win' : 'loss'}">${u.R(r.m.rTotal)}</td>
      <td class="num">${u.fmt(r.d.disciplina, 0)}%</td>
      <td class="num">${r.m.sessoes}</td>
      <td class="num">${u.fmt(r.m.horas, 0)}h</td>
      <td class="num">${r.m.consistencia}%</td>
      <td><span class="tag ${r.nota.letra === 'A' ? 'g' : r.nota.letra === 'D' ? 'r' : ''}">${r.nota.letra} · ${r.nota.valor}</span></td>
      <td class="small">${r.parado === 0 ? 'hoje' : r.parado === 1 ? 'ontem' : 'há ' + r.parado + ' dias'}</td>
      <td class="wrap"><span class="small">${al.length ? u.esc(al[0].texto) : 'Sem sinais de alerta.'}</span></td>
    </tr>`;
  };

  KA.views.traders = Object.assign(Object.create(KA.views.turma), {
    titulo: 'Traders',
    sub: () => traderAberto() ? 'Dossiê do trader' : `${u.plural(st.traders().length, 'trader')}`,
    acoes: () => traderAberto() ? '' :
      `<button class="btn pri" data-acao="novo">${u.icon('plus')}Novo trader</button>`,

    render() {
      const aberto = traderAberto();
      if (aberto) return dossie(aberto);

      const traders = st.traders();
      if (!traders.length) {
        return ui.vazio({
          titulo: 'Ainda não há traders',
          texto: 'Um trader não faz o curso: não tem percurso nem aulas. Tem a mesa de trabalho: '
               + 'journal, backtesting, análise e modelos. E tu continuas a ver tudo o que ele regista.',
          acao: `<button class="btn pri" data-acao="novo">${u.icon('plus')}Novo trader</button>`
        });
      }

      const resumos = traders.map((a) => { const r = resumo(a); return { a, r, al: alertas(a, r) }; });
      const emRisco = resumos.filter((x) => pior(x.al) === 'risco');
      const totalOps = u.soma(resumos, (x) => x.r.m.trades);
      const rTotal = u.soma(resumos, (x) => x.r.m.rTotal);
      const mediaDisc = u.media(resumos, (x) => x.r.d.disciplina);

      return `
        <div class="stats mb-3">
          <div class="stat"><div class="k">Traders</div><div class="v">${traders.length}</div></div>
          <div class="stat"><div class="k">Precisam de atenção</div><div class="v ${emRisco.length ? 'loss' : ''}">${emRisco.length}</div></div>
          <div class="stat"><div class="k">Operações registadas</div><div class="v">${totalOps}</div></div>
          <div class="stat"><div class="k">Resultado somado</div><div class="v ${rTotal >= 0 ? 'win' : 'loss'}">${u.R(rTotal)}</div></div>
          <div class="stat"><div class="k">Disciplina média</div><div class="v">${u.fmt(mediaDisc, 0)}%</div></div>
        </div>

        ${emRisco.length ? `<div class="alertas mb-3">
          ${emRisco.map((x) => `<div class="alerta risco">
            <b>${u.esc(x.a.perfil.nome)}:</b> ${u.esc(x.al.filter((y) => y.tom === 'risco').map((y) => y.texto).join(' '))}
            <button class="btn sm push" data-aluno="${x.a.id}">Abrir dossiê</button>
          </div>`).join('')}
        </div>` : ''}

        ${ui.panel({
          titulo: 'Traders',
          meta: 'clica numa linha para abrir o dossiê',
          flush: true,
          corpo: `<div class="tablewrap"><table>
            <thead><tr>
              <th>Trader</th><th>Sinal</th><th>Conta</th><th>Último acesso</th><th>Ops</th><th>Acerto</th>
              <th>Resultado</th><th>Disciplina</th><th>Sessões</th><th>Horas</th><th>Consistência</th>
              <th>Processo</th><th>Última atividade</th><th>Sinal principal</th>
            </tr></thead>
            <tbody>${traders.map(linhaTrader).join('')}</tbody>
          </table></div>`
        })}`;
    },

    acao(nome) {
      if (nome === 'novo') return this.registarTrader();
      return KA.views.turma.acao.call(this, nome);
    },

    /** Abrir uma conta de trader. Sem pacote, sem matrícula — não há curso. */
    registarTrader() {
      ui.modal({
        titulo: 'Novo trader',
        sub: 'O terminal gera o código de acesso.',
        corpo: `
          <div class="fgroup"><label for="tNome">Nome</label>
            <input id="tNome" class="inp" placeholder="Nome completo"></div>
          <div class="fgroup" style="margin-bottom:0"><label for="tObjetivo">O que quer melhorar</label>
            <textarea id="tObjetivo" class="inp" placeholder="O que este trader quer corrigir nas próximas quatro semanas."></textarea></div>
          ${KA.nuvem.ativa() && !KA.pagamentos.eGratuito() ? `<label class="row mt-3" style="gap:10px;align-items:flex-start;cursor:pointer">
            <input type="checkbox" id="tTeste" checked style="margin-top:3px">
            <span><b>Começar em período de teste</b><br><span class="small">A conta é real, com utilizador e senha.
              No fim do teste, sem plano pago, o acesso fica em pausa e ele vê os planos. Os dados nunca se perdem.</span></span>
          </label>` : ''}
          <p class="small mt-3">Um trader vê o Painel, o Journal, o Backtesting, a Análise e os Modelos.
            Não tem percurso nem aulas, mas tu continuas a ler o que ele regista e a escrever-lhe feedback.</p>`,
        rodape: `<button class="btn pri" data-guardar>Criar conta</button>
                 <button class="btn ghost" data-fechar>Cancelar</button>`,
        aoMontar: (m) => m.querySelector('[data-guardar]').addEventListener('click', () => {
          const nome = u.$('#tNome', m).value.trim();
          if (!nome) return u.toast('Falta o nome.');
          const emTeste = !!(u.$('#tTeste', m) && u.$('#tTeste', m).checked);
          const t = st.criarTrader(nome, u.$('#tObjetivo', m).value.trim());
          KA.contas.garantirCredenciais(t);
          st.guardarJa();
          ui.fechar();
          abertoId = t.id;
          KA.app.render();
          if (!KA.nuvem.ativa()) { u.toast(`${nome} registado. Entrega-lhe as credenciais em Credenciais.`); return; }
          /* Conta real logo à cabeça: com teste, o acesso fica limitado aos dias definidos na academia. */
          u.toast('A criar a conta…');
          KA.views.turma.criarConta.call(KA.views.turma, t)
            .then(() => KA.nuvem.sincronizar().catch(() => {}))
            .then(() => (emTeste ? KA.pagamentos.iniciarTeste(t.id) : null))
            .then((fim) => {
              if (fim) u.toast(`${nome} está em período de teste até ${u.dataCurta(fim)}.`);
              KA.views.turma.mostrarCodigo.call(KA.views.turma, t);
            })
            .catch((e) => { u.toast('O trader ficou registado, mas falhou um passo na nuvem: ' + e.message); });
        })
      });
    }
  });

})(window.KA = window.KA || {});
