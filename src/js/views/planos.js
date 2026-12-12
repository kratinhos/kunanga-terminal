/* ==========================================================================
   VISTA — PLANOS (trader)

   Onde o trader em período de teste, ou com o plano a acabar, escolhe como
   continuar. Escolher um plano cria a fatura com referência (RPC
   kd_escolher_plano); o pagamento segue o caminho de sempre: transferência,
   comprovativo, confirmação do mentor. Quando o mentor confirma, o teste
   acaba e a conta continua a mesma, com o utilizador, a senha e os dados.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, ui = KA.ui, st = KA.state, pg = KA.pagamentos;

  let dados = null, faturas = null, erro = '', aEscolher = '';

  async function carregar() {
    try { [dados, faturas] = await Promise.all([pg.dadosPagamento(), pg.minhas()]); erro = ''; }
    catch (e) { erro = e.message; }
    if (KA.app.atual === 'planos') KA.app.render(true);
  }

  /* O que o trader mantém com um plano. Cada linha é uma coisa que o terminal faz. */
  const INCLUI = [
    ['journal', 'Trading Journal', 'Todas as tuas operações, com o plano, a emoção, a checklist e as imagens de cada uma.'],
    ['ligar', 'Ligação ao MT5', 'As operações entram sozinhas no journal e o terminal compara-as com o que registaste.'],
    ['insight', 'Análise', 'Nota de processo, estatísticas da conta, resultado por mês e risco de ruína.'],
    ['backtest', 'Backtesting', 'Sessões de treino por estratégia, para validar um modelo antes de arriscar.'],
    ['turma', 'Acompanhamento do mentor', 'O teu mentor lê os teus registos e escreve-te feedback com base neles.']
  ];

  KA.views.planos = {
    titulo: 'Planos',
    sub: () => 'Continua com o Kunanga Terminal',

    render() {
      if (!KA.nuvem.ativa()) return ui.vazio({ titulo: 'Sem planos na demonstração', texto: 'Na conta da tua academia é aqui que escolhes o teu plano.' });
      if (!dados) { if (!erro) carregar(); return erro ? ui.vazio({ titulo: 'Não foi possível abrir', texto: erro }) : '<p class="small">A carregar…</p>'; }

      const s = st.root.sessao;
      const moeda = dados.moeda || 'AOA';
      const fmt = (v) => pg.valor({ valor: Math.round(v), moeda });
      if (pg.eGratuito(dados.gratuito_desde)) return ui.vazio({ titulo: 'O terminal é gratuito',
        texto: 'Não há planos nem período de teste. Tens tudo incluído.' });
      // Antes da data só se vende o mensal: ninguém paga três meses do que vai ser grátis.
      const emBreve = pg.gratuitoEmBreve(dados.gratuito_desde);
      const precos = pg.precos(emBreve ? { mensal: (dados.planos || {}).mensal } : dados.planos);
      const definidos = precos.filter((p) => p.valor);
      const aberta = (faturas || []).find((f) => f.plano && ['pendente', 'rejeitada', 'em_analise'].includes(f.estado));
      const melhor = definidos.length ? definidos.reduce((a, b) => (b.porMes < a.porMes ? b : a)) : null;
      const promo = dados.promo && definidos.some((p) => p.id === dados.promo) ? dados.promo : null;
      const destacado = promo || (melhor && melhor.id);

      /* --- O estado, no topo ---------------------------------------------- */
      let topo;
      const dias = pg.diasDeTeste(s.teste);
      if (s.teste && !s.bloqueado) {
        const total = Number(dados.teste_dias) || 14;
        const usados = u.clamp(total - dias, 0, total);
        topo = `<div class="planos-estado">
          <span class="eyebrow">Período de teste</span>
          <h3>${dias <= 0 ? 'O teu teste termina hoje' : dias === 1 ? 'Falta 1 dia de teste' : `Faltam ${dias} dias de teste`}</h3>
          <p>Até ${u.dataLonga(s.teste)} tens o terminal completo. Escolhe um plano antes disso e continuas no mesmo
            sítio onde estás, com o mesmo utilizador, a mesma senha e tudo o que já registaste.</p>
          <span class="bar"><i style="width:${(usados / total * 100).toFixed(1)}%"></i></span>
          <span class="small">${usados} de ${total} dias usados</span></div>`;
      } else if (s.teste && s.bloqueado) {
        topo = `<div class="planos-estado fim">
          <span class="eyebrow">Período de teste terminado</span>
          <h3>O teu acesso está em pausa</h3>
          <p>Nada se perdeu: o journal, as análises, os modelos e a ligação MT5 estão guardados na tua conta.
            Escolhe um plano e, quando o mentor confirmar o pagamento, voltas exatamente onde ficaste.</p></div>`;
      } else if (s.plano) {
        topo = `<div class="planos-estado">
          <span class="eyebrow">O teu plano</span>
          <h3>Plano ${u.esc(pg.nomePlano(s.plano).toLowerCase())}${s.acessoAte ? ` até ${u.dataLonga(s.acessoAte)}` : ''}</h3>
          <p>${s.bloqueado ? 'O plano terminou. Renova para voltares a ter acesso; os teus registos estão guardados.'
            : 'Podes renovar já: o tempo novo soma-se ao que ainda tens.'}</p></div>`;
      } else {
        topo = `<div class="planos-estado"><span class="eyebrow">Planos</span>
          <h3>Escolhe como queres continuar</h3></div>`;
      }

      /* --- A fatura em aberto, se já escolheu ---------------------------- */
      const faturaHtml = aberta ? `
        <section class="panel mt-4"><div class="pbody">
          <div class="row"><b>${u.esc(aberta.descricao)} escolhido</b>
            <span class="tag ${aberta.estado === 'em_analise' ? 'b' : 'w'} push">${aberta.estado === 'em_analise' ? 'Comprovativo em análise' : 'Por pagar'}</span></div>
          <p class="small mt-3">${aberta.estado === 'em_analise'
            ? 'Recebemos o teu comprovativo. Assim que o mentor o confirmar, o plano fica ativo.'
            : `Paga ${u.esc(pg.valor(aberta))} com a referência <b class="num">${u.esc(aberta.referencia)}</b> no descritivo e envia o comprovativo.`}</p>
          ${aberta.estado === 'em_analise' ? '' : '<button class="btn sm pri mt-3" data-ir="pagamentos">Pagar e enviar comprovativo</button>'}
        </div></section>` : '';

      /* --- Os cartões dos planos ------------------------------------------ */
      const cartoes = definidos.length ? `<div class="planos-grelha mt-4">${precos.map((p) => {
        if (!p.valor) return '';
        const destaque = p.id === destacado && definidos.length > 1;
        const escolhido = aberta && aberta.plano === p.id;
        return `<article class="plano-cartao${destaque ? ' destaque' : ''}">
          ${destaque ? `<span class="plano-fita">${p.id === promo ? 'Promoção' : 'Melhor preço'}</span>` : ''}
          <h4>${u.esc(p.nome)}</h4>
          <div class="plano-preco num">${u.esc(fmt(p.valor))}</div>
          <p class="small">${p.meses === 1 ? 'por mês' : `por ${p.meses} meses · ${u.esc(fmt(p.porMes))} por mês`}</p>
          ${p.poupa ? `<span class="tag g">Poupas ${p.poupa}% face ao mensal</span>` : '<span class="plano-espaco"></span>'}
          <button class="btn ${destaque ? 'pri' : ''} mt-4" data-plano="${p.id}" ${escolhido || aberta && aberta.estado === 'em_analise' ? 'disabled' : ''}
            style="width:100%;justify-content:center">${escolhido ? 'Escolhido' : aEscolher === p.id ? 'A preparar…' : `Escolher ${u.esc(p.nome.toLowerCase())}`}</button>
        </article>`;
      }).join('')}</div>`
        : '<p class="msg mt-4" data-tom="aviso">O teu mentor ainda não definiu os preços dos planos. Fala com ele para continuares.</p>';

      const inclui = ui.panel({
        titulo: 'O que tens com qualquer plano',
        corpo: `<ul class="planos-inclui">${INCLUI.map(([ic, t, d]) =>
          `<li>${u.icon(ic, 18)}<div><b>${u.esc(t)}</b><span>${u.esc(d)}</span></div></li>`).join('')}</ul>`
      });

      const como = ui.panel({
        titulo: 'Como funciona',
        corpo: `<ol class="planos-passos">
          <li>Escolhes o plano e recebes uma referência.</li>
          <li>Pagas por transferência ou Multicaixa Express, com a referência no descritivo.</li>
          <li>Envias o comprovativo em Pagamentos.</li>
          <li>O mentor confirma e o plano fica ativo na mesma conta.</li></ol>`
      });

      const avisoGratis = emBreve ? `<div class="planos-estado mb-3"><span class="eyebrow">Vai ser gratuito</span>
          <h3>Grátis a partir de ${u.dataLonga(emBreve)}</h3>
          <p>Nesse dia acabam os planos e o período de teste, e entras com a mesma conta e os mesmos registos.
            Se puderes esperar, não precisas de pagar nada. Se queres usar o terminal até lá, há o plano mensal.</p></div>` : '';

      return `${avisoGratis}${topo}${faturaHtml}${cartoes}
        <div class="grid g-main mt-4"><div>${inclui}</div><div>${como}</div></div>`;
    },

    montar(el) {
      el.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-plano]');
        if (!b || aEscolher) return;
        aEscolher = b.dataset.plano;
        KA.app.render(true);
        try {
          await pg.escolherPlano(aEscolher);
          u.toast(`Plano ${pg.nomePlano(aEscolher).toLowerCase()} escolhido. Falta pagar e enviar o comprovativo.`);
          if (KA.views.pagamentos.esquecer) KA.views.pagamentos.esquecer();
          faturas = null; dados = null;
          aEscolher = '';
          KA.app.ir('pagamentos');
        } catch (err) {
          aEscolher = '';
          u.toast(err.message);
          KA.app.render(true);
        }
      });
    },

    esquecer() { dados = null; faturas = null; erro = ''; aEscolher = ''; }
  };
})(window.KA = window.KA || {});
