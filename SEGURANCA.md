# Segurança do Kunanga Terminal

Auditoria de 9 de dezembro de 2026, com as correções feitas no mesmo dia. Este ficheiro diz o que foi encontrado, o que mudou, como se testou, o que falta e o que fazer num incidente.

## Como o terminal está montado

O terminal é uma página estática (HTML e JavaScript sem framework) que fala diretamente com a Supabase. Não há servidor próprio:

- A autenticação é a da Supabase Auth. As senhas ficam em bcrypt no Auth e o terminal nunca as guarda.
- As regras de acesso estão na base de dados (RLS) e em funções `kd_*` com `security definer`, que confirmam o papel de quem chama.
- Três Edge Functions fazem o que precisa da chave secreta: `contas` (o mentor cria, suspende e apaga alunos), `registo` (registo público de traders) e `conta` (recebe as operações do robô MT5, MT4 ou cTrader).
- A sessão fica no `localStorage` do browser (token JWT de 1 hora e refresh token). Por isso a proteção mais importante do lado do browser é impedir XSS: um script injetado leria o token.

## Vulnerabilidades encontradas

### Crítica

**C1. XSS guardado, de um aluno para o mentor.** A foto de perfil do aluno entrava sem escape num atributo `src` no painel do mentor (`views/mentor.js`), e o mesmo acontecia noutros quatro sítios com imagens. Um aluno podia gravar no seu documento (que controla por inteiro pela API) uma "foto" como `x" onerror="…"`. Quando o mentor abrisse a ficha, o código corria na sessão do mentor e levava o token. Com ele, o atacante criava contas, mudava as senhas dos alunos e confirmava pagamentos. **Corrigido.**

### Alta

**A1. Sem cabeçalhos de segurança.** O site só enviava HSTS. Não havia Content-Security-Policy, X-Frame-Options nem X-Content-Type-Options. Com o token no `localStorage`, a CSP é a segunda barreira contra XSS. **Corrigido.**

**A2. Registo público sem limite por IP.** O único limite era de 30 registos por hora para a academia inteira. Um robô esgotava-o e bloqueava o registo de toda a gente, ou criava 720 contas de teste por dia. O captcha (Turnstile) está programado mas desligado, porque falta a chave. **Corrigido o limite por IP.** O Turnstile fica pendente (ver "O que falta").

### Média

**M1. Confirmação de email que falhava aberta.** Se o email de confirmação não saísse, a conta ficava confirmada logo. Alguém podia registar o email de outra pessoa. **Corrigido:** sem email, a conta é desfeita.

**M2. O site publicava o repositório inteiro.** O código das Edge Functions, as migrações SQL, os testes e as fontes abriam por URL. Não havia segredos lá dentro, mas era o mapa completo para um atacante. **Corrigido:** só a pasta `publicar/` vai para o site.

**M3. Sem registo de auditoria.** Nada guardava quem mudou o acesso de um aluno, confirmou um pagamento ou gerou uma senha nova. **Corrigido.**

**M4. Sem recuperação de senha.** Um trader registado com o próprio email que perdesse a senha ficava preso, e o mentor só podia ajudar gerando uma senha que ele próprio ficava a saber. **Corrigido:** "Esqueci-me da senha" por email, com link de uso único. O mentor deixa de poder gerar senhas para contas com email próprio.

**M5. Sem segundo fator para o mentor.** A conta com mais poder entrava só com a senha. **Corrigido:** TOTP opcional. Quem o ativa passa a precisar do código para mexer na academia (na base de dados e nas Edge Functions).

**M6. CORS aberto a qualquer origem** nas funções `contas` e `registo`. O risco era baixo, porque usam token no cabeçalho e não cookies. **Corrigido:** só as origens do terminal.

**M7. Capturas de ecrã sem limite de tamanho nem de tipo.** Aceitavam qualquer ficheiro, de qualquer tamanho. **Corrigido:** só imagens, até 5 MB.

**M8. O robô continuava a enviar operações depois de o acesso expirar** e devolvia ao robô a mensagem de erro da base de dados. **Corrigido.**

### Baixa

