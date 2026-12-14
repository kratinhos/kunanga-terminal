/* ==========================================================================
   HÁBITOS: o setup que mais rende, o hábito que mais custa e a pausa
   quando há operações a mais num dia.

   O melhor setup é o modelo com mais R somado, entre os que têm pelo menos
   5 operações fechadas. O hábito que mais custa sai do que o trader marcou
   em cada operação: o critério da checklist que falhou, o plano seguido só
   em parte ou abandonado, e a emoção negativa à entrada. Ganha o grupo com
   o pior R somado, com pelo menos 3 operações e no negativo.

   A pausa: com um máximo de operações por dia (metas.maxDia), a operação
   seguinte ao máximo só se regista depois de uns minutos (metas.pausaMin).
   Cada operação a mais pede a sua pausa. A pausa fica guardada no aparelho,
   para não acabar ao recarregar a página.
   ========================================================================== */
(function (KA) {
  'use strict';

  const MIN_SETUP = 5, MIN_HABITO = 3, PAUSA_MIN = 10;
  const PLANO = { parcial: 'Seguir o plano só em parte', abandonado: 'Abandonar o plano a meio' };

  const fechadas = (lista) => (lista || []).filter((t) => !t.aberta && typeof t.r === 'number');

  /** Soma um grupo de operações: quantas, R, dinheiro (só se todas o têm) e acerto. */
  function somar(lista) {
    const r = lista.reduce((s, t) => s + t.r, 0);
    const comUsd = lista.filter((t) => typeof t.usd === 'number');
    return {
      n: lista.length, r,
      usd: comUsd.length === lista.length ? comUsd.reduce((s, t) => s + t.usd, 0) : null,
      acerto: lista.length ? lista.filter((t) => t.r > 0).length / lista.length * 100 : 0
    };
  }

  /** O modelo com mais R somado. null quando nenhum tem amostra ou nenhum está no positivo. */
  function melhorSetup(lista) {
    const grupos = new Map();
    fechadas(lista).filter((t) => t.modelo).forEach((t) => {
      if (!grupos.has(t.modelo)) grupos.set(t.modelo, []);
      grupos.get(t.modelo).push(t);
    });
    let melhor = null;
    grupos.forEach((ops, nome) => {
      if (ops.length < MIN_SETUP) return;
      const s = Object.assign({ nome }, somar(ops));
      if (s.r > 0 && (!melhor || s.r > melhor.r)) melhor = s;
    });
    return melhor;
  }

  /**
   * O hábito que mais custa. `checks` são os textos da checklist deste
   * trader, pela ordem em que as operações os guardam.
   */
  function habitoCaro(lista, checks, emocoes) {
    const negativas = new Set((emocoes || []).filter(([, neg]) => neg).map(([n]) => n));
    const grupos = new Map();
    const juntar = (chave, tipo, nome, t) => {
      if (!grupos.has(chave)) grupos.set(chave, { tipo, nome, ops: [] });
      grupos.get(chave).ops.push(t);
    };
    fechadas(lista).forEach((t) => {
      (checks || []).forEach((texto, i) => {
        if ((t.checklist || []).length === checks.length && t.checklist[i] === false) juntar('c' + i, 'checklist', texto, t);
      });
      if (PLANO[t.plano]) juntar('p' + t.plano, 'plano', PLANO[t.plano], t);
      if (negativas.has(t.emocao)) juntar('e' + t.emocao, 'emocao', t.emocao, t);
    });
    let pior = null;
    grupos.forEach((g) => {
      if (g.ops.length < MIN_HABITO) return;
      const s = Object.assign({ tipo: g.tipo, nome: g.nome }, somar(g.ops));
      if (s.r < 0 && (!pior || s.r < pior.r)) pior = s;
    });
    return pior;
  }

  /* --- A pausa ------------------------------------------------------------ */
  const chave = (id) => 'pausa:' + (id || 'eu');

  /** Operações registadas num dia (as abertas contam: já foram entradas). */
  // Um plano em que ainda não se entrou não conta para o máximo do dia.
  const doDia = (lista, data) => (lista || []).filter((t) => t.data === data && !t.planeada).length;

  /**
   * O estado da pausa para registar mais uma operação hoje.
   * { livre: true } quando não há máximo ou ainda não se chegou a ele;
   * senão { livre, falta (ms), n, max, minutos }.
   * `comecar` grava uma pausa nova quando é preciso.
   */
  function pausa(db, opcoes) {
    const o = Object.assign({ agora: Date.now(), hoje: KA.u.hoje(), id: db && db.id, comecar: false }, opcoes);
    const m = (db && db.metas) || {}, max = m.maxDia;
    if (!max) return { livre: true };
    const n = doDia(db.trades, o.hoje);
    if (n < max) return { livre: true, n, max };
    const minutos = Math.max(1, m.pausaMin || PAUSA_MIN);
    let p = KA.Store.get(chave(o.id));
    /* Uma pausa de outro dia, ou já cumprida antes desta operação a mais, não serve. */
    const valida = p && p.data === o.hoje && p.n === n;
    if (!valida) {
      if (!o.comecar) return { livre: false, falta: minutos * 60000, n, max, minutos, nova: true };
      p = { data: o.hoje, n, ate: o.agora + minutos * 60000 };
      KA.Store.set(chave(o.id), p);
    }
    const falta = Math.max(0, p.ate - o.agora);
    return { livre: falta === 0, falta, n, max, minutos };
  }

  KA.habitos = { melhorSetup, habitoCaro, pausa, MIN_SETUP, MIN_HABITO, PAUSA_MIN };
})(window.KA = window.KA || {});
