# Deploy do maréOS: web na Vercel, API e banco no Render

Conferido em 21/11/2026 contra a documentação oficial da Vercel, do Supabase, do Prisma 7, da Upstash, do BullMQ, do Render e do Resend, e contra o código deste repositório. A seção 3 foi revista em 28/11/2026, quando o envio de e-mail passou para o `@nestjs/mail`. A configuração da API no Render Free foi simulada localmente (veja [Testado localmente](#testado-localmente)). Preços e limites mudam; confira os links da seção [Referências](#referências) antes de contratar.

**Escopo atual:** API e banco nos planos Free do Render, para demonstração. O banco Free expira 30 dias depois de criado ([seção 1](#1-banco-de-dados)). As fotos de serviço ficam no disco efêmero do Render e se perdem a cada deploy, restart ou desligamento por inatividade. Levar as fotos para o Supabase Storage fica para depois.

## Resumo: o que muda em relação ao pedido

O pedido era "projeto na Vercel, com o banco e o Redis rodando no Supabase". Duas partes disso não funcionam como estão:

1. **O Supabase não oferece Redis.** A lista de produtos da documentação do Supabase não tem Redis. O que existe com esse nome é o *Redis Wrapper*, uma extensão que **lê** um Redis externo de dentro do Postgres (somente leitura, não hospeda nada). As *Supabase Queues* são feitas sobre a extensão `pgmq`, dentro do Postgres, e não falam o protocolo Redis. O BullMQ, que entrega os convites (Invitation), precisa de um Redis de verdade. **O Redis vem de outro provedor.**
2. **A API, como está hoje, não roda nas Functions da Vercel** (detalhes em [Por que a API não vai para a Vercel](#por-que-a-api-não-vai-para-a-vercel)). **A API vai para um Web Service no Render**, que mantém o processo rodando.

A Vercel continua com o `web/`. O PostgreSQL ficou no Render Postgres; o Supabase continua descrito como alternativa na seção 1.

### Arquitetura proposta

| Peça | Onde | Por quê |
| --- | --- | --- |
| `web/` (Angular, estático) | Vercel | Build estático; rewrites reproduzem o `proxy.conf.json` (`/api` e `/uploads`). |
| PostgreSQL | Render Postgres **Free** | Internal URL na rede privada do Render, com TLS. Expira 30 dias depois de criado. |
| `api/` (NestJS + worker BullMQ + pasta `uploads/`) | Render, Web Service **Free** | Processo contínuo para o worker enquanto o serviço está acordado. Fotos em disco efêmero. |
| Redis | Upstash **Free** (us-east-2) | Fila `invitation-delivery` do BullMQ, por TCP com TLS (`rediss://`). |
| SMTP | Resend (exemplo), STARTTLS na porta **2587** | Email de convite. O Render Free bloqueia as portas 25, 465 e 587. |

Para produção, a API vai para um plano pago com Persistent Disk (veja [Quando sair do Free](#quando-sair-do-free)), ou as fotos vão para o Supabase Storage. Outro serviço também serve se tiver processo contínuo e SMTP liberado. Atenção ao Railway: os volumes existem em todos os planos, mas o SMTP só é liberado a partir do plano Pro.

```mermaid
flowchart LR
  B[Navegador] -->|https://SEU-PROJETO.vercel.app| V[Vercel: web estático]
  V -->|rewrite /api/*| R[Render Free: API NestJS + worker BullMQ]
  V -->|rewrite /uploads/*| R
  R -->|Internal URL, TLS| S[(Render Postgres Free)]
  R -->|rediss://, TLS| K[(Upstash Redis Free)]
  R -->|SMTP 2587, STARTTLS| M[Resend]
  R --- D[(Disco efêmero: api/uploads)]
```

## Por que a API não vai para a Vercel

A Vercel roda NestJS sem configuração (o app vira uma única Vercel Function), e o `api/src/main.ts` já tem o formato que ela espera. O problema são três pontos do código:

| No código | Na Vercel Functions | Consequência |
| --- | --- | --- |
| `api/src/main.ts` cria `uploads/work-order-service-images` com `mkdirSync` na subida, e o controller de imagens grava com `multer.diskStorage` | Sistema de arquivos somente leitura, exceto `/tmp` (até 500 MB); `/tmp` pertence a uma instância e some quando ela para | A subida falharia ao criar a pasta. Mesmo gravando em `/tmp`, as fotos sumiriam e outras instâncias não as veriam. |
| Upload de foto em multipart, no corpo da requisição | Corpo de até 4,5 MB por padrão (20 MiB em beta, com Fluid compute e 4 GB de memória) | Fotos de celular acima disso recebem `413`. |
| `InvitationDeliveryQueueConsumer` é um worker BullMQ que fica consumindo o Redis | Uma invocação tem duração máxima (Hobby: 300 s; Pro: até 800 s) e o `waitUntil` herda o mesmo limite | Não há processo permanente: os convites só andariam enquanto alguma instância estivesse viva, e seriam cortados no timeout. |

Rodar a API na Vercel exige as mudanças de código listadas em [Opção B](#opção-b-levar-a-api-para-a-vercel-mudanças-de-código). Elas não foram feitas.

## Pré-requisitos

- Repositório no GitHub (Vercel e Render fazem deploy a partir dele).
- Contas na Vercel, no Render e num provedor SMTP (o exemplo usa o Resend), e um domínio seu para o remetente dos emails. Conta no Supabase só se usar a alternativa da seção 1.
- Na máquina local: Node 24 (o Prisma 7 pede `^20.19`, `^22.12` ou `>=24`, e o Angular 22 pede `^22.22.3`, `^24.15` ou `>=26`), `npm ci` já rodado em `api/`, e `openssl`.
- Os comandos estão em bash. Se o seu terminal usa outro shell (fish, por exemplo), rode `bash` antes dos blocos que usam `source` e `set -a`.

## 1. Banco de dados

### Render Postgres Free (escolha atual)

1. **Região:** a Internal URL só funciona entre serviços da mesma conta e da mesma região. Crie o Web Service da API na mesma região do Postgres.
2. **Versão:** o Render oferece as versões 13 a 18, e a padrão é a 18. As migrations e o seed foram testados localmente no PostgreSQL 17 e no 18.
3. **`DATABASE_URL` da API:** copie a **Internal Database URL** na página do banco e acrescente `?uselibpqcompat=true&sslmode=require` no final:

   ```text
   <Internal Database URL>?uselibpqcompat=true&sslmode=require
   ```

   - Confira que ela começa com `postgresql://`. O validador `api/src/package/shared/module/config/shared.config.ts` recusa `postgres://`; se vier assim, troque só o prefixo.
   - **Por que esses parâmetros:** na rede privada, o TLS é opcional, com certificado autoassinado, e o Render não suporta `sslmode=verify-ca` nem `verify-full`. No `pg` 8.20, instalado no projeto, `sslmode=require` sozinho é tratado como `verify-full`, então a conexão falha com `self-signed certificate…` (reproduzido localmente). Com `uselibpqcompat=true`, o `sslmode=require` segue a semântica do libpq: a conexão é cifrada sem validar a CA. Sem nenhum parâmetro, a conexão também funciona, mas em texto puro dentro da rede privada.
4. **URL para a sua máquina** (seed e `migrate status`, seção 5): use a **External Database URL**, com os mesmos parâmetros no final. Conexões externas são sempre cifradas, e o Render recusa `sslmode=disable`. Use a URL como o Render mostra, com o nome do host: conectando pelo IP, o Render responde `FATAL: No SNI information found`.
5. **Extensão `citext`:** está na lista de extensões do Render para o PostgreSQL 13 em diante, e a migration `20261108120000_add_tenancy` roda `CREATE EXTENSION IF NOT EXISTS citext;`. A documentação não diz se o usuário padrão pode criar extensões, então confira no log do primeiro deploy que essa migration passou. No teste local com o PostgreSQL 18, a extensão foi criada no schema `public`.
6. **Limites do Free:**
   - 1 GB de armazenamento, 0,1 CPU, 256 MB de RAM e até 100 conexões. Um banco Free ativo por workspace. A API abre um único pool do `pg`, cujo padrão é de 10 conexões.
   - **Expira 30 dias depois de criado.** Expirado, o banco fica inacessível até ser passado para um plano pago. Depois de mais 14 dias, o Render apaga o banco com todos os dados.
   - **Sem backup** de nenhum tipo no Free.
   - Anote a data de criação. Para manter os dados, passe o banco para um plano pago antes do 30º dia.
7. **Acesso externo:** por padrão, qualquer IP com a senha conecta pela External URL. Depois do seed, você pode limitar isso na lista de IPs permitidos do banco; esvaziar a lista bloqueia todo acesso externo. A API usa a rede privada e não é afetada.

### Alternativa: Supabase

Se preferir o Supabase, a API conecta pelo Session pooler. No Supabase Free, o projeto é pausado depois de 1 semana sem atividade.

1. Crie o projeto no Supabase. Defina uma senha forte para o banco e guarde-a. Escolha a região pensando na API, porque cada requisição faz várias consultas ao banco. O Render só tem Oregon, Ohio, Virginia, Frankfurt e Singapore, e não tem São Paulo. Use a mesma área nos dois: por exemplo, Supabase em *East US (North Virginia)* e Render em *Virginia*. Com o banco em São Paulo e a API nos Estados Unidos, cada consulta cruza o continente.
2. No painel do projeto, abra **Connect** e copie a connection string do **Session pooler**. O formato é:

   ```text
   postgresql://postgres.<project-ref>:<senha>@aws-<n>-<região>.pooler.supabase.com:5432/postgres
   ```

   Por que o Session pooler: para um servidor de processo contínuo, o Supabase recomenda a conexão direta, mas ela é só IPv6 (IPv4 exige um add-on pago). O Render não documenta saída IPv6, e o Session pooler funciona em IPv4. O *Transaction pooler* (porta 6543) é para serverless: não aceita prepared statements, e o Prisma não roda migrations por ele.

3. Monte o `DATABASE_URL` final a partir dessa string:
   - Ela precisa começar com `postgresql://`. O validador `api/src/package/shared/module/config/shared.config.ts` recusa `postgres://`, que é o formato mostrado na página do Supabase sobre Prisma.
   - Se a senha tiver caracteres especiais, use percent-encoding (`@` vira `%40`, `#` vira `%23`, `/` vira `%2F`).
   - Acrescente `?uselibpqcompat=true&sslmode=require` no final.

   ```text
   postgresql://postgres.<project-ref>:<senha>@aws-<n>-<região>.pooler.supabase.com:5432/postgres?uselibpqcompat=true&sslmode=require
   ```

   **Por que esses parâmetros.** O Prisma 7 conecta pelo `pg` (node-postgres), via `@prisma/adapter-pg`. No `pg` 8.20, instalado no projeto, `sslmode=require` é tratado como `verify-full`: o certificado do servidor é validado contra as CAs públicas do Node. O certificado do Supabase é assinado pela CA do próprio Supabase, então a conexão falha com um erro `self-signed certificate…`. Com `uselibpqcompat=true`, o `sslmode=require` segue a semântica do libpq: a conexão é cifrada com TLS, sem validar a CA. Isso foi testado neste repositório contra um Postgres com certificado autoassinado. Com `uselibpqcompat=true&sslmode=require`, o `pg`, o `prisma migrate deploy`, o `prisma migrate status` e o `prisma db seed` funcionaram. Só com `sslmode=require`, o `pg` e o seed falharam.

   **Opcional, mais seguro (não testado neste repositório):** baixe a CA em *Database Settings > SSL Configuration > Download certificate*, suba o arquivo como *Secret File* no Render (fica em `/etc/secrets/<arquivo>`), defina `NODE_EXTRA_CA_CERTS=/etc/secrets/<arquivo>` e troque os parâmetros por `?sslmode=verify-full`. O guia de upgrade do Prisma 7 cita o `NODE_EXTRA_CA_CERTS` para esse caso.

4. Depois que a API estiver conectando (seção 4), você pode exigir SSL de todo cliente em *Database Settings > SSL Configuration > Enforce SSL on incoming connections*. Por padrão o Supabase aceita conexões sem SSL. Aplicar essa opção reinicia o banco rapidamente.
5. Extensão `citext`: a migration `20261108120000_add_tenancy` roda `CREATE EXTENSION IF NOT EXISTS citext;`. No teste local, a extensão foi criada no schema `public`. Não há nada a fazer antes; se der erro, veja [Problemas comuns](#problemas-comuns).
6. Plano: na página de preços do Supabase, projetos Free são pausados depois de 1 semana sem atividade. Para uso real, considere o plano Pro.

A documentação do Supabase sobre Prisma sugere um usuário de banco `prisma` dedicado. Este guia usa o usuário `postgres` no primeiro deploy, por simplicidade. Trocar depois é uma melhoria, mas a migration que cria o `citext` precisa ser testada com esse usuário.

## 2. Redis

A API conecta com `connection: { url: REDIS_URL }` (`api/src/package/identity/identity.module.ts`). O BullMQ instalado repassa essa URL para o `ioredis` (`new IORedis(url, …)`), então `redis://` e `rediss://` (TLS) funcionam sem mudança de código. O validador aceita só esses dois prefixos. A documentação do BullMQ pede Redis 6.2 ou mais novo e `maxmemory-policy=noeviction`.

### Upstash Free (escolha atual)

Banco em uso: `redis`, na região us-east-2 (Ohio, a mesma área do Render), plano Free, com TLS ligado e eviction desligada.

1. **Criar:** no console da Upstash, crie um banco Redis na região mais próxima da API. Para o Render em Ohio, us-east-2; em Virginia, us-east-1.
2. **URL para o `REDIS_URL`:** na página do banco, copie a URL de conexão **TCP**, no formato `rediss://default:<senha>@<endpoint>.upstash.io:6379`. Dois erros já aconteceram neste passo:
   - A URL do endpoint **REST** (`https://<endpoint>.upstash.io`) não serve. O BullMQ fala o protocolo Redis por TCP, e o validador da API recusa `https://`.
   - Copiada com a senha mascarada (`rediss://default:********@…`), a conexão falha com `WRONGPASS invalid username-password pair`. Mostre a senha antes de copiar, ou use o botão de copiar da própria URL.

   A API não usa o cliente REST `@upstash/redis` nem as variáveis `UPSTASH_REDIS_REST_URL` e `UPSTASH_REDIS_REST_TOKEN`.
3. **TLS e eviction:** o TLS é sempre ligado. A eviction vem desligada: com o banco cheio, as escritas são recusadas, o que atende à exigência do BullMQ.
4. **Limites do Free:** 250 MB de dados, 10 GB de tráfego por mês e até 10 mil comandos por segundo, lidos do banco pelo CLI da Upstash. Pela página de preços, 500 mil comandos por mês.
5. **Consumo do BullMQ:** o worker consulta o Redis mesmo sem convites na fila. **Estimativa** (não medida) com os padrões do BullMQ instalado (`drainDelay` de 5 s, `stalledInterval` de 30 s): perto de 600 mil comandos por mês com a API ligada o tempo todo, acima do Free.
   - No Render Free, a API desliga depois de 15 minutos sem uso e o worker para junto, então o consumo cai na proporção do tempo em que a API fica acordada.
   - Acompanhe o contador de comandos no console da Upstash.
   - Com a API ligada o tempo todo, a Upstash recomenda um plano Fixed para BullMQ (a partir de US$ 10/mês).
6. **Testado contra este banco**, da máquina de desenvolvimento, com o BullMQ 5.81.5 do projeto:
   - o `PING` respondeu, e o servidor informou Redis 8.4.0;
   - um job foi enfileirado e processado em cerca de 1,6 s;
   - a fila de teste foi apagada.

   A URL ficou em `api/.env.production.local`, que o git ignora. No Render, cole a mesma URL em `REDIS_URL`.

### Alternativa: Render Key Value Free

1. No Render: **New > Key Value**. Escolha a **mesma região** e o mesmo workspace da API, e o plano **Free**. Cada workspace pode ter um Key Value Free.
2. Em *Maxmemory Policy*, escolha `noeviction`. A documentação do Render não diz qual é a política padrão, então escolha explicitamente. O Render recomenda essa opção para filas, e o BullMQ diz que é a única que garante o comportamento correto da fila.
3. Depois de criado, copie a **Internal URL**. Ela só funciona entre serviços da mesma região e do mesmo workspace, e por padrão não tem usuário nem senha. Novas instâncias rodam Valkey 8.
4. Limites do Free: 25 MB de memória, 50 conexões e nenhuma persistência. O Render pode reiniciar a instância Free a qualquer momento, e os dados se perdem. Para a fila de convites, isso basta: cada job é pequeno e sai da fila quando termina.
5. Se o Key Value reiniciar, os jobs de convite pendentes se perdem. A tabela `invitations` é a fonte da verdade, e o `RecoverInvitationDeliveriesUseCase` recoloca na fila os convites `queued` **quando a API sobe**. No Free, a API sobe com frequência: a cada deploy e a cada vez que acorda. Então um convite perdido volta para a fila na próxima subida.


## 3. SMTP de produção

O Mailpit é só de desenvolvimento. Em produção:

- **No Render Free, use a porta 2587.** Serviços Free não conseguem enviar pelas portas 25, 465 e 587, e a porta 25 é bloqueada em todos os planos. A lista de portas bloqueadas na documentação do Render não inclui a 2587. Isso não foi testado no próprio Render.
- `api/src/package/shared/module/mail/mail.module.ts` envia pelo `SmtpTransport` do `@nestjs/mail`, com os padrões de TLS do pacote. Fora de `localhost` (e de `127.x.x.x`, `::1` e nomes terminados em `.localhost`), o STARTTLS é obrigatório: um servidor que não oferece STARTTLS é recusado, o convite fica com a entrega `failed`, e as credenciais nunca são enviadas sem criptografia. A 2587 do Resend é STARTTLS, então funciona sem mudar o código. Na porta 465 o TLS começa no primeiro byte; a 2465 não tem esse tratamento e não funciona sem mudança de código.
- Resend: host `smtp.resend.com`, usuário `resend`, senha = sua API key. Portas STARTTLS: 25, 587 e 2587; TLS implícito: 465 e 2465. Se usar outro provedor, ele precisa aceitar STARTTLS numa porta que o Render Free não bloqueia.
- Verifique no provedor o domínio do remetente (registros SPF/DKIM) e use esse domínio em `MAIL_FROM`.
- O código só autentica quando `MAIL_USER` e `MAIL_PASS` estão os dois preenchidos.
- Num plano pago do Render, a 587 também funciona.

### Passo a passo no Resend

1. **Conta.** O plano Free do Resend dá 3.000 emails por mês, 100 por dia, 3 domínios e 10 requisições por segundo, e guarda o histórico por 30 dias. Para os convites do maréOS, isso sobra.
2. **Domínio.** Em *Domains*, adicione o domínio de onde os emails vão sair.
   - Use um subdomínio, como `notificacoes.seudominio.com.br`. O Resend recomenda isso, para separar a reputação de envio do domínio principal.
   - Escolha a região: North Virginia, Ireland, São Paulo ou Tokyo. Para trocar depois, é preciso apagar e adicionar o domínio de novo.
3. **DNS.** Na aba *Records* do domínio, o Resend mostra os registros TXT e MX (ou CNAME) de SPF e DKIM. Cadastre-os no provedor de DNS exatamente como aparecem.
   - A verificação costuma levar até 15 minutos; o DNS pode levar até 72 horas. Se demorar, use *Restart verification*.
   - Depois de verificado, o Resend recomenda adicionar um registro DMARC, para melhorar a entrega.
4. **API key.** Em *API Keys*, crie uma chave com permissão **Sending access**, restrita ao domínio do passo 2. A chave só aparece uma vez: cole direto no Render, em `MAIL_PASS`, e não a coloque em nenhum arquivo do repositório.
5. **Variáveis no Render** (Web Service da API, *Environment*):

   | Variável | Valor |
   | --- | --- |
   | `MAIL_HOST` | `smtp.resend.com` |
   | `MAIL_PORT` | `2587` |
   | `MAIL_USER` | `resend` |
   | `MAIL_PASS` | a API key do passo 4 |
   | `MAIL_FROM` | `maréOS <no-reply@notificacoes.seudominio.com.br>` |

   - O endereço do `MAIL_FROM` tem de estar no domínio verificado. Se você verificou só o subdomínio, o remetente tem de ser do subdomínio. Fora do domínio, o Resend recusa o envio com erro 403.
   - O `MAIL_FROM` precisa ser um endereço só, no formato `email` ou `Nome <email>`. A API confere o valor quando sobe e não inicia com um nome que tenha vírgula sem aspas, como `Ma, OS <no-reply@...>`; nesse caso, use `"Ma, OS" <no-reply@...>`.
   - Salve e faça um novo deploy, para a API ler os valores novos.
6. **Teste das credenciais (opcional, da sua máquina).** Antes do deploy, dá para enviar um email de teste com o mesmo `SmtpTransport` do `@nestjs/mail` que a API usa (porta 2587, STARTTLS obrigatório). Em `api/`, rode o primeiro comando e cole a API key quando ele esperar (ela não aparece na tela nem fica no histórico):

   ```bash
   read -rs MAIL_PASS && export MAIL_PASS
   ```

   Depois, troque o remetente e o destinatário e rode:

   ```bash
   MAIL_FROM='maréOS <no-reply@notificacoes.seudominio.com.br>' MAIL_TO='voce@seudominio.com.br' node --input-type=module -e "import 'reflect-metadata'; import { NestFactory } from '@nestjs/core'; import { MailModule, Mailer, SmtpTransport } from '@nestjs/mail'; const app = await NestFactory.createApplicationContext(MailModule.forRoot({ transport: new SmtpTransport({ host: 'smtp.resend.com', port: 2587, auth: { user: 'resend', pass: process.env.MAIL_PASS } }), from: process.env.MAIL_FROM, retry: false }), { logger: false }); try { const { messageId } = await app.get(Mailer).send({ to: process.env.MAIL_TO, subject: 'Teste maréOS', text: 'SMTP do Resend funcionando.' }); console.log('enviado', messageId); } catch (e) { console.error('falhou:', e.message); process.exitCode = 1; } finally { await app.close(); }"
   ```

   A saída esperada é `enviado <id>`. Esse teste confirma a API key e o domínio, mas não o bloqueio de portas do Render.
7. **Teste no app.** Como Administrator interno, envie um convite para um email seu.
   - No log do Render deve aparecer `invitation_delivered`.
   - Na página *Emails* do Resend, o envio aparece com o status (`delivered`, `bounced` etc.).
   - Se falhar, o log mostra `invitation_delivery_attempt_failed` com o motivo do erro: o código SMTP, ou a mensagem de conexão (host, porta, falta de STARTTLS). Um erro temporário (timeout, conexão recusada, resposta 4xx) é tentado 3 vezes antes de o convite virar `failed`; um erro permanente (resposta 5xx, servidor sem STARTTLS) marca o convite como `failed` na hora. Corrigido o problema, reenvie na página de detalhe da organização ou por `POST /invitations/<id>/resend`.

**Sem domínio ainda:** o remetente de teste `onboarding@resend.dev` só envia para o email da sua conta no Resend. Para qualquer outro destinatário, o Resend responde `You can only send testing emails to your own email address`. Serve para um primeiro teste, mas convites para outras pessoas precisam do domínio verificado.

## 4. API no Render (plano Free)

Antes: o Redis da seção 2 já existe, e você tem a URL `rediss://` dele, o `DATABASE_URL` da seção 1 e a API key do Resend da seção 3. O código precisa estar no GitHub, na branch `main`: o Render faz o build a partir do commit, não da sua pasta local.

1. No Render: **New > Web Service**, conecte o repositório e escolha a branch `main`.
2. Configure:

   | Campo | Valor |
   | --- | --- |
   | Region | a mesma do Postgres, perto da região do Redis |
   | Root Directory | `api` |
   | Runtime | Node |
   | Build Command | `npm ci --include=dev && npm run build && npx prisma migrate deploy --config ./prisma.config.ts` |
   | Start Command | `npm run start:prod` |
   | Instance Type | Free |
   | Health Check Path | vazio |

   - **Confira os dois comandos.** Dois erros já aconteceram num deploy real:
     - Os campos ficaram com `yarn` e `yarn start` (o log mostra `Running build command 'yarn'` e `Running 'yarn start'`). O yarn ignora o `package-lock.json`. Com `NODE_ENV=production`, ele não instala as devDependencies, e a subida falha com `nest: not found`. Além disso, `yarn start` roda `nest start` em vez do build.
     - O comando de subida foi parar no Build Command (o log mostra `Running build command '… npm run start:prod'`). O `nest build` não roda, e o `node dist/main` falha com `Cannot find module '/opt/render/project/src/api/dist/main'`.
   - **Por que as migrations ficam no Build Command:** o Render só oferece o *Pre-Deploy Command* em planos pagos. Num deploy real, o build teve acesso ao `DATABASE_URL`, alcançou a Internal URL do banco e aplicou as 12 migrations. Se uma migration falhar, o build falha e a versão nova não entra no ar. Nos deploys seguintes, o build só imprime `No pending migrations to apply.`.
     - Por que não no Start Command: ele rodaria de novo a cada vez que o serviço acorda, e num deploy real o `npx prisma migrate deploy` na subida não encontrou o `prisma.config.ts` (`Could not find Prisma Schema…`). O motivo não foi identificado. O `--config ./prisma.config.ts` tira a dependência da busca automática pelo arquivo.
     - Efeito colateral, o mesmo do pre-deploy: as migrations são aplicadas antes de a versão nova subir. Se o build passar e a subida falhar, o banco já fica com as migrations novas.
   - **Por que `--include=dev`:** com `NODE_ENV=production`, o `npm ci` omite as devDependencies. O `nest build`, o `prisma` (migrations no build) e o `tsx` (seed) são devDependencies. A documentação do Render não diz explicitamente se as variáveis do painel valem durante o build, mas num deploy real elas valeram: o build usou o `DATABASE_URL` para aplicar as migrations.
   - O client do Prisma já está versionado em `src/package/shared/module/prisma/generated/prisma/`, então o build não precisa de `prisma generate`.
   - **Build:** no workspace Hobby, o build roda numa máquina separada (2 CPU, 8 GB), não na instância de 512 MB. O workspace tem 500 minutos de build por mês. Localmente, o build usou cerca de 1 GB de memória.
   - **Health Check Path vazio:** sem caminho, o Render testa se a porta aceita conexão TCP. Não use `/me`: ele responde `401`, e o Render considera qualquer 4xx como falha.
   - **Porta:** o Render define `PORT=10000` sozinho, e o `app.listen(port)` do `main.ts` escuta em todas as interfaces, como o Render exige. Não precisa cadastrar `PORT`.
   - **Node:** serviços criados a partir de 21/10/2026 usam o Node 24.22.1 por padrão, a mesma versão do teste local. Para fixar a versão, cadastre `NODE_VERSION=24.22.1`. A documentação mostra versões completas, como `18.18.0`, e não diz se `24` sozinho funciona.

3. **Environment:** cadastre as variáveis da [tabela da seção 7](#7-variáveis-de-ambiente). Para o `JWT_SECRET`, gere um valor com:

   ```bash
   openssl rand -base64 48
   ```

   Em `WEB_ORIGIN`, se ainda não souber o domínio da Vercel, use o nome que pretende dar ao projeto (`https://SEU-PROJETO.vercel.app`) e corrija na seção 6.
4. Crie o serviço com o botão no fim do formulário. No log do primeiro deploy devem aparecer, nesta ordem:
   - no build: o `nest build` sem erro, `12 migrations found in prisma/migrations`, uma linha `Applying migration …` para cada uma e `All migrations have been successfully applied.`;
   - na subida: `Server is running on port 10000`.
5. Teste (deve responder `401`, porque a rota exige token):

   ```bash
   curl -i https://SEU-SERVICO.onrender.com/me
   ```

6. Rode o seed ([seção 5](#5-seed-do-primeiro-administrator-uma-vez)) e depois teste o login:

   ```bash
   curl -i -X POST https://SEU-SERVICO.onrender.com/sessions -H 'Content-Type: application/json' -d '{"email":"voce@seudominio.com.br","password":"uma-senha-forte"}'
   ```

   A resposta esperada é `201`, com um `access_token` no corpo.

### O que muda por ser Free

| Comportamento do Free | Efeito no maréOS |
| --- | --- |
| Desliga depois de 15 minutos sem tráfego de entrada; acordar leva cerca de 1 minuto | A primeira requisição depois de um tempo parado demora. Cabe no timeout de 120 s do proxy da Vercel. Com o serviço desligado, o worker do BullMQ também para, mas o convite é criado numa requisição, com o serviço acordado, e sai em segundos. |
| Disco efêmero: o que é gravado some a cada deploy, restart ou desligamento | **As fotos de serviço se perdem.** O registro continua no banco, mas a imagem passa a dar 404. Aceito por enquanto; a solução é o Supabase Storage. |
| O Render pode reiniciar o serviço a qualquer momento | Mesmo efeito nas fotos. Os convites pendentes voltam para a fila na subida. |
| Sem Shell e sem one-off jobs | O seed roda da sua máquina (seção 5). |
| Portas SMTP 25, 465 e 587 bloqueadas | `MAIL_PORT=2587` (seção 3). |
| 750 horas de instância por mês por workspace; serviço desligado não conta | Um serviço ligado o mês inteiro cabe. Se as horas acabarem, os serviços Free do workspace ficam suspensos até o mês seguinte. |
| Render Postgres Free: expira 30 dias depois de criado, sem backup | Depois disso, a API para de conectar. Passe o banco para um plano pago antes do 30º dia, ou os dados são apagados 14 dias depois. |
| 0,1 CPU e 512 MB de RAM | No teste local, a API usou cerca de 190 MB de memória depois do fluxo completo. A CPU é o limite que mais pesa: a resposta fica mais lenta que na sua máquina. |

### Testado localmente

A configuração acima foi reproduzida na máquina de desenvolvimento, sem o Render, a partir do commit `c1e2eae`:

- **Build:** `git archive` da pasta `api/` (só o que está versionado, como o Render recebe), sem arquivo `.env`, com `NODE_ENV=production` e o Build Command acima. Levou 12 s.
- **Serviços:**
  - Postgres 17 com TLS e certificado autoassinado, conectado com `?uselibpqcompat=true&sslmode=require`; o `pg_stat_ssl` mostrou as conexões da API em TLSv1.3.
  - Valkey 8.1 com 25 MB e `noeviction`, como o Key Value Free.
  - Servidor SMTP na porta 2587 exigindo STARTTLS e usuário/senha. Só no teste, a CA desse servidor foi passada em `NODE_EXTRA_CA_CERTS`; o Resend usa certificado público e não precisa disso.
- **Migrations e subida:** `npx prisma migrate deploy` e `npm run start:prod`, só com as variáveis da seção 7 e `PORT=10000`. Aplicou as 12 migrations e subiu na porta 10000 em menos de 2 s.
- **Fluxo:**
  - seed;
  - login (`201`) e `/me` (`200`);
  - convite com o email entregue em menos de 1 s, link `https://<WEB_ORIGIN>/invitations/accept?secret=…` e aceite (`200`);
  - Cliente, Embarcação, OS e serviço;
  - upload de um arquivo de 6 MB, lido de volta em `/uploads/…` com os mesmos bytes.
- **PostgreSQL 18** (a versão padrão do Render), com o mesmo TLS autoassinado: as 12 migrations e o seed passaram, e o `citext` foi criado no schema `public`. Só com `sslmode=require`, sem `uselibpqcompat=true`, o seed falhou com `self-signed certificate`.
- **Reinício:** com `SIGTERM`, a API parou. Rodando os dois comandos de novo, o `migrate deploy` respondeu `No pending migrations to apply.` e a API voltou em menos de 2 s.

Num deploy real no Render já foram confirmados:

- o Node 24.22.1 padrão e o diretório `/opt/render/project/src/api`;
- as 12 migrations aplicadas no Render Postgres pelo build, que nos deploys seguintes responde `No pending migrations to apply.`;
- a subida chegando ao Nest: cerca de 8 s entre `node dist/main` e `Starting Nest application...` na instância Free.

O BullMQ também foi testado contra o banco da Upstash em uso (seção 2). Ainda não testado: a API rodando no Render, o bloqueio de portas, o tempo para acordar, a máquina de 0,1 CPU, o SMTP do Resend e os rewrites da Vercel.

### Quando sair do Free

Para guardar as fotos sem mudar código, a API vai para um plano pago com disco:

1. **Instance Type:** um plano pago (o menor é o Starter, 0,5 CPU e 512 MB).
2. **Pre-Deploy Command:** `npx prisma migrate deploy --config ./prisma.config.ts`, e o Build Command volta a ser `npm ci --include=dev && npm run build`. O Prisma recomenda rodar o `migrate deploy` no pipeline de deploy. O pre-deploy roda depois do build e antes de a nova versão entrar no ar, e não acessa o disco.
3. **Persistent Disk** (em *Disks*): mount path `/opt/render/project/src/api/uploads`, tamanho a gosto (1 a 5 GB bastam para começar).
   - O código grava em `join(process.cwd(), 'uploads')`. O Render coloca o repositório em `/opt/render/project/src` e roda o start command a partir do Root Directory, então o diretório de trabalho é `/opt/render/project/src/api`. Num deploy real, o `pwd` no build mostrou `/opt/render/project/src/api`. Com o disco, confirme também com o serviço rodando: abra o *Shell* e rode `pwd`.
   - Efeitos de ter disco: sem deploy de zero downtime (alguns segundos fora do ar a cada deploy), sem escalar para mais de uma instância, e o disco não fica acessível no build nem no pre-deploy.
4. `MAIL_PORT` pode ser 587 ou continuar 2587.
5. Se o consumo de comandos passar do Free da Upstash, troque o banco para um plano pago. Para BullMQ, a Upstash recomenda o Fixed.
6. Passe o Render Postgres para um plano pago, que tem backup, antes de o Free expirar.

A alternativa, sem disco, é levar as fotos para o Supabase Storage (mudança de código, descrita na [Opção B](#opção-b-levar-a-api-para-a-vercel-mudanças-de-código), item 1).

## 5. Seed do primeiro Administrator (uma vez)

O seed cria a Organization interna "maréOS" e o primeiro Administrator. Pode ser rodado duas vezes sem problema. Rode da sua máquina, porque o Render Free não tem Shell:

1. Em `api/`, crie o arquivo `.env.production.local`, que o `api/.gitignore` já ignora:

   ```text
   DATABASE_URL=<External Database URL>?uselibpqcompat=true&sslmode=require
   SEED_ADMIN_EMAIL=voce@seudominio.com.br
   SEED_ADMIN_PASSWORD=uma-senha-forte
   ```

2. Entre na pasta da API:

   ```bash
   cd api
   ```

3. Confira que as migrations já foram aplicadas pelo build (seção 4). A saída esperada é `Database schema is up to date!`.

   ```bash
   set -a && source .env.production.local && set +a && npx prisma migrate status
   ```

4. Rode o seed. Na primeira vez, a saída esperada é `Seeded maréOS and administrator <email>`. Se rodar de novo, sai `User <email> already exists; internal membership ensured`.

   ```bash
   set -a && source .env.production.local && set +a && npx prisma db seed
   ```

O `prisma.config.ts` também carrega o `api/.env` de desenvolvimento, mas uma variável que já está no shell não é sobrescrita: valem as do `.env.production.local`. Uma variável que faltar nele vem do `.env`, então mantenha o `DATABASE_URL` lá. Depois do seed, guarde a senha num cofre e apague o arquivo se não for mais usá-lo. As variáveis `SEED_*` não vão para o Render.

## 6. Web na Vercel

1. O arquivo `web/vercel.json` aponta para a API em `https://umbrielship.onrender.com` e foi validado contra o schema oficial da Vercel (`https://openapi.vercel.sh/vercel.json`). Se o serviço no Render mudar de nome, troque a URL nas duas primeiras regras. O conteúdo, sem a linha `$schema`, é:

   ```json
   {
     "rewrites": [
       { "source": "/api/:path*", "destination": "https://umbrielship.onrender.com/:path*" },
       { "source": "/uploads/:path*", "destination": "https://umbrielship.onrender.com/uploads/:path*" },
       { "source": "/(.*)", "destination": "/index.html" }
     ],
     "headers": [
       {
         "source": "/api/:path*",
         "headers": [{ "key": "x-vercel-enable-rewrite-caching", "value": "0" }]
       }
     ]
   }
   ```

   - As duas primeiras regras fazem o que o `proxy.conf.json` faz no `ng serve`: `/api` vai para a API sem o prefixo, e `/uploads` vai sem mudança. Para o navegador tudo fica na mesma origem, então não há CORS, e as URLs de imagem gravadas no banco (`/uploads/work-order-service-images/<arquivo>`) continuam funcionando.
   - A Vercel aplica a primeira regra que casar, por isso as regras de `/api` e `/uploads` vêm antes da última. Arquivos estáticos existentes são servidos antes dos rewrites, então JS, CSS e o conteúdo de `public/` não passam pela última regra. A última regra faz um link direto, como `/work-orders/123`, abrir o app Angular em vez de um 404.
   - **Cache:** em projetos criados a partir de 06/04/2026, a Vercel respeita os headers de cache (`Cache-Control` e outros) que a origem externa manda. As respostas JSON da API não mandam esses headers, mas o bloco `headers` desliga o cache de rewrite em `/api` de qualquer forma. Assim, uma resposta de um usuário nunca é servida a outro.
   - Faça commit e push do arquivo.
2. Na Vercel: **Add New > Project**, importe o repositório e configure:

   | Campo | Valor |
   | --- | --- |
   | Root Directory | `web` |
   | Framework Preset | Angular (está entre os frameworks com configuração zero) |
   | Build Command | `npm run build` |
   | Output Directory | `dist/web/browser` |
   | Install Command | padrão |
   | Node.js Version (*Settings > Build and Deployment*) | 24.x (o padrão da Vercel é 26.x, que também atende o Angular 22; o build foi testado com o 24) |

   - **Build testado** a partir do commit, só com o que está versionado, como a Vercel recebe. Com `npm install && npm run build` (com um `package-lock.json`, a Vercel roda `npm install` e instala as devDependencies, onde está o Angular CLI), o Angular gravou 2,9 MB em `web/dist/web/browser`.
   - O build avisa que o bundle inicial (533 kB) passou do orçamento de 500 kB do `angular.json`. É só um aviso: o build termina com sucesso.
   - O web não precisa de variáveis de ambiente, porque o endereço da API está no `vercel.json`.
3. Faça o deploy e anote o domínio (`https://SEU-PROJETO.vercel.app`, ou um domínio próprio).
4. No Render, ajuste `WEB_ORIGIN` para essa origem exata (com `https://` e sem caminho) e faça um novo deploy da API. É a base do link de aceite do convite (`<WEB_ORIGIN>/invitations/accept?secret=…`).
5. Teste os rewrites pela Vercel:
   - **Rota protegida:** `curl -i https://SEU-PROJETO.vercel.app/api/me` deve responder `401`, como direto no Render. Se vier HTML, a regra de `/api` não casou.
   - **Prefixo e query string:**

     ```bash
     curl -s "https://SEU-PROJETO.vercel.app/api/nao-existe?teste=1"
     ```

     A resposta esperada é `{"message":"Cannot GET /nao-existe?teste=1",…}`. O Nest devolve, no 404, a URL que recebeu, então isso mostra que o `/api` foi retirado e a query string chegou.
   - **Corpo:**

     ```bash
     curl -s -X POST https://SEU-PROJETO.vercel.app/api/sessions -H 'Content-Type: application/json' -d '{"email":"teste@exemplo.com","password":"senha-errada"}'
     ```

     A resposta esperada é `401`, de credencial inválida. Um `400` de validação indicaria que o corpo não chegou à API.

Limites do proxy da Vercel: um rewrite para uma origem externa tem timeout de 120 s (erro `ROUTER_EXTERNAL_TARGET_ERROR`). O tempo para acordar do Render Free, cerca de 1 minuto, cabe nesse limite. A documentação não diz se há limite de tamanho do corpo nesse caso, nem afirma explicitamente que a query string e o corpo são repassados. O passo 5 testa os dois, e a verificação final testa uma foto grande.

## 7. Variáveis de ambiente

**API (Render).** O `shared.config.ts` valida todas na subida; se alguma faltar ou estiver errada, a API não sobe.

| Variável | Exemplo | De onde vem |
| --- | --- | --- |
| `NODE_VERSION` | `24.22.1` | Opcional. Lida pelo Render para fixar o Node (não é usada pelo app). Sem ela, serviços novos usam 24.22.1. |
| `NODE_ENV` | `production` | Aceita `test`, `development` ou `production`. |
| `PORT` | não cadastre | O Render já define `10000`. |
| `JWT_SECRET` | saída do `openssl rand -base64 48` | Gerada por você. Trocá-la invalida os tokens emitidos. |
| `JWT_EXPIRATION_IN` | `1d` | Validade do token. |
| `DATABASE_URL` | `<Internal Database URL>?uselibpqcompat=true&sslmode=require` | Render Postgres, seção 1. No Supabase, o Session pooler com os mesmos parâmetros. |
| `REDIS_URL` | `rediss://default:<senha>@<endpoint>.upstash.io:6379` | Upstash, URL TCP com a senha visível (seção 2). No Render Key Value, seria a Internal URL (`redis://…`). |
| `WEB_ORIGIN` | `https://SEU-PROJETO.vercel.app` | Domínio do projeto na Vercel. |
| `MAIL_HOST` | `smtp.resend.com` | Provedor SMTP. |
| `MAIL_PORT` | `2587` | Porta STARTTLS do Resend, fora da lista de bloqueio do Render Free (não use 465 nem 2465). |
| `MAIL_USER` | `resend` | Provedor SMTP. |
| `MAIL_PASS` | sua API key do Resend | Provedor SMTP. |
| `MAIL_FROM` | `no-reply@seudominio.com.br` | Endereço no domínio verificado. |
| `NODE_EXTRA_CA_CERTS` | `/etc/secrets/<arquivo>` | Só no Supabase, na opção com validação de CA (seção 1). Não use com o Render Postgres. |

**Só na máquina local, para o seed:** `SEED_ADMIN_EMAIL` e `SEED_ADMIN_PASSWORD`.

**Web (Vercel):** nenhuma.

## 8. Verificação final

1. A API responde `401` em `curl -i https://SEU-SERVICO.onrender.com/me`.
2. O rewrite funciona: `curl -i https://SEU-PROJETO.vercel.app/api/me` também responde `401`. Se vier HTML ou 404, a regra de `/api` não está casando.
3. Login: abra `https://SEU-PROJETO.vercel.app/auth`, entre com o Administrator do seed e confira que o dashboard carrega.
4. Link direto: abra `https://SEU-PROJETO.vercel.app/work-orders` numa aba nova e recarregue. Deve abrir o app, não um 404 da Vercel.
5. Ordem de serviço: crie um Cliente, uma Embarcação, uma OS e um serviço nela.
6. Query string: abra a Embarcação. A tela pede `/api/work-orders?vesselId=…&take=10&skip=0`. Se aparecerem OS de outras embarcações, ou nenhuma, a query string não está chegando à API.
7. Foto: envie uma foto real de celular (5 MB ou mais, para testar o corpo grande pelo rewrite) e confira que a imagem aparece.
8. Persistência: no Free, depois de um *Manual Deploy* ou de 15 minutos sem uso, a foto some e a imagem dá 404. É o comportamento esperado enquanto as fotos não forem para o Supabase Storage. Num plano pago com disco, a foto deve continuar lá; se sumir, o disco não está montado em `<diretório de trabalho>/uploads`.
9. Convite: como Administrator interno, envie um convite para um email seu. O email deve chegar em segundos com o link `https://SEU-PROJETO.vercel.app/invitations/accept?secret=…`, e o aceite deve funcionar. No log do Render deve aparecer `invitation_delivered`.
10. Banco: da sua máquina, o `npx prisma migrate status` com a External URL (seção 5) responde `Database schema is up to date!`.

## Problemas comuns

| Sintoma | Causa provável | O que fazer |
| --- | --- | --- |
| A API não sobe: `Invalid application configuration: …` | Variável faltando ou inválida | Confira a tabela da seção 7. Os erros mais comuns: `DATABASE_URL` começando com `postgres://`, `REDIS_URL` sem `redis://`, `WEB_ORIGIN` sem `https://`. |
| `Invalid application configuration` com `"path": ["web", "origin"]` e `received undefined` | `WEB_ORIGIN` não cadastrada no Render | Cadastre a origem do web na Vercel (`https://SEU-PROJETO.vercel.app`, sem caminho). Se o web ainda não estiver no ar, use o endereço que o projeto vai ter e corrija depois. |
| `self-signed certificate…` ao conectar no banco | `sslmode=require` sem `uselibpqcompat=true` | Use `?uselibpqcompat=true&sslmode=require`. No Supabase há também a opção com `NODE_EXTRA_CA_CERTS`. |
| Timeout ou `P1001` com o Render Postgres | Internal URL usada fora do Render (na sua máquina) ou por um serviço de outra região | Na sua máquina, use a External URL. No Render, crie a API na mesma região do banco. |
| `FATAL: No SNI information found` | Conexão externa pelo IP, não pelo nome do host | Use a External URL como o Render mostra. |
| A API para de conectar cerca de 30 dias depois de criar o banco | O Render Postgres Free expirou | Passe o banco para um plano pago. Depois de 14 dias expirado, ele é apagado. |
| Timeout ou `P1001` ao conectar no Supabase | Host da conexão direta (`db.<ref>.supabase.co`, só IPv6) numa rede IPv4, ou projeto Free pausado | Use o Session pooler. No painel do Supabase, confira se o projeto não está pausado. |
| Migration falha com `prepared statement "s0" already exists` | URL do Transaction pooler (porta 6543) | Use a porta 5432 (Session pooler). |
| Migration falha no `citext` (tipo inexistente ou permissão) | Extensão não criada ou fora do `search_path` | No Render, confira que a versão é 13 ou mais nova. No Supabase, habilite `citext` no schema `public` em *Database > Extensions*. Depois, refaça o deploy. |
| Log com `Running build command 'yarn'` e `Running 'yarn start'`, e a subida falha com `/bin/sh: 1: nest: not found` (status 127) | Build Command e Start Command ficaram como `yarn` e `yarn start`, não os da seção 4 | Em *Settings* do serviço, troque pelos comandos da seção 4 e faça um novo deploy (*Manual Deploy*). |
| Build falha com `nest: not found` ou `prisma: not found` | devDependencies omitidas por causa do `NODE_ENV=production` | Build Command com `npm ci --include=dev`. |
| Build falha logo depois de `Applying migration …` | Uma migration falhou, e o `&&` interrompeu o build |
| `Cannot find module '/opt/render/project/src/api/dist/main'`, com `Running build command '… npm run start:prod'` no log | O comando de subida foi colocado no Build Command, e o `nest build` não rodou | Build Command e Start Command como na seção 4. |
| `Could not find Prisma Schema that is required for this command`, com `schema.prisma: file not found` | O Prisma não encontrou o `prisma.config.ts`; aconteceu com o `migrate deploy` no Start Command | Migrations no Build Command, com `--config ./prisma.config.ts`, como na seção 4. | Leia o erro do Prisma no log. Os casos comuns estão nas linhas de banco desta tabela. |
| A primeira requisição demora cerca de 1 minuto | O serviço Free estava desligado por inatividade | Esperado no Free. As requisições seguintes são normais. |
| Convite falha com timeout de conexão no SMTP | Porta 587 ou 465 no Render Free, que bloqueia as duas | `MAIL_PORT=2587`. |
| API fora do ar no fim do mês, com o serviço suspenso | As 750 horas Free do workspace acabaram | Deixe um só serviço Free ligado, ou passe a API para um plano pago. |
| Deploy cancelado ou instância reiniciando sem parar | Health Check Path apontando para uma rota que responde 4xx | Deixe o Health Check Path vazio. |
| Fotos somem depois de um deploy | No Free: disco efêmero (esperado). No pago: disco montado fora de `<diretório de trabalho>/uploads` | No Free, só o Supabase Storage resolve. No pago, rode `pwd` no Shell do Render e ajuste o mount path. |
| Upload dá `413` ou `504` pela Vercel, mas funciona direto no `onrender.com` | Limites do proxy da Vercel (timeout de 120 s; limite de corpo não documentado) | Reduza a foto ou faça o web enviar uploads direto para a API. Isso é mudança de código: URL base da API no web e CORS restrito a `WEB_ORIGIN`. |
| Fila sem conexão, com `WRONGPASS invalid username-password pair` no log | `REDIS_URL` copiada com a senha mascarada (`********`) | Copie de novo a URL TCP da Upstash com a senha visível. |
| `Invalid application configuration` apontando o `REDIS_URL` | URL do endpoint REST da Upstash (`https://…`) no lugar da URL TCP | Use a URL `rediss://default:<senha>@<endpoint>.upstash.io:6379`. |
| Convite fica parado como `queued` | API sem acesso ao Redis (o enfileiramento desiste em 2 s) | Confira o `REDIS_URL` e a região. Depois de corrigir, reinicie a API: a recuperação na subida recoloca os convites na fila. |
| Convite falha no envio | Porta 465, credenciais erradas, domínio não verificado ou SMTP bloqueado pelo plano do host | Porta 2587 (ou 587 num plano pago) com STARTTLS, API key válida, domínio verificado no provedor. |
| Convite falha com `You can only send testing emails to your own email address` | `MAIL_FROM` com o remetente de teste `onboarding@resend.dev` | Verifique um domínio no Resend e use um endereço dele em `MAIL_FROM` (seção 3). |
| Convite falha com erro 403 do Resend | Remetente fora do domínio verificado, ou API key restrita a outro domínio | Confira o domínio do `MAIL_FROM` e a restrição da API key. |
| Link do convite aponta para `localhost` | `WEB_ORIGIN` não foi atualizado | Corrija no Render e faça um novo deploy. |
| 404 da Vercel ao recarregar uma rota do app | Falta a regra `/(.*)` → `/index.html` | Revise o `web/vercel.json`. |
| Pela Vercel, `GET /api/...` devolve o `index.html` (`content-disposition: inline; filename="index.html"`) e `POST /api/sessions` responde `405 Method Not Allowed` | O `web/vercel.json` não está no commit publicado. Sem ele, o preset Angular da Vercel serve o `index.html` para qualquer caminho, e um POST num arquivo estático dá 405 | Faça commit e push do `web/vercel.json` na branch que a Vercel publica, e confira o novo deploy. |
| `/api/...` devolve o `index.html` | Regra de `/api` depois da regra genérica | A regra genérica tem de ser a última. |

## Opção B: levar a API para a Vercel (mudanças de código)

Nada disto foi feito. É o que seria preciso para a API rodar nas Functions da Vercel:

1. **Imagens no Supabase Storage.** O Storage é compatível com S3 e aceita URLs de upload assinadas (`createSignedUploadUrl` e `uploadToSignedUrl`), então o navegador pode enviar a foto direto, sem passar pelo limite de 4,5 MB da Function. Mudanças:
   - o controller de imagens passa a emitir a URL assinada e gravar o caminho do arquivo no Storage em `work_order_service_images.url`;
   - o `RemoveWorkOrderServiceImageUseCase` apaga do Storage em vez de chamar `fs.unlink`;
   - saem o `mkdirSync` e o `useStaticAssets` do `main.ts`;
   - os arquivos que já existem em `/uploads` são migrados.

   No Supabase, uploads simples são indicados até 6 MB (acima disso, upload resumível via TUS), e o limite por arquivo no plano Free é de 50 MB.
2. **Entrega de convite sem worker contínuo.** Opções:
   - (a) uma rota agendada que processa os convites `queued` usando a tabela `invitations`, que já é a fonte da verdade. No Vercel Cron, o Hobby só permite execução diária; o Pro, a cada minuto.
   - (b) enviar dentro da própria requisição com `waitUntil`, que tem o mesmo timeout da Function; as novas tentativas em 5 s e 10 s cabem nele, mas uma falha da instância perde a entrega.
   - (c) manter o worker BullMQ num serviço pequeno à parte, com processo contínuo.

   O `InvitationDeliveryRecovery`, que roda a cada subida, passaria a rodar a cada cold start: deve sair ou ir para a rota agendada.
3. **Banco em modo serverless.** O Supabase indica o Transaction pooler (porta 6543) para serverless, sem prepared statements. As docs do Supabase e do Prisma mandam acrescentar `pgbouncer=true`, mas não explicam como isso se aplica ao `@prisma/adapter-pg`: valide antes. Mantenha o pool pequeno.

## Decisões que ficam com você

- **Onde hospedar a API:** Render Free agora, para demonstração, com fotos efêmeras. Para produção: Render pago com disco, fotos no Supabase Storage, ou a Opção B.
- **Qual Redis:** Upstash Free (em uso; acompanhe o consumo de comandos), Upstash Fixed (recomendado pela própria Upstash para BullMQ) ou Render Key Value (mesma rede da API; o Free não persiste).
- **Provedor SMTP e domínio do remetente.**
- **Plano do banco:** o Render Postgres Free expira 30 dias depois de criado e não tem backup. Antes disso, decida entre um plano pago do Render ou o Supabase (o Free pausa depois de 1 semana sem atividade).
- **SSL do banco:** no Render, TLS sem validar a CA (`uselibpqcompat=true&sslmode=require`), porque a rede privada não suporta `verify-full`. No Supabase, isso ou a CA do Supabase (`NODE_EXTRA_CA_CERTS` e `sslmode=verify-full`).

## Referências

Vercel
- Functions, sistema de arquivos e runtimes: https://vercel.com/docs/functions/runtimes
- Limites das Functions (corpo, duração): https://vercel.com/docs/functions/limitations
- Fluid compute e `waitUntil`: https://vercel.com/docs/fluid-compute
- NestJS na Vercel: https://vercel.com/docs/frameworks/backend/nestjs
- Rewrites: https://vercel.com/docs/rewrites
- `vercel.json`: https://vercel.com/docs/project-configuration/vercel-json
- Limites (timeout de proxy de 120 s): https://vercel.com/docs/limits
- Frameworks de frontend (Angular): https://vercel.com/docs/frameworks/frontend
- Gerenciadores de pacote (comando de instalação): https://vercel.com/docs/package-managers
- Configuração do build (devDependencies): https://vercel.com/docs/builds/configure-a-build
- Monorepos e Root Directory: https://vercel.com/docs/monorepos
- Versões de Node.js: https://vercel.com/docs/functions/runtimes/node-js/node-js-versions
- Redis (Vercel KV descontinuado): https://vercel.com/docs/redis
- Variáveis de ambiente: https://vercel.com/docs/environment-variables
- Cron Jobs (limites por plano): https://vercel.com/docs/cron-jobs/usage-and-pricing

Supabase
- Conexão com o Postgres (direta, session, transaction): https://supabase.com/docs/guides/database/connecting-to-postgres
- Prisma no Supabase: https://supabase.com/docs/guides/database/prisma
- SSL: https://supabase.com/docs/guides/platform/ssl-enforcement
- Add-on IPv4: https://supabase.com/docs/guides/platform/ipv4-address
- Extensões: https://supabase.com/docs/guides/database/extensions
- Redis Wrapper: https://supabase.com/docs/guides/database/extensions/wrappers/redis
- Queues (pgmq): https://supabase.com/docs/guides/queues
- Storage compatível com S3: https://supabase.com/docs/guides/storage/s3/compatibility
- Uploads simples e assinados: https://supabase.com/docs/guides/storage/uploads/standard-uploads
- Preços (pausa do Free, limite de upload): https://supabase.com/pricing

Prisma 7
- Referência do `prisma.config.ts`: https://www.prisma.io/docs/orm/reference/prisma-config-reference
- Upgrade para o 7 (SSL com node-pg, `.env`): https://www.prisma.io/docs/guides/upgrade-prisma-orm/v7
- PostgreSQL: https://www.prisma.io/docs/orm/v7/core-concepts/supported-databases/postgresql
- `migrate deploy` em produção: https://www.prisma.io/docs/orm/v7/prisma-client/deployment/deploy-database-changes-with-prisma-migrate
- Seed: https://www.prisma.io/docs/orm/v7/prisma-migrate/workflows/seeding
- PgBouncer: https://www.prisma.io/docs/orm/v7/prisma-client/setup-and-configuration/databases-connections/pgbouncer
- Requisitos de sistema: https://www.prisma.io/docs/orm/v7/reference/system-requirements

Redis e BullMQ
- BullMQ na Upstash: https://upstash.com/docs/redis/integrations/bullmq
- Conectar cliente na Upstash: https://upstash.com/docs/redis/howto/connectclient
- Eviction na Upstash: https://upstash.com/docs/redis/features/eviction
- Preços da Upstash: https://upstash.com/pricing/redis
- BullMQ em produção: https://docs.bullmq.io/guide/going-to-production
- Conexões no BullMQ: https://docs.bullmq.io/guide/connections

Render
- Web services (porta, bind): https://render.com/docs/web-services
- Persistent disks: https://render.com/docs/disks
- Plano Free: https://render.com/docs/free
- Versão do Node: https://render.com/docs/node-version
- Key Value: https://render.com/docs/key-value
- Render Postgres (criar, conectar, TLS, acesso externo): https://render.com/docs/postgresql-creating-connecting
- Extensões do Render Postgres: https://render.com/docs/postgresql-extensions
- Pre-deploy command: https://render.com/docs/deploys
- Monorepo e Root Directory: https://render.com/docs/monorepo-support
- Variáveis e Secret Files: https://render.com/docs/configure-environment-variables
- Health checks: https://render.com/docs/health-checks
- Shell: https://render.com/docs/ssh
- Planos de instância: https://render.com/docs/compute-plans
- Build pipeline (minutos e máquina de build): https://render.com/docs/build-pipeline
- Regiões: https://render.com/docs/regions

SMTP e npm
- `@nestjs/mail` (SMTP, STARTTLS, erros): https://docs.nestjs.com/application/mail
- Resend via SMTP: https://resend.com/docs/send-with-smtp
- Resend, domínios e regiões: https://resend.com/docs/dashboard/domains/introduction
- Resend, API keys: https://resend.com/docs/dashboard/api-keys/introduction
- Resend, preços e limites: https://resend.com/pricing
- Railway, rede de saída (SMTP por plano): https://docs.railway.com/reference/outbound-networking
- npm `omit` com `NODE_ENV=production`: https://docs.npmjs.com/cli/v11/using-npm/config#omit
