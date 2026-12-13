/* ==========================================================================
   NOTA KUNANGA: uma nota de 0 a 100 feita de cinco eixos, e o mais fraco.

   A nota do trader (core/insights.js) mede o processo. Esta junta o processo
   aos resultados, para o painel dizer numa linha onde está o trader e o que
   puxa a nota para baixo:

     Acerto        taxa de acerto; 65% ou mais dá 100
     Fator         fator de lucro; 2,5 ou mais dá 100, 1 dá 40
     R médio       resultado médio por operação; +0,75R ou mais dá 100, 0R dá 40
     Consistência  dias no positivo entre os dias em que operou; 65% dá 100
     Disciplina    checklist cumprida e plano seguido, em partes iguais

   Um eixo sem dados (a disciplina, quando as operações entram pela conta sem
   checklist nem plano) fica de fora, e os outros dividem o peso dele.
   ========================================================================== */
(function (KA) {
  'use strict';

  const MINIMO = 10;
  const lim = (v) => Math.max(0, Math.min(100, v));

  /** Os cinco eixos de um conjunto de operações fechadas. */
  function partes(lista) {
    const t = lista.filter((x) => typeof x.r === 'number' && !x.aberta);
    const g = t.filter((x) => x.r > 0), p = t.filter((x) => x.r < 0);
    const ganho = g.reduce((s, x) => s + x.r, 0), perda = -p.reduce((s, x) => s + x.r, 0);
    const acerto = t.length ? g.length / t.length * 100 : 0;
    const fator = perda ? ganho / perda : (ganho ? Infinity : 0);
    const media = t.length ? (ganho - perda) / t.length : 0;

    const porDia = new Map();
    t.forEach((x) => porDia.set(x.data, (porDia.get(x.data) || 0) + x.r));
    const dias = [...porDia.values()], verdes = dias.filter((v) => v > 0).length;
    const pctVerdes = dias.length ? verdes / dias.length * 100 : 0;

    const comCheck = t.filter((x) => (x.checklist || []).length);
    const comPlano = t.filter((x) => x.plano);
    const check = comCheck.length
      ? comCheck.reduce((s, x) => s + x.checklist.filter(Boolean).length / x.checklist.length, 0) / comCheck.length * 100 : null;
    const plano = comPlano.length ? comPlano.filter((x) => x.plano === 'seguido').length / comPlano.length * 100 : null;
    const disc = [check, plano].filter((v) => v != null);

    return {
      n: t.length,
      lista: [
        { id: 'acerto', nome: 'Acerto', valor: lim(acerto / 65 * 100),
          leitura: `${Math.round(acerto)}% das operações com ganho` },
        { id: 'fator', nome: 'Fator de lucro', valor: lim(fator === Infinity ? 100 : fator * 40),
          leitura: fator === Infinity ? 'sem perdas ainda' : `fator de lucro de ${fator.toFixed(2).replace('.', ',')}` },
        { id: 'media', nome: 'R médio', valor: lim(40 + media * 80),
          leitura: `${media >= 0 ? '+' : ''}${media.toFixed(2).replace('.', ',')}R por operação` },
        { id: 'consistencia', nome: 'Consistência', valor: lim(pctVerdes / 65 * 100),
          leitura: `${verdes} de ${dias.length} dias no positivo` },
        { id: 'disciplina', nome: 'Disciplina', valor: disc.length ? disc.reduce((s, v) => s + v, 0) / disc.length : null,
          leitura: disc.length ? (check != null ? `checklist cumprida em ${Math.round(check)}%` : '')
            + (check != null && plano != null ? ', ' : '') + (plano != null ? `plano seguido em ${Math.round(plano)}%` : '')
            : 'sem checklist nem plano registados' }
      ]
    };
  }

  /**
   * A nota e o eixo mais fraco. Com menos de MINIMO operações devolve
   * `falta` (quantas faltam) e nenhuma nota, para não dar um número ao acaso.
   */
  function calcular(lista) {
    const { n, lista: eixos } = partes(lista || []);
    eixos.forEach((e) => { if (e.valor != null) e.valor = Math.round(e.valor); });
    if (n < MINIMO) return { valor: null, letra: null, partes: eixos, fraco: null, n, falta: MINIMO - n };
    const medidos = eixos.filter((e) => e.valor != null);
    const valor = Math.round(medidos.reduce((s, e) => s + e.valor, 0) / medidos.length);
    const fraco = medidos.reduce((a, b) => (b.valor < a.valor ? b : a));
    const letra = valor >= 85 ? 'A' : valor >= 70 ? 'B' : valor >= 55 ? 'C' : 'D';
    return { valor, letra, partes: eixos, fraco, n, falta: 0 };
  }

  KA.score = { calcular, MINIMO };
})(window.KA = window.KA || {});
