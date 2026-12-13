/* ==========================================================================
   DIÁRIO: o que os dias dizem quando se juntam o plano, as operações e a
   revisão. Só contas, sem nada de ecrã.

   Cada dia do diário (core/dia.js) pode ter uma revisão:
     { plano, cabeca, fim, quebras[], bem, mudar, licao }
   As operações continuam no journal. Aqui só se leem, pelo dia.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, st = KA.state;

  const PERGUNTAS = {
    plano: [['sim', 'Sim'], ['parte', 'Em parte'], ['nao', 'Não'], ['sem', 'Não tinha plano']],
    cabeca: [['calma', 'Calma'], ['normal', 'Normal'], ['agitada', 'Agitada']],
    fim: [['satisfeito', 'Satisfeito'], ['neutro', 'Neutro'], ['cansado', 'Cansado'], ['frustrado', 'Frustrado']]
  };
  const QUEBRAS = ['Entrei fora do plano', 'Afastei o stop', 'Arrisquei a mais', 'Operações a mais', 'Fora da minha janela', 'Quis recuperar uma perda'];
  /* Menos dias do que isto de cada lado e a diferença é acaso. */
  const MINIMO = 3;

  const meio = (iso) => new Date(iso + 'T12:00:00');
  const somar = (iso, n) => { const d = meio(iso); d.setDate(d.getDate() + n); return u.iso(d); };
  const fds = (iso) => [0, 6].includes(meio(iso).getDay());
  const segunda = (iso) => somar(iso, -((meio(iso).getDay() + 6) % 7));

  const ny = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: '2-digit', hourCycle: 'h23' });
  const emNY = (d) => {
    const p = ny.formatToParts(d).reduce((o, x) => { o[x.type] = x.value; return o; }, {});
    return { dia: p.weekday, hora: Number(p.hour) };
  };

  const diario = {
    PERGUNTAS, QUEBRAS, MINIMO, somar, fds, segunda,
    nome: (c, v) => ((PERGUNTAS[c] || []).find(([id]) => id === v) || ['', ''])[1],

    /** Um dia juntado: o que se planeou, o que se operou e o que se concluiu. */
    juntar(data, registo, trades) {
      const d = registo || KA.dia.de(data), t = trades || [], fechadas = t.filter((x) => !x.aberta);
      return {
        data, d, trades: t.slice().sort((a, b) => (a.hora || '').localeCompare(b.hora || '')),
        fechadas: fechadas.length, abertas: t.length - fechadas.length,
        r: u.soma(fechadas, (x) => x.r || 0), usd: u.soma(fechadas, (x) => Number(x.usd) || 0),
        ganhos: fechadas.filter((x) => (x.r || 0) > 0).length,
        plano: KA.dia.temPlano(d), revisao: d.revisao || null, parado: !t.length && d.semOperar ? d.semOperar : null
      };
    },

    /** Todos os dias com alguma coisa, por data. Passa uma vez pelas operações. */
    dias() {
      const t = u.agrupar(st.db.trades, (x) => x.data), m = new Map();
      KA.dia.lista().forEach((d) => { const x = this.juntar(d.id, d, t[d.id]); if (x.plano || x.revisao || x.parado || x.trades.length) m.set(d.id, x); });
      Object.keys(t).forEach((data) => { if (data && !m.has(data)) m.set(data, this.juntar(data, null, t[data])); });
      return m;
    },

    dia(data) { return this.juntar(data, null, st.db.trades.filter((t) => t.data === data)); },

    /** Escrever conta: um plano, uma revisão ou a razão de não ter operado. */
    escrito: (x) => !!x && (x.plano || !!x.revisao || !!x.parado),

    /** Em que ponto vai o dia: plano, operar ou revisão. */
    passos(x) {
      const operou = x.fechadas > 0 || !!x.parado;
      const agora = x.revisao ? '' : operou && !x.abertas ? 'revisao' : x.plano || x.trades.length ? 'operar' : 'plano';
      const estado = (id, feito, saltado) => ({ id, estado: feito ? 'feito' : agora === id ? 'agora' : saltado ? 'saltado' : 'depois' });
      return [
        estado('plano', x.plano, x.trades.length || x.revisao || x.parado),
        estado('operar', operou && (!x.abertas || !!x.revisao), !!x.revisao),
        estado('revisao', !!x.revisao)
      ];
    },

    /** O próximo dia útil a planear: hoje, ou o seguinte se o de hoje já foi revisto ou é fim de semana. */
    paraPlanear(hoje) {
      let d = hoje || u.hoje();
      if (!fds(d) && KA.dia.de(d).revisao) d = somar(d, 1);
      while (fds(d)) d = somar(d, 1);
      return d;
    },

    /* --- Sequência, semana e mês --------------------------------------------- */
    sequencia(dias) {
      const datas = [...dias.values()].filter(this.escrito).map((x) => x.data).filter((x) => x <= u.hoje()), tem = new Set(datas), ultimos = [];
      for (let d = u.hoje(); ultimos.length < 14; d = somar(d, -1)) if (!fds(d)) ultimos.unshift({ data: d, on: tem.has(d) });
      return { n: u.streak(datas, { fimDeSemanaLivre: true }), ultimos };
    },

    /** De segunda a sexta. O sábado e o domingo só aparecem se houver registo neles. */
    semana(dias, hoje) {
      const s = segunda(hoje || u.hoje());
      return [0, 1, 2, 3, 4, 5, 6].map((i) => somar(s, i)).filter((d, i) => i < 5 || dias.has(d))
        .map((data) => Object.assign({ data }, dias.get(data) || { trades: [], fechadas: 0, r: 0 }));
    },

    /** As casas do mês, a começar à segunda-feira. `null` são as casas antes do dia 1. */
    mes(ano, mes, dias) {
      const n = new Date(ano, mes + 1, 0).getDate(), antes = (new Date(ano, mes, 1).getDay() + 6) % 7, casas = Array(antes).fill(null);
      for (let i = 1; i <= n; i++) {
        const data = `${ano}-${String(mes + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
        casas.push({ data, n: i, x: dias.get(data) || null });
      }
      return casas;
    },

    /* --- O que os dias dizem -------------------------------------------------- */
    /**
     * Compara o R médio dos dias em que se operou, conforme o que o diário
     * diz deles. Só entram comparações com dias que cheguem dos dois lados.
     */
    dizem(dias) {
      const l = [...dias.values()].filter((x) => x.fechadas), primeiro = l.filter((x) => x.plano).reduce((a, x) => (!a || x.data < a ? x.data : a), '');
      const rev = l.filter((x) => x.revisao);
      /* Antes do primeiro plano a pessoa ainda não usava o diário: esses dias não são "sem plano". */
      const desde = primeiro ? l.filter((x) => x.data >= primeiro) : [];
      const par = (id, nome, a, b, de, sim, nao) => ({ id, nome, lados: [[a, de.filter(sim)], [b, de.filter(nao)]]
        .map(([rotulo, d]) => ({ rotulo, n: d.length, media: u.media(d, (x) => x.r) })) });
      const todas = [
        par('plano', 'Plano', 'Com plano escrito', 'Sem plano', desde, (x) => x.plano, (x) => !x.plano),
        par('seguido', 'Seguir o plano', 'Plano seguido', 'Em parte ou não', rev, (x) => x.revisao.plano === 'sim', (x) => /^(parte|nao)$/.test(x.revisao.plano)),
        par('cabeca', 'Cabeça', 'Cabeça calma', 'Cabeça agitada', rev, (x) => x.revisao.cabeca === 'calma', (x) => x.revisao.cabeca === 'agitada'),
        par('regras', 'Regras', 'Sem quebrar regras', 'Com regra quebrada', rev, (x) => !(x.revisao.quebras || []).length, (x) => (x.revisao.quebras || []).length > 0)
      ];
      const dif = (p) => Math.abs(p.lados[0].media - p.lados[1].media);
      return { revistos: rev.length, lista: todas.filter((p) => p.lados.every((x) => x.n >= MINIMO)).sort((a, b) => dif(b) - dif(a)) };
    },

    /** Uma lição de dias anteriores. Muda de dia para dia e dá a volta a todas. */
    licao(dias, hoje) {
      const h = hoje || u.hoje(), l = [...dias.values()].filter((x) => x.data < h && x.revisao && x.revisao.licao).sort((a, b) => a.data.localeCompare(b.data));
      return l.length ? l[Math.floor(Date.parse(h) / 864e5) % l.length] : null;
    },

    /* --- O mercado ------------------------------------------------------------ */
    /**
     * Os futuros param de sexta às 17h a domingo às 18h, e uma hora por dia,
     * às 17h. Tudo em Nova Iorque; `abre` vem na hora do aparelho. Os feriados
     * não estão aqui.
     */
    mercado(agora) {
      const d = agora || new Date(), { dia, hora } = emNY(d);
      const fechado = dia === 'Sat' || (dia === 'Fri' && hora >= 17) || (dia === 'Sun' && hora < 18);
      if (!fechado) return { aberto: hora !== 17, fimDeSemana: false, janela: hora === 17 ? '' : KA.JANELAS[hora >= 18 || hora < 2 ? 0 : hora < 8 ? 1 : hora < 12 ? 2 : 3] };
      const abre = new Date(d);
      abre.setMinutes(0, 0, 0);
      for (let i = 0; i < 80; i++) {
        abre.setTime(abre.getTime() + 36e5);
        const n = emNY(abre);
        if (n.dia === 'Sun' && n.hora === 18) break;
      }
      return { aberto: false, fimDeSemana: true, janela: '', abre };
    },

    /* --- A revisão ------------------------------------------------------------ */
    novaRevisao(x) {
      const r = x.revisao;
      if (!r) return { plano: x.plano ? '' : 'sem', cabeca: '', fim: '', quebrou: '', quebras: [], bem: '', mudar: '', licao: '' };
      return { plano: r.plano || '', cabeca: r.cabeca || '', fim: r.fim || '', quebrou: (r.quebras || []).length ? 'sim' : 'nao',
        quebras: (r.quebras || []).slice(), bem: r.bem || '', mudar: r.mudar || '', licao: r.licao || '' };
    },

    validar(e) {
      if (!e.plano) return { campo: 'plano', texto: 'Falta dizer se seguiste o plano.' };
      if (!e.cabeca) return { campo: 'cabeca', texto: 'Falta dizer como esteve a cabeça.' };
      if (!e.fim) return { campo: 'fim', texto: 'Falta dizer como acabas o dia.' };
      if (!e.quebrou) return { campo: 'quebrou', texto: 'Falta dizer se quebraste alguma regra.' };
      return e.quebrou === 'sim' && !e.quebras.length ? { campo: 'quebras', texto: 'Marca a regra que quebraste.' } : null;
    },

    guardar(e, data) {
      return KA.dia.guardar({ revisao: { plano: e.plano, cabeca: e.cabeca, fim: e.fim, quebras: e.quebrou === 'sim' ? e.quebras.slice() : [],
        bem: e.bem.trim(), mudar: e.mudar.trim(), licao: e.licao.trim() } }, data);
    },

    /* O que se começou a escrever e não se guardou fica neste aparelho, por aluno e por dia. */
    rascunhos: {
      _chave: () => 'revisoes:' + (st.alunoAtivo() || {}).id,
      ler(data) { return (KA.Store.get(this._chave()) || {})[data] || null; },
      guardar(data, e) { const m = KA.Store.get(this._chave()) || {}; m[data] = e; KA.Store.set(this._chave(), m); },
      apagar(data) { const m = KA.Store.get(this._chave()) || {}; delete m[data]; if (Object.keys(m).length) KA.Store.set(this._chave(), m); else KA.Store.remove(this._chave()); }
    }
  };

  KA.diario = diario;
})(window.KA = window.KA || {});
