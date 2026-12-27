/* ==========================================================================
   SYNC — juntar vários alunos numa consola sem servidor.

   O problema
   ----------
   Cada navegador tem o seu próprio armazenamento. Publicar o mesmo ficheiro
   num servidor não junta nada: cada aluno continua a escrever só na máquina
   dele, e o mentor continua a ver a consola vazia.

   A solução sem servidor
   ----------------------
   Troca de ficheiros, nos dois sentidos:

     aluno  → Perfil → Exportar cópia → envia o .json ao mentor
     mentor → Turma  → Importar aluno → a pasta dele entra na consola

     mentor → dossiê → Exportar para o aluno → envia o .json de volta
     aluno  → Perfil → Importar → recebe programa, aulas e feedback

   A fusão nunca deita nada fora: o journal é do aluno, o programa e o
   acompanhamento são do mentor, e cada lado só escreve o que lhe pertence.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, st = KA.state;

  /* O que pertence a cada lado. Esta lista é a regra de fusão. */
  const DO_ALUNO  = ['trades', 'sessoes', 'dias', 'ativos', 'modelos', 'perfil', 'metas', 'ultimoAcesso', 'pedidos', 'tarefasFeitas', 'diario', 'leituras'];
  /* O percurso é escrito pelos dois: o aluno marca "Em prática", o mentor
     valida "Dominado". Por isso funde-se em vez de se substituir. */
  /* O tipo da conta - aluno ou trader - e decisao do mentor, como a
     matricula. Viaja com ela para o terminal da pessoa; sem isso a conta
     chegava la sem tipo e um trader passava a ver o curso todo. */
  const DO_MENTOR = ['notas', 'matricula', 'certificados', 'materiais', 'tarefas', 'tipo'];
  /* Dados do registo público que só o servidor escreve e que o mentor tem de
     manter quando volta a publicar a ficha. */
  const DO_REGISTO = ['origem', 'registadoEm', 'termos'];
  /* "Estudante" é o nome provisório de uma pasta acabada de criar. Um nome
     provisório nunca substitui um nome a sério, venha de onde vier. */
  const PROVISORIO = 'Estudante';
  const nomeReal = (n) => !!(n && String(n).trim() && String(n).trim() !== PROVISORIO);

  const sync = {
    /** Descobre o que é um ficheiro importado. */
    tipo(dados) {
      if (!dados || typeof dados !== 'object') return null;
      if (dados.tipo === 'kunanga-mentor') return 'mentor';   // pacote enviado pelo mentor
      if (dados.tipo === 'kunanga-aluno') return 'aluno';     // pasta de um aluno
      if (Array.isArray(dados.alunos)) return 'raiz';         // cópia completa antiga
      if (dados.trades || dados.perfil) return 'aluno';       // pasta solta
      return null;
    },

    /* ================= ALUNO → MENTOR ================= */

    /** O aluno exporta a pasta dele. */
    exportarAluno(aluno) {
      return {
        tipo: 'kunanga-aluno',
        versao: st.root.versao,
        exportadoEm: u.hoje(),
        aluno: JSON.parse(JSON.stringify(aluno))
      };
    },

    /** Extrai a pasta do aluno de qualquer formato conhecido. */
    extrairAluno(dados, id) {
      const t = this.tipo(dados);
      let a = null;
      if (t === 'aluno') a = dados.aluno || dados;
      else if (t === 'raiz') a = id ? dados.alunos.find((x) => x.id === id) : dados.alunos[0];
      if (!a) return null;

      /* Uma pasta que chega de fora pode estar em qualquer formato: o outro
         dispositivo pode não ter aberto a app desde a última atualização, e o
         ficheiro pode ter sido exportado há meses. `migrar` só corre sobre o
         ficheiro local, no arranque — quem chega por aqui nunca passa lá.
         Como `migrarTrade8` é idempotente, correr sempre não custa nada. */
      (a.trades || []).forEach((x) => st.migrarTrade8(x));
      return a;
    },

    /**
     * Junta a pasta recebida à turma do mentor.
     * O que o aluno registou entra; o que o mentor mantém não é tocado.
     */
    importarAluno(dados) {
      const recebido = this.extrairAluno(dados);
      if (!recebido || !recebido.perfil) throw new Error('Este ficheiro não tem a pasta de um aluno.');

      const existente = st.root.alunos.find((a) => a.id === recebido.id);
      if (!existente) {
        st.root.alunos.push(Object.assign(KA.ALUNO_VAZIO(), recebido));
        st.guardarJa();
        return { novo: true, nome: recebido.perfil.nome, mudancas: ['aluno acrescentado à turma'] };
      }

      const mudancas = [];
      const antes = {
        trades: (existente.trades || []).length,
        sessoes: (existente.sessoes || []).length,
        dias: (existente.dias || []).length
      };

      const nomeAntes = existente.perfil && existente.perfil.nome;
      DO_ALUNO.forEach((campo) => {
        if (recebido[campo] !== undefined) existente[campo] = recebido[campo];
      });
      if (recebido.contasTrading) existente.contasTrading = recebido.contasTrading;
      existente.materiais = this.fundirMateriais(existente.materiais, recebido.materiais);
      if (existente.perfil && !nomeReal(existente.perfil.nome) && nomeReal(nomeAntes)) existente.perfil.nome = nomeAntes;
      if (recebido.progresso) {
        existente.progresso = this.fundirProgresso(existente.progresso, recebido.progresso);
      }

      const dif = (n, a, nome) => { if (n !== a) mudancas.push(`${nome}: ${a} → ${n}`); };
      dif((existente.trades || []).length, antes.trades, 'operações');
      dif((existente.sessoes || []).length, antes.sessoes, 'sessões');
      dif((existente.dias || []).length, antes.dias, 'dias de prática');
      if (!mudancas.length) mudancas.push('sem novidades desde a última importação');

      st.guardarJa();
      return { novo: false, nome: existente.perfil.nome, mudancas };
    },

    /* ================= MENTOR → ALUNO ================= */

    /**
     * O mentor devolve ao aluno o que é dele: o programa, as aulas em que
     * está inscrito, o feedback e a matrícula. Não leva o journal — esse
     * já está do lado do aluno e seria substituído por uma cópia velha.
     */
    exportarParaAluno(aluno) {
      return {
        tipo: 'kunanga-mentor',
        versao: st.root.versao,
        exportadoEm: u.hoje(),
        mentor: { nome: (st.root.mentor || {}).nome || 'Mentor' },
        pacotes: st.root.pacotes,
        aulas: st.root.aulas.filter((a) => (a.alunos || []).includes(aluno.id)),
        para: {
          id: aluno.id,
          nome: aluno.perfil.nome,
          notas: aluno.notas || [],
          matricula: aluno.matricula || {},
          certificados: aluno.certificados || [],
          progresso: aluno.progresso || {},
          notificacoes: aluno.notificacoes || [],
          materiais: aluno.materiais || [],
          tipo: aluno.tipo || 'aluno',
          username: aluno.username,
          ativo: aluno.ativo
        }
      };
    },

    /**
     * O aluno recebe o pacote do mentor. Programa, aulas e feedback entram;
     * o journal dele fica exatamente como estava.
     */
    importarDoMentor(dados) {
      if (this.tipo(dados) !== 'mentor') throw new Error('Este ficheiro não vem do mentor.');
      const eu = st.alunoAtivo();
      if (!eu) throw new Error('Não há nenhuma pasta de aluno aberta.');
      if (dados.para && dados.para.id && dados.para.id !== eu.id)
        throw new Error(`Este ficheiro é para ${dados.para.nome}, não para ti.`);

      const mudancas = [];
      if (dados.pacotes) { st.root.pacotes = dados.pacotes; mudancas.push(`${dados.pacotes.length} pacote(s) atualizados`); }
      // Do mentor só interessa o nome; nunca vem nada que sirva para entrar.
      if (dados.mentor && dados.mentor.nome) st.root.mentor = Object.assign(st.root.mentor || {}, { nome: dados.mentor.nome });

      if (dados.aulas) {
        const outras = st.root.aulas.filter((a) => !(a.alunos || []).includes(eu.id));
        st.root.aulas = outras.concat(dados.aulas);
        mudancas.push(`${dados.aulas.length} aula(s) sincronizadas`);
      }

      const p = dados.para || {};
      const lidos = eu.materiais;
      DO_MENTOR.forEach((campo) => { if (p[campo] !== undefined) eu[campo] = p[campo]; });
      eu.materiais = this.fundirMateriais(eu.materiais, lidos);
      if (nomeReal(p.nome) && eu.perfil && !nomeReal(eu.perfil.nome)) eu.perfil.nome = p.nome;

      // O progresso é do mentor quando ele valida temas: entra por fusão,
      // ficando sempre o estado mais avançado dos dois lados.
      if (p.progresso) {
        eu.progresso = this.fundirProgresso(eu.progresso, p.progresso);
        mudancas.push('percurso atualizado');
      }
      if (p.notificacoes) eu.notificacoes = p.notificacoes;
      ['username', 'ativo', 'tipo'].forEach((c) => { if (p[c] !== undefined) eu[c] = p[c]; });

      st.guardarJa();
      return { nome: eu.perfil.nome, mudancas };
    },

    /* ================= NUVEM: o mesmo dono noutro dispositivo ================= */

    /**
     * Junta um campo deste dispositivo com a cópia da nuvem, sem perder nada:
     * listas com id juntam-se (fica a versão local quando os dois têm o mesmo
     * item); um objeto local vazio dá lugar ao remoto; o resto fica o local,
     * se existir.
     */
    juntarCampo(local, remoto) {
      if (Array.isArray(local) || Array.isArray(remoto)) {
        const comId = (remoto || []).concat(local || []).every((x) => x && x.id);
        return comId ? this.juntarPorId(local, remoto) : ((local && local.length) ? local : (remoto || []));
      }
      if (local && typeof local === 'object') return Object.keys(local).length ? local : (remoto || local);
      return local !== undefined && local !== null && local !== '' ? local : remoto;
    },

    /**
     * O mentor num dispositivo novo (ou depois de limpar o navegador): a ficha
     * que ele próprio publicou volta a entrar. Sem isto, a primeira
     * sincronização publicava fichas vazias por cima das notas, matrículas e
     * certificados de toda a turma.
     */
    importarFichaMentor(id, v) {
      v = v || {};
      let a = st.root.alunos.find((x) => x.id === id);
      const nova = !a;
      if (nova) {
        a = Object.assign(KA.ALUNO_VAZIO(), { id });
        a.perfil.nome = v.nome || 'Estudante';
        st.root.alunos.push(a);
      }
      /* Uma ficha acabada de criar só tem os valores de origem: tudo o que
         vem da nuvem entra. Numa que já existia, junta-se. A matrícula sem
         pacote é a de origem, e dá lugar à da nuvem. */
      DO_MENTOR.concat(['notificacoes']).forEach((c) => {
        if (v[c] === undefined) return;
        const semPacote = c === 'matricula' && !(a.matricula || {}).pacoteId && (v.matricula || {}).pacoteId;
        a[c] = nova || semPacote ? v[c] : this.juntarCampo(a[c], v[c]);
      });
      if (v.progresso) a.progresso = this.fundirProgresso(a.progresso, v.progresso);
      /* O utilizador é o que o aluno usa para entrar: o da nuvem prevalece
         sobre um vazio (uma ficha nova nasce com ''), senão o terminal
         inventava outro a partir do nome. */
      if (v.username && (nova || !a.username)) a.username = v.username;
      if (nomeReal(v.nome) && !nomeReal(a.perfil.nome)) a.perfil.nome = v.nome;
      DO_REGISTO.forEach((c) => { if (v[c] !== undefined) a[c] = v[c]; });
      if (v.ativo !== undefined && nova) a.ativo = v.ativo;
      return a;
    },

    /**
     * O aluno recupera a sua própria pasta da nuvem. Ao contrário de
     * importarAluno (que é o mentor a receber e por isso substitui), aqui o
     * que está neste dispositivo pode ser mais recente do que a nuvem: junta-se,
     * não se substitui.
     */
    recuperarMinhaPasta(recebido) {
      const eu = st.alunoAtivo();
      if (!eu || !recebido || recebido.id !== eu.id) return false;
      (recebido.trades || []).forEach((x) => st.migrarTrade8(x));
      /* Num dispositivo acabado de ligar, o perfil e as metas locais são os de
         origem — não trabalho de ninguém — e dão lugar aos da nuvem. */
      const virgem = !['trades', 'dias', 'sessoes'].some((c) => (eu[c] || []).length);
      DO_ALUNO.forEach((c) => {
        if (recebido[c] === undefined) return;
        const objeto = recebido[c] && typeof recebido[c] === 'object' && !Array.isArray(recebido[c]);
        eu[c] = c === 'diario' ? KA.dia.juntarListas(eu[c], recebido[c])
          : virgem && objeto ? recebido[c] : this.juntarCampo(eu[c], recebido[c]);
      });
      /* As contas só voltam a um aparelho sem trabalho nenhum: juntá-las sempre
         fazia reaparecer, a cada sincronização, a conta que se acabou de apagar. */
      if (virgem && !(eu.contasTrading || []).length && recebido.contasTrading) eu.contasTrading = recebido.contasTrading;
      if (recebido.progresso) eu.progresso = this.fundirProgresso(eu.progresso, recebido.progresso);
      eu.materiais = (eu.materiais || []).length ? this.fundirMateriais(eu.materiais, recebido.materiais) : recebido.materiais || [];
      return true;
    },

    /**
     * Junta duas listas de coisas com id, sem perder nenhuma.
     *
     * O que existe de um dos lados sobrevive. O que existe dos dois fica na
     * versão deste dispositivo, que é onde o trabalho acabou de ser feito.
     *
     * Não há marca de apagado, por isso uma aula apagada num dispositivo
     * volta a aparecer quando outro sincronizar. É o preço de nunca perder
     * nada — e entre reaparecer uma aula apagada e desaparecerem as aulas
     * todas, é deste lado que se erra.
     */
    juntarPorId(local, remoto) {
      const out = new Map();
      (remoto || []).forEach((x) => { if (x && x.id) out.set(x.id, x); });
      (local || []).forEach((x) => { if (x && x.id) out.set(x.id, x); });
      return [...out.values()];
    },

    /**
     * Funde dois mapas de progresso: para cada tema fica o estado mais
     * avançado. Assim ninguém faz recuar o trabalho do outro, venha o
     * ficheiro de que lado vier.
     */
    fundirProgresso(meu, outro) {
      const pesos = KA.programa.ESTADOS_TEMA.reduce((o, e) => { o[e.nome] = e.peso; return o; }, {});
      const r = Object.assign({}, meu || {});
      Object.keys(outro || {}).forEach((tid) => {
        const a = r[tid], b = outro[tid];
        if (!a || (pesos[b.estado] || 0) > (pesos[a.estado] || 0)) r[tid] = b;
      });
      return r;
    },

    /**
     * A lista de materiais é do mentor; o estado de leitura é do aluno. Fica a
     * lista `base` com o estado marcado há menos tempo. Sem data nos dois lados
     * (pastas antigas), fica o mais avançado. Sem isto, a cópia do mentor
     * punha tudo outra vez em "Pendente" a cada sincronização.
     */
    fundirMateriais(base, outra) {
      const peso = (m) => ['Pendente', 'Em progresso', 'Lido'].indexOf(m.estado);
      return (base || []).map((m) => {
        const o = (outra || []).find((x) => x.titulo === m.titulo);
        if (!o) return m;
        const a = m.estadoEm || '', b = o.estadoEm || '';
        return b > a || (b === a && peso(o) > peso(m)) ? Object.assign({}, m, { estado: o.estado, estadoEm: o.estadoEm }) : m;
      });
    },

    /* ================= Utilitário ================= */
    descarregar(dados, nome) {
      const blob = new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = nome;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    },

    /** Abre o seletor de ficheiros e devolve o JSON lido. */
    escolherFicheiro() {
      return new Promise((resolve, reject) => {
        const i = document.createElement('input');
        i.type = 'file'; i.accept = 'application/json';
        i.onchange = () => {
          const r = new FileReader();
          r.onerror = () => reject(new Error('Não foi possível ler o ficheiro.'));
          r.onload = () => {
            try { resolve(JSON.parse(r.result)); }
            catch (e) { reject(new Error('Este ficheiro não é uma cópia do terminal.')); }
          };
          r.readAsText(i.files[0]);
        };
        i.click();
      });
    }
  };

  KA.sync = sync;
})(window.KA = window.KA || {});
