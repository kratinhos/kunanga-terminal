/* ==========================================================================
   SEMANA: o que os dias de uma semana somam e o balanço que se escreve dela.
   Só contas, sem nada de ecrã (a página está em views/semanal.js).

   Uma semana é a data da sua segunda-feira. O balanço guarda-se no registo
   desse dia (core/dia.js), no campo `semana`:
     { nota, foco, repetir, parar, proximo }
   `proximo` é o foco da semana seguinte e `foco` diz se se cumpriu o desta.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, di = KA.diario;
  const PERGUNTAS = {
    foco: [['sim', 'Cumpri'], ['parte', 'Em parte'], ['nao', 'Não cumpri']],
    nota: [['bem', 'Bem'], ['normal', 'Mais ou menos'], ['mal', 'Mal']]
  };

  const semana = {
    PERGUNTAS,
    nome: (c, v) => ((PERGUNTAS[c] || []).find(([id]) => id === v) || ['', ''])[1],
    de: (data) => di.segunda(data || u.hoje()),
    mover: (seg, n) => di.somar(seg, n * 7),

    /** "7 a 13 de dezembro", ou "28 de dezembro a 3 de janeiro" quando passa de mês. */
    porExtenso(seg) {
      const fim = di.somar(seg, 6), semAno = (d) => u.dataLonga(d).replace(/ de \d{4}$/, '');
      return seg.slice(0, 7) === fim.slice(0, 7) ? `${Number(seg.slice(8))} a ${semAno(fim)}` : `${semAno(seg)} a ${semAno(fim)}`;
    },

    balanco: (seg) => KA.dia.de(seg).semana || null,

    /** O foco de uma semana escreve-se no balanço da anterior. */
    foco(seg) { return (this.balanco(this.mover(seg, -1)) || {}).proximo || ''; },

    /** Tudo o que a página mostra de uma semana. */
    juntar(seg, dias, hoje) {
      const h = hoje || u.hoje(), lista = di.semana(dias, seg), ops = lista.filter((x) => x.fechadas);
      const n = u.soma(ops, (x) => x.fechadas), ganhos = u.soma(ops, (x) => x.ganhos), r = u.soma(ops, (x) => x.r);
      /* Só conta o que já podia estar feito: os dias por vir não são falhas. */
      const passados = lista.filter((x) => x.data <= h), quebras = {};
      lista.forEach((x) => ((x.revisao || {}).quebras || []).forEach((q) => { quebras[q] = (quebras[q] || 0) + 1; }));
      return {
        seg, lista, n, r, ganhos, acerto: n ? ganhos / n * 100 : 0, media: n ? r / n : 0,
        abertas: u.soma(lista, (x) => x.abertas || 0),
        uteis: passados.length, planeados: passados.filter((x) => x.plano).length, revistos: passados.filter((x) => x.revisao).length,
        quebras: Object.entries(quebras).map(([nome, vezes]) => ({ nome, vezes })).sort((a, b) => b.vezes - a.vezes),
        licoes: lista.filter((x) => x.revisao && x.revisao.licao).map((x) => ({ data: x.data, texto: x.revisao.licao })),
        balanco: this.balanco(seg), foco: this.foco(seg), atual: seg === this.de(h)
      };
    },

    /** Há nesta semana alguma coisa de que fazer balanço? */
    comAlgo: (x) => x.n > 0 || x.abertas > 0 || x.planeados > 0 || x.revistos > 0 || x.lista.some((d) => d.parado),

    /** As semanas com registo antes desta, da mais recente para trás. */
    anteriores(seg, dias) {
      const s = new Set([...dias.keys()].map((d) => di.segunda(d)));
      KA.dia.lista().forEach((d) => { if (d.semana) s.add(d.id); });
      return [...s].filter((x) => x < seg).sort().reverse();
    },

    novo(seg) {
      const b = this.balanco(seg) || {};
      return { nota: b.nota || '', foco: b.foco || '', repetir: b.repetir || '', parar: b.parar || '', proximo: b.proximo || '' };
    },

    validar(e, seg) {
      if (this.foco(seg) && !e.foco) return { campo: 'foco', texto: 'Falta dizer se cumpriste o foco.' };
      return e.nota ? null : { campo: 'nota', texto: 'Falta dizer como trabalhaste.' };
    },

    guardar(e, seg) {
      return KA.dia.guardar({ semana: { nota: e.nota, foco: e.foco, repetir: e.repetir.trim(), parar: e.parar.trim(), proximo: e.proximo.trim() } }, seg);
    }
  };

  KA.semana = semana;
})(window.KA = window.KA || {});