/* ==========================================================================
   IMAGENS — onde as capturas de ecrã passam a viver.

   O problema
   ----------
   As capturas estavam guardadas em base64 dentro do `localStorage`, junto
   com todo o resto. O limite típico do navegador é 5 MB e cada captura pesa
   ~80 KB: cabiam menos de 60 em toda a academia. Era o que ia partir
   primeiro, e logo na parte mais valiosa do produto — o journal com gráficos.

   A solução, em duas camadas
   --------------------------
   1. IndexedDB, sempre. Guarda binário, tem quota na ordem das centenas de
      MB e não conta para o limite do `localStorage`. O journal deixa de ter
      teto prático mesmo sem internet.
   2. Supabase Storage, quando a nuvem está ligada. A imagem sobe uma vez e
      passa a ser um URL — é assim que o mentor consegue ver os gráficos dos
      alunos sem receber ficheiros gigantes.

   O que fica guardado no estado é sempre uma referência curta
   (`img:abc123`) ou um URL. Nunca mais base64.

   Compatibilidade: capturas antigas continuam a ser data-URLs e funcionam
   na mesma. `migrar()` move-as quando o utilizador quiser.
   ========================================================================== */
(function (KA) {
  'use strict';

  const u = KA.u;
  const BD = 'kunanga-imagens';
  const LOJA = 'capturas';

  const imagens = {
    _db: null,
    _cache: new Map(),      // ref → URL utilizável no <img>
    disponivel: false,

    /* --- IndexedDB --------------------------------------------------------- */
    abrir() {
      if (this._db) return Promise.resolve(this._db);
      return new Promise((resolve, reject) => {
        if (!window.indexedDB) return reject(new Error('IndexedDB indisponível'));
        const pedido = window.indexedDB.open(BD, 1);
        pedido.onupgradeneeded = () => {
          const db = pedido.result;
          if (!db.objectStoreNames.contains(LOJA)) db.createObjectStore(LOJA);
        };
        pedido.onsuccess = () => { this._db = pedido.result; this.disponivel = true; resolve(this._db); };
        pedido.onerror = () => reject(pedido.error || new Error('Falhou abrir a base de imagens'));
      });
    },

    _tx(modo, fn) {
      return this.abrir().then((db) => new Promise((resolve, reject) => {
        const tx = db.transaction(LOJA, modo);
        const pedido = fn(tx.objectStore(LOJA));
        pedido.onsuccess = () => resolve(pedido.result);
        pedido.onerror = () => reject(pedido.error);
      }));
    },

    /* --- Escrita ----------------------------------------------------------- */
    /**
     * Guarda uma captura e devolve a referência a pôr no estado.
     * Com a nuvem ligada, tenta subir para o Storage privado e devolve a
     * referência "sb:" — assim a imagem viaja para o mentor sem passar pelo
     * estado, e só ele e o aluno a conseguem abrir.
     */
    async guardar(dataUrl) {
      const ref = 'img:' + u.uid();
      try {
        await this._tx('readwrite', (loja) => loja.put(dataUrl, ref));
        this._cache.set(ref, dataUrl);
      } catch (e) {
        return dataUrl;                   // sem IndexedDB, volta ao comportamento antigo
      }

      if (KA.nuvem && KA.nuvem.ativa()) {
        try {
          const nuvemRef = await KA.nuvem.subirImagem(ref, dataUrl);
          if (nuvemRef) { this._cache.set(nuvemRef, dataUrl); return nuvemRef; }
        } catch (e) { /* fica só local; sobe na próxima sincronização */ }
      }
      return ref;
    },

    /* --- Leitura ----------------------------------------------------------- */
    /** É uma referência local, ou já um endereço utilizável? */
    eReferencia(v) { return typeof v === 'string' && v.indexOf('img:') === 0; },

    /** Uma captura no balde privado da nuvem ("sb:<caminho>"). */
    eNuvem(v) { return typeof v === 'string' && v.indexOf('sb:') === 0; },

    async obter(ref) {
      if (this.eNuvem(ref)) {
        if (this._cache.has(ref)) return this._cache.get(ref);
        const url = KA.nuvem.ativa() ? await KA.nuvem.baixarImagem(ref.slice(3)) : null;
        if (url) this._cache.set(ref, url);
        return url;
      }
      if (!this.eReferencia(ref)) return ref;          // data-URL ou URL remoto
      if (this._cache.has(ref)) return this._cache.get(ref);
      try {
        const v = await this._tx('readonly', (loja) => loja.get(ref));
        if (v) { this._cache.set(ref, v); return v; }
      } catch (e) { /* segue para o marcador de ausência */ }
      return null;
    },

    async apagar(ref) {
      if (!this.eReferencia(ref)) return;
      this._cache.delete(ref);
      try { await this._tx('readwrite', (loja) => loja.delete(ref)); } catch (e) { /* nada a fazer */ }
    },

    /* --- Ligação ao ecrã ---------------------------------------------------- */
    /**
     * Resolve os <img data-ref> de um bloco acabado de desenhar.
     * As vistas continuam a ser síncronas: pintam o marcador, isto preenche.
     */
    pintar(raiz) {
      u.$$('img[data-ref]', raiz || document).forEach(async (img) => {
        const ref = img.dataset.ref;
        delete img.dataset.ref;
        const src = await this.obter(ref);
        if (src) {
          img.src = src;
        } else {
          img.removeAttribute('src');
          img.alt = 'Imagem não encontrada neste dispositivo';
          img.classList.add('sem-imagem');
        }
        img.classList.add('pronta');
      });
    },

    /** HTML de uma captura, seja referência, data-URL ou URL remoto. */
    tag(v, alt, classe) {
      const a = u.esc(alt || '');
      // Referências (IndexedDB) resolvem de forma assíncrona em `pintar()` —
      // a classe `img-lazy` começa invisível e entra em fade quando a
      // imagem real chega, em vez de aparecer com um "pop" a meio do ecrã.
      if (this.eReferencia(v) || this.eNuvem(v)) {
        const c = ['img-lazy', classe].filter(Boolean).join(' ');
        return `<img class="${c}" data-ref="${u.esc(v)}" alt="${a}">`;
      }
      const c = classe ? ` class="${classe}"` : '';
      return `<img${c} src="${u.src(v)}" alt="${a}">`;
    },

    /**
     * Espaço do armazenamento de imagens, pedido ao próprio navegador.
     * Não é o limite de 5 MB do `localStorage`: é a quota do dispositivo,
     * normalmente centenas de MB a alguns GB.
     */
    async quota() {
      try {
        if (navigator.storage && navigator.storage.estimate) {
          const e = await navigator.storage.estimate();
          return {
            usadoMb: (e.usage || 0) / 1048576,
            quotaMb: (e.quota || 0) / 1048576,
            pct: e.quota ? (e.usage / e.quota) * 100 : 0,
            conhecida: true
          };
        }
      } catch (err) { /* sem API, devolve estimativa */ }
      return { usadoMb: 0, quotaMb: 0, pct: 0, conhecida: false };
    },

    /** Quantas capturas estão guardadas fora do estado. */
    async contar() {
      try {
        const n = await this._tx('readonly', (loja) => loja.count());
        return n || 0;
      } catch (e) { return 0; }
    },

    /** Preenche os indicadores de espaço depois do ecrã desenhar. */
    async pintarQuota(raiz) {
      const alvo = u.$('#quotaImagens', raiz || document);
      if (!alvo) return;
      const [q, n] = await Promise.all([this.quota(), this.contar()]);
      if (!q.conhecida) {
        alvo.innerHTML = `<p class="small">${n} captura(s) guardadas fora do limite de 5 MB.</p>`;
        return;
      }
      const capturas = Math.max(0, Math.floor((q.quotaMb - q.usadoMb) * 1024 / 80));
      alvo.innerHTML = `
        <div class="row"><span class="small">Imagens e ficheiros</span>
          <span class="small num push">${u.fmt(q.usadoMb, 1)} de ${u.fmt(q.quotaMb, 0)} MB</span></div>
        <span class="bar mt-3"><i style="width:${Math.max(0.5, q.pct).toFixed(1)}%"></i></span>
        <p class="small mt-3">${n} captura(s) guardadas. Ainda cabem cerca de
          ${capturas.toLocaleString('pt-PT')}. O limite aqui é o espaço do teu dispositivo,
          não os 5 MB dos registos.</p>`;
    },

    /* --- Manutenção --------------------------------------------------------- */
    /** Quantas capturas antigas ainda estão dentro do estado, e quanto pesam. */
    porMigrar() {
      let n = 0, bytes = 0;
      KA.state.root.alunos.forEach((a) => (a.trades || []).forEach((t) => {
        Object.values(t.fases || {}).forEach((lista) => (lista || []).forEach((v) => {
          if (typeof v === 'string' && v.indexOf('data:') === 0) { n++; bytes += v.length; }
        }));
        if (typeof t.imagem === 'string' && t.imagem.indexOf('data:') === 0) { n++; bytes += t.imagem.length; }
      }));
      return { n, kb: Math.round(bytes / 1024) };
    },

    /**
     * Move as capturas antigas do estado para o IndexedDB (e para a nuvem,
     * se estiver ligada), substituindo-as por referências.
     */
    async migrar(aoProgredir) {
      let movidas = 0, libertados = 0;
      for (const a of KA.state.root.alunos) {
        for (const t of (a.trades || [])) {
          for (const fase of Object.keys(t.fases || {})) {
            const lista = t.fases[fase] || [];
            for (let i = 0; i < lista.length; i++) {
              const v = lista[i];
              if (typeof v !== 'string' || v.indexOf('data:') !== 0) continue;
              const ref = await this.guardar(v);
              if (ref !== v) { libertados += v.length; lista[i] = ref; movidas++; }
              if (aoProgredir) aoProgredir(movidas);
            }
          }
          if (typeof t.imagem === 'string' && t.imagem.indexOf('data:') === 0) {
            const ref = await this.guardar(t.imagem);
            if (ref !== t.imagem) { libertados += t.imagem.length; t.imagem = ref; movidas++; }
          }
        }
      }
      KA.state.guardarJa();
      return { movidas, kb: Math.round(libertados / 1024) };
    }
  };

  KA.imagens = imagens;
})(window.KA = window.KA || {});