- B1. Permissões a mais na API: o papel `anon` tinha todas as permissões nas tabelas (o RLS travava, mas não há razão para as ter) e o `authenticated` tinha TRUNCATE, que o RLS não trava. **Corrigido.**
- B2. Qualquer pessoa com sessão criava academias sem limite. **Corrigido:** máximo de 3 por pessoa.
- B3. As Edge Functions usavam `supabase-js` 2.49.4, com um aviso de gravidade baixa no `auth-js`. **Corrigido:** 2.120.0.
- B4. O GSAP da landing vinha do CDN sem verificação de integridade. **Corrigido:** primeiro com SRI. Desde dezembro de 2026 não há GSAP: as animações são código do próprio site (`conhecer/movimento.js`) e a CSP já não autoriza o cdnjs.
- B5. A tabela `kunanga_docs_backup_20261104` guarda uma cópia antiga de todos os dados (fechada à API, sem permissões). Fica até decidires apagá-la.
- B6. A proteção contra senhas expostas (HaveIBeenPwned) está desligada no Auth. Só existe a partir do plano Pro da Supabase; o projeto está no plano gratuito.

### O que já estava bem

Todas as funções `kd_*` confirmam o papel de quem chama, fixam o `search_path` e validam os valores. Não encontrei IDOR: as tentativas de ler dados de outro aluno ou de outra academia devolvem zero linhas. O código do robô tem 256 bits aleatórios e só o hash SHA-256 fica guardado. Nunca entrou nenhuma chave secreta no repositório, em nenhum commit. A única chave no código é a publicável, que é pública por natureza.

## O que mudou

No terminal (`src/`):
- `u.src()` só deixa passar imagens em data-URL (png, jpeg, webp, gif), `blob:` e `https:`, sempre escapadas. Todas as imagens passam por ela.
- "Esqueci-me da senha" no ecrã de entrada. A resposta é a mesma exista ou não a conta, para não revelar quem está registado.
- Código de segurança no login quando a conta tem segundo fator, também depois de um link de email.
- Painéis "Segurança da conta" (ativar e desativar o TOTP, com QR gerado localmente) e "Registo de atividade" no ecrã Academia do mentor.
- Mudar a senha fecha as sessões noutros aparelhos.

No build (`build.mjs`):
- Gera `publicar/` só com os ficheiros públicos.
- Na versão publicada, os scripts do terminal saem para um ficheiro `app-<hash>.js`.
- Gera `publicar/_headers` com CSP por página (script-src só `'self'` e os hashes dos scripts embutidos, sem `unsafe-inline`), `frame-ancestors 'none'`, nosniff, Referrer-Policy, Permissions-Policy e HSTS. A Cloudflare lê este ficheiro.
- O terminal só pode abrir uma janela de outro site (`frame-src`): o calendário económico do TradingView. Corre isolada (`sandbox`) e só carrega quando a pessoa a abre.
- O cartão das ofertas de prop firms (`avisos-cartao.js`) é servido por este site. A CSP autoriza o serviço Kunanga Alertas só em `connect-src`, para nenhum script de outro domínio chegar à sessão.
- `wrangler.jsonc` publica só `publicar/`.

Na base de dados (`supabase/migrations/20261209120000_seguranca.sql`, aplicada):
- `privado.auditoria`, com gatilhos em membros, faturas, certificados e ligações do robô, e a função `kd_auditoria` para o mentor ler a da sua academia. Não guarda senhas, tokens nem hashes de tokens.
- `kd_limite`, que conta pedidos por chave numa janela de tempo. O IP entra sempre resumido em hash.
- `kd_terminar_sessoes`, que fecha todas as sessões de uma conta.
- Permissões mínimas, limites no balde de capturas, máximo de academias e segundo fator obrigatório para quem o ativou (`privado.kd_mfa_ok`).

Nas Edge Functions (publicadas):
- `registo`: limite de 5 tentativas por hora por IP, conta desfeita se o email não sair e CORS restrito.
- `contas`: CORS restrito, segundo fator exigido a quem o tem, recusa gerar senha para contas com email próprio, fecha sessões ao mudar a senha e ao suspender, apaga também os comprovativos ao apagar um aluno, e regista tudo na auditoria.
- `conta`: corta o robô quando o acesso expira, aplica um limite de 240 envios por hora e devolve erros genéricos.

## Testes feitos

