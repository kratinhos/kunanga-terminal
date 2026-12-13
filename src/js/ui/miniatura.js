/* ==========================================================================
   MINIATURA: o terminal em ponto pequeno, para escolher o tema.

   É desenhada com as variáveis do tema que tem no atributo `data-tema`, por
   isso a escura e a clara podem estar lado a lado na mesma página. As medidas
   são em `em`, e um `em` é uma fração da largura da janela (css/visita.css).

   Os números são de exemplo, os da conta de demonstração.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u;
  const CURVA = 'M0 52 9 47 18 49 27 40 36 43 45 33 54 36 63 25 72 28 81 17 90 19 100 8';
  const SEMANA = [[34, 1], [18, 0], [52, 1], [12, 0], [44, 1]];
  const MES = [2.1, -1, 0, 1.6, .4, 0, 1.9, -.7, 2.3, 0, 0, 1.2, -1, 2.6, .8, 0, 1.4, 0, -.9, 1.7, 2.2];
  const OPS = [['MES', '+1,56R', 1], ['MNQ', '−0,66R', 0], ['MES', '+2,01R', 1], ['MNQ', '+1,71R', 1]];

  /* Cada peça leva a sua hora de entrada, em milésimos de segundo. */
  const e = (ms) => `style="--d:${ms}ms"`;
  const linha = (l) => `<i class="mt-l" style="width:${l}%"></i>`;
  const barra = (p, tom) => `<span class="mt-bar ${tom || ''}"><i style="width:${p}%"></i></span>`;

  const moldura = (aba, meio) => `
    <div class="mt-topo mt-e" ${e(0)}><i class="mt-logo"></i><b>Kunanga</b>
      <span class="mt-nav"><i class="${aba === 'painel' ? 'on' : ''}">Painel</i><i class="${aba === 'diario' ? 'on' : ''}">Journal</i><i>Contas</i><i>Análise</i></span><i class="mt-ava"></i></div>
    <div class="mt-lado mt-e" ${e(140)}><div class="mt-cc"><small>Avaliação 25k</small><b>27 251 USD</b>${barra(100, 'win')}${barra(38)}${barra(16)}</div>
      <div class="mt-cc"><small>Conta real</small><b>4 180 USD</b>${barra(52)}</div></div>
    <div class="mt-meio">${meio}</div>
    <div class="mt-lado mt-e" ${e(220)}><b class="mt-t">O plano</b>${linha(92)}${linha(64)}
      <b class="mt-t">Checklist</b>${[78, 88, 60].map((l, i) => `<span class="mt-ck ${i < 2 ? 'on' : ''}"><i></i>${linha(l)}</span>`).join('')}
      <b class="mt-t">Últimas operações</b>${OPS.map(([a, r, g]) => `<span class="mt-op"><b>${a}</b><em class="${g ? 'win' : 'loss'}">${r}</em></span>`).join('')}</div>`;

  const radar = [[0, -22], [19, 0], [0, 20], [-17, 0]].map((p) => p.join()).join(' ');

  const VISTAS = {
    painel: () => moldura('painel', `
      <div class="mt-e mt-abre" ${e(320)}><small>Resultado acumulado</small>
        <b class="mt-num" data-conta data-de="38">+86,58R</b><small>92 com ganho · 117 com perda</small></div>
      <div class="mt-tres">
        <div class="mt-c mt-e" ${e(760)}><small>Ganho por perda</small><b data-conta>1,98</b></div>
        <div class="mt-c mt-e" ${e(880)}><small>Taxa de acerto</small><span class="mt-anel"><svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="16"/><circle class="cheio" cx="20" cy="20" r="16" pathLength="100"/></svg><b data-conta>44%</b></span></div>
        <div class="mt-c mt-e" ${e(1000)}><small>Ganho e perda médios</small>${barra(100, 'win')}${barra(48, 'loss')}</div></div>
      <div class="mt-fila">
        <div class="mt-e" ${e(1180)}><small>Evolução</small><svg class="mt-curva" viewBox="0 0 100 60" preserveAspectRatio="none"><path class="area" d="${CURVA} V60 H0Z"/><path class="traco" d="${CURVA}"/></svg></div>
        <div class="mt-e" ${e(1320)}><small>Esta semana</small><svg class="mt-cols" viewBox="0 0 100 60">${SEMANA.map(([a, g], i) =>
          `<rect class="${g ? 'win' : 'loss'}" style="--d:${1400 + i * 70}ms" x="${i * 20 + 3}" y="${60 - a}" width="13" height="${a}" rx="2"/>`).join('')}</svg></div>
        <div class="mt-e" ${e(1460)}><small>Nota do trader</small><svg class="mt-radar" viewBox="-30 -28 60 56"><path d="M0-25 25 0 0 25-25 0Z M0-13 13 0 0 13-13 0Z"/><polygon points="${radar}"/></svg></div></div>`),

    diario: () => moldura('diario', `
      <div class="mt-c mt-hoje mt-e" ${e(320)}><span><small>Hoje</small><b>13 dezembro</b></span><span class="mt-passos"><i class="on"></i><i class="on"></i><i></i></span><b class="win" data-conta>+1,40R</b></div>
      <div class="mt-tres">
        <div class="mt-c mt-e" ${e(560)}><small>Resultado do mês</small><b data-conta>+12,40R</b></div>
        <div class="mt-c mt-e" ${e(680)}><small>Dias com plano</small><b data-conta>18</b></div>
        <div class="mt-c mt-e" ${e(800)}><small>Revistos</small><b data-conta>15</b></div></div>
      <div class="mt-mes">${MES.map((v, i) => `<span class="mt-e ${v > 0 ? 'win' : v < 0 ? 'loss' : ''}" style="--d:${920 + i * 45}ms"><small>${i + 1}</small>${v
        ? `<b>${v > 0 ? '+' : '−'}${u.fmt(Math.abs(v), 1)}R</b>` : ''}</span>`).join('')}</div>`)
  };

  KA.miniatura = {
    html: (tema, vista) => `<div class="mt" data-tema="${tema}" aria-hidden="true">${VISTAS[vista]()}</div>`,

    /** Esvazia a janela e volta a montá-la, com os números a contar. */
    montar(janela, tema, vista) {
      janela.innerHTML = this.html(tema, vista);
      if (KA.movimento.calmo()) return;
      janela.firstElementChild.classList.add('a-montar');
      u.$$('[data-conta]', janela).forEach((el) => {
        const espera = parseFloat(getComputedStyle(el.closest('.mt-e')).getPropertyValue('--d')) || 0;
        setTimeout(() => { if (el.isConnected) KA.movimento.contar(el, el.dataset.de ? 2300 : 1200, +el.dataset.de || 0); }, espera);
      });
    },

    /** A janela que recua fica como estava: o número para onde ia. */
    parar(janela) {
      u.$$('[data-conta]', janela).forEach((el) => el.replaceWith(el.cloneNode(true)));
    }
  };
})(window.KA = window.KA || {});
