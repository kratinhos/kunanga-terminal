/* ==========================================================================
   NOTÍCIAS: o calendário económico da semana, para o painel.

   Vem da Edge Function `noticias` (supabase/functions/noticias), que lê o
   feed semanal da Forex Factory. Fica guardado neste navegador 30 minutos,
   para o painel não pedir de novo a cada desenho. Sem rede, mostra a última
   cópia que tiver.
   ========================================================================== */
(function (KA) {
  'use strict';

  const CHAVE = 'noticias:semana', VALIDADE = 30 * 60 * 1000;
  let pedido = null;

  function lerCopia() {
    try { return JSON.parse(localStorage.getItem(CHAVE) || 'null'); } catch (e) { return null; }
  }

  /** A semana de eventos ({ semana, em }), ou null se não houver nem rede nem cópia. */
  function carregar() {
    const copia = lerCopia();
    if (copia && Date.now() - copia.guardado < VALIDADE) return Promise.resolve(copia);
    if (pedido) return pedido;
    pedido = fetch(`${KA.sessao.NUVEM.url}/functions/v1/noticias`, { headers: { apikey: KA.sessao.NUVEM.chave } })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
      .then((j) => {
        const x = { semana: Array.isArray(j.semana) ? j.semana : [], em: j.em, guardado: Date.now() };
        try { localStorage.setItem(CHAVE, JSON.stringify(x)); } catch (e) { /* sem espaço: segue sem cópia */ }
        return x;
      })
      .catch(() => copia)
      .finally(() => { pedido = null; });
    return pedido;
  }

  /**
   * Os eventos por dia, na hora deste navegador. `so` filtra por impacto
   * ('High' só os fortes). Marca os que já passaram e o próximo forte.
   */
  function porDia(semana, agora, so) {
    agora = agora || new Date();
    const lista = (semana || [])
      .filter((e) => !so || e.impacto === so)
      .map((e) => Object.assign({}, e, { quando: new Date(e.data) }))
      .filter((e) => !isNaN(e.quando))
      .sort((a, b) => a.quando - b.quando);
    const proximo = lista.find((e) => e.impacto === 'High' && e.quando >= agora);
    const dias = new Map();
    lista.forEach((e) => {
      const d = e.quando, iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      if (!dias.has(iso)) dias.set(iso, []);
      e.passou = e.quando < agora;
      e.proximo = e === proximo;
      e.hora = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      dias.get(iso).push(e);
    });
    return { dias: [...dias].map(([data, eventos]) => ({ data, eventos })), proximo: proximo || null, total: lista.length };
  }

  KA.noticias = { carregar, porDia };
})(window.KA = window.KA || {});