Automáticos (`node --test tests/`, 54 a passar):
- `u.src` recusa quebra de aspas, `javascript:`, `data:text/html`, SVG e URLs com aspas.
- A pasta publicada não leva `src`, `supabase`, `tests`, `build.mjs` nem os modelos da landing.
- O script-src da CSP não tem `unsafe-inline`, `unsafe-eval` nem `*`, cada script embutido tem o seu hash e nenhuma linha do `_headers` passa dos 2000 caracteres (o limite da Cloudflare).
- Os 52 testes de regressão do terminal continuam a passar.

Contra a Supabase de produção, só de leitura:
- Sem sessão, todas as tabelas devolvem lista vazia ou recusa. As capturas e os comprovativos não abrem.
- `contas` sem sessão devolve 401. `conta` sem código, ou com um código inventado, devolve 401.
- Simulando a sessão de um aluno real numa transação só de leitura: vê 3 documentos (o da academia e os dois dele), zero documentos, membros, faturas e operações de outros, e não é mentor.
- Simulando um utilizador com sessão mas sem academia: zero linhas em todas as tabelas e zero ficheiros privados.

No browser, servido pelo `wrangler dev` com os cabeçalhos de produção:
- O terminal (demonstração de mentor e de aluno), a landing e as páginas legais abrem sem nenhuma violação de CSP e sem erros na consola.
- As fontes do Google carregam depois de aceitar os cookies.
- Os ecrãs "Recuperar a senha" e "Código de segurança" aparecem.

Os testes de escrita (tentar promover-se a mentor, chamar funções de mentor sem sessão) não foram corridos contra produção: o ambiente bloqueou-os, e bem. As regras que os travam foram lidas linha a linha e o RLS foi testado por leitura. Ficam para correr num projeto Supabase de teste (ver "O que falta").

## O que falta e porquê

Feito a 9 de dezembro: o terminal está publicado na Cloudflare em https://kunanga-terminal.kukulatech.workers.dev (worker `kunanga-terminal`, com `npx wrangler deploy`), com os mesmos cabeçalhos de segurança. A Netlify deixou de ser usada a 13 de dezembro. A base de dados fica na Supabase.

Também a 9 de dezembro, com o "sim" do dono: a migração `20261209120000_seguranca.sql` foi aplicada na Supabase e as três Edge Functions foram publicadas (`conta` v2, `contas` v2, `registo` v4). Testado depois de publicar:
- `contas` sem sessão e `conta` com um código inventado devolvem 401.
- O CORS responde só às origens do terminal. Um site de fora recebe a origem oficial, que o browser recusa.
- O registo trava o 6.º pedido do mesmo IP numa hora, com 429.
- O mentor real continua a ver a academia (117 documentos, 69 membros) e lê o registo de auditoria.
- As funções `kd_limite`, `kd_registar_auditoria` e `kd_terminar_sessoes` não aparecem como chamáveis por `anon` nem por `authenticated`.

Precisam de ti, no painel de cada serviço:
4. WAF e rate limiting da Cloudflare. Só funcionam num domínio gerido pela Cloudflare. O `kunangacourse.com` tem o DNS no Namecheap. Para os ter, muda os nameservers do domínio para a Cloudflare e põe o terminal em `terminal.kunangacourse.com`. Depois disso, as regras a criar são: rate limit em `/auth/v1/token`, `/auth/v1/recover` e `/functions/v1/registo` (estes vão direto à Supabase, por isso o limite útil é o da Supabase e o das funções); regra de bloqueio por país ou ASN se aparecer abuso; Bot Fight Mode.
5. Turnstile. Cria um widget em Cloudflare → Turnstile para o domínio do terminal. A chave secreta vai para os secrets da Edge Function `registo` (`TURNSTILE_SECRET`), e a do site para o terminal. O código já a verifica quando existe.
6. Supabase Auth: subir o mínimo de senha para 10 caracteres e acrescentar `https://kunanga-terminal.kukulatech.workers.dev` aos Redirect URLs. A proteção contra senhas expostas pede o plano Pro.
7. Ativar o segundo fator na conta do mentor, no ecrã Academia, depois de a migração estar aplicada.
8. Decidir se a tabela `kunanga_docs_backup_20261104` se apaga. Apagar é permanente.
9. Correr os testes de escrita num projeto Supabase de teste, com contas de teste.

