/* ==========================================================================
   VISTAS — PAGAMENTOS (aluno) e COBRANÇAS (mentor)

   O aluno vê a mensalidade em aberto, como pagar e onde enviar o
   comprovativo. O mentor vê o mês, a fila de comprovativos para confirmar e
   a cobrança de cada aluno. Os dados vêm da nuvem a cada abertura; nada
   disto vive no estado local, porque é o servidor que decide o acesso.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, ui = KA.ui, st = KA.state, pg = KA.pagamentos;

  const tag = (estado) => {
    const e = pg.ESTADOS[estado] || { nome: estado, cor: '' };
    return `<span class="tag ${e.cor}">${u.esc(e.nome)}</span>`;
  };
  const copiar = (texto) => {
    if (navigator.clipboard) navigator.clipboard.writeText(texto).then(() => u.toast('Copiado.'));
  };
  const carregando = '<p class="small">A carregar…</p>';

  /* ======================= ALUNO ======================= */
  let minhas = null, dadosPag = null, erroAluno = '';

  async function carregarAluno() {
    try { [minhas, dadosPag] = await Promise.all([pg.minhas(), pg.dadosPagamento()]); erroAluno = ''; }
    catch (e) { erroAluno = e.message; }
    if (KA.app.atual === 'pagamentos') KA.app.render(true);
  }

  KA.views.pagamentos = {
    titulo: 'Pagamentos',
    sub: () => 'Mensalidades e comprovativos',

    render() {
      if (!KA.nuvem.ativa()) return ui.vazio({ titulo: 'Sem pagamentos na demonstração', texto: 'Na conta da tua academia é aqui que vês e pagas as mensalidades.' });
      if (!minhas) { if (!erroAluno) carregarAluno(); return erroAluno ? ui.vazio({ titulo: 'Não foi possível abrir', texto: erroAluno }) : carregando; }

      const abertas = minhas.filter((f) => ['pendente', 'rejeitada', 'em_analise'].includes(f.estado));
      const p = dadosPag || {};
      const linhaCopiar = (rotulo, valor) => valor ? `
        <div class="row" style="justify-content:space-between"><span><span class="small">${rotulo}</span><br><b class="num">${u.esc(valor)}</b></span>
        <button class="btn sm ghost" data-copiar="${u.esc(valor)}">Copiar</button></div>` : '';

      const comoPagar = ui.panel({
        titulo: 'Como pagar',
        corpo: (p.iban || p.express)
          ? `${linhaCopiar('IBAN', p.iban)}${p.titular ? `<p class="small mt-3">Titular: ${u.esc(p.titular)}${p.banco ? ' · ' + u.esc(p.banco) : ''}</p>` : ''}
             ${linhaCopiar('Multicaixa Express', p.express)}
             <p class="small mt-3">${u.esc(p.instrucoes || 'Põe a referência da mensalidade no descritivo e envia aqui o comprovativo.')}</p>`
          : '<p class="small">O teu mentor ainda não indicou os dados de pagamento.</p>'
      });

      const cartao = (f) => `
        <section class="panel mb-3"><div class="pbody">
          <div class="row"><b>${u.esc(f.descricao)}</b><span class="push">${tag(f.estado)}</span></div>
          <div class="stats mt-3">
            <div class="stat"><div class="k">Valor</div><div class="v">${u.esc(pg.valor(f))}</div></div>
            <div class="stat"><div class="k">Prazo</div><div class="v ${pg.emAtraso(f) ? 'loss' : ''}">${u.dataCurta(f.vence)}</div></div>
            <div class="stat"><div class="k">Referência</div><div class="v num">${u.esc(f.referencia)}</div></div>
          </div>
          ${f.estado === 'rejeitada' && f.nota_mentor ? `<p class="msg mt-3" data-tom="erro">O mentor recusou o comprovativo: ${u.esc(f.nota_mentor)}</p>` : ''}
          ${f.estado === 'em_analise' ? '<p class="small mt-3">Comprovativo enviado. O mentor vai confirmar.</p>'
            : `<div class="row mt-3">
                 <button class="btn sm ghost" data-copiar="${u.esc(f.referencia)}">Copiar referência</button>
                 <label class="btn sm pri" for="comp-${f.id}">Enviar comprovativo</label>
                 <input type="file" id="comp-${f.id}" data-comprovativo="${f.id}" accept="image/png,image/jpeg,image/webp,application/pdf" class="sr-only">
               </div>`}
        </div></section>`;

      const historico = minhas.filter((f) => !abertas.includes(f));
      return `
        <div class="two">
          <div>${abertas.length ? abertas.map(cartao).join('') : ui.panel({ titulo: 'Tudo em dia', corpo: '<p class="small">Não tens mensalidades por pagar.</p>' })}</div>
          <div>${comoPagar}</div>
        </div>
        ${historico.length ? ui.panel({
          titulo: 'Histórico', flush: true,
          corpo: `<div class="tablewrap"><table><thead><tr><th>Mês</th><th>Valor</th><th>Estado</th><th>Pago em</th></tr></thead><tbody>
            ${historico.map((f) => `<tr><td>${u.esc(pg.mes(f.periodo))}</td><td class="num">${u.esc(pg.valor(f))}</td><td>${tag(f.estado)}</td>
              <td>${f.pago_em ? u.dataCurta(f.pago_em.slice(0, 10)) : '—'}</td></tr>`).join('')}
          </tbody></table></div>`
        }) : ''}`;
    },

    montar(el) {
      el.addEventListener('click', (e) => {
        const c = e.target.closest('[data-copiar]');
        if (c) copiar(c.dataset.copiar);
      });
      el.addEventListener('change', async (e) => {
        const input = e.target.closest('[data-comprovativo]');
        if (!input || !input.files[0]) return;
        const f = minhas.find((x) => x.id === input.dataset.comprovativo);
        u.toast('A enviar o comprovativo…');
        try {
          await pg.enviarComprovativo(f, input.files[0], st.alunoAtivo().id);
          u.toast('Comprovativo enviado. O mentor vai confirmar.');
          minhas = null; KA.app.render(true);
        } catch (err) { u.toast(err.message); }
      });
    },

    esquecer() { minhas = null; dadosPag = null; erroAluno = ''; }
  };

  /* ======================= MENTOR ======================= */
  let faturas = null, membros = null, erroMentor = '', planosAcad = {}, moedaAcad = 'AOA';
  let periodo = u.hoje().slice(0, 8) + '01';

  async function carregarMentor() {
    try {
      let pag;
      [faturas, membros, pag] = await Promise.all([pg.daTurma(), pg.membros(), pg.dadosPagamento().catch(() => ({}))]);
      planosAcad = (pag && pag.planos) || {}; moedaAcad = (pag && pag.moeda) || 'AOA';
      erroMentor = '';
    }
    catch (e) { erroMentor = e.message; }
    if (KA.app.atual === 'cobrancas') KA.app.render(true);
  }
  const recarregar = () => { faturas = null; carregarMentor(); };

  const nomeDe = (alunoId) => {
    const a = st.root.alunos.find((x) => x.id === alunoId);
    return a ? a.perfil.nome : alunoId;
  };
  const mensalidadeSugerida = (alunoId) => {
    const a = st.root.alunos.find((x) => x.id === alunoId);
    const pk = a && KA.programa.pacote((a.matricula || {}).pacoteId);
    return (pk && pk.config && pk.config.mensalidade) || '';
  };

  KA.views.cobrancas = {
    titulo: 'Pagamentos',
    sub: () => 'Mensalidades da turma',
    acoes: () => KA.nuvem.ativa()
      ? `<button class="btn" data-acao="gerar">${u.icon('plus')}Gerar mensalidades de ${u.esc(pg.mes(periodo))}</button>` : '',

    render() {
      if (!KA.nuvem.ativa()) return ui.vazio({ titulo: 'Só com a conta da academia', texto: 'As mensalidades vivem na nuvem.' });
      if (!faturas) { if (!erroMentor) carregarMentor(); return erroMentor ? ui.vazio({ titulo: 'Não foi possível abrir', texto: erroMentor }) : carregando; }

      const doMes = faturas.filter((f) => f.periodo === periodo && f.estado !== 'anulada');
      const soma = (l) => l.reduce((s, f) => s + Number(f.valor), 0);
      const fmt = (v) => pg.valor({ valor: v, moeda: (doMes[0] || faturas[0] || {}).moeda || 'AOA' });
      const pagas = doMes.filter((f) => f.estado === 'paga');
      const analise = faturas.filter((f) => f.estado === 'em_analise');
      const atraso = faturas.filter((f) => pg.emAtraso(f));
      const meses = [...new Set(faturas.map((f) => f.periodo).concat(periodo))].sort().reverse();

      const fila = analise.length ? ui.panel({
        titulo: 'Para confirmar', meta: `${analise.length} comprovativo(s)`, flush: true,
        corpo: `<div class="tablewrap"><table><thead><tr><th>Aluno</th><th>Mês</th><th>Valor</th><th>Referência</th><th></th></tr></thead><tbody>
          ${analise.map((f) => `<tr><td>${u.esc(nomeDe(f.aluno_id))}</td><td>${u.esc(pg.mes(f.periodo))}</td><td class="num">${u.esc(pg.valor(f))}</td>
            <td class="num">${u.esc(f.referencia)}</td>
            <td><div class="row"><button class="btn sm ghost" data-ver="${f.id}">Ver comprovativo</button>
              <button class="btn sm pri" data-confirmar="${f.id}">Confirmar</button>
              <button class="btn sm danger" data-rejeitar="${f.id}">Rejeitar</button></div></td></tr>`).join('')}
        </tbody></table></div>`
      }) : '';

      const porAluno = new Map(faturas.map((f) => [f.aluno_id, []]));
      faturas.forEach((f) => porAluno.get(f.aluno_id).push(f));
      const suspensos = membros.filter((m) => ['suspenso', 'teste-acabou'].includes(pg.estadoDe(porAluno.get(m.aluno_id) || [], m))).length;
      const linhas = membros.map((m) => {
        const est = pg.estadoDe(porAluno.get(m.aluno_id) || [], m);
        const [nome, cor] = est ? pg.TAG[est] : ['Sem cobrança', ''];
        const doEste = doMes.find((f) => f.aluno_id === m.aluno_id);
        return `<tr>
          <td>${u.esc(nomeDe(m.aluno_id))}<br><span class="small num">${u.esc(m.username || '')}</span></td>
          <td><span class="tag ${cor}">${u.esc(nome)}</span></td>
          <td class="num">${m.teste_ate ? 'Período de teste' : m.plano ? `Plano ${u.esc(pg.nomePlano(m.plano).toLowerCase())}`
            : m.cobranca_mensal != null ? u.esc(fmt(m.cobranca_mensal)) : '—'}</td>
          <td>${m.teste_ate ? `teste até ${u.dataCurta(m.teste_ate)}` : m.acesso_ate ? u.dataCurta(m.acesso_ate) : 'sem limite'}</td>
          <td>${doEste ? tag(doEste.estado) : '—'}</td>
          <td><div class="row">
            ${est === 'suspenso' || est === 'teste-acabou' ? `<button class="btn sm pri" data-liberar="${m.aluno_id}">Liberar acesso</button>` : ''}
            ${m.teste_ate || m.plano
              ? `<button class="btn sm ${m.teste_ate ? 'pri' : 'ghost'}" data-ativar-plano="${m.aluno_id}">${m.teste_ate ? 'Ativar plano' : 'Alterar plano'}</button>
                 ${m.teste_ate ? `<button class="btn sm ghost" data-teste="${m.aluno_id}">Prolongar teste</button>` : ''}`
              : m.cobranca_mensal != null
              ? `${doEste && ['pendente', 'rejeitada'].includes(doEste.estado) ? `<button class="btn sm" data-confirmar="${doEste.id}" title="Pagou fora do terminal">Marcar paga</button>` : ''}
                 <button class="btn sm ghost" data-cobranca="${m.aluno_id}">Alterar</button>`
              : `${pg.eGratuito() ? '' : `<button class="btn sm" data-ativar-plano="${m.aluno_id}">Atribuir plano</button>
                 <button class="btn sm ghost" data-teste="${m.aluno_id}">Pôr em teste</button>`}
                 <button class="btn sm ghost" data-cobranca="${m.aluno_id}">Mensalidade</button>`}
          </div></td></tr>`;
      }).join('');

      return `
        <div class="filters mb-3">${meses.map((p) => `<button class="chip ${p === periodo ? 'on' : ''}" data-mes="${p}">${u.esc(pg.mes(p))}</button>`).join('')}</div>
        <div class="stats mb-3">
          <div class="stat"><div class="k">Esperado em ${u.esc(pg.mes(periodo))}</div><div class="v">${u.esc(fmt(soma(doMes)))}</div></div>
          <div class="stat"><div class="k">Recebido</div><div class="v win">${u.esc(fmt(soma(pagas)))}</div></div>
          <div class="stat"><div class="k">Para confirmar</div><div class="v">${analise.length}</div></div>
          <div class="stat"><div class="k">Em atraso</div><div class="v ${atraso.length ? 'loss' : ''}">${atraso.length}</div></div>
          <div class="stat"><div class="k">Acesso suspenso</div><div class="v ${suspensos ? 'loss' : ''}">${suspensos}</div></div>
        </div>
        ${fila}
        ${ui.panel({
          titulo: 'Turma', meta: 'a cobrança só começa quando a ligas', flush: true,
          corpo: membros.length ? `<div class="tablewrap"><table><thead><tr><th>Aluno</th><th>Estado</th><th>Mensalidade</th><th>Acesso até</th><th>Este mês</th><th></th></tr></thead>
            <tbody>${linhas}</tbody></table></div>`
            : '<p class="small" style="padding:16px">Ainda não há alunos com conta. Cria as contas na Turma.</p>'
        })}`;
    },

    montar(el) {
      el.addEventListener('click', async (e) => {
        const mes = e.target.closest('[data-mes]');
        if (mes) { periodo = mes.dataset.mes; KA.app.render(true); return; }
        const ver = e.target.closest('[data-ver]');
        if (ver) {
          const f = faturas.find((x) => x.id === ver.dataset.ver);
          try { await pg.abrirComprovativo(f.comprovativo); } catch (err) { u.toast(err.message); }
          return;
        }
        const conf = e.target.closest('[data-confirmar]');
        if (conf) {
          const f = faturas.find((x) => x.id === conf.dataset.confirmar);
          ui.confirmar('Confirmar pagamento', `${nomeDe(f.aluno_id)} · ${pg.mes(f.periodo)} · ${pg.valor(f)}`, async () => {
            try {
              const ate = await pg.confirmar(f.id);
              u.toast(`Pagamento confirmado. Acesso até ${u.dataCurta(ate)}.`);
            } catch (err) { u.toast(err.message); }
            recarregar();
          }, { botao: 'Confirmar pagamento', classe: 'pri', manter: 'Cancelar',
               corpo: 'Confirma só depois de veres o dinheiro na conta. O acesso do aluno é estendido até à próxima mensalidade.' });
          return;
        }
        const rej = e.target.closest('[data-rejeitar]');
        if (rej) { this.rejeitar(faturas.find((x) => x.id === rej.dataset.rejeitar)); return; }
        const cob = e.target.closest('[data-cobranca]');
        if (cob) this.cobranca(membros.find((m) => m.aluno_id === cob.dataset.cobranca));
        const tst = e.target.closest('[data-teste]');
        if (tst) this.teste(membros.find((m) => m.aluno_id === tst.dataset.teste));
        const lib = e.target.closest('[data-liberar]');
        if (lib) { this.liberar(membros.find((m) => m.aluno_id === lib.dataset.liberar)); return; }
        const atv = e.target.closest('[data-ativar-plano]');
        if (atv) this.ativarPlano(membros.find((m) => m.aluno_id === atv.dataset.ativarPlano));
      });
    },

    async acao(nome) {
      if (nome !== 'gerar') return;
      try {
        const n = await pg.gerar(periodo);
        u.toast(n ? `${n} mensalidade(s) criadas para ${pg.mes(periodo)}.` : `Já existiam todas as mensalidades de ${pg.mes(periodo)}.`);
      } catch (err) { u.toast(err.message); }
      recarregar();
    },

    rejeitar(f) {
      ui.modal({
        titulo: 'Rejeitar comprovativo',
        sub: `${nomeDe(f.aluno_id)} · ${pg.mes(f.periodo)}`,
        corpo: `<div class="fgroup" style="margin-bottom:0"><label for="rNota">O que está errado (o aluno vê esta nota)</label>
          <textarea id="rNota" class="inp" placeholder="O valor não corresponde, ou falta a referência no descritivo."></textarea></div>`,
        rodape: `<button class="btn danger" data-sim>Rejeitar</button><button class="btn ghost" data-fechar>Cancelar</button>`,
        aoMontar: (m) => m.querySelector('[data-sim]').addEventListener('click', async () => {
          try { await pg.rejeitar(f.id, u.$('#rNota', m).value); ui.fechar(); u.toast('Comprovativo rejeitado.'); }
          catch (err) { u.toast(err.message); }
          recarregar();
        })
      });
    },

    cobranca(m) {
      const atual = m.cobranca_mensal != null ? m.cobranca_mensal : mensalidadeSugerida(m.aluno_id);
      ui.modal({
        titulo: m.cobranca_mensal != null ? 'Cobrança mensal' : 'Ligar cobrança mensal',
        sub: nomeDe(m.aluno_id),
        corpo: `<div class="fgroup"><label for="cValor">Mensalidade (kz)</label>
            <input id="cValor" class="inp num" type="number" min="0" step="100" value="${u.esc(atual)}"></div>
          <p class="small">Ao ligar, é criada a mensalidade deste mês. O aluno tem a tolerância da academia
            para pagar; depois disso, sem pagamento confirmado, o acesso fica suspenso.</p>`,
        rodape: `<button class="btn pri" data-sim>Guardar</button>
                 ${m.cobranca_mensal != null ? '<button class="btn danger" data-desligar>Desligar cobrança</button>' : ''}
                 <button class="btn ghost" data-fechar>Cancelar</button>`,
        aoMontar: (mo) => {
          mo.querySelector('[data-sim]').addEventListener('click', async () => {
            const v = Number(u.$('#cValor', mo).value);
            if (!(v > 0)) { u.toast('Indica o valor da mensalidade.'); return; }
            try { await pg.ligarCobranca(m.aluno_id, v); ui.fechar(); u.toast('Cobrança guardada.'); }
            catch (err) { u.toast(err.message); }
            recarregar();
          });
          const d = mo.querySelector('[data-desligar]');
          if (d) d.addEventListener('click', async () => {
            try { await pg.ligarCobranca(m.aluno_id, null); ui.fechar(); u.toast('Cobrança desligada. O acesso deixa de depender de pagamentos.'); }
            catch (err) { u.toast(err.message); }
            recarregar();
          });
        }
      });
    },

    /** Pôr em teste, ou prolongar o teste, de um trader com conta. */
    teste(m) {
      ui.modal({
        titulo: m.teste_ate ? 'Prolongar o período de teste' : 'Período de teste',
        sub: nomeDe(m.aluno_id),
        corpo: `<div class="fgroup"><label for="tDias">Dias de teste a contar de hoje</label>
            <input id="tDias" class="inp num" type="number" min="1" max="90" value="14"></div>
          <p class="small">Durante o teste tem o terminal completo. No fim, sem plano pago, o acesso fica em pausa
            e ele vê a página de Planos. A conta e os dados nunca se apagam.</p>`,
        rodape: `<button class="btn pri" data-sim>${m.teste_ate ? 'Prolongar' : 'Começar o teste'}</button><button class="btn ghost" data-fechar>Cancelar</button>`,
        aoMontar: (mo) => mo.querySelector('[data-sim]').addEventListener('click', async () => {
          const d = parseInt(u.$('#tDias', mo).value, 10);
          if (!(d >= 1 && d <= 90)) { u.toast('Entre 1 e 90 dias.'); return; }
          try { const fim = await pg.iniciarTeste(m.aluno_id, d); ui.fechar(); u.toast(`Em teste até ${u.dataCurta(fim)}.`); }
          catch (err) { u.toast(err.message); }
          recarregar();
        })
      });
    },

    /** Ativar um plano à mão (pagou fora do terminal) ou tirar do teste sem limite. */
    ativarPlano(m) {
      ui.modal({
        titulo: m.teste_ate ? 'Tirar do período de teste' : m.plano ? 'Alterar plano' : 'Atribuir plano',
        sub: nomeDe(m.aluno_id),
        corpo: `<div class="fgroup"><label for="aPlano">Plano</label>
            <select id="aPlano" class="inp">${pg.PLANOS.map((p) => {
              const preco = Number(planosAcad[p.id]) || 0;
              return `<option value="${p.id}"${(m.plano || 'mensal') === p.id ? ' selected' : ''}>${p.nome} · ${p.meses === 1 ? '1 mês' : p.meses + ' meses'}${preco ? ' · ' + pg.valor({ valor: preco, moeda: moedaAcad }) : ''}</option>`;
            }).join('')}
              <option value="">Sem limite (sem plano)</option></select></div>
          <p class="small">O acesso estende-se pelos meses do plano a partir de hoje (ou do fim do acesso atual, se for depois).
            O utilizador, a senha, o journal e a ligação MT5 ficam exatamente como estão.</p>
          <p class="small mt-3">Se ele pagou pelo terminal, não precisas disto: basta confirmar o comprovativo.</p>`,
        rodape: `<button class="btn pri" data-sim>Ativar</button><button class="btn ghost" data-fechar>Cancelar</button>`,
        aoMontar: (mo) => mo.querySelector('[data-sim]').addEventListener('click', async () => {
          const plano = u.$('#aPlano', mo).value;
          try {
            const ate = await pg.ativarPlano(m.aluno_id, plano);
            ui.fechar();
            u.toast(plano ? `Plano ${pg.nomePlano(plano).toLowerCase()} ativo até ${u.dataCurta(ate)}.` : 'Saiu do teste, sem limite de acesso.');
          } catch (err) { u.toast(err.message); }
          recarregar();
        })
      });
    },

    /** Liberar o acesso de quem está suspenso: por uns dias, ou sem limite. */
    liberar(m) {
      ui.modal({
        titulo: 'Liberar acesso', sub: nomeDe(m.aluno_id),
        corpo: `<p class="small mb-3">O acesso está cortado porque o teste ou o plano acabou sem pagamento. Os dados dele estão todos guardados.
            Se ele pagou, usa antes "Atribuir plano" ou confirma o comprovativo.</p>
          <div class="fgroup"><label for="lDias">Liberar por</label>
            <select id="lDias" class="inp"><option value="3">3 dias</option><option value="7" selected>7 dias</option>
              <option value="14">14 dias</option><option value="30">30 dias</option><option value="">Sem limite</option></select></div>`,
        rodape: `<button class="btn pri" data-sim>Liberar</button><button class="btn ghost" data-fechar>Cancelar</button>`,
        aoMontar: (mo) => mo.querySelector('[data-sim]').addEventListener('click', async () => {
          const v = u.$('#lDias', mo).value;
          try {
            const ate = await pg.liberarAcesso(m.aluno_id, v ? Number(v) : null);
            ui.fechar();
            u.toast(ate ? `Acesso liberado até ${u.dataCurta(ate)}.` : 'Acesso liberado, sem limite.');
          } catch (err) {
            u.toast(/404|kd_liberar_acesso/.test(err.message) ? 'A função de liberar acesso ainda não está ativa no servidor.' : err.message);
          }
          recarregar();
        })
      });
    },

    esquecer() { faturas = null; membros = null; erroMentor = ''; }
  };
})(window.KA = window.KA || {});
