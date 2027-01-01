# Kunanga Terminal

Portal de acompanhamento dos estudantes da Kunanga Academy — um single-page app
autocontido (`index.html`), sem dependências externas de runtime.

## Fontes e build

O código vive em `src/`: a página (`src/index.html`), os estilos em `src/css/`,
os módulos em `src/js/` e as imagens em `src/assets/`. O `index.html` da raiz é
gerado a partir daí — **nunca o editar à mão**:

```bash
node build.mjs            # junta src/ num único index.html
node build.mjs --check    # confirma que o index.html corresponde às fontes
```

Depois de mudar qualquer ficheiro em `src/`, corre o build e faz commit das duas
coisas juntas.

## Deploy

`node build.mjs` gera a pasta `publicar/` (só os ficheiros públicos e o
`_headers` com os cabeçalhos de segurança). É essa pasta que vai para os dois
sítios onde o terminal está, ambos na Cloudflare:

- **https://terminal.kunangacourse.com**, o endereço oficial desde 9 de dezembro
  de 2026: projeto Cloudflare Pages `kunanga-terminal` (também em
  https://kunanga-terminal.pages.dev).
  Publicar à mão, a partir de uma pasta fora do repositório (o `wrangler.jsonc`
  daqui é o do Worker):
  `npx wrangler pages deploy <caminho>/publicar --project-name kunanga-terminal --branch main`
- **https://kunanga-terminal.kukulatech.workers.dev**: Worker `kunanga-terminal`,
  com `npx wrangler deploy` dentro do repositório.

O subdomínio liga-se como o `links.kunangacourse.com`: o DNS do domínio está no
Namecheap, com um CNAME `terminal` → `kunanga-terminal.pages.dev`, e o domínio
está acrescentado em Cloudflare → Workers & Pages → kunanga-terminal → Custom
domains.

Cada endereço novo do terminal tem de entrar em três sítios: `ORIGENS` nas Edge
Functions `contas` e `registo`, `DESTINOS` na `registo`, e os Redirect URLs da
Supabase Auth.

Quem abre a raiz do site sem sessão vai para a apresentação, em `/conhecer/`. O
formulário de entrada está em `/#entrar`: é esse o endereço a usar nos botões e
nas mensagens que mandam alguém entrar.

## Ofertas de prop firms

O cartão das ofertas vem do serviço Kunanga Alertas (repositório
`kunanga-alertas`), onde os avisos se criam e publicam. `avisos-cartao.js` é uma
cópia do `dist/sdk/v1.js` desse repositório: para mudar o cartão, copia-se o
ficheiro novo e corre-se o build. Cada pessoa pode escondê-lo em Perfil, Aparência.

## Testes

```bash
node --test tests/
```

Correm sem dependências: as métricas, a análise, a fusão da sincronização, a
migração do estado, o que sai para a nuvem e se o `index.html` corresponde às
fontes. As regras de acesso da base de dados testam-se em SQL, com utilizadores
fictícios dentro de uma transação desfeita no fim.

## Contas e dados

**Contas.** Cada pessoa tem uma conta no Supabase Auth, e é o servidor que
verifica a senha (`src/js/core/sessao.js`). O mentor entra com o email; cada
aluno entra com o utilizador que o mentor lhe deu — por trás, corresponde a um
email interno que nunca recebe correio. As contas dos alunos só podem ser
criadas, suspensas ou apagadas pela Edge Function `contas`
(`supabase/functions/contas`), que confirma que quem pede é mentor dessa
academia e gera as senhas temporárias no servidor.

**Dados.** A tabela `kunanga_docs` guarda um documento por coisa: `academia`
(programa e aulas), `mentor:<id>` (a ficha que o mentor mantém) e `aluno:<id>`
(o journal). As regras por linha (RLS, em `supabase/migrations`) decidem quem
lê e escreve o quê: o aluno só vê os seus documentos e os da academia, o
mentor só vê a sua academia, e sem sessão não se lê nada. As capturas de ecrã
vão para um balde privado, com as mesmas regras.

**Neste navegador.** Cada conta tem o seu espaço local
(`db:<academia>:<utilizador>`), que é a cópia de trabalho e funciona sem rede.
Sem conta, o terminal abre a demonstração, com dados de exemplo que nunca
saem do navegador.

**Ligar um aluno.** O mentor envia, com as credenciais, o link
`<site>/#academia=<id>`: abri-lo uma vez liga o terminal do aluno à academia.

O endereço do projeto e a chave publicável estão no código: são públicos por
natureza. Nunca usar aqui a chave secreta (`sb_secret_…` ou `service_role`) —
essa só vive na Edge Function.

## Pagamentos, marca e certificados

**Mensalidades.** O mentor liga a cobrança mensal a cada aluno (Pagamentos →
"Ligar cobrança"). Cada mês tem uma fatura com uma referência; o aluno
transfere (IBAN ou Multicaixa Express), põe a referência no descritivo e envia
o comprovativo; o mentor confirma. O acesso vai até `membros.acesso_ate`, que
cada mensalidade confirmada empurra até ao vencimento seguinte. Passada essa
data mais a tolerância da academia, as regras do servidor deixam de entregar
os documentos ao aluno — só as faturas ficam visíveis, para ele poder pagar.
Tudo o que muda faturas passa por RPCs que verificam quem pede
(`supabase/migrations/…_pagamentos.sql`).

**Marca.** Nome, frase, cores e logotipo de cada academia, editados na vista
Academia e lidos pela RPC pública `kd_marca` (nunca os dados de pagamento). A
academia deste site está em `src/js/core/sessao.js` (`NUVEM.academia`).

**Certificados.** Cada certificado leva um QR para `<site>/#/verificar/<código>`,
uma página pública que pergunta ao servidor (`kd_verificar_certificado`) e
mostra só o que vem impresso. O QR é desenhado por qrcode-generator 1.4.4 (MIT),
em `src/js/vendor`.

**Importar trades.** No Journal, "Importar histórico" lê relatórios HTML do
MetaTrader 5 e 4, CSV do cTrader, NinjaTrader 8, Tradovate e TradingView, e qualquer CSV com colunas
reconhecíveis (`src/js/core/importar.js`, testado com `tests/amostras`).

**App instalável.** `manifest.json` e `sw.js` na raiz. O `sw.js` é gerado pelo
build com a versão do `index.html`, por isso cada publicação troca a cache.

## Conta MT5 ligada

O aluno escolhe no Journal (botão **Conta MT5**) como entram as operações:

- **Automático**: cada posição que fecha na conta entra sozinha no journal, e o aluno completa o modelo, o plano e a emoção.
- **Manual**: o aluno regista as operações; a conta só confere.

Nos dois modos, `core/conciliar.js` cruza o journal com a conta e encontra:

- as operações por registar;
- as diferenças de entrada, stop, lote e resultado;
- os stops afastados ou ausentes;
- a parte do movimento capturada (MFE) e o recuo das ganhadoras (MAE).

A Análise calcula, por omissão, com os números verificados da conta.

Peças:

| Peça | O que faz |
|---|---|
| `mt5/KunangaTerminal.mq5` | Expert Advisor gratuito. Só lê o histórico e envia cada posição fechada. O aluno compila-o no MetaEditor e autoriza o WebRequest para o URL do Supabase. |
| `ninjatrader/KunangaTerminal.cs` | Add-On gratuito para o NinjaTrader 8. Junta as execuções em posições de zero a zero e envia as fechadas. Testa-se com `tests/ninjatrader/correr.ps1`, num computador com o NinjaTrader 8 instalado. |
| `supabase/functions/conta` | Edge Function publicada com `verify_jwt = false`. Confere o código de ligação (só se guarda o sha256) e grava as posições. |
| `supabase/migrations/20261106120000_ligacao_mt5.sql` | Tabelas `contas_ligadas` e `conta_operacoes`, com as RPC `kd_ligar_conta`, `kd_desligar_conta` e `kd_estado_conta`. O aluno lê as suas posições e o mentor lê as da turma. Só a função escreve. |
| `supabase/migrations/20261215120000_estado_por_conta.sql` | Tabela `conta_estados`: saldo, capital e último contacto de cada conta ligada. Em produção desde 27 de dezembro de 2026, com a versão 4 da função `conta`. A cópia das tabelas anteriores está em `privado.copia_20261215_*` e pode ser apagada depois de confirmada. |

Para ativar, aplica a migração e publica a função:

```
supabase db push
supabase functions deploy conta --no-verify-jwt
```

## Material de estudo inicial

As 12 orientações da Biblioteca (futuros, risco, psicologia, backtesting, checklists, glossário e regras) têm o texto em `src/js/core/orientacoes.js`. A chave é o título do material em `src/js/core/seed.js`.

Os ebooks do pacote inicial aparecem no topo do Dashboard do aluno, desde a
primeira entrada e até ele os marcar como lidos ou esconder, e ficam sempre na
Biblioteca. Os volumes estão em `src/js/core/material.js`. Um volume com
`paginas: 0` aparece como "Em preparação".

Os PDF não estão neste repositório, que é público. Vivem no balde privado
`materiais` da Supabase, em `<academia>/inicial-<volume>.pdf`. O mentor envia-os
e troca-os em Academia → "Material de estudo inicial". As regras do servidor
(`supabase/migrations/20261227120000_material_inicial.sql`) só os entregam ao
mentor e aos alunos com acesso, e deixam de fora as contas de trader. As capas,
em `material/`, são públicas.

Os dois livros do Kreiros estão na lista `KREIROS` do mesmo ficheiro e têm
secção própria na Biblioteca. O PDF chama-se `merda-1.pdf` e `merda-2.pdf` no
balde. Um livro com `desde` só abre no terminal a partir desse dia; o mentor pode
enviá-lo antes.

Cada livro tem duas opções: "Ler online" abre-o no leitor do terminal
(`src/js/ui/leitor.js`), que desenha as páginas com o PDF.js da Mozilla
(Apache 2.0, na pasta `leitor/`, carregado só quando se abre um livro), e
"Descarregar" pede-o ao servidor com `download=<nome>`, para o navegador o
guardar. As orientações guardam-se em PDF pela impressão do navegador.

Para juntar um volume: capa em `material/capa-<volume>.webp`, número de páginas
em `material.js`, build, publicar e enviar o PDF na página Academia.

## Calculadoras

Cada calculadora tem a sua página em `https://terminal.kunangacourse.com/ferramentas/<nome>/`, mas o
código delas vive noutro repositório e publica-se à parte (Worker
`kunanga-risk-calculator`). `servidor/worker.mjs` vai buscar as páginas e
entrega-as nestes endereços, sem os cookies do terminal.

O índice `/ferramentas/` é um ficheiro do terminal, gerado por
`node conteudo/gerar.mjs` a partir de `conteudo/ferramentas.mjs`. Uma calculadora
nova publica-se primeiro no repositório dela e depois entra nessa lista, que
também escreve o `sitemap.xml`.

## Motores de busca

`robots.txt`, `sitemap.xml` e `404.html` estão na raiz e vão para o site com o
build. O endereço canónico é `https://terminal.kunangacourse.com`: os outros
alojamentos servem as mesmas páginas e apontam para ele. Uma página pública nova
entra no `sitemap.xml` e em `PUBLICO` no `build.mjs`; quando mudas a data da
versão nos Termos ou na Privacidade, muda também o `lastmod`
(`tests/seo.test.mjs` avisa).

O site está no Google Search Console como `https://terminal.kunangacourse.com/`.
A etiqueta `google-site-verification` em `src/index.html` prova a posse do site:
sem ela, perde-se o acesso aos dados.

## Licença e código aberto

O código está sob a licença GNU AGPL-3.0 (ficheiro `LICENSE`). Podes usá-lo,
estudá-lo, mudá-lo e partilhá-lo. Se puseres uma versão modificada a funcionar
online, para outras pessoas usarem, tens de publicar o código dessa versão com a
mesma licença.

A cópia pública está em https://github.com/kratinhos/kunanga-terminal, só com o
código atual e sem o histórico. Este repositório é o de trabalho: é daqui que o
site é publicado. Para atualizar a cópia pública, usa `git archive HEAD` para a
exportar e faz commit lá.

As fotografias de `conhecer/img/paisagens` e os símbolos de `conhecer/img/blocos` e `conhecer/img/parceiros` não seguem esta licença: vê o `CREDITOS.txt` de cada pasta.

A letra Instrument Sans (`fontes/`) segue a SIL Open Font License, em `fontes/OFL.txt`. Os ícones das respostas do registo são do Lucide (licença ISC, https://lucide.dev/license).

O nome e o logótipo da Kunanga Academy não fazem parte da licença: uma cópia do
terminal tem de usar outro nome e outra marca.

A segurança não depende de o código ser secreto: as regras de acesso estão na
base de dados (RLS) e nas Edge Functions. A chave que aparece no código é a
publicável da Supabase, que é pública por natureza. Para comunicar uma falha de
segurança, escreve para kunangaacademy@gmail.com em vez de abrir uma issue
pública.
