/* ==========================================================================
   MATERIAL INICIAL: os ebooks por onde um aluno começa.

   Os PDF estão num balde privado (`materiais`), em <academia>/<id>.pdf. O
   mentor envia-os na página Academia, e só os alunos e o mentor os abrem: as
   regras estão no servidor (supabase/migrations/…_material_inicial.sql).

   O que o aluno abriu e leu fica na pasta dele, em `leituras[]`:
   { id, aberto, lido }. O id 'escondido' tira a faixa do Dashboard.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, st = KA.state;
  const BALDE = 'materiais', VALIDADE = 600, LIMITE = 10485760;

  /* Um livro sem páginas ainda está a ser escrito: aparece, mas não abre. */
  const LIVROS = [
    { id: 'inicial-1', titulo: 'Como o mercado funciona', sobre: 'Economia e análise fundamental', paginas: 44 },
    { id: 'inicial-2', titulo: 'Como ler o gráfico', sobre: 'Análise gráfica e a tua primeira estratégia', paginas: 53 },
    { id: 'inicial-3', titulo: 'Como gerir o risco', sobre: 'Banca, lote e probabilidade', paginas: 59 },
    { id: 'inicial-4', titulo: 'Psicologia e execução', sobre: 'O ego, o plano e a rotina', paginas: 54 }
  ];

  /* Os dois livros do Kreiros. Ficam na Biblioteca, fora da ordem do pacote
     inicial. Com `desde`, o livro só abre a partir desse dia. */
  const OBRA = 'A merda que todo trader deve saber';
  const KREIROS = [
    { id: 'merda-1', titulo: 'Versão 1', nome: `${OBRA}, versão 1`, sobre: 'O ego, a comparação e a disciplina', paginas: 46 },
    { id: 'merda-2', titulo: 'Versão 2', nome: `${OBRA}, versão 2`, sobre: 'Números, pressão, planos e folhas para preencher', paginas: 53, desde: '2026-12-30' }
  ];
  const TODOS = LIVROS.concat(KREIROS);

  const base = () => `${KA.sessao.NUVEM.url}/storage/v1`;
  const caminho = (id) => `${BALDE}/${KA.nuvem.academiaId()}/${id}.pdf`;
  const registo = (a, id) => ((a && a.leituras) || []).find((x) => x.id === id) || null;

  const material = {
    LIVROS, KREIROS, TODOS, OBRA,
    pronto: (l) => l.paginas > 0 && !(l.desde > u.hoje()),
    livro: (id) => TODOS.find((l) => l.id === id) || null,

    /** O material é dos alunos; um trader do registo público não o vê. */
    para: (a) => !!a && !st.eTrader(a),

    /** 'Lido', 'Aberto' ou '' */
    estado(a, id) {
      const r = registo(a, id);
      return !r ? '' : r.lido ? 'Lido' : r.aberto ? 'Aberto' : '';
    },

    progresso(a, livros = LIVROS) {
      const prontos = livros.filter(this.pronto);
      return { lidos: prontos.filter((l) => this.estado(a, l.id) === 'Lido').length, total: prontos.length };
    },

    /** O livro a seguir: o primeiro que ainda não está lido. */
    seguinte(a) { return LIVROS.find((l) => this.pronto(l) && this.estado(a, l.id) !== 'Lido') || null; },

    /** No Dashboard até o aluno ler tudo ou esconder. */
    noPainel(a) { return this.para(a) && !!this.seguinte(a) && !registo(a, 'escondido'); },

    /** Só o próprio aluno escreve na pasta dele. O mentor vê e não marca. */
    podeMarcar() { return !KA.Auth.eMentor() && !!st.alunoAtivo(); },

    marcar(id, dados) {
      if (!this.podeMarcar()) return false;
      const eu = st.alunoAtivo();
      eu.leituras = eu.leituras || [];
      const r = registo(eu, id);
      if (r) Object.assign(r, dados); else eu.leituras.push(Object.assign({ id }, dados));
      st.guardar();
      return true;
    },

    esconder() { return this.marcar('escondido', { em: u.hoje() }); },

    /** O nome com que o PDF fica guardado no aparelho. */
    ficheiro(l) { return `${l.nome || `Volume ${LIVROS.indexOf(l) + 1} - ${l.titulo}`}.pdf`; },

    /** Um endereço que serve o PDF durante dez minutos. O servidor confirma quem
        pede. Com `nome`, o navegador guarda o ficheiro em vez de o mostrar. */
    async endereco(id, nome) {
      const r = await fetch(`${base()}/object/sign/${caminho(id)}`, {
        method: 'POST', headers: await KA.nuvem._cabecalhos({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ expiresIn: VALIDADE })
      });
      const v = r.ok ? await r.json() : null;
      if (!v || !v.signedURL) throw new Error('Este ebook ainda não está disponível. Fala com o teu mentor.');
      return base() + v.signedURL + (nome ? `&download=${encodeURIComponent(nome)}` : '');
    },

    _disponivel(id) {
      const l = this.livro(id);
      if (!l || !this.pronto(l)) return null;
      if (!KA.nuvem.ativa()) { u.toast('Os ebooks abrem com a tua conta de aluno. Isto é a demonstração.'); return null; }
      return l;
    },
    _falhou(e) { u.toast(e instanceof TypeError ? 'Sem ligação à internet.' : e.message); return false; },
    _aberto(id) {
      if (!this.estado(st.alunoAtivo(), id)) this.marcar(id, { aberto: u.hoje() });
      return true;
    },

    /** Ler online: dentro do terminal (ui/leitor.js). */
    async abrir(id) {
      const l = this._disponivel(id);
      return l && await KA.leitor.abrir(l) ? this._aberto(id) : false;
    },

    /** O PDF num separador novo, para os navegadores onde o leitor não funciona. */
    async abrirFora(id) {
      if (!this._disponivel(id)) return false;
      /* O separador abre-se já, dentro do clique: depois de esperar pela rede,
         o telemóvel tratava-o como publicidade e bloqueava-o. */
      const aba = window.open('', '_blank');
      try {
        const url = await this.endereco(id);
        if (aba) { aba.opener = null; aba.location.replace(url); } else location.href = url;
      } catch (e) {
        if (aba) aba.close();
        return this._falhou(e);
      }
      return this._aberto(id);
    },

    /** Descarregar: o PDF fica no aparelho e a página do terminal não muda. */
    async baixar(id) {
      const l = this._disponivel(id);
      if (!l) return false;
      try {
        const a = document.createElement('a');
        a.href = await this.endereco(id, this.ficheiro(l));
        a.click();
      } catch (e) { return this._falhou(e); }
      return this._aberto(id);
    },

    /* --- Do lado do mentor -------------------------------------------------- */

    /** Os ficheiros já enviados: { 'inicial-1': '2026-12-27', … } */
    async enviados() {
      const r = await fetch(`${base()}/object/list/${BALDE}`, {
        method: 'POST', headers: await KA.nuvem._cabecalhos({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ prefix: KA.nuvem.academiaId() + '/', limit: 100 })
      });
      if (!r.ok) throw new Error('Não foi possível ver os ebooks enviados.');
      const out = {};
      (await r.json()).forEach((f) => { out[String(f.name).replace(/\.pdf$/, '')] = String(f.updated_at || f.created_at || '').slice(0, 10); });
      return out;
    },

    async enviar(id, ficheiro) {
      if (!this.livro(id)) throw new Error('Este volume não existe.');
      if (ficheiro.type !== 'application/pdf') throw new Error('O ebook tem de ser um PDF.');
      if (ficheiro.size > LIMITE) throw new Error('O PDF tem de ter até 10 MB.');
      const r = await fetch(`${base()}/object/${caminho(id)}`, {
        method: 'POST', headers: await KA.nuvem._cabecalhos({ 'Content-Type': 'application/pdf', 'x-upsert': 'true' }), body: ficheiro
      });
      if (!r.ok) throw new Error('Não foi possível enviar o PDF.');
    }
  };

  KA.material = material;
})(window.KA = window.KA || {});
