/* ==========================================================================
   CALENDÁRIO DE DESEMPENHO — o resultado das contas ligadas, dia a dia.

   A fonte são as posições fechadas que o robô (MT5, cTrader, NinjaTrader)
   manda e a base guarda em conta_operacoes (KA.conta.ops()). Nunca o saldo:
   uma variação de saldo pode ser um depósito, um saque ou um acerto da
   corretora, e uma posição fechada é sempre resultado de trading.

   Regras do cálculo:
   - O lucro de cada posição já vem líquido (lucro + comissões + taxas + swap,
     na moeda da conta). Comissões e swap aparecem à parte quando vêm.
   - Um dia é o dia em que a posição fechou: é aí que o resultado se realiza.
     O dia acaba à meia-noite deste aparelho ou, na opção "ny", às 17:00 de
     Nova Iorque (o fecho da sessão dos futuros e do forex).
   - Cada posição conta uma vez: a mesma conta e o mesmo ticket são a mesma
     posição, mesmo que chegue repetida.
   - Contas em moedas diferentes nunca se somam.

   Tudo aqui são funções puras sobre listas, para se poderem testar.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u;
  const CHAVE_FUSO = 'calendario:fuso';
  const FUSOS = { local: 'à meia-noite deste aparelho', ny: 'às 17:00 de Nova Iorque' };
  const TIPO_DA_CONTA = { real: 'Real', demo: 'Demo', concurso: 'Concurso' };

  let formatoNY = null;
  /** A data (AAAA-MM-DD) de um instante em Nova Iorque, com a hora de verão certa. */
  function dataEmNY(ms) {
    if (!formatoNY) formatoNY = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' });
    const p = {};
    formatoNY.formatToParts(new Date(ms)).forEach((x) => { p[x.type] = x.value; });
    return `${p.year}-${p.month}-${p.day}`;
  }

  const soma = (l, f) => l.reduce((s, x) => s + f(x), 0);
  /* Centavos: somar muitos valores com vírgula deixava restos como 0,30000000000000004. */
  const redondo = (n) => Math.round(n * 100) / 100;

  const calendario = {
    FUSOS,

    fuso() { const f = KA.Store && KA.Store.get(CHAVE_FUSO); return FUSOS[f] ? f : 'local'; },
    definirFuso(f) { if (KA.Store) KA.Store.set(CHAVE_FUSO, FUSOS[f] ? f : 'local'); },

    /** O dia de trading de um fecho (ISO em UTC). */
    diaDe(fecho, fuso) {
      const ms = new Date(fecho).getTime();
      if (!isFinite(ms)) return '';
      return fuso === 'ny' ? dataEmNY(ms + 7 * 3600e3) : u.iso(new Date(ms));
    },

    /** Uma posição por conta e ticket; a que chegou por último ganha. */
    unicas(ops) {
      const m = new Map();
      (ops || []).forEach((o) => {
        if (!o || o.ticket == null || !o.fecho || !isFinite(+o.lucro)) return;
        const chave = `${String(o.conta || '').replace(/\s/g, '')}|${o.ticket}`;
        m.delete(chave);
        m.set(chave, o);
      });
      return [...m.values()];
    },

    /**
     * O que se sabe de cada conta que mandou posições: nome, mesa, tipo,
     * moeda, saldo inicial e como se conta o tamanho. Vem das Contas do
     * terminal; uma conta que ainda não existe lá fica com o número.
     */
    contas(ops, db, moedaPadrao) {
      const ct = KA.contasTrading, info = {};
      (ops || []).forEach((o) => {
        const num = String(o.conta || '').replace(/\s/g, '');
        if (info[num]) return;
        const c = ct ? ct.porNumero(num, db) : null;
        const mercado = c && ct ? ct.mercado(c) : '';
        info[num] = {
          num,
          id: c ? c.id : '',
          nome: c ? c.nome : `Conta ${num || 'sem número'}`,
          mesa: c && c.corretora ? c.corretora : '',
          tipo: (c && c.tipo) || TIPO_DA_CONTA[o.tipoConta] || '',
          moeda: ((c && c.moeda) || moedaPadrao || 'USD').toUpperCase(),
          saldo: c && Number(c.saldoInicial) > 0 ? Number(c.saldoInicial) : null,
          unidade: mercado === 'Futuros' ? 'contratos' : mercado === 'CFD' ? 'lotes' : 'volume'
        };
      });
      return info;
    },

    /** As escolhas possíveis de cada filtro, a partir das contas que existem. */
    opcoes(info) {
      const l = Object.values(info);
      const unicos = (f) => [...new Set(l.map(f).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt'));
      return {
        contas: l.slice().sort((a, b) => a.nome.localeCompare(b.nome, 'pt')).map((c) => [c.num, c.nome]),
        mesas: unicos((c) => c.mesa),
        tipos: unicos((c) => c.tipo),
        moedas: unicos((c) => c.moeda)
      };
    },

    /** As posições que passam o filtro { conta, mesa, tipo }. */
    filtrar(ops, info, f) {
      f = f || {};
      return ops.filter((o) => {
        const c = info[String(o.conta || '').replace(/\s/g, '')];
        if (!c) return false;
        if (f.conta && c.num !== f.conta) return false;
        if (f.mesa && c.mesa !== f.mesa) return false;
        if (f.tipo && c.tipo !== f.tipo) return false;
        if (f.moeda && c.moeda !== f.moeda) return false;
        return true;
      });
    },

    /** A moeda com mais posições: é a que se mostra primeiro quando há várias. */
    moedaPrincipal(ops, info) {
      const n = {};
      ops.forEach((o) => { const c = info[String(o.conta || '').replace(/\s/g, '')]; if (c) n[c.moeda] = (n[c.moeda] || 0) + 1; });
      return Object.keys(n).sort((a, b) => n[b] - n[a])[0] || '';
    },

    /**
     * Os dias, já somados. Devolve { 'AAAA-MM-DD': dia } com:
     *   net, n, ganhos, perdas (número de operações), somaGanhos, somaPerdas,
     *   comissao, swap, custos (se a corretora os mandou), volume { unidade: total },
     *   contas [{ num, nome, net, n, ganhos, pct }], recuo (o maior recuo do
     *   resultado realizado ao longo do dia), pct (sobre o saldo inicial das
     *   contas que operaram, só quando todas o têm) e ops (por ordem de fecho).
     */
    dias(ops, info, fuso) {
      const porDia = {};
      ops.forEach((o) => {
        const d = this.diaDe(o.fecho, fuso);
        if (!d) return;
        (porDia[d] = porDia[d] || []).push(o);
      });
      const r = {};
      Object.keys(porDia).forEach((data) => {
        const l = porDia[data].slice().sort((a, b) => new Date(a.fecho) - new Date(b.fecho));
        const dia = { data, net: 0, n: l.length, ganhos: 0, perdas: 0, somaGanhos: 0, somaPerdas: 0,
          comissao: 0, swap: 0, custos: false, volume: {}, contas: [], recuo: 0, pct: null, ops: l };
        const contas = {};
        let acum = 0, pico = 0;
        l.forEach((o) => {
          const v = +o.lucro, num = String(o.conta || '').replace(/\s/g, ''), c = info[num] || { num, nome: `Conta ${num}`, unidade: 'volume', saldo: null };
          acum += v; pico = Math.max(pico, acum); dia.recuo = Math.max(dia.recuo, pico - acum);
          if (v > 0) { dia.ganhos++; dia.somaGanhos += v; } else if (v < 0) { dia.perdas++; dia.somaPerdas += v; }
          if (o.comissao != null && isFinite(+o.comissao)) { dia.comissao += +o.comissao; dia.custos = true; }
          if (o.swap != null && isFinite(+o.swap)) { dia.swap += +o.swap; dia.custos = true; }
          if (isFinite(+o.volume)) dia.volume[c.unidade] = (dia.volume[c.unidade] || 0) + Number(o.volume);
          const x = contas[num] = contas[num] || { num, nome: c.nome, mesa: c.mesa || '', saldo: c.saldo, net: 0, n: 0, ganhos: 0 };
          x.net += v; x.n++; if (v > 0) x.ganhos++;
        });
        dia.net = redondo(acum);
        dia.somaGanhos = redondo(dia.somaGanhos); dia.somaPerdas = redondo(dia.somaPerdas);
        dia.comissao = redondo(dia.comissao); dia.swap = redondo(dia.swap); dia.recuo = redondo(dia.recuo);
        Object.keys(dia.volume).forEach((k) => { dia.volume[k] = Math.round(dia.volume[k] * 1000) / 1000; });
        dia.contas = Object.values(contas).map((x) => Object.assign(x, { net: redondo(x.net), pct: x.saldo ? x.net / x.saldo * 100 : null }))
          .sort((a, b) => b.net - a.net);
        if (dia.contas.every((x) => x.saldo)) dia.pct = dia.net / soma(dia.contas, (x) => x.saldo) * 100;
        r[data] = dia;
      });
      return r;
    },

    /** Os dias de um intervalo [de, ate] (datas ISO, inclusive). */
    entre(dias, de, ate) {
      return Object.keys(dias).filter((d) => d >= de && d <= ate).sort().map((d) => dias[d]);
    },

    /** O resumo de uma lista de dias: o mês, a semana ou o ano. */
    resumo(lista) {
      const operados = lista.filter((d) => d.n);
      const n = soma(operados, (d) => d.n), ganhos = soma(operados, (d) => d.ganhos);
      const ordem = operados.slice().sort((a, b) => b.net - a.net);
      const liquido = redondo(soma(operados, (d) => d.net));
      return {
        liquido,
        somaGanhos: redondo(soma(operados, (d) => d.somaGanhos)),
        somaPerdas: redondo(soma(operados, (d) => d.somaPerdas)),
        n, ganhos, perdas: soma(operados, (d) => d.perdas),
        acerto: n ? ganhos / n * 100 : null,
        dias: operados.length,
        diasPositivos: operados.filter((d) => d.net > 0).length,
        diasNegativos: operados.filter((d) => d.net < 0).length,
        melhor: ordem[0] || null,
        pior: ordem.length ? ordem[ordem.length - 1] : null,
        media: operados.length ? redondo(liquido / operados.length) : null
      };
    },

    /** A grelha de um mês: semanas de segunda a domingo, com null fora do mês. */
    grelha(ano, mes) {
      const primeiro = new Date(ano, mes, 1), dias = new Date(ano, mes + 1, 0).getDate();
      const antes = (primeiro.getDay() + 6) % 7;   // segunda = 0
      const celulas = Array(antes).fill(null);
      for (let d = 1; d <= dias; d++) celulas.push(`${ano}-${String(mes + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
      while (celulas.length % 7) celulas.push(null);
      const semanas = [];
      for (let i = 0; i < celulas.length; i += 7) semanas.push(celulas.slice(i, i + 7));
      return semanas;
    },

    /** O primeiro e o último dia de um mês (mes de 0 a 11). */
    limites(ano, mes) {
      const fim = new Date(ano, mes + 1, 0).getDate(), m = String(mes + 1).padStart(2, '0');
      return [`${ano}-${m}-01`, `${ano}-${m}-${String(fim).padStart(2, '0')}`];
    },

    /** A segunda-feira da semana de uma data ISO. */
    segunda(iso) {
      const d = new Date(iso + 'T12:00:00');
      d.setDate(d.getDate() - (d.getDay() + 6) % 7);
      return u.iso(d);
    },

    /** O resultado de cada mês de um ano: [{ mes, liquido, dias }]. */
    meses(dias, ano) {
      return Array.from({ length: 12 }, (_, mes) => {
        const [de, ate] = this.limites(ano, mes), r = this.resumo(this.entre(dias, de, ate));
        return { mes, liquido: r.liquido, dias: r.dias, n: r.n };
      });
    }
  };

  KA.calendario = calendario;
})(window.KA = window.KA || {});