Riscos que ficam mesmo depois disto:
- O token de sessão continua no `localStorage`. Mudar para cookies HttpOnly exige um servidor próprio entre o browser e a Supabase. A CSP e o escape das imagens reduzem muito o risco, mas um XSS novo voltaria a dar acesso ao token.
- O `style-src` precisa de `'unsafe-inline'`, porque o terminal usa estilos inline. Não deixa correr scripts, mas permite injetar CSS.
- O mentor ainda pode gerar senhas para os estudantes que ele próprio criou. Isto é intencional (estudantes sem email), e agora fica registado na auditoria.
- O login vai direto à Supabase. A proteção contra força bruta é a da Supabase Auth (limite por IP no endpoint de token), não uma regra nossa.

## Critérios para dar a migração por segura

| Critério | Estado |
|---|---|
| Sem vulnerabilidades críticas ou altas por resolver | Sim. Todas corrigidas e publicadas. O Turnstile (ponto 5) reforça o A2. |
| Rotas privadas e administrativas protegidas | Sim. RLS e funções testados; o segundo fator do mentor já é exigido a quem o ativar. |
| Dados dos utilizadores isolados | Sim, testado. |
| Segredos não expostos | Sim. Nenhum segredo no repositório nem no site. Com o novo build, o código interno deixa de ir para o site. |
| Testes de segurança e regressão | Feitos, menos os de escrita contra produção (ponto 9). |
| Plano de recuperação e rollback | Abaixo. |
| A funcionar na Cloudflare | Sim. Publicado e testado: cabeçalhos certos, código interno fora do site, terminal sem erros na consola e a falar com a Supabase. |

## Resposta a incidentes

Uma conta comprometida (aluno ou mentor):
1. No terminal, o mentor suspende o aluno. A função `contas` bane a conta no Auth e fecha todas as sessões.
2. Para o mentor, ou se o terminal não estiver acessível: no SQL Editor da Supabase, `select public.kd_terminar_sessoes('<user_id>');`. Depois muda a senha em Authentication → Users.
3. Se o robô estiver envolvido, o aluno gera um código novo e o antigo deixa de valer logo.
4. Lê o que a conta fez: `select * from privado.auditoria where ator = '<user_id>' order by em desc;`.

Chave secreta da Supabase exposta: em Project Settings → API Keys, revoga a `sb_secret` e cria outra, e volta a gravar o secret das Edge Functions. A chave publicável não precisa de ser trocada.

Código malicioso no site (o build ou o alojamento comprometidos): no Worker, `npx wrangler rollback`. No endereço oficial, Cloudflare → Workers & Pages → kunanga-terminal → Deployments → um deploy anterior → Rollback. Depois revê os últimos commits.

Abuso do registo (muitas contas falsas): desliga "Registo aberto para traders" no ecrã Academia. Isso fecha o registo de imediato. Depois apaga as contas falsas pelo painel do mentor.

## Cópias de segurança e recuperação

- O projeto está no plano gratuito da Supabase, que não tem cópias automáticas para restaurar. Até passar ao Pro (cópias diárias durante 7 dias), a cópia é manual: `supabase db dump --data-only -f copia-AAAA-MM-DD.sql`, uma vez por semana e antes de cada migração. O ficheiro fica fora do repositório, porque tem dados pessoais.
- Para restaurar: `psql "<ligação da base de dados>" -f copia-AAAA-MM-DD.sql` num projeto limpo com as migrações aplicadas.
- Cada aluno tem também uma cópia local no próprio browser, que volta a subir para a nuvem quando entra.
- As cópias têm dados pessoais e ficam só com o dono da academia.

## Rollback desta alteração

- Site: reverter o commit, correr `node build.mjs` e publicar de novo na Cloudflare.
- Base de dados: a migração não apaga dados. Para a desfazer, repõe as funções antigas a partir das migrações anteriores (`kd_e_mentor`, `kd_criar_academia`) e larga os gatilhos `auditar_*`. As tabelas `privado.auditoria` e `privado.limites` podem ficar, porque ninguém de fora lhes chega.
- Edge Functions: publicar a versão anterior, a partir do commit anterior.
