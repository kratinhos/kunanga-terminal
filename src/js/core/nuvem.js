/* ==========================================================================
   NUVEM — os terminais de uma academia, ligados por uma base de dados.

   Como funciona
   -------------
   Uma tabela de documentos no Supabase. Cada terminal escreve só os
   documentos que lhe pertencem e lê os que lhe dizem respeito:

     aluno:<id>    escrito pelo aluno    → journal, backtesting, dias, modelos
     mentor:<id>   escrito pelo mentor   → notas, matrícula, certificados
     academia      escrito pelo mentor   → pacotes, aulas, nome do mentor
     mentor:~assinatura:<conta>          → a assinatura de cada mentor

   As chaves `mentor:~…` são do próprio mentor, não de um aluno. O servidor
   já deixa o mentor escrevê-las (são `mentor:%`) e nenhum aluno as lê — um
   aluno só lê `mentor:<o seu id>`. Quem percorre as fichas da turma tem de
   as saltar: não são fichas.

   Quem pode ler e escrever o quê decide-o o servidor, com regras por linha
   (RLS) ligadas à conta de quem pede (core/sessao.js): o aluno só recebe os
   seus documentos e os da academia; o mentor recebe os da sua turma. Um
   pedido sem sessão não lê nada. As regras estão em supabase/migrations.

   A fusão usa as mesmas regras de core/sync.js. A diferença é só o
   transporte: em vez de um ficheiro enviado à mão, um pedido HTTP.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, st = KA.state;
  const TABELA = 'kunanga_docs';
  const PRIVADO = 'mentor:~';
  const chaveAssinatura = () => {
    const eu = KA.sessao.utilizador();
    return eu ? PRIVADO + 'assinatura:' + eu.id : null;
  };
  const BUCKET = 'capturas';

  const nuvem = {
    cfg: null,             // { academiaId, academiaNome, site }
    estado: 'desligado',   // desligado | pronto | a-sincronizar | erro
    ultimoErro: '',
    ultimaSync: null,

    /* --- Configuração ----------------------------------------------------- */
    carregarConfig() {
      const c = KA.Store.get('nuvem');
      const padrao = KA.sessao.NUVEM.academia;
      // Configurações antigas (só com nome) já não servem; sem nenhuma, vale a academia deste site.
      this.cfg = c && c.academiaId ? c
        : padrao && padrao.id ? { academiaId: padrao.id, academiaNome: padrao.nome } : null;
      this.estado = this.ativa() ? 'pronto' : 'desligado';
      return this.cfg;
    },
    /** Este dispositivo sabe a que academia pertence (pode ainda não ter sessão). */
    ligada() { return !!(this.cfg && this.cfg.academiaId); },
    /** Ligada e com sessão: pode ler e escrever. */
    ativa() { return this.ligada() && KA.sessao.ativa(); },
    academiaId() { return this.cfg ? this.cfg.academiaId : null; },
    /** Endereço público do terminal, usado nas mensagens aos alunos. */
    site() { return (this.cfg && this.cfg.site) || (location.protocol.startsWith('http') ? location.origin : ''); },
    guardarConfig(cfg) {
      this.cfg = Object.assign({}, this.cfg || {}, cfg);
      KA.Store.set('nuvem', this.cfg);
      this.estado = this.ativa() ? 'pronto' : 'desligado';
    },
    /** Esquece a academia escolhida neste navegador (volta à deste site, se houver). */
    desligar() { KA.Store.remove('nuvem'); this.carregarConfig(); },

    /** O link que liga o terminal de um aluno a esta academia. */
    linkLigacao() {
      if (!this.ligada()) return '';
      return `${this.site()}/#academia=${this.cfg.academiaId}`;
    },

    /* --- Transporte ------------------------------------------------------- */
    async _cabecalhos(extra) {
      const token = await KA.sessao.token();
      if (!token) throw new Error('A sessão terminou. Volta a entrar.');
      return Object.assign({ apikey: KA.sessao.NUVEM.chave, Authorization: 'Bearer ' + token }, extra || {});
    },

    async pedir(caminho, opcoes) {
      const o = opcoes || {};
      let r;
      const headers = await this._cabecalhos(Object.assign({
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates'
      }, o.headers || {}));
      try {
        r = await fetch(`${KA.sessao.NUVEM.url}/rest/v1/${caminho}`, Object.assign({}, o, { headers }));
      } catch (e) {
        throw new Error('Sem ligação à internet.');
      }
      if (r.status === 401) throw new Error('A sessão terminou. Volta a entrar.');
      if (r.status === 403) throw new Error('Sem permissão para isto nesta academia.');
      if (!r.ok) throw new Error(`${r.status}: ${(await r.text()).slice(0, 160)}`);
      const texto = await r.text();
      return texto ? JSON.parse(texto) : null;
    },

    /** As ações sobre contas de alunos, que só o servidor pode fazer. */
    async contas(acao, dados) {
      const headers = await this._cabecalhos({ 'Content-Type': 'application/json' });
      let r;
      try {
        r = await fetch(`${KA.sessao.NUVEM.url}/functions/v1/contas`, {
          method: 'POST', headers,
          body: JSON.stringify(Object.assign({ acao, academia_id: this.academiaId() }, dados))
        });
      } catch (e) {
        throw new Error('Sem ligação à internet.');
      }
      const corpo = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(corpo.erro || `Erro ${r.status}`);
      return corpo;
    },

    /* --- Contas e academias ------------------------------------------------ */
    /** As academias a que a conta com sessão pertence. */
    async minhasAcademias() {
      const eu = KA.sessao.utilizador();
      if (!eu) return [];
      const lista = (await this.pedir(
        `membros?user_id=eq.${eu.id}&select=academia_id,papel,aluno_id,username,ativo,acesso_ate,cobranca_mensal,teste_ate,plano,academias(nome,pagamento)`)) || [];
      return lista.map((m) => {
        const desde = ((m.academias || {}).pagamento || {}).gratuito_desde || null;
        return Object.assign({}, KA.pagamentos ? KA.pagamentos.normalizar(m, desde) : m, { gratuitoDesde: desde });
      });
    },

    /** Quem da turma já tem conta na nuvem (só o mentor recebe a lista inteira). */
    async membros() {
      return (await this.pedir(
        `membros?academia_id=eq.${this.academiaId()}&papel=eq.aluno&select=aluno_id,username,ativo`)) || [];
    },

    async criarAcademia(nome) {
      return this.pedir('rpc/kd_criar_academia', { method: 'POST', body: JSON.stringify({ nome }) });
    },

    /* --- Escrita ---------------------------------------------------------- */
    async escrever(chave, valor) {
      const id = this.academiaId();
      await this.pedir(TABELA, {
        method: 'POST',
        body: JSON.stringify({ academia: id, academia_id: id, chave, valor, atualizado: new Date().toISOString() })
      });
    },

    /** Apaga documentos na nuvem (só o mentor pode). */
    async apagar(chaves) {
      if (!this.ativa()) return 0;
      for (const chave of [].concat(chaves)) {
        await this.pedir(
          `${TABELA}?academia_id=eq.${this.academiaId()}&chave=eq.${encodeURIComponent(chave)}`,
          { method: 'DELETE' }
        );
      }
      return [].concat(chaves).length;
    },

    /**
     * Tudo o que pertence a um aluno: a conta, os documentos e as capturas.
     * Sem isto, um aluno removido voltava a aparecer na sincronização
     * seguinte — ou continuava a conseguir entrar.
     */
    async apagarAluno(id) {
      try {
        await this.contas('apagar-aluno', { aluno_id: id });
      } catch (e) {
        if (!/ainda não tem conta/.test(e.message)) throw e;
        await this.apagar(['aluno:' + id, 'mentor:' + id]);   // aluno sem conta: só os documentos
      }
    },

    async ler() {
      return (await this.pedir(
        `${TABELA}?academia_id=eq.${this.academiaId()}&select=chave,valor,atualizado`
      )) || [];
    },

    /* --- O que cada papel publica ----------------------------------------- */
    async publicar() {
      if (!KA.Auth.papel()) return 0;      // antes de entrar, nada sai
      if (KA.Auth.eMentor()) {
        await this.escrever('academia', {
          mentor: { nome: (st.root.mentor || {}).nome || 'Mentor' }, pacotes: st.root.pacotes, aulas: st.root.aulas
        });
        for (const a of st.root.alunos) {
          await this.escrever('mentor:' + a.id, {
            nome: a.perfil.nome,
            notas: a.notas || [], matricula: a.matricula || {},
            certificados: a.certificados || [], progresso: a.progresso || {},
            notificacoes: a.notificacoes || [], materiais: a.materiais || [],
            tarefas: a.tarefas || [],
            tipo: a.tipo || 'aluno',
            username: a.username, ativo: a.ativo,
            /* Do registo público: o mentor não os muda, mas não os pode perder. */
            origem: a.origem, registadoEm: a.registadoEm, termos: a.termos
          });
        }
        await this.publicarCertificados();
        await this.publicarAssinatura();
        return st.root.alunos.length + 1;
      }
      const eu = st.alunoAtivo();
      if (!eu) return 0;
      await this.escrever('aluno:' + eu.id, KA.sync.exportarAluno(eu).aluno);
      return 1;
    },

    /**
     * A assinatura do mentor, para valer em qualquer computador onde ele
     * entre. Só sobe se este dispositivo a mudou (ou a tem e a nuvem não):
     * a data de cada mudança decide qual ganha, e uma assinatura removida
     * também viaja — vai como null.
     */
    async publicarAssinatura() {
      const chave = chaveAssinatura();
      const m = st.root.mentor || {};
      if (!chave || !m.assinaturaEm) return false;
      await this.escrever(chave, { nome: m.nome || '', assinatura: m.assinatura || null, em: m.assinaturaEm });
      return true;
    },

    /** Grava já a assinatura, sem esperar pela sincronização seguinte. */
    async guardarAssinatura() {
      if (!this.ativa() || !KA.Auth.eMentor()) return false;
      return this.publicarAssinatura();
    },

    /**
     * O registo público dos certificados da turma, para a página de
     * verificação. Volta a publicar todos de cada vez: são poucos, e assim um
     * certificado emitido sem rede chega lá na sincronização seguinte.
     */
    async publicarCertificados() {
      const id = this.academiaId();
      const linhas = [];
      st.root.alunos.forEach((a) => (a.certificados || []).forEach((c) => linhas.push({
        codigo: String(c.codigo).toUpperCase(), academia_id: id, aluno_id: a.id,
        aluno_nome: c.aluno || a.perfil.nome, curso: c.curso || '', horas: c.horas || null,
        temas: c.temas || null, emitido_em: c.data
      })));
      if (linhas.length) await this.pedir('certificados', { method: 'POST', body: JSON.stringify(linhas) });
      return linhas.length;
    },

    /** Confirma um código no registo público (o mesmo que a página de verificação usa). */
    async verificarCertificado(codigo) {
      const r = await fetch(`${KA.sessao.NUVEM.url}/rest/v1/rpc/kd_verificar_certificado`, {
        method: 'POST', headers: { apikey: KA.sessao.NUVEM.chave, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_codigo: codigo })
      });
      return r.ok ? r.json() : null;
    },

    /* --- O que cada papel absorve ----------------------------------------- */
    async absorver(docs) {
      const mudancas = [];
      const academia = docs.find((x) => x.chave === 'academia');
      if (academia && academia.valor && academia.valor.mentor) {
        const antigo = (st.root.mentor || {}).nome, novo = academia.valor.mentor.nome;
        st.root.mentor = Object.assign(st.root.mentor || {}, { nome: novo });
        /* O mentor mudou de nome: os certificados que emitiu com o nome antigo
           passam a ter o novo — é ele quem assina, e o nome vai impresso por
           baixo da assinatura. Sem isto a publicação seguinte repunha o antigo. */
        if (KA.Auth.eMentor() && antigo && novo && antigo !== novo) {
          let n = 0;
          st.root.alunos.forEach((a) => (a.certificados || []).forEach((c) => {
            if (c.emitidoPor === antigo) { c.emitidoPor = novo; n++; }
          }));
          if (n) mudancas.push(`${n} certificado(s) com o nome do mentor atualizado`);
        }
      }

      if (KA.Auth.eMentor()) {
        /* A academia comum — programa e aulas — também desce para o mentor.
           Antes só subia: bastava abrir a consola num browser onde a cópia
           local estivesse vazia para uma sincronização apagar as aulas e o
           programa de toda a gente. */
        if (academia) {
          const v = academia.valor || {};
          const antesA = st.root.aulas.length, antesP = st.root.pacotes.length;
          st.root.aulas = KA.sync.juntarPorId(st.root.aulas, v.aulas);
          st.root.pacotes = KA.sync.juntarPorId(st.root.pacotes, v.pacotes);
          const ganhouA = st.root.aulas.length - antesA;
          const ganhouP = st.root.pacotes.length - antesP;
          if (ganhouA) mudancas.push(`${ganhouA} aula(s) recuperadas da nuvem`);
          if (ganhouP) mudancas.push(`${ganhouP} pacote(s) recuperados da nuvem`);
          // Textos antigos do programa oficial, reescritos: sobem na próxima publicação.
          if (KA.atualizarTextosPrograma && KA.atualizarTextosPrograma(st.root.pacotes)) mudancas.push('textos do programa atualizados');
        }
        /* As fichas que o próprio mentor publicou voltam primeiro: num
           dispositivo novo, sem elas, a publicação seguinte escrevia fichas
           vazias por cima das notas e matrículas da turma inteira. */
        const antes = st.root.alunos.length;
        docs.filter((x) => x.chave.startsWith('mentor:') && !x.chave.startsWith(PRIVADO))
          .forEach((d) => KA.sync.importarFichaMentor(d.chave.slice(7), d.valor));

        // A assinatura deste mentor: a da nuvem ganha se for mais recente.
        const ass = docs.find((x) => x.chave === chaveAssinatura());
        if (ass && ass.valor && ass.valor.em) {
          const m = st.root.mentor = st.root.mentor || {};
          if (!m.assinaturaEm || ass.valor.em > m.assinaturaEm) {
            const tinha = m.assinatura;
            m.assinatura = ass.valor.assinatura || null;
            m.assinaturaEm = ass.valor.em;
            if (m.assinatura !== tinha) mudancas.push(m.assinatura ? 'assinatura recuperada da nuvem' : 'assinatura removida noutro dispositivo');
            /* Os certificados já emitidos sem assinatura recebem-na, como
               quando o mentor a guarda neste dispositivo — e sobem assinados
               na publicação a seguir, para o aluno os ver assim. */
            if (m.assinatura) {
              st.root.alunos.forEach((a) => (a.certificados || []).forEach((c) => {
                if (!c.assinatura) { c.assinatura = m.assinatura; c.emitidoPor = c.emitidoPor || m.nome; }
              }));
            }
          }
        }
        if (st.root.alunos.length > antes) mudancas.push(`${st.root.alunos.length - antes} ficha(s) recuperadas da nuvem`);
        for (const d of docs.filter((x) => x.chave.startsWith('aluno:'))) {
          const r = KA.sync.importarAluno({ tipo: 'kunanga-aluno', aluno: d.valor });
          mudancas.push(`${r.nome}: ${r.novo ? 'entrou na turma' : r.mudancas[0]}`);
        }
        st.guardarJa();
      } else {
        const eu = st.alunoAtivo();
        if (!eu) return mudancas;
        const meu = docs.find((x) => x.chave === 'mentor:' + eu.id);
        const pasta = docs.find((x) => x.chave === 'aluno:' + eu.id);
        if (pasta && KA.sync.recuperarMinhaPasta(pasta.valor)) mudancas.push('o teu journal está em dia');
        if (academia || meu) {
          KA.sync.importarDoMentor({
            tipo: 'kunanga-mentor',
            mentor: null,
            pacotes: academia ? academia.valor.pacotes : null,
            aulas: academia ? (academia.valor.aulas || []).filter((x) => (x.alunos || []).includes(eu.id)) : null,
            para: meu ? Object.assign({ id: eu.id }, meu.valor) : {}
          });
          mudancas.push('programa e acompanhamento atualizados');
        }
        if (KA.atualizarTextosPrograma) KA.atualizarTextosPrograma(st.root.pacotes);
        st.guardarJa();
      }
      return mudancas;
    },

    /* --- Ciclo completo ---------------------------------------------------- */
    async sincronizar() {
      if (!this.ativa()) throw new Error('Entra com a tua conta para sincronizar.');
      if (st.root.sessao && st.root.sessao.bloqueado) throw new Error('O teu acesso está suspenso por falta de pagamento. Os teus registos continuam guardados neste navegador.');
      this.estado = 'a-sincronizar';
      try {
        const docs = await this.ler();
        const mudancas = await this.absorver(docs);
        const enviados = await this.publicar();
        this.estado = 'pronto';
        this.ultimaSync = new Date().toISOString();
        this.ultimoErro = '';
        return { mudancas, enviados };
      } catch (e) {
        this.estado = 'erro';
        this.ultimoErro = e.message;
        throw e;
      }
    },

    /* --- Storage: as capturas de ecrã não cabem na base de dados ---------- */

    /**
     * Sobe uma captura do aluno com sessão e devolve a referência a guardar
     * ("sb:<caminho>"). O balde é privado: só o aluno e o mentor da academia
     * a conseguem descarregar, sempre com sessão.
     */
    async subirImagem(ref, dataUrl) {
      const eu = st.alunoAtivo();
      if (!this.ativa() || !eu || KA.Auth.eMentor()) return null;
      const caminho = `${this.academiaId()}/${eu.id}/${ref.replace('img:', '')}.jpg`;

      // data-URL → binário, para não subir 33% a mais em base64.
      const bin = atob(dataUrl.split(',')[1]);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);

      const r = await fetch(`${KA.sessao.NUVEM.url}/storage/v1/object/${BUCKET}/${caminho}`, {
        method: 'POST',
        headers: await this._cabecalhos({ 'Content-Type': 'image/jpeg', 'x-upsert': 'true' }),
        body: bytes
      });
      if (!r.ok) throw new Error(`${r.status}: ${(await r.text()).slice(0, 120)}`);
      return 'sb:' + caminho;
    },

    /** Descarrega uma captura privada e devolve um endereço local (blob:). */
    async baixarImagem(caminho) {
      const r = await fetch(`${KA.sessao.NUVEM.url}/storage/v1/object/${BUCKET}/${caminho}`, {
        headers: await this._cabecalhos()
      });
      if (!r.ok) return null;
      return URL.createObjectURL(await r.blob());
    }
  };

  KA.nuvem = nuvem;
})(window.KA = window.KA || {});
