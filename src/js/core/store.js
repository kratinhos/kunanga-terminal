/* ==========================================================================
   STORE — persistência. Hoje é localStorage; amanhã pode ser uma API.
   Toda a aplicação fala com esta interface (get/set/remove), nunca com
   localStorage diretamente. Trocar de backend é trocar este ficheiro.
   ========================================================================== */
(function (KA) {
  'use strict';

  const PREFIXO = 'kunanga:';

  const Store = {
    /* Data da última gravação que falhou por falta de espaço, ou null. */
    falhou: null,

    modo: 'memória',
    _mem: {},

    /** Deteta o melhor armazenamento disponível. */
    init() {
      try {
        localStorage.setItem(PREFIXO + 'teste', '1');
        localStorage.removeItem(PREFIXO + 'teste');
        this.modo = 'navegador';
      } catch (e) {
        this.modo = 'memória';   // modo privado, ficheiro local restrito, etc.
      }
      return this.modo;
    },

    get(chave) {
      if (this.modo === 'navegador') {
        const v = localStorage.getItem(PREFIXO + chave);
        try { return v ? JSON.parse(v) : null; } catch (e) { return null; }
      }
      return this._mem[chave] || null;
    },

    set(chave, valor) {
      if (this.modo === 'navegador') {
        try {
          localStorage.setItem(PREFIXO + chave, JSON.stringify(valor));
          return true;
        } catch (e) {
          /* Isto é perda de dados a acontecer: o que está no ecrã deixou de
             ser gravado, e ao recarregar a página desaparece. Fica marcado
             para o aviso no rodapé não sumir como um toast sumiria. */
          this.falhou = new Date().toISOString();
          KA.u.toast('O armazenamento está cheio e o que registares agora não fica guardado. Exporta uma cópia já.');
          return false;
        }
      }
      this._mem[chave] = valor;
      return true;
    },

    /**
     * Quanto espaço os REGISTOS ocupam, contra o limite do `localStorage`.
     * As capturas de ecrã já não entram aqui — vivem no IndexedDB, com quota
     * própria (ver KA.imagens.quota). Aqui fica só texto: operações, sessões,
     * percurso, aulas. Cada operação pesa cerca de 1 KB.
     */
    uso() {
      let bytes = 0;
      if (this.modo === 'navegador') {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k.startsWith(PREFIXO)) bytes += k.length + (localStorage.getItem(k) || '').length;
        }
      } else {
        bytes = JSON.stringify(this._mem).length;
      }
      const limite = 5 * 1024 * 1024;
      return {
        kb: Math.round(bytes / 1024),
        pct: Math.min(100, bytes / limite * 100),
        limiteKb: Math.round(limite / 1024),
        // Uma operação documentada ronda 1 KB de texto.
        operacoes: Math.max(0, Math.floor((limite - bytes) / 1024))
      };
    },

    remove(chave) {
      if (this.modo === 'navegador') localStorage.removeItem(PREFIXO + chave);
      else delete this._mem[chave];
    }
  };

  KA.Store = Store;
})(window.KA = window.KA || {});
