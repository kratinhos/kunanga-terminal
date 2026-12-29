// As calculadoras que o terminal entrega em /ferramentas/<slug>/. As páginas
// são feitas no repositório kunanga-risk-calculator (src/pages.ts): uma página
// nova lá entra também aqui, para aparecer no índice e no sitemap.
export const ATUALIZADO = '2026-12-29';

export const GRUPOS = [
  { nome: 'Tamanho da posição', intro: 'Quantos lotes ou contratos podes abrir com o dinheiro que aceitas perder.', lista: [
    ['calculadora-de-risco', 'Calculadora de lote e risco', 'Forex e CFD: escreves o saldo, o risco e o stop.'],
    ['calculadora-de-lote-ouro-xauusd', 'Lote para ouro (XAUUSD)', 'O stop conta-se em dólares e o lote tem 100 onças.'],
    ['calculadora-de-lote-nasdaq-us30', 'Lote para Nasdaq e US30', 'O stop conta-se em pontos do índice.'],
    ['calculadora-de-futuros', 'Contratos futuros', 'NQ, ES, YM, RTY, GC e CL, e os micros.']
  ] },
  { nome: 'Contas de prop firm', intro: 'Os limites que fecham uma conta de mesa, antes de chegares a eles.', lista: [
    ['calculadora-prop-firm', 'Risco para prop firm', 'Quanto ainda podes perder hoje e o risco máximo por trade.'],
    ['calculadora-de-consistencia', 'Regra de consistência', 'O peso do teu melhor dia no lucro total.']
  ] },
  { nome: 'Conta e custos', intro: 'O que cada posição prende, paga e devolve.', lista: [
    ['calculadora-de-pips', 'Valor do pip', 'Quanto vale um pip no teu par e na tua moeda.'],
    ['calculadora-de-margem', 'Margem e alavancagem', 'O dinheiro que fica preso ao abrir a posição.'],
    ['calculadora-de-swap', 'Swap', 'O custo de deixar a posição aberta de noite.'],
    ['calculadora-de-rebate', 'Rebate', 'Quanto recebes de volta por lote negociado.'],
    ['conversor-de-moedas', 'Conversor de moedas', 'Dólar, euro, kwanza, real e outras moedas.']
  ] },
  { nome: 'Risco e plano', intro: 'O que acontece à conta ao fim de muitos trades.', lista: [
    ['calculadora-de-risco-de-ruina', 'Risco de ruína', 'A probabilidade de a conta cair até onde não queres.'],
    ['calculadora-de-drawdown', 'Drawdown', 'O que sobra depois de várias perdas seguidas.'],
    ['calculadora-de-juros-compostos', 'Juros compostos', 'O saldo período a período, com ou sem reforços.']
  ] },
  { nome: 'Níveis de preço', intro: 'Níveis calculados a partir do máximo e do mínimo.', lista: [
    ['calculadora-de-fibonacci', 'Fibonacci', 'Recuos e extensões, em subidas e descidas.'],
    ['calculadora-de-pontos-de-pivo', 'Pontos de pivô', 'Clássico, Woodie, Camarilla e DeMark.']
  ] }
].map((g) => ({ ...g, lista: g.lista.map(([slug, nome, resumo]) => ({ slug, nome, resumo, rota: `/ferramentas/${slug}/` })) }));

export const FERRAMENTAS = GRUPOS.flatMap((g) => g.lista);
