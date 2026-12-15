/* ==========================================================================
   CONTAS DE TRADING — as contas em que o aluno opera.

   Um trader raramente tem uma só conta: uma conta real, uma avaliação de
   mesa proprietária, uma demo para testar um modelo. Cada operação do
   journal diz a que conta pertence (trade.contaId), seja registada à mão,
   importada de um ficheiro ou recebida da ligação MT5.

   Vivem na pasta do aluno (db.contasTrading), ao lado das operações:
     { id, nome, tipo, plataforma, corretora, servidor, numero, moeda, saldoInicial, criada }
   O `numero` é o login da plataforma. É por ele que as posições da ligação
   MT5 encontram a sua conta; se ainda não existir, é criada sozinha.

   Uma operação sem conta continua válida: é o que têm todas as operações
   registadas antes de as contas existirem.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, st = KA.state;

  const TIPOS = ['Real', 'Demo', 'Avaliação', 'Financiada', 'Concurso'];
  /* As plataformas com ligação automática, e as que se registam à mão ou por ficheiro. */
  const COM_LIGACAO = ['MT5', 'MT4', 'cTrader', 'NinjaTrader'];
  const PLATAFORMAS = [...COM_LIGACAO, 'Tradovate', 'Outra'];
  const DO_MT5 = { real: 'Real', demo: 'Demo', concurso: 'Concurso' };
  /* Futuros contam-se em contratos, CFD em lotes. Quando a conta não diz,
     a plataforma e o nome da mesa costumam dizer. */
  const MERCADOS = ['Futuros', 'CFD'];
  const PLAT_FUTUROS = ['NinjaTrader', 'Tradovate'];
  const PLAT_CFD = ['MT5', 'MT4', 'cTrader'];
  const MESAS_FUTUROS = /apex|topstep|tradeify|take ?profit|lucid|my ?funded ?futures|mffu|alpha ?futures|earn2trade|bulenox|tradovate|rithmic|ninja|futur/i;

  const contasTrading = {
    TIPOS, PLATAFORMAS, COM_LIGACAO, MERCADOS,

    /** 'Futuros', 'CFD' ou '' quando não há por onde saber. */
    detetarMercado(c) {
      if (!c) return '';
      if (PLAT_FUTUROS.includes(c.plataforma)) return 'Futuros';
      if (MESAS_FUTUROS.test(`${c.nome || ''} ${c.corretora || ''} ${c.servidor || ''}`)) return 'Futuros';
      if (PLAT_CFD.includes(c.plataforma)) return 'CFD';
      return '';
    },
    mercado(c) { return c && MERCADOS.includes(c.mercado) ? c.mercado : this.detetarMercado(c); },
    /** Como se conta o tamanho de uma operação nessa conta. */
    unidade(id, db) { return this.mercado(this.porId(id, db)) === 'CFD' ? 'lotes' : 'contratos'; },

    lista(db) {
      db = db || st.db;
      if (!db.contasTrading) db.contasTrading = [];
      return db.contasTrading;
    },
    porId(id, db) { return this.lista(db).find((c) => c.id === id) || null; },
    porNumero(numero, db) {
      const n = String(numero || '').replace(/\s/g, '');
      return n ? this.lista(db).find((c) => String(c.numero || '').replace(/\s/g, '') === n) || null : null;
    },
    nome(id, db) { const c = this.porId(id, db); return c ? c.nome : ''; },

    /** Cria uma conta e devolve-a. O nome é obrigatório; o resto é opcional. */
    nova(dados, db) {
      const nome = String(dados.nome || '').trim();
      if (!nome) throw new Error('Dá um nome à conta, por exemplo "FTMO 100k" ou "XM real".');
      if (this.lista(db).some((c) => c.nome.toLowerCase() === nome.toLowerCase())) throw new Error('Já tens uma conta com esse nome.');
      const c = {
        id: u.uid(), nome,
        tipo: TIPOS.includes(dados.tipo) ? dados.tipo : 'Real',
        plataforma: PLATAFORMAS.includes(dados.plataforma) ? dados.plataforma : '',
        mercado: MERCADOS.includes(dados.mercado) ? dados.mercado : '',
        corretora: String(dados.corretora || '').trim(),
        servidor: String(dados.servidor || '').trim(),
        numero: String(dados.numero || '').trim(),
        moeda: String(dados.moeda || '').trim().toUpperCase(),
        saldoInicial: Number(dados.saldoInicial) > 0 ? Number(dados.saldoInicial) : null,
        criada: u.hoje()
      };
      this.lista(db).push(c);
      return c;
    },

    /**
     * A conta de um número de conta MT5. Se ainda não existir, cria-a com o
     * nome da corretora e o número, para as posições automáticas terem casa.
     */
    garantirMt5(numero, info, db) {
      if (!numero) return null;
      const existe = this.porNumero(numero, db);
      if (existe) return existe;
      const i = info || {};
      const base = `${i.corretora ? String(i.corretora).split(/[ ,.]/)[0] : 'Conta'} ${numero}`;
      let nome = base, n = 2;
      while (this.lista(db).some((c) => c.nome === nome)) nome = `${base} (${n++})`;
      return this.nova({ nome, tipo: DO_MT5[i.tipo] || 'Real', corretora: i.corretora || '', numero, moeda: i.moeda || '',
        plataforma: i.plataforma || '', mercado: i.mercado || '' }, db);
    },

    /** A última conta usada no registo, para vir já escolhida no formulário. */
    ultima(db) {
      db = db || st.db;
      const id = db.ultimaConta;
      return id && this.porId(id, db) ? id : (this.lista(db)[0] || {}).id || '';
    },
    lembrar(id, db) { (db || st.db).ultimaConta = id || ''; },

    /** Filtra operações por conta ('' = todas; '-' = sem conta). */
    filtrar(trades, contaId) {
      if (!contaId) return trades;
      if (contaId === '-') return trades.filter((t) => !t.contaId);
      return trades.filter((t) => t.contaId === contaId);
    }
  };

  KA.contasTrading = contasTrading;
})(window.KA = window.KA || {});
