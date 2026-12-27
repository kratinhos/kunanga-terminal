/* ==========================================================================
   VISTA — ACADEMIA (mentor)
   O que faz o terminal ser desta academia e não de outra: o nome, as cores
   e o logotipo, e os dados com que os alunos pagam a mensalidade.

   A marca é pública (aparece no ecrã de entrada, antes de haver sessão); os
   dados de pagamento só os membros da academia os leem. Guarda-se tudo pela
   RPC `kd_guardar_academia`, que confirma do lado do servidor que quem pede
   é o mentor.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u, ui = KA.ui;
  const HEX = /^#[0-9a-f]{6}$/i;

  let dados = null;        // { nome, marca, pagamento } lidos da nuvem
  let aCarregar = false;
  let erro = '';

  async function carregar() {
    if (aCarregar) return;
    aCarregar = true;
    try {
      const r = await KA.nuvem.pedir(`academias?id=eq.${KA.nuvem.academiaId()}&select=nome,marca,pagamento`);
      dados = (r || [])[0] || { nome: '', marca: {}, pagamento: {} };
      erro = '';
    } catch (e) { erro = e.message; }
    aCarregar = false;
    if (KA.app.atual === 'academia') KA.app.render(true);
  }

  const campo = (id, rotulo, valor, extra) => `
    <div class="fgroup"><label for="${id}">${rotulo}</label>
      <input id="${id}" class="inp" value="${u.esc(valor || '')}" ${extra || ''}></div>`;

  KA.views.academia = {
    titulo: 'Academia',
    sub: () => 'Marca e dados de pagamento',

    render() {
      if (!KA.nuvem.ativa()) {
        return ui.vazio({ titulo: 'Só com a conta da academia', texto: 'A marca e os pagamentos guardam-se na nuvem. Na demonstração não há academia para configurar.' });
      }
      if (!dados) {
        if (!erro) carregar();
        return erro ? ui.vazio({ titulo: 'Não foi possível abrir', texto: erro }) : '<p class="small">A carregar…</p>';
      }
      const m = dados.marca || {}, p = dados.pagamento || {};
      const cor = HEX.test(m.cor || '') ? m.cor : '#0A62E4';
      const cor2 = HEX.test(m.cor2 || '') ? m.cor2 : '#01D7F9';

      return `
        <div class="two">
          ${ui.panel({
            titulo: 'Marca',
            meta: 'aparece no ecrã de entrada, no menu e nos certificados',
            corpo: `
              ${campo('aNome', 'Nome da academia', m.nome || dados.nome)}
              ${campo('aSlogan', 'Frase do ecrã de entrada', m.slogan, 'placeholder="Consistência antes de resultado."')}
              <div class="two">
                <div class="fgroup"><label for="aCor">Cor principal</label>
                  <input id="aCor" type="color" class="inp" value="${cor}"></div>
                <div class="fgroup"><label for="aCor2">Cor de destaque</label>
                  <input id="aCor2" type="color" class="inp" value="${cor2}"></div>
              </div>
              <div class="fgroup"><span class="flabel">Logotipo <span class="small">(PNG, JPG ou WebP, até 1 MB)</span></span>
                <div class="row">
                  <img id="aLogoVer" src="${u.esc(m.logo || KA.marca.logo())}" alt="Logotipo atual" style="height:48px;width:auto;border-radius:8px">
                  <label class="btn sm" for="aLogo">Escolher imagem</label>
                  <input id="aLogo" type="file" accept="image/png,image/jpeg,image/webp" class="sr-only">
                </div>
              </div>
              <div class="marca-amostra mt-3" id="aAmostra" style="background:linear-gradient(135deg, ${cor} 0%, ${cor2} 100%);color:#fff;border-radius:10px;padding:14px 16px">
                <b>${u.esc(m.nome || dados.nome || 'Academia')}</b><br><span class="small" style="color:#fff">Pré-visualização das cores</span>
              </div>`
          })}
          ${ui.panel({
            titulo: 'Pagamentos',
            meta: 'o que o aluno vê quando tem uma mensalidade para pagar',
            corpo: `
              ${campo('pIban', 'IBAN', p.iban, 'placeholder="AO06 0000 0000 0000 0000 0000 0" spellcheck="false"')}
              ${campo('pTitular', 'Titular da conta', p.titular)}
              ${campo('pBanco', 'Banco', p.banco)}
              ${campo('pExpress', 'Multicaixa Express (telemóvel)', p.express, 'inputmode="tel" placeholder="9XX XXX XXX"')}
              <div class="two">
                ${campo('pTolerancia', 'Tolerância (dias)', p.tolerancia_dias === undefined ? 5 : p.tolerancia_dias, 'type="number" min="0" max="31"')}
                ${campo('pMoeda', 'Moeda', p.moeda || 'AOA', 'maxlength="3"')}
              </div>
              <div class="fgroup"><label for="pInstrucoes">Instruções para o aluno</label>
                <textarea id="pInstrucoes" class="inp" placeholder="Põe a referência da mensalidade no descritivo da transferência e envia o comprovativo aqui.">${u.esc(p.instrucoes || '')}</textarea></div>
              <p class="small">Passada a tolerância sem pagamento confirmado, o acesso do aluno fica suspenso
                até confirmares. Quem o bloqueia é o servidor.</p>`
          })}
          ${ui.panel({
            titulo: 'Planos dos traders',
            meta: 'o que o trader vê em Planos, no fim do período de teste',
            corpo: `
              <div class="two">
                ${campo('plMensal', 'Mensal', (p.planos || {}).mensal, 'type="number" min="0" step="500" inputmode="numeric"')}
                ${campo('plTrimestral', 'Trimestral (3 meses)', (p.planos || {}).trimestral, 'type="number" min="0" step="500" inputmode="numeric"')}
              </div>
              <div class="two">
                ${campo('plAnual', 'Anual (12 meses)', (p.planos || {}).anual, 'type="number" min="0" step="500" inputmode="numeric"')}
                ${campo('plTeste', 'Período de teste (dias)', p.teste_dias === undefined ? 14 : p.teste_dias, 'type="number" min="1" max="90"')}
              </div>
              <div class="fgroup"><label for="plPromo">Plano em promoção</label>
                <select id="plPromo" class="inp">${[['', 'Nenhum'], ['mensal', 'Mensal'], ['trimestral', 'Trimestral'], ['anual', 'Anual']]
                  .map(([v, n]) => `<option value="${v}"${(p.promo || '') === v ? ' selected' : ''}>${n}</option>`).join('')}</select>
                <span class="small">Aparece com a etiqueta "Promoção" na página de apresentação e nos Planos do trader.</span></div>
              ${campo('plGratuito', 'Gratuito a partir de', p.gratuito_desde, 'type="date"')}
              <p class="small">Nesse dia acabam os planos e o período de teste, e quem tinha o acesso em pausa volta a entrar.
                Antes disso só se vende o plano mensal. Deixa vazio para continuares com planos. A mensalidade de um curso não muda.</p>
              <p class="small">Valores na moeda indicada acima. Um plano sem preço não aparece ao trader.
                O terminal mostra quanto se poupa no trimestral e no anual face ao mensal.</p>
              <label class="row mt-4" style="gap:10px;align-items:flex-start;cursor:pointer">
                <input type="checkbox" class="liga" id="plRegisto" ${p.registo_aberto ? 'checked' : ''} style="margin-top:3px">
                <span><b>Registo aberto para traders</b><br><span class="small">Qualquer trader cria a sua conta no ecrã de
                  entrada ("Criar conta") e começa logo o período de teste. Os estudantes continuam a ser inscritos por ti.</span></span>
              </label>
              <div class="fgroup mt-3"><span class="flabel">Links para divulgar</span>
                <p class="small">Página de apresentação: <b class="num">${u.esc(KA.nuvem.site())}/conhecer/</b><br>
                  Criar conta diretamente: <b class="num">${u.esc(KA.nuvem.site())}/#registo</b></p></div>`
          })}
        </div>
        <div class="row mt-4">
          <button class="btn pri" data-guardar-academia>Guardar</button>
          <span class="msg push" id="aEstado" aria-live="polite"></span>
        </div>
        <div class="two mt-4">
          ${ui.panel({
            titulo: 'Segurança da conta',
            meta: 'segundo fator',
            corpo: '<div id="mfaBloco"><p class="small">A verificar…</p></div>'
          })}
          ${ui.panel({
            titulo: 'Registo de atividade',
            meta: 'acessos, planos, pagamentos e senhas',
            corpo: '<div id="audBloco"><p class="small">A carregar…</p></div>'
          })}
          ${ui.panel({
            titulo: 'Material de estudo inicial',
            meta: 'os ebooks que os alunos veem na primeira entrada',
            corpo: '<div id="matBloco"><p class="small">A verificar…</p></div>'
          })}
        </div>`;
    },

    /** O segundo fator do mentor: o estado, a inscrição com QR e a remoção. */
    async pintarMfa(el) {
      const bloco = u.$('#mfaBloco', el);
      if (!bloco) return;
      let fator;
      try { fator = await KA.sessao.fatorTotp(); } catch (e) { bloco.innerHTML = `<p class="small">${u.esc(e.message)}</p>`; return; }
      if (fator) {
        bloco.innerHTML = `<p><span class="tag g">Ativo</span></p>
          <p class="small mt-3">Cada entrada nesta conta pede a senha e o código da aplicação de autenticação.
            Sem o código, a conta não mexe em alunos, pagamentos nem na academia.</p>
          <button class="btn sm ghost mt-3" data-mfa-remover>Desativar o segundo fator</button>`;
        u.$('[data-mfa-remover]', bloco).addEventListener('click', () => ui.confirmar('Desativar o segundo fator',
          'A conta volta a entrar só com a senha.', async () => {
            try { await KA.sessao.removerTotp(fator.id); u.toast('Segundo fator desativado.'); } catch (e) { u.toast(e.message); }
            this.pintarMfa(el);
          }, { botao: 'Desativar' }));
        return;
      }
      bloco.innerHTML = `<p><span class="tag w">Desligado</span></p>
        <p class="small mt-3">Com o segundo fator, quem souber a tua senha continua sem entrar: falta o código de 6 dígitos
          que a aplicação de autenticação do teu telemóvel muda a cada 30 segundos. Recomendado para a conta do mentor,
          que cria contas, muda senhas e confirma pagamentos.</p>
        <button class="btn sm pri mt-3" data-mfa-ativar>Ativar o segundo fator</button>`;
      u.$('[data-mfa-ativar]', bloco).addEventListener('click', async () => {
        let ins;
        try { ins = await KA.sessao.inscreverTotp(); } catch (e) { u.toast(e.message); return; }
        bloco.innerHTML = `<p class="small">1. Na aplicação de autenticação (Google Authenticator, Authy, 1Password),
            acrescenta uma conta e lê este código QR.</p>
          <div class="mfa-qr mt-3" style="max-width:180px;background:#fff;padding:10px;border-radius:10px">${KA.certificado.qr(ins.uri)}</div>
          <p class="small mt-3">Sem câmara? Escreve esta chave: <b class="num">${u.esc(ins.segredo)}</b></p>
          <div class="fgroup mt-3"><label for="mfaCodigo">2. Escreve o código de 6 dígitos que a aplicação mostra</label>
            <input id="mfaCodigo" class="inp" inputmode="numeric" autocomplete="one-time-code" maxlength="7"></div>
          <button class="btn sm pri" data-mfa-confirmar>Confirmar e ativar</button>
          <span class="msg" id="mfaEstado" aria-live="polite"></span>`;
        u.$('[data-mfa-confirmar]', bloco).addEventListener('click', async () => {
          const codigo = u.$('#mfaCodigo', bloco).value.replace(/\s/g, '');
          if (!/^\d{6}$/.test(codigo)) { u.$('#mfaEstado', bloco).textContent = 'O código tem 6 dígitos.'; return; }
          try { await KA.sessao.confirmarTotp(ins.id, codigo); } catch (e) {
            u.$('#mfaEstado', bloco).textContent = 'Código errado ou fora de tempo. Usa o que está agora na aplicação.'; return;
          }
          u.toast('Segundo fator ativo. A próxima entrada vai pedir o código.');
          this.pintarMfa(el);
        });
      });
    },

    /** Os ebooks: o que já foi enviado, e o envio de cada PDF. */
    async pintarMaterial(el) {
      const bloco = u.$('#matBloco', el), mt = KA.material;
      if (!bloco) return;
      let ha;
      try { ha = await mt.enviados(); } catch (e) { bloco.innerHTML = `<p class="small">${u.esc(e.message)}</p>`; return; }
      bloco.innerHTML = `<ul class="ml-envio">${mt.TODOS.map((l, i) => `<li><span><b>${u.esc(l.nome || `Volume ${i + 1}. ${l.titulo}`)}</b>
          <span class="small">${!l.paginas ? 'Em preparação' : (ha[l.id] ? 'Enviado a ' + u.dataCurta(ha[l.id]) : 'Por enviar') + (mt.pronto(l) ? '' : `. Abre aos alunos a ${u.dataCurta(l.desde)}`)}</span></span>
          ${l.paginas ? `${ha[l.id] && mt.pronto(l) ? `<button type="button" class="btn sm ghost" data-livro="${l.id}">Abrir</button>` : ''}
          <label class="btn sm" for="mat-${l.id}">${ha[l.id] ? 'Trocar PDF' : 'Enviar PDF'}</label>
          <input id="mat-${l.id}" data-mat="${l.id}" type="file" accept="application/pdf" class="sr-only">` : ''}</li>`).join('')}</ul>
        <p class="small mt-3">Só os alunos e tu os abrem. As contas de trader não os veem.</p>
        <span class="msg" id="matEstado" aria-live="polite"></span>`;
      u.$$('[data-mat]', bloco).forEach((inp) => inp.addEventListener('change', async () => {
        const f = inp.files[0], diz = (t) => { const m = u.$('#matEstado', bloco); if (m) m.textContent = t; };
        if (!f) return;
        diz('A enviar…');
        try { await mt.enviar(inp.dataset.mat, f); } catch (e) { diz(e.message); inp.value = ''; return; }
        u.toast('Ebook enviado.');
        this.pintarMaterial(el);
      }));
    },

    /** As últimas entradas do registo de auditoria desta academia. */
    async pintarAuditoria(el) {
      const bloco = u.$('#audBloco', el);
      if (!bloco) return;
      const NOMES = {
        'membros.criado': 'Conta criada', 'membros.apagado': 'Conta apagada', 'membros.alterado': 'Acesso alterado',
        'faturas.criada': 'Fatura criada', 'faturas.estado': 'Fatura mudou de estado',
        'certificados.emitido': 'Certificado emitido', 'certificados.revogado': 'Certificado revogado',
        'robo.novo_codigo': 'Novo código do robô', 'robo.desligado': 'Robô desligado',
        'contas.criar_aluno': 'Aluno inscrito', 'contas.nova_senha': 'Senha nova gerada',
        'contas.suspender': 'Conta suspensa', 'contas.reativar': 'Conta reativada', 'contas.apagar_aluno': 'Aluno apagado'
      };
      let linhas;
      try {
        linhas = await KA.nuvem.pedir('rpc/kd_auditoria', {
          method: 'POST', body: JSON.stringify({ p_academia: KA.nuvem.academiaId(), p_limite: 40 })
        });
      } catch (e) { bloco.innerHTML = '<p class="small">O registo ainda não está disponível.</p>'; return; }
      if (!Array.isArray(linhas) || !linhas.length) { bloco.innerHTML = '<p class="small">Ainda sem atividade registada.</p>'; return; }
      const nomeAluno = (id) => { const a = KA.state.root.alunos.find((x) => x.id === id); return a ? a.perfil.nome : id; };
      bloco.innerHTML = `<ol class="timeline">${linhas.map((l) => `<li>
          <span class="td num">${u.esc(String(l.em).slice(0, 16).replace('T', ' '))}</span>
          <span>${u.esc(NOMES[l.acao] || l.acao)}${l.alvo ? ' · ' + u.esc(nomeAluno(l.alvo)) : ''}</span></li>`).join('')}</ol>`;
    },

    montar(el) {
      if (!dados) return;
      this.pintarMfa(el);
      this.pintarAuditoria(el);
      this.pintarMaterial(el);
      const amostra = () => {
        const a = u.$('#aAmostra', el);
        if (a) a.style.background = `linear-gradient(135deg, ${u.$('#aCor', el).value} 0%, ${u.$('#aCor2', el).value} 100%)`;
      };
      el.addEventListener('input', (e) => { if (e.target.type === 'color') amostra(); });

      let novoLogo = null;
      const ficheiro = u.$('#aLogo', el);
      if (ficheiro) ficheiro.addEventListener('change', () => {
        const f = ficheiro.files[0];
        if (!f) return;
        if (f.size > 1048576) { this.estado('O logotipo tem de ter até 1 MB.', 'erro'); return; }
        novoLogo = f;
        u.$('#aLogoVer', el).src = URL.createObjectURL(f);
      });

      el.addEventListener('click', async (e) => {
        if (!e.target.closest('[data-guardar-academia]')) return;
        const v = (id) => u.$('#' + id, el).value.trim();
        const marca = Object.assign({}, dados.marca || {}, {
          nome: v('aNome'), slogan: v('aSlogan'), cor: v('aCor'), cor2: v('aCor2')
        });
        const tol = Math.max(0, Math.min(31, parseInt(v('pTolerancia'), 10) || 0));
        const pagamento = {
          iban: v('pIban'), titular: v('pTitular'), banco: v('pBanco'), express: v('pExpress'),
          tolerancia_dias: tol, moeda: (v('pMoeda') || 'AOA').toUpperCase(), instrucoes: v('pInstrucoes'),
          planos: { mensal: Number(v('plMensal')) || null, trimestral: Number(v('plTrimestral')) || null, anual: Number(v('plAnual')) || null },
          teste_dias: Math.max(1, Math.min(90, parseInt(v('plTeste'), 10) || 14)),
          registo_aberto: !!u.$('#plRegisto', el).checked,
          promo: v('plPromo') || null,
          gratuito_desde: /^\d{4}-\d{2}-\d{2}$/.test(v('plGratuito')) ? v('plGratuito') : null
        };
        this.estado('A guardar…', 'info');
        try {
          if (novoLogo) marca.logo = await this.subirLogo(novoLogo);
          await KA.nuvem.pedir('rpc/kd_guardar_academia', {
            method: 'POST', body: JSON.stringify({ p_academia: KA.nuvem.academiaId(), p_marca: marca, p_pagamento: pagamento })
          });
        } catch (err) { this.estado(err.message, 'erro'); return; }
        dados = Object.assign({}, dados, { nome: marca.nome || dados.nome, marca, pagamento });
        KA.Store.set('marca:' + KA.nuvem.academiaId(), { nome: marca.nome, slogan: marca.slogan, cor: marca.cor, cor2: marca.cor2, logo: marca.logo });
        KA.marca.definir(KA.Store.get('marca:' + KA.nuvem.academiaId()));
        KA.app.render(true);
        u.toast('Academia guardada.');
      });
    },

    estado(texto, tom) {
      const el = u.$('#aEstado');
      if (el) { el.dataset.tom = tom; el.textContent = texto; }
    },

    /** Sobe o logotipo para o balde público `marcas` e devolve o endereço. */
    async subirLogo(f) {
      const ext = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }[f.type];
      if (!ext) throw new Error('O logotipo tem de ser PNG, JPG ou WebP.');
      const caminho = `${KA.nuvem.academiaId()}/logo-${Date.now()}.${ext}`;
      const base = KA.sessao.NUVEM.url;
      const r = await fetch(`${base}/storage/v1/object/marcas/${caminho}`, {
        method: 'POST', headers: await KA.nuvem._cabecalhos({ 'Content-Type': f.type }), body: f
      });
      if (!r.ok) throw new Error('Não foi possível enviar o logotipo.');
      return `${base}/storage/v1/object/public/marcas/${caminho}`;
    },

    /** Para o menu: volta a ler da nuvem na próxima abertura. */
    esquecer() { dados = null; erro = ''; }
  };
})(window.KA = window.KA || {});
