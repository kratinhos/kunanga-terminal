/* ==========================================================================
   DIÁRIO: as peças de um dia e as suas duas janelas, a de ver um dia que já
   passou e a da revisão. A página está em views/diario.js.

   Tudo o que se carrega aqui liga-se por atributo, para valer na página, na
   janela e na coluna do dia:
     data-dia-diario="data"   abre esse dia
     data-rever="data"        abre a revisão desse dia
     data-op-ver="id"         abre a ficha da operação
     data-op-fechar="id"      fecha a operação que ficou aberta
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, ui = KA.ui, st = KA.state, di = KA.diario;
  const SETA = `<svg class="di-seta" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>`;
  const PASSOS = { plano: ['sol', 'Plano', 'Viés, níveis e uma regra'], operar: ['trend', 'Operações', 'Entram aqui ao registares'], revisao: ['lua', 'Revisão', 'Quatro toques e três linhas'] };
  const ESTADOS = { feito: 'feito', agora: 'a seguir', saltado: 'ficou por fazer', depois: 'ainda não' };

  const meio = (iso) => new Date(iso + 'T12:00:00');
  const semana = (iso) => meio(iso).toLocaleDateString('pt-PT', { weekday: 'long' });
  const diaMes = (iso) => u.dataLonga(iso).replace(/ de \d{4}$/, '');
  const maiuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const porExtenso = (iso) => `${semana(iso)}, ${u.dataLonga(iso).replace(/ de \d{4}$/, '')}`;
  const curto = (iso) => `${semana(iso).slice(0, 3)}, ${u.dataCurta(iso)}`;
  /* O diário é de quem opera. O mentor lê-o. */
  const meu = () => st.root.sessao.papel !== 'mentor';

  const resumo = (x) => [x.fechadas && u.plural(x.fechadas, 'fechada'), x.fechadas && `${x.ganhos} com ganho`, x.abertas && u.plural(x.abertas, 'aberta')].filter(Boolean).join(' · ');

  /** Os três passos do dia, ligados por uma linha que se enche. */
  function caminho(x, parado) {
    return `<ol class="di-caminho ${parado ? 'parado' : ''}">${di.passos(x).map((p) => {
      const [ic, nome, texto] = PASSOS[p.id], estado = parado && p.estado !== 'feito' ? 'saltado' : p.estado;
      return `<li class="${estado}" data-passo="${p.id}"><i>${u.icon(estado === 'feito' ? 'check' : ic, 19)}</i><b>${nome}<span class="sr-only">, ${ESTADOS[estado]}</span></b>${parado ? '' : `<small>${texto}</small>`}</li>`;
    }).join('')}</ol>`;
  }

  const plano = (d) => `<dl class="di-plano">
    ${d.vies ? `<div><dt>Viés</dt><dd><span class="tag ${d.vies === 'Alta' ? 'g' : d.vies === 'Baixa' ? 'r' : ''}">${u.esc(d.vies)}</span></dd></div>` : ''}
    ${d.niveis ? `<div><dt>Níveis a vigiar</dt><dd>${u.esc(d.niveis)}</dd></div>` : ''}
    ${d.regra ? `<div><dt>A regra do dia</dt><dd>${u.esc(d.regra)}</dd></div>` : ''}</dl>`;

  const operacoes = (x) => `<ul class="di-ops">${x.trades.map((t) => `<li><button data-op-ver="${u.esc(t.id)}">
      <span class="num">${u.esc(t.hora || '')}</span><b>${u.esc(t.ativo || '')}</b><small>${u.esc([t.direcao, t.modelo].filter(Boolean).join(' · '))}</small>
      ${t.aberta ? `<span class="tag w">${t.planeada ? 'planeada' : 'por fechar'}</span>` : `<span class="di-r ${(t.r || 0) >= 0 ? 'win' : 'loss'}" data-priv>${u.R(t.r || 0)}</span>`}</button>
      ${t.aberta && meu() ? `<button class="btn sm pri" data-op-fechar="${u.esc(t.id)}">${t.planeada ? 'Abrir' : 'Fechar'}</button>` : ''}</li>`).join('')}</ul>`;

  const TOM = { plano: { sim: 'g', parte: 'w', nao: 'r' }, cabeca: { calma: 'g', agitada: 'r' }, fim: { satisfeito: 'g', cansado: 'w', frustrado: 'r' } };
  const DIZ = { plano: { sim: 'Segui o plano', parte: 'Segui o plano em parte', nao: 'Não segui o plano', sem: 'Sem plano' },
    cabeca: { calma: 'Cabeça calma', normal: 'Cabeça normal', agitada: 'Cabeça agitada' }, fim: {} };

  function revisao(r) {
    const tags = ['plano', 'cabeca', 'fim'].filter((c) => r[c]).map((c) => `<span class="tag ${TOM[c][r[c]] || ''}">${DIZ[c][r[c]] || `Fim do dia: ${di.nome(c, r[c]).toLowerCase()}`}</span>`);
    const q = r.quebras || [];
    tags.push(q.length ? q.map((x) => `<span class="tag r">${u.esc(x)}</span>`).join('') : '<span class="tag g">Nenhuma regra quebrada</span>');
    const linhas = [['bem', 'O que correu bem'], ['mudar', 'O que mudava'], ['licao', 'A lição']].filter(([c]) => r[c]);
    return `<div class="di-tags">${tags.join('')}</div>${linhas.length ? `<dl class="di-plano">${linhas.map(([c, n]) => `<div><dt>${n}</dt><dd>${u.esc(r[c])}</dd></div>`).join('')}</dl>` : ''}`;
  }

  /* --- Um dia que já passou -------------------------------------------------- */
  function abrirDia(data) {
    if (data === u.hoje() && KA.app.atual === 'diario') {
      u.$('#main').scrollTo({ top: 0, behavior: KA.movimento.calmo() ? 'auto' : 'smooth' });
      return;
    }
    const x = di.dia(data), datas = [...di.dias().keys()].sort();
    const antes = datas.filter((d) => d < data).pop(), depois = datas.find((d) => d > data), eu = meu(), futuro = data > u.hoje();
    const vazio = !x.trades.length && !x.plano && !x.revisao && !x.parado;
    const bloco = (titulo, corpo, acao) => `<section class="rg-cartao"><h4>${titulo}${acao || ''}</h4>${corpo}</section>`;
    const salto = (d, nome, classe) => `<button type="button" class="col-bt ${classe}" ${d ? `data-dia-diario="${d}"` : 'disabled'} aria-label="${nome}" title="${nome}">${u.icon('atras', 16)}</button>`;

    const corpo = vazio ? `<section class="rg-cartao di-vazio"><b>Nada escrito neste dia</b>
        <p>${eu ? 'Se te lembras de como foi, ainda o podes rever.' : 'Não há plano, operações nem revisão.'}</p>${eu ? `<button class="btn pri" data-rever="${data}">${u.icon('lua')}Rever este dia</button>` : ''}</section>`
      : `<section class="rg-cartao di-resumo"><div><b class="${x.fechadas ? (x.r >= 0 ? 'win' : 'loss') : ''}" data-priv>${x.fechadas ? u.R(x.r) : x.parado ? 'Sem operar' : futuro ? 'Por vir' : x.trades.length ? 'Sem fechos' : 'Sem operações'}</b>
            <p>${resumo(x) || (x.parado ? u.esc(KA.dia.como(x.parado.como)) : futuro ? 'Este dia ainda não chegou' : 'Nenhuma registada')}${x.usd ? ` · <span data-priv>${u.usd(x.usd)}</span>` : ''}</p></div>${caminho(x, !futuro)}</section>
        ${bloco('O plano', x.plano ? plano(x.d) : '<p class="small">Neste dia não escreveste plano.</p>', futuro && eu ? `<button class="lig" data-plano="${data}">Editar</button>` : '')}
        ${x.trades.length ? bloco('Operações', operacoes(x)) : ''}
        ${x.parado ? bloco('Porque não operaste', `<p class="small">${u.esc([...(x.parado.motivos || []), x.parado.nota].filter(Boolean).join(' · ')) || u.esc(KA.dia.como(x.parado.como))}</p>`, eu ? `<button class="lig" data-dia-ver="${data}">Abrir</button>` : '') : ''}
        ${futuro ? '' : bloco('A revisão', x.revisao ? revisao(x.revisao) : `<p class="small">${eu ? 'Ainda não reviste este dia.' : 'Este dia não foi revisto.'}</p>${eu ? `<button class="btn pri mt-3" data-rever="${data}">${u.icon('lua')}Rever este dia</button>` : ''}`,
          x.revisao && eu ? `<button class="lig" data-rever="${data}">Editar</button>` : '')}`;

    const aberta = u.$('#modal .diario-dia'), sentido = aberta ? (data > aberta.dataset.dia ? 1 : -1) : 0;
    ui.modal({
      titulo: maiuscula(porExtenso(data)), olho: `Diário · ${u.dataLonga(data).slice(-4)}`, classe: 'registo diario diario-dia', corpo: `<div class="di-janela">${corpo}</div>`,
      acoes: `<span class="di-nav">${salto(antes, 'Dia anterior com registo', '')}${salto(depois, 'Dia seguinte com registo', 'frente')}</span>`,
      foco: aberta ? `.di-nav button${sentido > 0 ? ':last-child' : ''}` : '.x',
      aoMontar: (m) => {
        const f = m.querySelector('.sheet');
        f.dataset.dia = data;
        /* De um dia para o outro a janela fica onde está: só o conteúdo anda. */
        if (aberta) { f.style.animation = 'none'; KA.movimento.mes(f.querySelector('.di-janela'), sentido); } else KA.movimento.cartoes(f);
      }
    });
  }

  /* --- A revisão --------------------------------------------------------------- */
  function rever(data) {
    const x = di.dia(data), rascunho = di.rascunhos.ler(data), eHoje = data === u.hoje();
    let e = Object.assign(di.novaRevisao(x), rascunho), mudou = !!rascunho, folha = null;
    const $ = (s) => folha.querySelector(s), $$ = (s) => [...folha.querySelectorAll(s)];

    const toque = (c, titulo, opcoes) => `<section class="rg-cartao" data-cartao="${c}"><h4 id="dv-${c}">${titulo}</h4>
      <div class="seg cheio" role="group" aria-labelledby="dv-${c}">${opcoes.map(([v, t]) => `<button type="button" data-c="${c}" data-v="${v}">${t}</button>`).join('')}</div>${c === 'quebrou' ? `
      <div class="rg-fecho" data-quebras><div><div class="rg-pils" role="group" aria-label="Que regra quebraste">${[...new Set(di.QUEBRAS.concat(e.quebras))].map((q) => `<button type="button" class="neg" data-c="quebras" data-v="${u.esc(q)}">${u.esc(q)}</button>`).join('')}</div></div></div>` : ''}</section>`;
    const linha = (c, rotulo, exemplo) => `<div class="fgroup"><label for="dv-t-${c}">${rotulo}</label><input id="dv-t-${c}" data-t="${c}" class="inp" maxlength="180" autocomplete="off" placeholder="${exemplo}"></div>`;

    const pintar = () => {
      $$('button[data-c]').forEach((b) => {
        const v = e[b.dataset.c], on = Array.isArray(v) ? v.includes(b.dataset.v) : v === b.dataset.v;
        b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
      });
      $('[data-quebras]').classList.toggle('aberto', e.quebrou === 'sim');
      $('[data-quebras] > div').inert = e.quebrou !== 'sim';
      const n = ['plano', 'cabeca', 'quebrou', 'fim'].filter((c) => e[c]).length;
      $('.di-conta').style.setProperty('--n', n);
      $('.di-conta span').textContent = `${n} de 4 toques`;
      $('[data-estado]').textContent = mudou ? 'Rascunho guardado neste aparelho' : '';
      $('[data-sair-revisao]').textContent = mudou ? 'Continuar depois' : 'Cancelar';
    };
    const limpar = () => { $('[data-erro]').textContent = ''; $$('.mal').forEach((y) => y.classList.remove('mal')); };
    const mexeu = () => { mudou = true; di.rascunhos.guardar(data, e); limpar(); pintar(); };

    ui.modal({
      titulo: eHoje ? 'Rever o dia' : 'Rever este dia', olho: 'Diário', sub: maiuscula(porExtenso(data)), classe: 'registo diario', foco: '[data-c="plano"]',
      corpo: `<div class="di-janela">
        <div class="di-conta"><i></i><span></span></div>
        <section class="rg-cartao di-resumo"><div><b class="${x.fechadas ? (x.r >= 0 ? 'win' : 'loss') : ''}" data-priv>${x.fechadas ? u.R(x.r) : x.trades.length ? 'Sem fechos' : 'Sem operações'}</b><p>${resumo(x) || 'Nenhuma registada neste dia'}</p></div>
          ${x.d.regra ? `<p class="di-regra"><small>A regra do dia</small>${u.esc(x.d.regra)}</p>` : ''}</section>
        ${toque('plano', 'Seguiste o plano?', di.PERGUNTAS.plano.filter(([v]) => v !== 'sem' || !x.plano))}
        ${toque('cabeca', 'Como esteve a cabeça?', di.PERGUNTAS.cabeca)}
        ${toque('quebrou', 'Quebraste alguma regra?', [['nao', 'Nenhuma'], ['sim', 'Sim']])}
        ${toque('fim', 'Como acabas o dia?', di.PERGUNTAS.fim)}
        <section class="rg-cartao"><h4>Três linhas<span>opcional</span></h4>
          ${linha('bem', 'O que correu bem', 'Esperei pelo fecho da vela antes de entrar')}
          ${linha('mudar', 'O que mudavas', 'Parava depois da segunda perda')}
          ${linha('licao', 'A lição que levas', 'Uma frase para leres daqui a umas semanas')}</section>
      </div>`,
      rodape: `<button type="button" class="btn pri" data-guardar>Guardar revisão</button><button type="button" class="btn ghost" data-sair-revisao data-fechar></button>
        <span class="err" data-erro role="alert"></span><span class="rg-estado" data-estado></span>`,
      aoMontar: (m) => {
        folha = m.querySelector('.sheet');
        $$('[data-t]').forEach((y) => { y.value = e[y.dataset.t]; });
        pintar();
        KA.movimento.cartoes(folha);
        folha.addEventListener('input', (ev) => { const c = ev.target.dataset.t; if (c) { e[c] = ev.target.value; mexeu(); } });
        folha.addEventListener('click', (ev) => {
          const b = ev.target.closest('button[data-c]');
          if (b) {
            const { c, v } = b.dataset;
            if (c === 'quebras') e.quebras = e.quebras.includes(v) ? e.quebras.filter((y) => y !== v) : e.quebras.concat(v); else e[c] = v;
            mexeu();
          } else if (ev.target.closest('[data-guardar]')) {
            const mal = di.validar(e);
            limpar();
            if (mal) {
              const alvo = $(`[data-c="${mal.campo}"]`);
              $('[data-erro]').textContent = mal.texto;
              alvo.parentElement.classList.add('mal');
              alvo.focus();
              return;
            }
            di.guardar(e, data);
            di.rascunhos.apagar(data);
            ui.fechar();
            KA.app.render(true);
            if (eHoje && KA.app.atual === 'diario') {
              u.$('#main').scrollTo({ top: 0, behavior: KA.movimento.calmo() ? 'auto' : 'smooth' });
              KA.movimento.passoFeito(u.$('.di-hoje [data-passo="revisao"]'), true);
            }
            u.toast(eHoje ? 'Dia revisto.' : `Revisão de ${u.dataCurta(data)} guardada.`);
          }
        });
      }
    });
  }

  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-dia-diario], [data-rever], [data-op-ver], [data-op-fechar]');
    if (!b) return;
    const d = b.dataset;
    if (d.diaDiario) abrirDia(d.diaDiario);
    else if (d.rever) rever(d.rever);
    else if (d.opVer) KA.views.journal.ficha(d.opVer);
    else KA.views.journal.formulario(st.db.trades.find((t) => t.id === d.opFechar));
  });

  KA.diarioUi = { SETA, meu, semana, diaMes, porExtenso, curto, resumo, caminho, plano, operacoes, revisao, abrirDia, rever };
})(window.KA = window.KA || {});
