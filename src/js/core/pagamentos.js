/* ==========================================================================
   PAGAMENTOS — as mensalidades que os alunos pagam à academia.

   Não há cobrança automática: o aluno transfere (IBAN ou Multicaixa Express)
   com a referência da fatura no descritivo e envia o comprovativo; o mentor
   confirma. Tudo o que muda o estado passa por RPCs do servidor
   (supabase/migrations/…_pagamentos.sql), que verificam quem pede — e é lá
   que se decide até quando o aluno tem acesso (membros.acesso_ate).
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u;
  const COLUNAS = 'id,aluno_id,periodo,descricao,valor,moeda,referencia,vence,estado,comprovativo,nota_mentor,pago_em,meses,plano';

  const rpc = (nome, corpo) => KA.nuvem.pedir('rpc/' + nome, { method: 'POST', body: JSON.stringify(corpo) });
  const acad = () => KA.nuvem.academiaId();

  const pagamentos = {
    /* Os planos de assinatura. Os preços são da academia
       (academias.pagamento.planos); aqui só a duração e o nome. */
    PLANOS: [
      { id: 'mensal',     nome: 'Mensal',     meses: 1 },
      { id: 'trimestral', nome: 'Trimestral', meses: 3 },
      { id: 'anual',      nome: 'Anual',      meses: 12 }
    ],
    nomePlano(id) { const p = this.PLANOS.find((x) => x.id === id); return p ? p.nome : ''; },

    /* --- Terminal gratuito ------------------------------------------------
       academias.pagamento.gratuito_desde marca o dia em que deixa de haver
       planos e período de teste. O servidor decide o acesso pela mesma data
       (privado.kd_gratuito); aqui só se acerta o que o ecrã mostra. A
       mensalidade de um curso (cobranca_mensal) não entra nisto. */
    gratuitoDesde() { return ((KA.nuvem && KA.nuvem.cfg) || {}).gratuitoDesde || null; },
    eGratuito(desde, hoje) {
      const d = desde === undefined ? this.gratuitoDesde() : desde;
      return !!d && d <= (hoje || u.hoje());
    },
    /** A data em que vai ser gratuito, se ainda não é (senão null). */
    gratuitoEmBreve(desde, hoje) {
      const d = desde === undefined ? this.gratuitoDesde() : desde;
      return d && d > (hoje || u.hoje()) ? d : null;
    },
    /** Um membro como o terminal o deve tratar: sem teste, plano nem prazo quando é gratuito. */
    normalizar(m, desde, hoje) {
      if (!m || m.cobranca_mensal != null || !this.eGratuito(desde, hoje)) return m;
      return Object.assign({}, m, { teste_ate: null, plano: null, acesso_ate: null });
    },
    /** O que a academia mostra a quem ainda não entrou: preços, dias de teste e se já é gratuito. */
    async publico(academiaId) {
      const r = await fetch(`${KA.sessao.NUVEM.url}/rest/v1/rpc/kd_planos_publicos`, {
        method: 'POST', headers: { apikey: KA.sessao.NUVEM.chave, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_academia: academiaId })
      });
      return r.ok ? r.json() : null;
    },

    /** Dias que faltam de um período de teste (0 no último dia, negativo se já acabou). */
    diasDeTeste(testeAte, hoje) {
      if (!testeAte) return null;
      return Math.round((Date.parse(testeAte + 'T12:00:00') - Date.parse((hoje || u.hoje()) + 'T12:00:00')) / 86400000);
    },

    /** Preço por mês e poupança face ao plano mensal, para os cartões de planos. */
    precos(planos) {
      const mensal = Number((planos || {}).mensal) || null;
      return this.PLANOS.map((p) => {
        const valor = Number((planos || {})[p.id]) || null;
        const porMes = valor ? valor / p.meses : null;
        const poupa = valor && mensal && p.meses > 1 ? Math.round((1 - porMes / mensal) * 100) : null;
        return Object.assign({}, p, { valor, porMes, poupa: poupa > 0 ? poupa : null });
      });
    },

    ESTADOS: {
      pendente:   { nome: 'Por pagar',  cor: 'w' },
      em_analise: { nome: 'Em análise', cor: 'b' },
      paga:       { nome: 'Paga',       cor: 'g' },
      rejeitada:  { nome: 'Rejeitada',  cor: 'r' },
      anulada:    { nome: 'Anulada',    cor: '' }
    },

    /** "2026-11-01" → "novembro de 2026" */
    mes(periodo) {
      return new Intl.DateTimeFormat('pt-PT', { month: 'long', year: 'numeric' }).format(new Date(periodo + 'T12:00:00'));
    },

    valor(f) {
      try {
        return new Intl.NumberFormat('pt-PT', { style: 'currency', currency: f.moeda || 'AOA', maximumFractionDigits: 0 }).format(Number(f.valor));
      } catch (e) { return `${Number(f.valor).toLocaleString('pt-PT')} ${f.moeda || ''}`; }
    },

    /** Uma fatura por pagar cujo prazo já passou. */
    emAtraso(f, hoje) {
      return (f.estado === 'pendente' || f.estado === 'rejeitada') && f.vence < (hoje || u.hoje());
    },

    /**
     * O estado de um aluno a partir das faturas e do acesso:
     * 'em-dia' | 'em-analise' | 'por-pagar' | 'em-atraso' | 'suspenso' | null (sem cobrança)
     */
    estadoDe(faturas, membro, hoje) {
      hoje = hoje || u.hoje();
      if (!membro || (membro.cobranca_mensal == null && !membro.plano && !membro.teste_ate)) return null;
      if (membro.teste_ate) return membro.teste_ate < hoje ? 'teste-acabou' : 'teste';
      if (membro.acesso_ate && membro.acesso_ate < hoje) return 'suspenso';
      const abertas = (faturas || []).filter((f) => f.estado === 'pendente' || f.estado === 'rejeitada' || f.estado === 'em_analise');
      if (abertas.some((f) => this.emAtraso(f, hoje))) return 'em-atraso';
      if (abertas.some((f) => f.estado === 'em_analise')) return 'em-analise';
      if (abertas.length) return 'por-pagar';
      return 'em-dia';
    },

    TAG: {
      'em-dia':     ['Em dia', 'g'],
      'em-analise': ['Em análise', 'b'],
      'por-pagar':  ['Por pagar', 'w'],
      'em-atraso':  ['Em atraso', 'r'],
      suspenso:     ['Suspenso', 'r'],
      teste:          ['Em teste', 'b'],
      'teste-acabou': ['Teste terminado', 'r']
    },

    /* --- Leitura ---------------------------------------------------------- */
    async minhas() {
      return (await KA.nuvem.pedir(`faturas?academia_id=eq.${acad()}&select=${COLUNAS}&order=periodo.desc`)) || [];
    },
    async daTurma() {
      return (await KA.nuvem.pedir(`faturas?academia_id=eq.${acad()}&select=${COLUNAS}&order=periodo.desc`)) || [];
    },
    /** Cobrança e acesso de cada aluno (só o mentor recebe a turma). */
    async membros() {
      await this.dadosPagamento().catch(() => {});   // acerta a data do terminal gratuito
      const lista = (await KA.nuvem.pedir(
        `membros?academia_id=eq.${acad()}&papel=eq.aluno&select=aluno_id,username,ativo,acesso_ate,cobranca_mensal,teste_ate,plano`)) || [];
      return lista.map((m) => this.normalizar(m));
    },
    async dadosPagamento() {
      const r = await KA.nuvem.pedir(`academias?id=eq.${acad()}&select=pagamento`);
      const pag = ((r || [])[0] || {}).pagamento || {};
      KA.nuvem.guardarConfig({ gratuitoDesde: pag.gratuito_desde || null });
      return pag;
    },

    /* --- Ações ------------------------------------------------------------ */
    gerar(periodo) { return rpc('kd_gerar_mensalidades', { p_academia: acad(), p_periodo: periodo }); },
    ligarCobranca(alunoId, valor) { return rpc('kd_ligar_cobranca', { p_academia: acad(), p_aluno: alunoId, p_valor: valor }); },
    confirmar(id) { return rpc('kd_confirmar_pagamento', { p_fatura: id }); },
    rejeitar(id, nota) { return rpc('kd_rejeitar_pagamento', { p_fatura: id, p_nota: nota || '' }); },
    anular(id) { return rpc('kd_anular_fatura', { p_fatura: id }); },
    /** Mentor: põe um trader em período de teste (dias por omissão: os da academia). */
    iniciarTeste(alunoId, dias) { return rpc('kd_iniciar_teste', { p_academia: acad(), p_aluno: alunoId, p_dias: dias || null }); },
    /** Mentor: ativa um plano à mão, ou tira do teste sem limite (plano null). A conta e os dados ficam. */
    ativarPlano(alunoId, plano) { return rpc('kd_ativar_plano', { p_academia: acad(), p_aluno: alunoId, p_plano: plano || null }); },
    /** Trader: escolhe um plano e recebe a fatura para pagar. */
    escolherPlano(plano) { return rpc('kd_escolher_plano', { p_academia: acad(), p_plano: plano }); },
    /** Mentor: liberta o acesso de quem está suspenso, por uns dias ou sem limite (dias null). */
    liberarAcesso(alunoId, dias) { return rpc('kd_liberar_acesso', { p_academia: acad(), p_aluno: alunoId, p_dias: dias || null }); },

    /** Sobe o comprovativo (imagem ou PDF) e entrega-o à fatura. */
    async enviarComprovativo(f, ficheiro, alunoId) {
      const tipos = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'application/pdf': 'pdf' };
      const ext = tipos[ficheiro.type];
      if (!ext) throw new Error('O comprovativo tem de ser uma imagem (PNG, JPG) ou um PDF.');
      if (ficheiro.size > 5242880) throw new Error('O comprovativo tem de ter até 5 MB.');
      const caminho = `${acad()}/${alunoId}/${f.id}-${Date.now()}.${ext}`;
      const r = await fetch(`${KA.sessao.NUVEM.url}/storage/v1/object/comprovativos/${caminho}`, {
        method: 'POST', headers: await KA.nuvem._cabecalhos({ 'Content-Type': ficheiro.type }), body: ficheiro
      });
      if (!r.ok) throw new Error('Não foi possível enviar o comprovativo.');
      await rpc('kd_enviar_comprovativo', { p_fatura: f.id, p_caminho: caminho });
    },

    /** Abre um comprovativo privado num separador novo. */
    async abrirComprovativo(caminho) {
      const r = await fetch(`${KA.sessao.NUVEM.url}/storage/v1/object/comprovativos/${caminho}`, {
        headers: await KA.nuvem._cabecalhos()
      });
      if (!r.ok) throw new Error('Não foi possível abrir o comprovativo.');
      window.open(URL.createObjectURL(await r.blob()), '_blank', 'noopener');
    }
  };

  KA.pagamentos = pagamentos;
})(window.KA = window.KA || {});
