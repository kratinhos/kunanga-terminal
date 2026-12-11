/* ==========================================================================
   CERTIFICADO — o documento que o aluno leva com ele.

   É a única peça do terminal que sai do ecrã e vai para o papel, ou para um
   PDF que alguém vai anexar a uma candidatura. Por isso:

   · fundo claro sempre, mesmo com o terminal no tema escuro — ninguém
     imprime um retângulo preto A4;
   · medidas em milímetros, não em pixels, porque o destino é uma folha;
   · o código de validação em destaque, porque é o que distingue um
     certificado de uma imagem bonita.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u;

  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
                 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

  const porExtenso = (iso) => {
    const d = new Date(String(iso).slice(0, 10) + 'T12:00:00');
    return `${d.getDate()} de ${MESES[d.getMonth()]} de ${d.getFullYear()}`;
  };

  /**
   * Roseta guilhochada — o padrão de curvas entrelaçadas dos documentos
   * oficiais. É gerado por uma equação, não desenhado à mão: cada certificado
   * podia ter a sua, e nenhuma se reproduz por acidente num editor de imagem.
   *
   * A curva é uma epitrocoide: um ponto numa circunferência que rola dentro
   * de outra. Mudar `k` muda o número de pétalas.
   */
  function guilloche(k, r1, r2, voltas, passo) {
    let d = '';
    for (let t = 0; t <= Math.PI * 2 * voltas; t += passo) {
      const x = (r1 - r2) * Math.cos(t) + r2 * Math.cos(((r1 - r2) / r2) * t * k);
      const y = (r1 - r2) * Math.sin(t) - r2 * Math.sin(((r1 - r2) / r2) * t * k);
      d += (d ? 'L' : 'M') + (150 + x).toFixed(2) + ' ' + (150 + y).toFixed(2) + ' ';
    }
    return d;
  }

  function roseta() {
    return `<svg class="cert-roseta" viewBox="0 0 300 300" aria-hidden="true">
      <g fill="none" stroke="#FFFFFF" stroke-width=".5">
        <path d="${guilloche(7, 130, 34, 12, .03)}" opacity=".55"/>
        <path d="${guilloche(5, 112, 26, 10, .03)}" opacity=".45"/>
        <path d="${guilloche(11, 92, 18, 14, .03)}" opacity=".35"/>
        <circle cx="150" cy="150" r="138" opacity=".3"/>
        <circle cx="150" cy="150" r="60" opacity=".3"/>
      </g>
    </svg>`;
  }

  /**
   * Selo da academia: anel com micro-texto a toda a volta, roseta ao centro
   * e a marca por cima. O micro-texto é o mesmo recurso das notas de banco —
   * legível de perto, impossível de reproduzir por captura de ecrã.
   */
  function selo(codigo, academia) {
    const volta = String(academia || 'Kunanga Academy').toUpperCase() + ' · CERTIFICADO VERIFICÁVEL · ' + codigo + ' · ';
    return `<svg class="cert-selo" viewBox="0 0 200 200" aria-hidden="true">
      <defs>
        <path id="voltaSelo" d="M100,100 m-74,0 a74,74 0 1,1 148,0 a74,74 0 1,1 -148,0"/>
        <linearGradient id="gradSelo" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#FFFFFF"/><stop offset="100%" stop-color="#9FE9FF"/>
        </linearGradient>
      </defs>

      <circle cx="100" cy="100" r="92" fill="none" stroke="url(#gradSelo)" stroke-width="1.2"/>
      <circle cx="100" cy="100" r="86" fill="none" stroke="url(#gradSelo)" stroke-width=".5" opacity=".6"/>
      <circle cx="100" cy="100" r="62" fill="none" stroke="url(#gradSelo)" stroke-width=".5" opacity=".5"/>

      <text font-size="6.4" letter-spacing="2.1" fill="#FFFFFF" opacity=".85"
            font-family="Instrument Sans, sans-serif" font-weight="600">
        <textPath href="#voltaSelo" startOffset="0">${u.esc(volta + volta)}</textPath>
      </text>

      <g fill="none" stroke="#FFFFFF" stroke-width=".4" opacity=".5"
         transform="translate(100 100) scale(.185) translate(-150 -150)">
        <path d="${guilloche(9, 130, 30, 10, .04)}"/>
      </g>

      <g transform="translate(100 100)">
        <path d="M-13 12 L-1 -13 L13 12 Z" fill="none" stroke="url(#gradSelo)" stroke-width="2"
              stroke-linejoin="round"/>
        <path d="M-6 12 L6 12" stroke="url(#gradSelo)" stroke-width="2" stroke-linecap="round"/>
      </g>
      <text x="100" y="150" text-anchor="middle" font-size="7" letter-spacing="1.6"
            fill="#FFFFFF" font-family="Instrument Sans, sans-serif" font-weight="600">KUNANGA</text>
    </svg>`;
  }

  /** Linha de micro-texto: corre ao longo da moldura interior. */
  function microTexto(codigo, academia) {
    const frase = `${String(academia || 'Kunanga Academy').toUpperCase()} · ${codigo} · DOCUMENTO VERIFICÁVEL · `;
    return `<div class="cert-micro" aria-hidden="true">${u.esc(frase.repeat(14))}</div>`;
  }

  /** Filete ornamentado com losango ao centro — o divisor dos diplomas. */
  function filete(largura) {
    return `<svg class="cert-filete" viewBox="0 0 ${largura} 12" aria-hidden="true">
      <g stroke="#0A62E4" fill="none" stroke-width="1">
        <line x1="10" y1="6" x2="${largura / 2 - 30}" y2="6" opacity=".45"/>
        <line x1="${largura / 2 + 30}" y1="6" x2="${largura - 10}" y2="6" opacity=".45"/>
        <path d="M${largura / 2 - 22} 6 q11 -5 22 0 q-11 5 -22 0" opacity=".7"/>
        <path d="M${largura / 2 + 22} 6 q-11 -5 -22 0 q11 5 22 0" opacity=".7"/>
      </g>
      <path d="M${largura / 2} 1.5 L${largura / 2 + 4.5} 6 L${largura / 2} 10.5 L${largura / 2 - 4.5} 6 Z"
        fill="#0A62E4" opacity=".85"/>
    </svg>`;
  }

  const certificado = {
    /** O documento em si. Devolve HTML; não toca no ecrã. */
    html(cert, aluno) {
      const mentor = KA.state.root.mentor || {};
      const site = (KA.nuvem && KA.nuvem.site && KA.nuvem.site()) || '';
      const completo = cert.progresso == null || cert.progresso >= 100;
      const logo = KA.marca.logo() || (u.$('#logoMarca') ? u.$('#logoMarca').src : 'assets/logo.png');
      const nome = cert.aluno || aluno.perfil.nome;
      const academia = KA.marca.nome();
      /* O nome e a assinatura vêm do próprio certificado — é assim que chegam
         ao aluno. A ficha do mentor só serve de recurso nos antigos. */
      const quem = cert.emitidoPor || mentor.nome || 'Mentor';
      const assinatura = cert.assinatura || mentor.assinatura || null;
      const curso = cert.curso || cert.pacote || 'Curso Operacional nos Mercados Financeiros';

      return `
      <article class="cert-folha" id="certFolha">

        <aside class="cert-faixa">
          ${roseta()}
          <div class="cert-faixa-topo">
            <img class="cert-logo" src="${u.esc(logo)}" alt="">
            <div>
              <b>${u.esc(academia)}</b>
              <span>Kunanga Terminal</span>
            </div>
          </div>

          <div class="cert-selo-c">${selo(cert.codigo, academia)}</div>

          <div class="cert-faixa-pe">
            ${site ? `<div class="cert-qr" aria-label="Código QR de verificação">${this.qr(this.urlVerificar(cert.codigo))}</div>` : ''}
            <span class="cert-k">Código de validação</span>
            <b class="cert-codigo">${u.esc(cert.codigo)}</b>
            <span class="cert-k">${site ? `Verificar em ${u.esc(site.replace(/^https?:\/\//, ''))}` : 'Documento verificável'}</span>
          </div>
        </aside>

        <section class="cert-papel">
          ${microTexto(cert.codigo, academia)}

          <header class="cert-cab">
            <span>${completo ? 'Certificado de conclusão' : 'Declaração de frequência'}</span>
            <span class="num">Nº ${u.esc(cert.codigo)}</span>
          </header>

          <h1 class="cert-titulo">${completo ? 'Certificado' : 'Declaração'}</h1>
          <p class="cert-frase">${completo
            ? `A ${u.esc(academia)} certifica que`
            : `A ${u.esc(academia)} declara que`}</p>

          <div class="cert-nome">${u.esc(nome)}</div>
          ${filete(300)}

          <p class="cert-frase">${completo ? 'concluiu com aproveitamento' : 'frequentou'}</p>
          <div class="cert-curso">${u.esc(curso)}</div>
          <p class="cert-largo">${completo
            ? `com a carga horária de <b>${cert.horas} horas</b> de formação e prática documentada no Kunanga Terminal.`
            : `tendo completado <b>${u.fmt(cert.progresso, 0)}%</b> do programa, num total de ${cert.horas} horas previstas.`}</p>

          <footer class="cert-pe">
            <div class="cert-ass">
              <div class="cert-ass-img">${assinatura ? `<img src="${assinatura}" alt="Assinatura de ${u.esc(quem)}">` : ''}</div>
              <div class="cert-linha"></div>
              <b>${u.esc(quem)}</b>
              <span>Mentor responsável</span>
            </div>
            <div class="cert-ass cert-data">
              <div class="cert-ass-img"><i>Luanda</i></div>
              <div class="cert-linha"></div>
              <b>${porExtenso(cert.data)}</b>
              <span>Local e data de emissão</span>
            </div>
          </footer>
        </section>
      </article>`;
    },

    /** O endereço público onde qualquer pessoa confirma este certificado. */
    urlVerificar(codigo) {
      return `${KA.nuvem.site()}/#/verificar/${encodeURIComponent(codigo)}`;
    },

    /** Um QR em SVG (src/js/vendor/qrcode.js, MIT). */
    qr(texto) {
      if (typeof window.qrcode !== 'function') return '';
      const q = window.qrcode(0, 'M');
      q.addData(texto);
      q.make();
      return q.createSvgTag({ cellSize: 2, margin: 0, scalable: true });
    },

    /**
     * A página pública de verificação: sem sessão, sem menu. Pergunta ao
     * servidor por este código e mostra só o que vem impresso no papel.
     */
    async verificar(codigo) {
      const gate = u.$('#gate');
      document.body.classList.add('no-shell');
      gate.classList.add('on');
      const pinta = (corpo) => {
        gate.innerHTML = `<div class="gate-in"><aside class="gate-brand">
            <img src="${u.esc(KA.marca.logo() || 'assets/logo.png')}" alt="" data-marca-logo>
            <h1 data-marca-nome>${u.esc(KA.marca.nome())}</h1><p class="eyebrow">Verificação de certificado</p></aside>
          <div class="gate-form">${corpo}
            <a class="btn ghost mt-4" href="${u.esc(location.pathname)}">Ir para o terminal</a></div></div>`;
      };
      pinta(`<h2>A verificar…</h2><p class="small num">${u.esc(codigo)}</p>`);
      let r = null;
      try {
        const resp = await fetch(`${KA.sessao.NUVEM.url}/rest/v1/rpc/kd_verificar_certificado`, {
          method: 'POST',
          headers: { apikey: KA.sessao.NUVEM.chave, 'Content-Type': 'application/json' },
          body: JSON.stringify({ p_codigo: codigo })
        });
        r = resp.ok ? await resp.json() : null;
      } catch (e) {
        pinta('<h2>Sem ligação</h2><p class="small">Não foi possível contactar o servidor. Tenta outra vez.</p>');
        return;
      }
      if (!r) {
        pinta(`<h2>Certificado não encontrado</h2>
          <p class="msg mt-3" data-tom="erro">Não existe nenhum certificado com o código <b class="num">${u.esc(codigo)}</b>.</p>
          <p class="small mt-3">Confirma que o código foi escrito tal como está impresso.</p>`);
        return;
      }
      pinta(`<h2>${r.valido ? 'Certificado válido' : 'Certificado revogado'}</h2>
        <p class="msg mt-3" data-tom="${r.valido ? 'ok' : 'erro'}">${r.valido
          ? `Emitido por ${u.esc(r.academia)}.` : `Este certificado foi anulado por ${u.esc(r.academia)}.`}</p>
        <div class="dl mt-4">
          <div><dt>Nome</dt><dd>${u.esc(r.aluno)}</dd></div>
          <div><dt>Curso</dt><dd>${u.esc(r.curso)}</dd></div>
          ${r.horas ? `<div><dt>Carga horária</dt><dd>${u.esc(String(r.horas))} horas</dd></div>` : ''}
          <div><dt>Emitido a</dt><dd>${u.dataCurta(r.emitido_em)}</dd></div>
          <div><dt>Código</dt><dd class="num">${u.esc(r.codigo)}</dd></div>
        </div>`);
    },

    /** Mostra o documento em ecrã inteiro, pronto a imprimir. */
    abrir(cert, aluno) {
      const palco = u.$('#certificado');
      palco.innerHTML = `
        <div class="cert-barra">
          <button class="btn" data-fechar-cert>← Voltar</button>
          <span class="small push">A impressão sai em A4 horizontal. Escolhe "Guardar como PDF" para o enviares.</span>
          <button class="btn pri" data-imprimir>${u.icon('download')}Imprimir ou guardar PDF</button>
        </div>
        <div class="cert-palco"><div class="cert-escala">${this.html(cert, aluno)}</div></div>`;
      palco.classList.add('on');
      document.body.classList.add('a-certificar');

      /* A folha tem sempre 297 × 210 mm, como no papel. Num ecrã mais
         estreito encolhe-se inteira, em vez de cada texto encolher à sua
         maneira — o que se vê é o que sai na impressão. */
      this._ajustar = () => {
        const caixa = palco.querySelector('.cert-escala');
        const folha = palco.querySelector('.cert-folha');
        if (!caixa || !folha) return;
        const livre = palco.querySelector('.cert-palco').clientWidth - 32;
        const esc = Math.min(1, livre / folha.offsetWidth);
        caixa.style.setProperty('--esc', esc.toFixed(4));
        caixa.style.width = folha.offsetWidth * esc + 'px';
        caixa.style.height = folha.offsetHeight * esc + 'px';
      };
      this._ajustar();
      window.addEventListener('resize', this._ajustar);

      palco.querySelector('[data-fechar-cert]').addEventListener('click', () => this.fechar());
      palco.querySelector('[data-imprimir]').addEventListener('click', () => window.print());
    },

    fechar() {
      if (this._ajustar) window.removeEventListener('resize', this._ajustar);
      const palco = u.$('#certificado');
      palco.classList.remove('on');
      palco.innerHTML = '';
      document.body.classList.remove('a-certificar');
    }
  };

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && u.$('#certificado').classList.contains('on')) certificado.fechar();
  });

  KA.certificado = certificado;
})(window.KA = window.KA || {});
