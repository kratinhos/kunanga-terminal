/* ==========================================================================
   PROGRAMA — o currículo da academia e o que cada aluno já aprendeu.

   Estrutura
   ---------
   pacote   { id, nome, descricao, preco, duracao, progressao, fases[] }
     fase   { id, nome, objetivo, modulos[] }
       modulo { id, numero, nome, temas[] }
         tema { id, titulo, descricao, duracao }

   O progresso vive no aluno: progresso[temaId] = { estado, data }.
   Assim um aluno pode mudar de pacote sem perder o que já aprendeu, e um
   tema que apareça em dois pacotes conta uma só vez.

   As aulas ligam as duas coisas: registar uma aula marca os temas dados
   como "Dado" para todos os alunos presentes.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, st = KA.state;

  /* Estados de um tema, e quanto cada um vale no cálculo de progresso. */
  const ESTADOS_TEMA = [
    { nome: 'Por dar',    peso: 0,    cor: '' },
    { nome: 'Dado',       peso: 0.45, cor: 'b' },
    { nome: 'Em prática', peso: 0.75, cor: 'w' },
    { nome: 'Dominado',   peso: 1,    cor: 'g' }
  ];
  const peso = (estado) => (ESTADOS_TEMA.find((e) => e.nome === estado) || ESTADOS_TEMA[0]).peso;

  /* A configuração de origem vive em core/acesso.js — fonte única. */
  const CONFIG_BASE = () => KA.CONFIG_PACOTE();

  const PAGAMENTOS = ['Pago', 'Parcial', 'Pendente', 'Isento'];
  const TIPOS_AULA = ['Grupo', 'Individual', 'Revisão', 'Mesa ao vivo'];
  const ESTADOS_AULA = ['Agendada', 'Dada', 'Cancelada'];

  /**
   * Índice temaId → { tema, modulo, fase, pacote }, construído uma vez e
   * reutilizado até o currículo mudar de forma.
   *
   * `tema()` fazia uma busca em cascata (pacotes → fases → módulos → temas)
   * a cada chamada. Isso é barato uma vez, mas a lista de aulas chama-a uma
   * vez por tema referenciado em CADA aula — com muitas aulas e um currículo
   * grande, o produto dos dois explode e trava a aba a meio da renderização.
   * `state.guardar()`/`guardarJa()` invalidam este índice sempre que algo é
   * gravado, por isso nunca fica desatualizado depois de criar/apagar um
   * tema, módulo, fase ou pacote.
   */
  let _indiceTemas = null, _indiceModulos = null;
  const construirIndices = () => {
    const temas = new Map(), modulos = new Map();
    st.root.pacotes.forEach((p) => (p.fases || []).forEach((f) => (f.modulos || []).forEach((mo) => {
      modulos.set(mo.id, { modulo: mo, fase: f, pacote: p });
      (mo.temas || []).forEach((t) => temas.set(t.id, { tema: t, modulo: mo, fase: f, pacote: p }));
    })));
    _indiceTemas = temas;
    _indiceModulos = modulos;
  };
  const indiceTemas = () => _indiceTemas || (construirIndices(), _indiceTemas);
  const indiceModulos = () => _indiceModulos || (construirIndices(), _indiceModulos);

  const programa = {
    ESTADOS_TEMA, PAGAMENTOS, TIPOS_AULA, ESTADOS_AULA, CONFIG_BASE,

    /* --- Leitura ---------------------------------------------------------- */
    pacotes() { return st.root.pacotes; },
    pacote(id) { return st.root.pacotes.find((p) => p.id === id) || null; },

    /** Configuração de um pacote, com os valores em falta preenchidos. */
    config(pacote) {
      if (!pacote) return CONFIG_BASE();
      const base = CONFIG_BASE();
      const c = pacote.config || {};
      return {
        dias: c.dias || 0,
        aulas: c.aulas || 0,
        sessoes: c.sessoes || 0,
        recursos: Object.assign(base.recursos, c.recursos || {})
      };
    },

    /** O pacote do aluno inclui este recurso? */
    recursoAtivo(aluno, chave) {
      const p = this.pacote((aluno.matricula || {}).pacoteId);
      if (!p) return true;                    // sem pacote atribuído, nada é escondido
      return this.config(p).recursos[chave] !== false;
    },

    /** O mentor fechou este módulo a este aluno? */
    moduloBloqueado(aluno, moduloId) {
      return (aluno.modulosBloqueados || []).includes(moduloId);
    },

    alternarModulo(aluno, moduloId) {
      aluno.modulosBloqueados = aluno.modulosBloqueados || [];
      const i = aluno.modulosBloqueados.indexOf(moduloId);
      if (i >= 0) aluno.modulosBloqueados.splice(i, 1);
      else aluno.modulosBloqueados.push(moduloId);
      st.guardarJa();
      return i < 0;
    },

    /** Aulas já dadas ao aluno face ao limite do pacote. */
    saldoAulas(aluno) {
      const p = this.pacote((aluno.matricula || {}).pacoteId);
      const limite = this.config(p).aulas;
      const usadas = this.aulasDe(aluno.id).filter((a) => a.estado === 'Dada').length;
      return { usadas, limite, restantes: limite ? Math.max(0, limite - usadas) : null };
    },

    /** Todos os temas de um pacote, achatados e com o módulo e a fase. */
    temasDe(pacoteId) {
      const p = this.pacote(pacoteId);
      if (!p) return [];
      const out = [];
      (p.fases || []).forEach((f) => (f.modulos || []).forEach((mo) =>
        (mo.temas || []).forEach((t) => out.push({ tema: t, modulo: mo, fase: f, pacote: p }))));
      return out;
    },

    /** Localiza um tema em qualquer pacote — O(1) via índice, ver acima. */
    tema(temaId) {
      return indiceTemas().get(temaId) || null;
    },

    /** Chamado por state.guardar()/guardarJa() sempre que algo é gravado. */
    invalidarIndiceTemas() { _indiceTemas = null; _indiceModulos = null; },

    /** Todos os temas de uma fase, achatados. */
    temasDaFase(fase) {
      return (fase.modulos || []).flatMap((mo) => mo.temas || []);
    },

    /** Módulo pelo id, com a fase e o pacote onde vive — O(1) via índice. */
    modulo(moduloId) {
      return indiceModulos().get(moduloId) || null;
    },

    estadoTema(aluno, temaId) {
      const r = (aluno.progresso || {})[temaId];
      return r ? r.estado : 'Por dar';
    },

    /* --- Progresso -------------------------------------------------------- */
    /**
     * Progresso de um aluno no pacote em que está matriculado.
     * Devolve o total, a percentagem ponderada e o detalhe por fase.
     */
    progresso(aluno) {
      const pacoteId = (aluno.matricula || {}).pacoteId;
      const p = this.pacote(pacoteId);
      if (!p) return { pacote: null, pct: 0, total: 0, dados: 0, dominados: 0, fases: [] };

      let total = 0, soma = 0, dados = 0, dominados = 0;
      const fases = (p.fases || []).map((f) => {
        let fTotal = 0, fSoma = 0, fDados = 0;
        const modulos = (f.modulos || []).map((mo) => {
          let mTotal = 0, mSoma = 0, mDados = 0;
          (mo.temas || []).forEach((t) => {
            const e = this.estadoTema(aluno, t.id);
            mTotal++; mSoma += peso(e);
            if (e !== 'Por dar') mDados++;
            if (e === 'Dominado') dominados++;
          });
          fTotal += mTotal; fSoma += mSoma; fDados += mDados;
          return {
            modulo: mo, total: mTotal, dados: mDados,
            pct: mTotal ? mSoma / mTotal * 100 : 0,
            completo: mTotal > 0 && mSoma === mTotal
          };
        });
        total += fTotal; soma += fSoma; dados += fDados;
        return {
          fase: f, modulos, total: fTotal, dados: fDados,
          pct: fTotal ? fSoma / fTotal * 100 : 0,
          completa: fTotal > 0 && fSoma === fTotal
        };
      });

      return {
        pacote: p, total, dados, dominados,
        pct: total ? soma / total * 100 : 0,
        fases
      };
    },

    /** A fase onde o aluno está a trabalhar agora. */
    faseAtual(aluno) {
      const pr = this.progresso(aluno);
      return pr.fases.find((f) => !f.completa) || pr.fases[pr.fases.length - 1] || null;
    },

    /** O módulo em curso — o primeiro por completar da fase atual. */
    moduloAtual(aluno) {
      const f = this.faseAtual(aluno);
      if (!f) return null;
      return f.modulos.find((mo) => !mo.completo) || f.modulos[f.modulos.length - 1] || null;
    },

    /** Aulas agendadas de um aluno, da mais próxima para a mais distante. */
    proximasAulas(alunoId) {
      const hoje = u.hoje();
      return st.root.aulas
        .filter((a) => a.estado === 'Agendada' && (a.alunos || []).includes(alunoId) && a.data >= hoje)
        .sort((a, b) => (a.data + (a.hora || '')).localeCompare(b.data + (b.hora || '')));
    },

    /**
     * Marca de uma vez todos os temas de um módulo, sem gravar.
     *
     * Gravar é o passo caro: `guardarJa()` serializa a academia inteira e
     * escreve-a no `localStorage` de uma vez, de forma síncrona. Fazer isso
     * uma vez por módulo é o que trava a aba ao concluir uma fase inteira —
     * por isso quem chama é que decide quando grava, e grava uma só vez.
     * @returns {number} quantos temas mudaram de estado
     */
    _marcarModulo(aluno, moduloId, estado) {
      const r = this.modulo(moduloId);
      if (!r) return 0;
      aluno.progresso = aluno.progresso || {};
      let n = 0;
      (r.modulo.temas || []).forEach((t) => {
        if (this.estadoTema(aluno, t.id) === estado) return;
        if (estado === 'Por dar') delete aluno.progresso[t.id];
        else aluno.progresso[t.id] = { estado, data: u.hoje() };
        n++;
      });
      return n;
    },

    marcarModulo(aluno, moduloId, estado) {
      const n = this._marcarModulo(aluno, moduloId, estado);
      if (n) st.guardarJa();
      return n;
    },

    /** Marca de uma vez todos os temas de uma fase (todos os módulos). */
    marcarFase(aluno, faseId, estado) {
      const f = this.fase(faseId);
      if (!f) return 0;
      let n = 0;
      (f.fase.modulos || []).forEach((mo) => { n += this._marcarModulo(aluno, mo.id, estado); });
      if (n) st.guardarJa();
      return n;
    },

    /** A fase pelo id, com o pacote onde vive. */
    fase(faseId) {
      for (const p of st.root.pacotes)
        for (const f of (p.fases || []))
          if (f.id === faseId) return { fase: f, pacote: p };
      return null;
    },

    marcarTema(aluno, temaId, estado) {
      aluno.progresso = aluno.progresso || {};
      if (estado === 'Por dar') delete aluno.progresso[temaId];
      else aluno.progresso[temaId] = { estado, data: u.hoje() };
      st.guardarJa();
    },

    /* --- Aulas ------------------------------------------------------------ */
    aulas() {
      return st.root.aulas.slice().sort((a, b) => (b.data + (b.hora || '')).localeCompare(a.data + (a.hora || '')));
    },
    aulasDe(alunoId) {
      return this.aulas().filter((a) => (a.alunos || []).includes(alunoId));
    },

    /** Agenda de um aluno: o que aí vem e o que já passou. */
    agendaDe(alunoId) {
      const hoje = u.hoje();
      const minhas = this.aulasDe(alunoId);
      return {
        proximas: minhas.filter((a) => a.estado === 'Agendada' && a.data >= hoje)
          .sort((a, b) => (a.data + (a.hora || '')).localeCompare(b.data + (b.hora || ''))),
        passadas: minhas.filter((a) => a.estado === 'Dada'),
        canceladas: minhas.filter((a) => a.estado === 'Cancelada' && a.data >= hoje)
      };
    },

    /**
     * Guarda uma aula. Se estiver marcada como dada, os temas passam a "Dado"
     * para os alunos presentes que ainda não os tinham — nunca faz recuar um
     * tema já praticado ou dominado.
     */
    guardarAula(aula) {
      const lista = st.root.aulas;
      const i = lista.findIndex((x) => x.id === aula.id);
      if (i >= 0) lista[i] = aula; else { aula.id = aula.id || u.uid(); lista.push(aula); }

      if (aula.estado === 'Dada') {
        (aula.alunos || []).forEach((id) => {
          const aluno = st.root.alunos.find((x) => x.id === id);
          if (!aluno) return;
          aluno.progresso = aluno.progresso || {};
          (aula.temas || []).forEach((tid) => {
            if (peso(this.estadoTema(aluno, tid)) < peso('Dado'))
              aluno.progresso[tid] = { estado: 'Dado', data: aula.data, aulaId: aula.id };
          });
        });
      }
      st.guardarJa();
      return aula;
    },

    apagarAula(id) {
      st.root.aulas = st.root.aulas.filter((a) => a.id !== id);
      st.guardarJa();
    },

    /** Números do acompanhamento pedagógico. */
    estatAulas() {
      const dadas = st.root.aulas.filter((a) => a.estado === 'Dada');
      const horas = u.soma(dadas, (a) => (a.duracao || 0) / 60);
      const proxima = st.root.aulas
        .filter((a) => a.estado === 'Agendada' && a.data >= u.hoje())
        .sort((a, b) => a.data.localeCompare(b.data))[0] || null;
      return {
        dadas: dadas.length,
        agendadas: st.root.aulas.filter((a) => a.estado === 'Agendada').length,
        horas,
        proxima,
        presencasMedias: dadas.length ? u.media(dadas, (a) => (a.alunos || []).length) : 0
      };
    },

    /**
     * Assiduidade de um aluno às aulas do seu pacote — com a lista das que
     * assistiu e das que perdeu, para o mentor nao ter de as procurar.
     */
    assiduidade(aluno) {
      const doPacote = st.root.aulas.filter((a) =>
        !a.pacoteId || a.pacoteId === (aluno.matricula || {}).pacoteId);
      const dadas = doPacote.filter((a) => a.estado === 'Dada');
      const assistidas = dadas.filter((a) => (a.alunos || []).includes(aluno.id));
      const faltas = dadas.filter((a) => !(a.alunos || []).includes(aluno.id));
      const agendadas = doPacote.filter((a) => a.estado === 'Agendada' && (a.alunos || []).includes(aluno.id));

      return {
        pct: dadas.length ? assistidas.length / dadas.length * 100 : 0,
        presencas: assistidas.length,
        total: dadas.length,
        assistidas: assistidas.slice().sort((a, b) => b.data.localeCompare(a.data)),
        faltas: faltas.slice().sort((a, b) => b.data.localeCompare(a.data)),
        agendadas: agendadas.slice().sort((a, b) => a.data.localeCompare(b.data)),
        horas: u.soma(assistidas, (a) => (a.duracao || 0) / 60)
      };
    },

    /* --- Tarefas (o mentor dá, o aluno conclui) --------------------------
       A tarefa é escrita pelo mentor e vive na pasta do aluno; a conclusão
       é escrita pelo aluno, noutro campo. Cada lado escreve só no seu, e
       nada se perde quando os dois sincronizam. --------------------------- */

    darTarefa(aluno, dados) {
      aluno.tarefas = aluno.tarefas || [];
      const t = {
        id: u.uid(),
        titulo: dados.titulo,
        descricao: dados.descricao || '',
        prazo: dados.prazo || '',
        temas: dados.temas || [],
        aulaId: dados.aulaId || null,
        criadaEm: u.hoje()
      };
      aluno.tarefas.unshift(t);
      st.guardarJa();
      if (KA.acesso) KA.acesso.notificar(aluno, `Nova tarefa: ${t.titulo}.`, 'info');
      return t;
    },

    apagarTarefa(aluno, id) {
      aluno.tarefas = (aluno.tarefas || []).filter((x) => x.id !== id);
      st.guardarJa();
    },

    concluirTarefa(aluno, id, nota) {
      aluno.tarefasFeitas = aluno.tarefasFeitas || {};
      aluno.tarefasFeitas[id] = { data: u.hoje(), nota: nota || '' };
      st.guardarJa();
    },

    reabrirTarefa(aluno, id) {
      if (aluno.tarefasFeitas) delete aluno.tarefasFeitas[id];
      st.guardarJa();
    },

    feita(aluno, id) { return (aluno.tarefasFeitas || {})[id] || null; },

    /** Quadro de tarefas: dadas, concluídas, por fazer e fora de prazo. */
    tarefas(aluno) {
      const todas = (aluno.tarefas || []).slice()
        .sort((a, b) => (b.prazo || b.criadaEm).localeCompare(a.prazo || a.criadaEm));
      const feitas = todas.filter((t) => this.feita(aluno, t.id));
      const porFazer = todas.filter((t) => !this.feita(aluno, t.id));
      const hoje = u.hoje();
      const atrasadas = porFazer.filter((t) => t.prazo && t.prazo < hoje);
      return {
        todas, feitas, porFazer, atrasadas,
        dadas: todas.length,
        concluidas: feitas.length,
        pct: todas.length ? feitas.length / todas.length * 100 : 0
      };
    },

    /* --- Pedidos de aula (o aluno propõe, o mentor decide) ---------------
       O pedido vive na pasta do aluno, não na lista de aulas. Assim o aluno
       escreve só no que é dele e nada se perde na sincronização. A resposta
       do mentor é a própria aula criada, que aponta para o pedido. -------- */

    pedirAula(aluno, dados) {
      aluno.pedidos = aluno.pedidos || [];
      const pedido = {
        id: u.uid(),
        criadoEm: u.hoje(),
        data: dados.data,
        hora: dados.hora,
        duracao: dados.duracao || 60,
        tipo: dados.tipo || 'Individual',
        temas: dados.temas || [],
        motivo: dados.motivo || ''
      };
      aluno.pedidos.unshift(pedido);
      st.guardarJa();
      return pedido;
    },

    /** Já existe aula marcada a responder a este pedido? */
    aulaDoPedido(pedidoId) {
      return st.root.aulas.find((a) => a.pedidoId === pedidoId) || null;
    },

    estadoPedido(pedido) {
      const aula = this.aulaDoPedido(pedido.id);
      if (aula) return aula.estado === 'Cancelada' ? 'Recusado' : 'Aceite';
      return 'À espera';
    },

    cancelarPedido(aluno, pedidoId) {
      aluno.pedidos = (aluno.pedidos || []).filter((x) => x.id !== pedidoId);
      st.guardarJa();
    },

    /** Todos os pedidos por responder, de toda a turma. */
    pedidosPendentes() {
      const out = [];
      st.root.alunos.forEach((a) => (a.pedidos || []).forEach((p) => {
        if (!this.aulaDoPedido(p.id)) out.push({ aluno: a, pedido: p });
      }));
      return out.sort((x, y) => (x.pedido.data + (x.pedido.hora || ''))
        .localeCompare(y.pedido.data + (y.pedido.hora || '')));
    },

    /** O mentor aceita: nasce uma aula agendada ligada ao pedido. */
    aceitarPedido(alunoId, pedido, ajustes) {
      const aluno = st.root.alunos.find((x) => x.id === alunoId);
      const a = Object.assign({
        id: u.uid(),
        pedidoId: pedido.id,
        data: pedido.data, hora: pedido.hora, duracao: pedido.duracao,
        tipo: pedido.tipo,
        pacoteId: (aluno.matricula || {}).pacoteId || null,
        titulo: pedido.tipo + ' · ' + (aluno ? aluno.perfil.nome.split(' ')[0] : ''),
        temas: pedido.temas || [],
        alunos: [alunoId],
        estado: 'Agendada',
        notas: pedido.motivo || ''
      }, ajustes || {});
      this.guardarAula(a);
      if (KA.acesso) KA.acesso.notificar(aluno,
        `Aula confirmada para ${u.dataCurta(a.data)}${a.hora ? ' às ' + a.hora : ''}.`, 'ok');
      return a;
    },

    /** O mentor recusa: fica registo, com o motivo. */
    recusarPedido(alunoId, pedido, motivo) {
      const aluno = st.root.alunos.find((x) => x.id === alunoId);
      this.guardarAula({
        id: u.uid(), pedidoId: pedido.id,
        data: pedido.data, hora: pedido.hora, duracao: pedido.duracao,
        tipo: pedido.tipo, pacoteId: (aluno.matricula || {}).pacoteId || null,
        titulo: 'Pedido recusado', temas: pedido.temas || [],
        alunos: [alunoId], estado: 'Cancelada', notas: motivo || ''
      });
      if (KA.acesso) KA.acesso.notificar(aluno,
        `Pedido de aula para ${u.dataCurta(pedido.data)} recusado.${motivo ? ' ' + motivo : ''}`, 'aviso');
    },

    /** Quadro de aulas do aluno: o que teve, o que perdeu, o que falta dar. */
    balancoAulas(aluno) {
      const ass = this.assiduidade(aluno);
      const teto = KA.acesso.config(this.pacote((aluno.matricula || {}).pacoteId)).aulas;
      return {
        dadas: ass.presencas,
        faltas: ass.faltas.length,
        agendadas: ass.agendadas.length,
        horas: ass.horas,
        teto: teto,
        porDar: teto === null ? null : Math.max(0, teto - ass.presencas),
        pct: ass.pct,
        lista: ass
      };
    },

    /** Quantos alunos já receberam cada tema — para o mentor ver o que falta dar. */
    coberturaTema(temaId) {
      const alunos = st.estudantes();
      const com = alunos.filter((a) => this.estadoTema(a, temaId) !== 'Por dar').length;
      return { com, total: alunos.length, pct: alunos.length ? com / alunos.length * 100 : 0 };
    }
  };

  KA.programa = programa;
})(window.KA = window.KA || {});
