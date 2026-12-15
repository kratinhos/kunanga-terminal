/* ==========================================================================
   REGISTO: o que a janela de registar operação sabe, sem nada de ecrã.

   A janela trabalha sobre um `estado` simples, em que cada campo é o que a
   pessoa escreveu. Uma operação nova, uma que se corrige e um rascunho são o
   mesmo estado, por isso abrem todos pelo mesmo caminho.

   Os rascunhos ficam neste aparelho e numa pasta por aluno. Não seguem para a
   nuvem: ainda não são registos.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, st = KA.state;
  const PRECOS = ['entrada', 'stop', 'alvo', 'saida', 'usd', 'risco'];

  /** Número escrito à portuguesa, ou null. */
  const num = (v) => { const n = u.num(v == null ? '' : v); return isNaN(n) ? null : n; };
  const dec = (n) => (n == null || n === '' ? '' : String(n).replace('.', ','));
  const agora = () => { const d = new Date(); return [d.getHours(), d.getMinutes()].map((x) => String(x).padStart(2, '0')).join(':'); };
  const copia = (o) => JSON.parse(JSON.stringify(o));

  /* Os ativos mais negociados, para escolher sem ter de saber o código.
     Cada grupo: [mercado, [código, nome]...]. O código é o que as
     corretoras e as mesas proprietárias costumam usar. */
  const ATIVOS = [
    ['Forex', [['EURUSD', 'Euro / Dólar'], ['GBPUSD', 'Libra / Dólar'], ['USDJPY', 'Dólar / Iene'], ['USDCHF', 'Dólar / Franco suíço'],
      ['AUDUSD', 'Dólar australiano / Dólar'], ['USDCAD', 'Dólar / Dólar canadiano'], ['NZDUSD', 'Dólar neozelandês / Dólar'],
      ['EURGBP', 'Euro / Libra'], ['EURJPY', 'Euro / Iene'], ['GBPJPY', 'Libra / Iene'], ['EURCHF', 'Euro / Franco suíço'],
      ['EURAUD', 'Euro / Dólar australiano'], ['EURCAD', 'Euro / Dólar canadiano'], ['GBPCHF', 'Libra / Franco suíço'],
      ['GBPAUD', 'Libra / Dólar australiano'], ['AUDJPY', 'Dólar australiano / Iene'], ['CADJPY', 'Dólar canadiano / Iene'],
      ['CHFJPY', 'Franco suíço / Iene'], ['NZDJPY', 'Dólar neozelandês / Iene'], ['AUDCAD', 'Dólar australiano / Dólar canadiano'],
      ['AUDNZD', 'Dólar australiano / Dólar neozelandês'], ['USDZAR', 'Dólar / Rand'], ['USDMXN', 'Dólar / Peso mexicano'],
      ['USDTRY', 'Dólar / Lira turca'], ['USDSGD', 'Dólar / Dólar de Singapura'], ['USDNOK', 'Dólar / Coroa norueguesa'],
      ['USDSEK', 'Dólar / Coroa sueca']]],
    ['Índice', [['US100', 'Nasdaq 100'], ['US500', 'S&P 500'], ['US30', 'Dow Jones 30'], ['US2000', 'Russell 2000'],
      ['GER40', 'DAX 40'], ['UK100', 'FTSE 100'], ['FRA40', 'CAC 40'], ['EU50', 'Euro Stoxx 50'], ['JP225', 'Nikkei 225'],
      ['HK50', 'Hang Seng'], ['AUS200', 'ASX 200'], ['DXY', 'Índice do dólar']]],
    ['Futuro', [['NQ', 'E-mini Nasdaq 100'], ['MNQ', 'Micro E-mini Nasdaq 100'], ['ES', 'E-mini S&P 500'], ['MES', 'Micro E-mini S&P 500'],
      ['YM', 'E-mini Dow'], ['MYM', 'Micro E-mini Dow'], ['RTY', 'E-mini Russell 2000'], ['M2K', 'Micro E-mini Russell 2000'],
      ['CL', 'Petróleo WTI'], ['MCL', 'Micro petróleo WTI'], ['GC', 'Ouro'], ['MGC', 'Micro ouro'], ['SI', 'Prata'],
      ['NG', 'Gás natural'], ['HG', 'Cobre'], ['ZN', 'Notas do Tesouro a 10 anos'], ['ZB', 'Obrigações do Tesouro a 30 anos'],
      ['6E', 'Euro (futuro)'], ['6B', 'Libra (futuro)'], ['6J', 'Iene (futuro)'], ['6A', 'Dólar australiano (futuro)'],
      ['FDAX', 'DAX (Eurex)']]],
    ['Matéria-prima', [['XAUUSD', 'Ouro'], ['XAGUSD', 'Prata'], ['XPTUSD', 'Platina'], ['USOIL', 'Petróleo WTI'],
      ['UKOIL', 'Petróleo Brent'], ['NATGAS', 'Gás natural'], ['COPPER', 'Cobre']]],
    ['Ação', [['AAPL', 'Apple'], ['MSFT', 'Microsoft'], ['NVDA', 'NVIDIA'], ['AMZN', 'Amazon'], ['GOOGL', 'Alphabet (Google)'],
      ['META', 'Meta'], ['TSLA', 'Tesla'], ['NFLX', 'Netflix'], ['AMD', 'AMD'], ['AVGO', 'Broadcom'], ['PLTR', 'Palantir'],
      ['JPM', 'JPMorgan'], ['COIN', 'Coinbase'], ['BABA', 'Alibaba'], ['KO', 'Coca-Cola']]],
    ['Cripto', [['BTCUSD', 'Bitcoin'], ['ETHUSD', 'Ethereum'], ['SOLUSD', 'Solana'], ['XRPUSD', 'XRP'], ['BNBUSD', 'BNB'],
      ['ADAUSD', 'Cardano'], ['DOGEUSD', 'Dogecoin']]],
    ['Sintético (Deriv)', [['VOLATILITY 75', 'Volatility 75 Index'], ['VOLATILITY 100', 'Volatility 100 Index'],
      ['VOLATILITY 50', 'Volatility 50 Index'], ['VOLATILITY 25', 'Volatility 25 Index'], ['VOLATILITY 10', 'Volatility 10 Index'],
      ['BOOM 1000', 'Boom 1000 Index'], ['BOOM 500', 'Boom 500 Index'], ['CRASH 1000', 'Crash 1000 Index'],
      ['CRASH 500', 'Crash 500 Index'], ['STEP INDEX', 'Step Index'], ['JUMP 75', 'Jump 75 Index']]]
  ];

  const registo = {
    num,
    ATIVOS,

    /**
     * As sugestões do campo Ativo: primeiro os que a pessoa já usa, depois a
     * lista de cima. Cada uma é [código, "Mercado · nome"].
     */
    sugestoesAtivos(proprios) {
      const nome = new Map();
      ATIVOS.forEach(([mercado, l]) => l.forEach(([c, n]) => nome.set(c, `${mercado} · ${n}`)));
      const meus = [...new Set((proprios || []).map((x) => String(x).trim().toUpperCase()).filter(Boolean))];
      return meus.map((c) => [c, nome.get(c) || 'Já usaste'])
        .concat([...nome].filter(([c]) => !meus.includes(c)));
    },

    /** Os mesmos ativos em grupos para o menu: primeiro os da pessoa, depois um por mercado. */
    gruposAtivos(proprios) {
      const nome = new Map();
      ATIVOS.forEach(([mercado, l]) => l.forEach(([c, n]) => nome.set(c, [n, mercado])));
      const meus = [...new Set((proprios || []).map((x) => String(x).trim().toUpperCase()).filter(Boolean))];
      const grupos = meus.length ? [['Os teus ativos', meus.map((c) => [c, ...(nome.get(c) || ['Usado no teu journal'])])]] : [];
      return grupos.concat(ATIVOS.map(([mercado, l]) => [mercado === 'Índice' ? 'Índices' : mercado === 'Futuro' ? 'Futuros'
        : mercado === 'Ação' ? 'Ações' : mercado === 'Matéria-prima' ? 'Matérias-primas' : mercado, l]));
    },

    /* --- Estados ----------------------------------------------------------- */
    novo(o) {
      const e = {
        aba: 'operacao', modo: 'basico', fechada: false, planeada: false,
        data: u.hoje(), hora: agora(), janela: '', janelaManual: false, conta: '',
        ativo: '', direcao: 'Compra', contratos: '1', modelo: '', condicao: '',
        entrada: '', stop: '', alvo: '', risco: '',
        checks: KA.acesso.checklist(st.db).map(() => true), confianca: '', emocao: '', motivo: '',
        saida: '', usd: '', res: 'ganho', r: '', plano: 'seguido', tempo: '', emocaoSaida: '', licao: '',
        fases: KA.fasesVazias(),
        dData: u.hoje(), dComo: '', dMotivos: [], dEmocao: '', dNota: '', dImagens: []
      };
      Object.assign(e, o);
      e.janela = e.janela || this.janelaDaHora(e.data, e.hora);
      return e;
    },

    /**
     * O estado de uma operação que já existe. A que está por fechar abre no
     * fecho, que é a única coisa que lhe falta.
     */
    deOperacao(t, o) {
      const r = t.r || 0, plano = !!(t.aberta && t.planeada);
      return this.novo(Object.assign({
        fechada: !plano, planeada: plano, data: t.data || u.hoje(), hora: t.hora || '', janela: t.janela || '', janelaManual: true, conta: t.contaId || '',
        ativo: t.ativo || '', direcao: t.direcao || 'Compra', contratos: t.contratos == null ? '1' : String(t.contratos),
        modelo: t.modelo || '', condicao: t.condicao || '',
        entrada: dec(t.precoEntrada), stop: dec(t.precoStop), alvo: dec(t.precoAlvo), risco: dec(t.riscoPct),
        checks: (t.checklist || []).map(Boolean), confianca: t.confianca == null ? '' : String(t.confianca),
        emocao: t.emocao || '', motivo: t.motivo || '',
        saida: dec(t.precoSaida), usd: dec(t.usd),
        res: r < 0 ? 'perda' : r > 0 || t.aberta ? 'ganho' : 'nulo', r: t.aberta ? '' : dec(Number(Math.abs(r).toFixed(2))),
        plano: t.plano || (t.aberta ? 'seguido' : ''), tempo: t.tempo == null ? '' : String(t.tempo),
        emocaoSaida: t.emocaoSaida || '', licao: t.licao || '',
        fases: Object.assign(KA.fasesVazias(), copia(t.fases || {}))
      }, o));
    },

    deDia(d, o) {
      const s = d.semOperar || {};
      return this.novo(Object.assign({ aba: 'dia', dData: d.id, dComo: s.como || '', dMotivos: (s.motivos || []).slice(),
        dEmocao: s.emocao || '', dNota: s.nota || '', dImagens: (s.imagens || []).slice() }, o));
    },

    /* --- Contas ------------------------------------------------------------ */
    /**
     * A janela do mercado a que pertence uma hora deste aparelho. Os limites
     * contam-se em Nova Iorque, que é por onde as bolsas de futuros acertam o
     * dia, e assim a mudança de hora de lá não baralha quem opera de Luanda.
     */
    janelaDaHora(data, hora) {
      const d = new Date(`${data}T${hora || ''}`);
      if (!hora || isNaN(d)) return '';
      const h = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: '2-digit', hourCycle: 'h23' }).format(d));
      return KA.JANELAS[h >= 18 || h < 2 ? 0 : h < 8 ? 1 : h < 12 ? 2 : 3];
    },

    /** Risco, R planeado e R do fecho. `erro` diz o que não bate certo. */
    calcular(e) {
      const en = num(e.entrada), s = num(e.stop), a = num(e.alvo), x = e.fechada ? num(e.saida) : null;
      const sinal = e.direcao === 'Compra' ? 1 : -1, nome = sinal > 0 ? 'compra' : 'venda';
      if (en == null || s == null) return { risco: null };
      const risco = (en - s) * sinal;
      if (risco <= 0) return { risco: null, erro: `O stop está do lado errado da entrada para uma ${nome}. Confirma os preços.` };
      const c = { risco, planeado: null, movimento: null, r: null };
      if (a != null) {
        const ganho = (a - en) * sinal;
        if (ganho <= 0) c.erro = `O alvo está do lado errado da entrada para uma ${nome}. Confirma os preços.`;
        else c.planeado = ganho / risco;
      }
      if (x != null) { c.movimento = (x - en) * sinal; c.r = c.movimento / risco; }
      return c;
    },

    /** O campo do R leva só o tamanho, porque num telemóvel falta a tecla de menos. */
    rAssinado(e) {
      if (e.res === 'nulo') return 0;
      const n = num(e.r);
      return n == null ? null : (e.res === 'perda' ? -1 : 1) * Math.abs(n);
    },

    /* --- Guardar ----------------------------------------------------------- */
    /** O primeiro problema que impede de guardar, ou null. */
    validar(e) {
      if (e.aba === 'dia') {
        if (!e.dData) return { campo: 'dData', texto: 'Escolhe o dia.' };
        const n = st.db.trades.filter((t) => t.data === e.dData).length;
        if (n) return { campo: 'dData', texto: `Nesse dia tens ${u.plural(n, 'operação registada', 'operações registadas')}. Escolhe outro dia.` };
        return e.dComo ? null : { campo: 'dComo', texto: 'Diz como foi o dia.' };
      }
      if (!e.ativo.trim()) return { campo: 'ativo', texto: 'Indica o ativo.' };
      if (!e.fechada && !e.planeada && num(e.entrada) == null) return { campo: 'entrada', texto: 'Indica o preço de entrada. Sem ele a operação aberta não diz nada.' };
      if (e.fechada && this.rAssinado(e) == null) {
        return num(e.saida) != null && num(e.stop) == null
          ? { campo: 'r', texto: 'Sem stop não há como calcular o R. Preenche o stop ou escreve o tamanho em R.' }
          : { campo: 'r', texto: 'Falta o resultado. Escreve o preço de saída ou o tamanho em R, por exemplo 1,5.' };
      }
      return null;
    },

    /**
     * A operação pronta a guardar. A que está a ser planeada guarda-se como
     * aberta e marcada `planeada`: fica fora das contas como as abertas e,
     * quando a pessoa entra, passa a "Já entrei" ou "Já fechou". `base` é a que se corrige: mantém o que a
     * janela não mostra, como a origem (importada, ligação MT5) e a posição
     * da conta a que está ligada.
     */
    operacao(e, base) {
      const p = PRECOS.reduce((o, c) => { o[c] = num(e[c]); return o; }, {}), f = e.fechada;
      return Object.assign({}, base || {}, {
        id: base ? base.id : null, contaId: e.conta, data: e.data || u.hoje(), hora: e.hora,
        ativo: e.ativo.trim().toUpperCase(), direcao: e.direcao, modelo: e.modelo, janela: e.janela, condicao: e.condicao,
        contratos: num(e.contratos) || 1, precoEntrada: p.entrada, precoStop: p.stop, precoAlvo: p.alvo, riscoPct: p.risco,
        checklist: e.checks.slice(), confianca: e.confianca === '' ? null : +e.confianca, emocao: e.emocao, motivo: e.motivo.trim(),
        aberta: !f, planeada: !f && !!e.planeada, precoSaida: f ? p.saida : null, usd: f ? p.usd : null, r: f ? this.rAssinado(e) : null,
        tempo: f && e.tempo !== '' ? num(e.tempo) : null, plano: f ? e.plano : '', emocaoSaida: f ? e.emocaoSaida : '', licao: f ? e.licao.trim() : '',
        /* Registada de uma assentada, nasceu com o resultado à vista. Não se
           proíbe (há quem registe a semana ao sábado) mas fica marcado,
           porque nessas o estado à entrada vale menos. */
        emDiferido: base ? base.emDiferido : f,
        fases: e.fases
      });
    },

    semOperar: (e) => ({ como: e.dComo, motivos: e.dMotivos.slice(), emocao: e.dEmocao, nota: e.dNota.trim(), imagens: e.dImagens.slice() }),

    /* --- Rascunhos --------------------------------------------------------- */
    rascunhos: {
      _chave: () => 'rascunhos:' + (st.alunoAtivo() || {}).id,

      /** Do mais recente para o mais antigo. O de uma operação que já não existe não conta. */
      lista() {
        return (KA.Store.get(this._chave()) || [])
          .filter((x) => x.id === 'novo' || x.id.startsWith('dia:') || st.db.trades.some((t) => t.id === x.id))
          .sort((a, b) => b.alterado.localeCompare(a.alterado));
      },

      ler(id) { return this.lista().find((x) => x.id === id) || null; },

      guardar(id, estado) {
        const e = copia(estado), curtas = (l) => (l || []).filter((v) => !/^data:/.test(v));
        /* Uma imagem por extenso encheria o armazenamento dos registos. */
        Object.keys(e.fases).forEach((f) => { e.fases[f] = curtas(e.fases[f]); });
        e.dImagens = curtas(e.dImagens);
        const r = { id, alterado: new Date().toISOString(), estado: e };
        KA.Store.set(this._chave(), this.lista().filter((x) => x.id !== id).concat(r));
        return r;
      },

      apagar(id) {
        const l = this.lista().filter((x) => x.id !== id);
        if (l.length) KA.Store.set(this._chave(), l); else KA.Store.remove(this._chave());
      },

      titulo(x) {
        const e = x.estado;
        return e.aba === 'dia' ? `Dia sem operar · ${u.dataCurta(e.dData)}`
          : `${e.ativo.trim().toUpperCase() || 'Operação sem ativo'} · ${e.direcao} · ${u.dataCurta(e.data)}`;
      }
    }
  };

  KA.registo = registo;
})(window.KA = window.KA || {});
