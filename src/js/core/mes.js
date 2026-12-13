/* ==========================================================================
   MÊS: o que ficou de um mês que já acabou. Só contas, sem nada de ecrã
   (os ecrãs estão em ui/resumo-mes.js).

   As operações são as do resultado do painel (`st.resultado()`), para o mês
   nunca dizer um número diferente. Um mês escreve-se "2026-11".
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, st = KA.state;
  /* Menos operações do que isto e o mês não se resume; menos num grupo e não se compara. */
  const MINIMO = 3;
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const GRUPOS = ['modelo', 'janela', 'ativo'];

  const r = (t) => t.r || 0;
  const doMes = (lista, m) => lista.filter((t) => !t.aberta && t.r != null && String(t.data || '').slice(0, 7) === m)
    .sort((a, b) => (a.data + (a.hora || '')).localeCompare(b.data + (b.hora || '')));

  const mes = {
    MINIMO,
    de: (data) => String(data).slice(0, 7),
    nome: (m) => MESES[Number(m.slice(5)) - 1],
    porExtenso: (m) => `${MESES[Number(m.slice(5)) - 1]} de ${m.slice(0, 4)}`,
    anterior(m) {
      const [a, n] = m.split('-').map(Number);
      return n === 1 ? `${a - 1}-12` : `${a}-${String(n - 1).padStart(2, '0')}`;
    },

    /** Há resumo deste mês? Só de um mês que já acabou. */
    tem(m, hoje) { return m < this.de(hoje || u.hoje()) && doMes(st.resultado().lista, m).length >= MINIMO; },

    /** O mês que acabou de fechar, se houver o que contar. */
    pronto(hoje) { const m = this.anterior(this.de(hoje || u.hoje())); return this.tem(m, hoje) ? m : null; },

    /** Os números do mês, ou null sem operações. */
    calcular(m) {
      const tudo = st.resultado().lista, l = doMes(tudo, m), antes = doMes(tudo, this.anterior(m));
      if (!l.length) return null;
      const ganhos = l.filter((t) => r(t) > 0), perdas = l.filter((t) => r(t) < 0);
      const porDia = Object.entries(u.agrupar(l, (t) => t.data)).map(([data, t]) => ({ data, n: t.length, r: u.soma(t, r) }));
      let acc = 0;
      const curva = porDia.map((d) => ({ data: d.data, valor: (acc += d.r) }));
      const ordem = porDia.slice().sort((a, b) => b.r - a.r), melhor = ordem[0], pior = ordem[ordem.length - 1];
      return {
        mes: m, n: l.length, r: acc, resultados: l.map(r),
        ganhos: ganhos.length, perdas: perdas.length, acerto: ganhos.length / l.length * 100,
        ganho: u.media(ganhos, r), perda: u.media(perdas, r),
        antes: antes.length ? { n: antes.length, r: u.soma(antes, r) } : null,
        dias: porDia, verdes: porDia.filter((d) => d.r > 0).length, curva,
        melhor: melhor.r > 0 ? melhor : null, pior: pior.r < 0 ? pior : null,
        grupo: this.grupo(l), plano: this.plano(l), diario: this.diario(m)
      };
    },

    /** O que mais rendeu: pelo modelo, senão pela janela, senão pelo ativo. É preciso haver dois para comparar. */
    grupo(l) {
      for (const nome of GRUPOS) {
        const linhas = Object.entries(u.agrupar(l.filter((t) => t[nome]), (t) => t[nome])).filter(([, t]) => t.length >= MINIMO)
          .map(([rotulo, t]) => ({ rotulo, n: t.length, r: u.soma(t, r) })).sort((a, b) => b.r - a.r);
        if (linhas.length > 1) return { nome, linhas };
      }
      return null;
    },

    /** As operações dentro e fora do plano, só com o que foi respondido. */
    plano(l) {
      const c = l.filter((t) => t.plano);
      if (c.length < MINIMO) return null;
      const lado = (x) => ({ n: x.length, media: u.media(x, r) });
      return { total: c.length, dentro: lado(c.filter((t) => t.plano === 'seguido')), fora: lado(c.filter((t) => t.plano !== 'seguido')) };
    },

    /** O que se escreveu no diário nesse mês, e a última lição. Sem diário, a lição de uma operação. */
    diario(m) {
      const recente = (a, b) => b.data.localeCompare(a.data);
      const dias = [...KA.diario.dias().values()].filter((x) => x.data.slice(0, 7) === m).sort(recente);
      const dia = dias.find((x) => x.revisao && x.revisao.licao);
      const op = dia ? null : st.db.trades.filter((t) => t.licao && String(t.data).slice(0, 7) === m).sort(recente)[0];
      return { escritos: dias.filter(KA.diario.escrito).length,
        licao: dia ? { texto: dia.revisao.licao, data: dia.data } : op ? { texto: op.licao, data: op.data } : null };
    },

    /** Os ecrãs que este mês tem: o que não há para contar não aparece. */
    ecras: (x) => ['capa', 'resultado', 'acerto', x.dias.length > 1 && 'dias', x.grupo && 'grupo', x.plano && 'plano', x.diario.licao && 'licao', 'fim'].filter(Boolean)
  };

  KA.mes = mes;
})(window.KA = window.KA || {});
