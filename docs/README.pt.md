# Lagar de Azeite Exemplo

Loja do lagar de azeite de Vila Exemplo: páginas de conteúdo geradas com
[Eleventy (11ty)](https://www.11ty.dev/) e uma aplicação
[Express](https://expressjs.com/) com [Prisma](https://www.prisma.io/) para
contas, encomendas e painel de gestão. Todos os templates são Nunjucks e são
partilhados pelos dois.

## Como correr

```bash
npm install                # só na primeira vez
cp .env.example .env       # e ajustar os valores
npm run setup              # migrações + cliente Prisma + seed + build
npm run dev                # servidor em http://localhost:3000
npm test                   # a suite completa
```

`npm run setup` faz de uma vez o que antes eram quatro comandos. Para os correr
à parte: `npm run prisma:migrate`, `npm run prisma:generate`, `npm run seed`,
`npm run build`.

A conta de administrador criada pelo seed vem em `.env`
(`ADMIN_EMAIL` / `ADMIN_PASSWORD`) — **mude a password no primeiro acesso**.

`npm run build` continua a gerar as páginas de conteúdo e os assets em `_site/`,
mas o site já não é publicável como HTML estático: a loja, o carrinho, o
checkout, a área de cliente e o painel precisam do servidor Node.

> **`npm start` não faz build.** `/assets` é servido a partir de `_site/assets` e
> as páginas de texto do fallback `_site`. Qualquer ficheiro novo em
> `src/assets/**` ou `src/paginas/*.md` só existe depois de `npm run build` —
> caso contrário dá 404 em silêncio, o que se parece com um erro de código.
> Em desenvolvimento usar sempre `npm run dev`.

## Publicar em produção (HTTPS)

O site serve **exclusivamente HTTPS** em produção. O Node fica atrás de um
proxy TLS e `app.set("trust proxy", 1)` (uma camada) é o que lhe permite
confiar no `X-Forwarded-Proto` para saber se o pedido era seguro.

`servidor/middleware/https.js` redireciona GET/HEAD com 308 e **recusa**
qualquer outro método em HTTP simples: um POST em claro já expôs o corpo e os
cookies, e redirecioná-lo só disfarçaria isso.

### Nginx

```nginx
server {
  listen 443 ssl http2;
  server_name lagar.example www.lagar.example;

  location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_set_header Host              $host;
    proxy_set_header X-Real-IP         $remote_addr;
    proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;   # sem isto, redirect infinito
  }
}
```

```bash
sudo certbot --nginx -d lagar.example -d www.lagar.example
systemctl status certbot.timer      # renovação automática
```

### Variáveis de ambiente

```bash
NODE_ENV=production
APP_URL="https://lagar.example"        # tem de ser https; o arranque falha se não for
COOKIE_SECRET="$(openssl rand -base64 48)"    # nunca o valor de omissão
```

### Ordem do deploy

```bash
npm ci
npx prisma migrate deploy --schema servidor/prisma/schema.prisma
npm run build          # obrigatório: gera _site/ com assets e páginas de texto
npm start
```

### Notas

- **HSTS** é enviado só em produção, com `preload`. Enviar o cabeçalho é
  inofensivo; submeter o domínio a [hstspreload.org](https://hstspreload.org) é
  uma **porta de sentido único** — só o fazer com o domínio e todos os
  subdomínios estabilizados em HTTPS.
- **Cookies com prefixo `__Host-`** em produção (exige `Secure`, `Path=/` e
  ausência de `Domain` — que os três cookies já cumprem). O primeiro deploy
  depois desta mudança **termina todas as sessões abertas**.
- **Retenção de dados:** agendar `npm run limpeza` uma vez por dia
  (ver `scripts/limpeza.js`). Sem isso, sessões e tokens expirados acumulam-se
  para sempre.
- **Backups:** `sqlite3 dev.db ".backup copia.db"`. Antes de tráfego a sério,
  ponderar PostgreSQL: SQLite com webhooks concorrentes dá `SQLITE_BUSY`.

## Segurança

O que já está feito, e onde:

| Medida | Onde |
|---|---|
| HTTPS obrigatório, HSTS com preload | `middleware/https.js`, `index.js` |
| CSP sem `unsafe-inline` (nem scripts nem handlers) | `index.js` |
| Cookies assinados, `HttpOnly`, `SameSite=Lax`, `__Host-` | `lib/sessao.js`, `lib/carrinho.js`, `middleware/csrf.js` |
| Sessões opacas, guardadas só em SHA-256 | `lib/sessao.js` |
| CSRF double-submit em todos os métodos que escrevem | `middleware/csrf.js` |
| Validação de entrada com zod (`req.dados`, nunca `req.body`) | `middleware/validacao.js` |
| RBAC nas páginas e na API | `middleware/autenticacao.js` |
| bcrypt custo 12, mínimo 10 caracteres | `lib/password.js` |
| Limitador global + apertado no checkout e no login | `index.js`, `rotas/auth.js` |
| Bloqueio por conta após 10 falhas em 15 min | `lib/tentativas.js` |
| Sessão anónima destruída no login (fixação de sessão) | `rotas/auth.js` |
| Sessões revogadas ao mudar papel, password ou desativar | `lib/sessao.js`, `rotas/painel.js` |
| Último administrador não pode ser despromovido nem apagado | `lib/papeis.js` |
| Preços e portes sempre recalculados no servidor | `lib/carrinho.js`, `lib/envio.js`, `rotas/checkout.js` |
| Número de encomenda por contador atómico, com auto-correção | `lib/numeracao.js` |
| Reserva de stock atómica (`WHERE stock >= qtd`) | `lib/stock.js` |
| Assinatura verificada e idempotência nos webhooks | `rotas/webhooks/`, `EventoWebhook` |
| Chave anti-phishing comparada em tempo constante | `lib/pagamentos/ifthenpay.js` |
| Montante reconfirmado antes de marcar como paga | `lib/pagamentos/nucleo.js` |
| Acesso sem sessão só por token em SHA-256 (guest, faturas) | `lib/tokens.js`, `rotas/publico.js` |
| Encomendas de convidado só reclamadas com o token, não pelo email | `rotas/auth.js` |
| PDFs de faturas fora dos estáticos, servidos com verificação | `rotas/publico.js` |
| Erros de negócio separados de avarias (nunca vazam internos) | `index.js` |
| Auditoria das operações do painel | `lib/auditoria.js`, `/painel/auditoria` |
| Logs sem PII (nunca o objeto de erro, nunca `req.body`) | `index.js` |
| Retenção de dados | `scripts/limpeza.js` |

**Dados de cartão nunca passam por este código.** Se alguma vez isso mudar, o
âmbito PCI-DSS muda com ele.

### Cookies e RGPD

O site define apenas três cookies, todos estritamente necessários (`sessao`,
`carrinho`, `csrf`) — não há analítica nem publicidade. Nos termos do artigo
5.º, n.º 3, da Lei n.º 41/2004, **não é exigível um banner de consentimento**.
O mapa do OpenStreetMap na página de contactos só é carregado depois de um
clique explícito, por ser conteúdo de terceiros.

No dia em que houver analítica ou marketing, é preciso: banner de consentimento
prévio, atualizar `src/paginas/politica-de-cookies.md` e acrescentar as origens
ao CSP.

### Passar para PostgreSQL

Trocar `provider` para `"postgresql"` em `servidor/prisma/schema.prisma`,
apontar `DATABASE_URL` para o servidor e correr `npm run prisma:migrate`.
Os campos `papel`, `estado` e `metodoEntrega` são `String` porque o SQLite não
suporta enums no Prisma; em PostgreSQL podem passar a enum sem mexer no código.

## O que falta configurar

```bash
npm run diagnostico
```

Diz, num sítio só, o que está pronto e o que falta: dados da empresa ainda por
substituir, meios de pagamento ligados, faturação, email/SMS e segredos de
produção. **Nunca imprime o valor de um segredo** — só se está presente.

Os `✗` impedem a loja de funcionar corretamente em produção e fazem o comando
sair com código 1, para poder travar um deploy. Os `!` são avisos: o site
funciona, mas com menos do que podia.

## Ver e editar a base de dados no navegador

```bash
npm run studio
```

Abre o **Prisma Studio** em <http://localhost:5555>: todas as tabelas, com
filtros, edição em linha e navegação pelas relações (de uma encomenda para as
suas linhas, pagamentos, faturas e notificações).

É a ferramenta certa para inspecionar e corrigir dados pontualmente. **Não é
um painel de gestão** e não conhece as regras da aplicação:

- não valida nada — pôr `estado` a `"ENVIADO"` (em vez de `ENVIADA`) passa, e
  só se descobre quando a página do cliente deixar de mostrar o rastreio;
- não regista auditoria — o painel regista quem fez o quê, isto não;
- não envia notificações — mudar o estado aqui não avisa o cliente.

Para o trabalho do dia a dia use `/painel`. Guarde o Studio para diagnóstico.

> **Nunca o exponha à internet.** Não tem autenticação nenhuma: quem lhe chegar
> lê e escreve tudo, incluindo moradas e NIF de clientes. Em produção, use um
> túnel SSH em vez de abrir a porta:
> `ssh -L 5555:localhost:5555 utilizador@servidor`.

## Papéis e permissões

| Papel | O que pode fazer |
|---|---|
| `ADMIN` | Tudo: utilizadores, produtos e preços, encomendas, reembolsos, relatórios, definições, auditoria |
| `TRABALHADOR` | Ver todas as encomendas e detalhes de entrega, e mudar o estado. Sem acesso a preços nem a utilizadores |
| `CLIENTE` | Registar-se, gerir o perfil, encomendar e ver o seu histórico |

As regras estão em `servidor/middleware/autenticacao.js` e são aplicadas nas
páginas e na API. A navegação só esconde opções — não é ela que protege nada.

Em `/painel/utilizadores` o administrador promove e despromove qualquer conta
num clique (cliente ↔ trabalhador ↔ admin). As duas regras que os guardas em
`servidor/lib/papeis.js` impõem, em **todos** os caminhos que mexem no papel ou
no estado de uma conta:

1. Um admin não se pode despromover nem desativar a si próprio.
2. O **último administrador ativo** não pode ser despromovido, desativado nem
   apagado — isso trancaria o painel sem forma de recuperar pela aplicação.

Mudar o papel revoga todas as sessões abertas da conta afetada: as que existiam
foram autorizadas com o papel antigo.

## Métodos de entrega

O checkout tem levantamento no local (0 €) e entrega por transportadora, cujo
custo está na tabela `Configuracao` e é editável em `/painel/definicoes`
(5,00 € de origem). O subtotal, os portes e o total são sempre calculados no
servidor e ficam gravados na encomenda, tal como o preço unitário de cada
artigo — mudar um preço no painel não reescreve encomendas antigas.

Os portes da transportadora são calculados por **escalão de peso e zona de
destino**. A zona sai do código postal (9000–9399 Madeira, 9400–9999 Açores, o
resto Continente; um código inválido cai em Continente — os portes nunca devem
ser a razão pela qual um checkout falha). O peso vem do campo `pesoGramas` de
cada produto, nunca do cliente.

Os escalões vivem na tabela `TarifaEnvio` e editam-se em `/painel/definicoes`,
tal como o suplemento por quilo extra e o limiar de envio grátis por zona.
Sem escalões definidos, cai no custo único de recurso guardado em
`Configuracao` — uma base de dados por migrar continua a fechar encomendas.

**Para ligar a API de uma transportadora a sério** (etiquetas, tracking
automático), a alteração é toda dentro de `calcularCustoEnvio()` em
`servidor/lib/envio.js`. As rotas, o checkout e as vistas não precisam de mudar.

Os valores semeados são de exemplo — **substituir pela tabela real da
transportadora** e confirmar os pesos reais das garrafas engarrafadas.

### Expedição e rastreio

Em `/painel/encomendas/<id>` há um formulário de **expedição**: escolhe-se a
transportadora, escreve-se o código de rastreio e, ao guardar, a encomenda
passa a `ENVIADA` e o cliente recebe email e SMS com o link de seguimento.

É um passo só de propósito. Separar "pôr o código" de "marcar como enviada"
garantia que, mais cedo ou mais tarde, saía um aviso de envio sem código
nenhum — por isso `POST /painel/encomendas/:id/estado` **recusa** passar a
`ENVIADA` sem código de rastreio e manda usar este formulário.

As transportadoras e os respetivos URLs de seguimento estão em
`servidor/lib/transportadoras.js` (CTT, CTT Expresso, DPD, GLS, Nacex, DHL e
"Outra", que mostra o código sem link). Acrescentar uma é acrescentar uma
entrada nesse objeto.

## Stock

Desligado por omissão em cada produto: com `gerirStock` a `false`, quem manda é
o `disponivel` de sempre e nada muda. Ligado em `/painel/produtos/<id>`, cada
compra desconta e o produto aparece como esgotado a zero.

A reserva é feita **dentro da transação que cria a encomenda**, com um
`updateMany` condicional (`WHERE stock >= quantidade`). A condição e a subtração
são a mesma operação atómica na base de dados — duas pessoas a comprar a última
garrafa não ficam ambas com ela. Quem chegar tarde recebe **409** com uma
mensagem, não um 500.

O stock volta ao catálogo quando a encomenda é cancelada, quando o pagamento
falha, e quando o gateway recusa arrancar o pagamento.

## Pagamentos

Três meios, cada um atrás de um adaptador em `servidor/lib/pagamentos/`:

| Meio | Fornecedor | Como decorre |
|---|---|---|
| Cartão | Stripe | Redireciona para as páginas da Stripe |
| MB WAY | Ifthenpay | Pedido no telemóvel; o cliente fica no nosso site |
| Multibanco | Ifthenpay | Entidade + referência, mostradas e enviadas por email/SMS |

**Sem chaves configuradas, o método não aparece no checkout.** Se nenhum
estiver configurado, o checkout volta ao fluxo antigo ("combinamos o
pagamento") e a suite de testes corre sem contas em fornecedor nenhum.

Acrescentar um meio de pagamento é acrescentar um objeto a `METODOS` em
`servidor/lib/pagamentos/index.js` com `configurado()` e `iniciar()`. O
checkout, as vistas e os webhooks não precisam de saber quantos existem.

### Duas invariantes que não podem ser quebradas

1. **O que se cobra vem da encomenda gravada**, nunca do carrinho nem do
   formulário. O fornecedor cobra o que ficou na base de dados; não é ele a
   fonte de verdade dos preços.
2. **O estado `PAGA` só é escrito por um webhook autenticado**, e só depois de
   confirmar que o montante recebido bate certo com o total da encomenda. A
   página de regresso do pagamento nunca marca nada como pago.

### Webhooks

| Fornecedor | Endpoint | Autenticação |
|---|---|---|
| Stripe | `/webhooks/stripe` | Assinatura HMAC do corpo cru |
| Ifthenpay | `/webhooks/ifthenpay` | Chave anti-phishing partilhada |

Ambos são montados **antes de tudo** em `servidor/index.js` — antes do
`express.json()`, do `cookieParser`, do CSRF e dos limitadores de pedidos. Um
403 de CSRF ou um 429 perderiam a confirmação de um pagamento em silêncio.

O Ifthenpay não assina o corpo, o que obriga a três cuidados: a chave é
comparada em **tempo constante**, o pagamento é localizado pelo `requestId` (e
não por nada que o corpo diga sobre montantes), e o montante é **reconfirmado**
contra a encomenda antes de a marcar como paga. Sem esse último passo, quem
descobrisse a chave fechava encomendas por um cêntimo.

Configurar o callback no backoffice do Ifthenpay como:

```
https://SEU-DOMINIO/webhooks/ifthenpay?key=CHAVE&requestId=[REQUESTID]&valor=[VALOR]
```

A idempotência é partilhada pelos dois (tabela `EventoWebhook`): o identificador
do evento é a chave primária, por isso uma repetição falha com P2002 em vez de
processar duas vezes. O Ifthenpay não numera os callbacks, por isso o id é
sintetizado a partir do que identifica o pagamento.

### Pôr a Stripe a funcionar (cartão)

O cartão usa **Stripe Checkout alojado**: o cliente é redirecionado para
`checkout.stripe.com` e volta. **Nenhum campo de cartão é alguma vez renderizado
por esta aplicação** — é isso que mantém o âmbito PCI-DSS em **SAQ-A**, o
questionário mais curto. Passar a Elements ou a Checkout incorporado empurra o
âmbito para SAQ-A-EP; qualquer campo de cartão servido por este código quebra a
premissa.

#### Onde vive o quê

| Ficheiro | Responsabilidade |
|---|---|
| `servidor/lib/stripe.js` | Cliente partilhado (ou `null` sem chave) |
| `servidor/lib/pagamentos/stripe.js` | Adaptador: criar sessões de Checkout |
| `servidor/lib/pagamentos/nucleo.js` | Marcar como pago (comum a todos os fornecedores) |
| `servidor/lib/pagamentos/index.js` | Registo dos meios disponíveis |
| `servidor/rotas/webhooks/stripe.js` | Receber e verificar eventos |
| `servidor/rotas/checkout.js` | Criar a encomenda e arrancar o pagamento |

#### Passos

1. Criar conta em [stripe.com](https://dashboard.stripe.com) e completar a
   verificação da entidade (NIF, IBAN). **O modo de teste funciona de imediato,
   mas a ativação para modo real demora dias — começar cedo.**
2. Copiar `sk_test_…` e `pk_test_…` de *Developers → API keys* para o `.env`.
3. Webhooks em desenvolvimento:
   ```bash
   stripe login
   stripe listen --forward-to localhost:3000/webhooks/stripe
   ```
   Copiar o `whsec_…` que o comando imprime para `STRIPE_WEBHOOK_SECRET`
   (é **diferente** do segredo do endpoint da consola). Testar com
   `stripe trigger payment_intent.succeeded`.
4. Cartões de teste: `4242 4242 4242 4242` (sucesso),
   `4000 0025 0000 3155` (desafio 3-D Secure), `4000 0000 0000 9995` (recusado).
5. Em produção, criar o endpoint `https://<dominio>/webhooks/stripe` e subscrever
   exatamente estes eventos:
   `checkout.session.completed`, `checkout.session.async_payment_succeeded`,
   `checkout.session.async_payment_failed`, `payment_intent.succeeded`,
   `payment_intent.payment_failed`, `charge.refunded`, `charge.dispute.created`.
   Copiar o segredo desse endpoint.
6. Configurar a marca, o descritivo no extrato e o recibo por email na consola.
7. Só depois trocar para as chaves live.

#### Reembolsos

Em `/painel/encomendas/<id>`, um admin pode reembolsar total ou parcialmente. A
chamada é feita à Stripe; o estado final da encomenda é escrito pelo webhook
`charge.refunded`, para haver uma só fonte de verdade. Toda a operação fica em
`/painel/auditoria`.

### Pôr o Ifthenpay a funcionar (MB WAY e Multibanco)

1. Abrir conta em [ifthenpay.com](https://www.ifthenpay.com) — exige NIF e IBAN
   da empresa. **A ativação demora dias: começar cedo.**
2. No backoffice, copiar para o `.env`:
   - a **MB WAY Key** → `IFTHENPAY_MBWAY_KEY`
   - a **Multibanco Key** (entidade + subentidade) → `IFTHENPAY_MULTIBANCO_KEY`
   - definir uma **chave anti-phishing** → `IFTHENPAY_ANTI_PHISHING_KEY`
3. Configurar o callback, exatamente com esta forma:
   ```
   https://SEU-DOMINIO/webhooks/ifthenpay?key=CHAVE&requestId=[REQUESTID]&valor=[VALOR]
   ```
   Os `[MARCADORES]` são literais — o Ifthenpay é que os substitui.
4. `IFTHENPAY_VALIDADE_DIAS` (3 de origem) é o prazo da referência Multibanco.
   **Não pôr a 0** em produção: uma referência sem fim de vida fica cobrável
   para sempre, o que estraga a contabilidade e prende stock.

Notas de comportamento, que valem a pena saber antes de testar:

- **MB WAY só aparece a quem tem telemóvel português.** Um número estrangeiro
  não recebe o pedido, por isso o método é escondido em vez de falhar depois.
- **O Multibanco é assíncrono.** A encomenda fica `PENDENTE` até ao callback,
  que pode chegar dias depois. Nenhum dos dois redireciona para fora do site:
  as instruções ficam na página da encomenda e vão também por email e SMS.
- O pedido MB WAY **caduca em poucos minutos**; a página da encomenda deixa
  então de mostrar as instruções e volta a permitir escolher como pagar.

### Pôr o InvoiceXpress a funcionar (faturação)

1. Conta em [invoicexpress.com](https://www.invoicexpress.com), com os dados
   fiscais da empresa e a série de faturação configurada.
2. `INVOICEXPRESS_CONTA` é o subdomínio (`SUACONTA.app.invoicexpress.com`) e
   `INVOICEXPRESS_API_KEY` está em *Definições → Integrações → API*.
3. Enquanto testa, ponha `INVOICEXPRESS_FINALIZAR=0`: os documentos ficam em
   rascunho. **Finalizar é irreversível** — um documento finalizado só se anula
   com nota de crédito.
4. Confirmar `IVA_PERCENTAGEM` (6 para o azeite no Continente).

### Pôr a Twilio a funcionar (SMS e WhatsApp)

1. Conta em [twilio.com](https://www.twilio.com); `TWILIO_ACCOUNT_SID` e
   `TWILIO_AUTH_TOKEN` estão na consola.
2. `TWILIO_REMETENTE` aceita três formas: um número comprado (`+351…`), um
   **remetente alfanumérico** (`LagarEx`) ou um *Messaging Service* (`MG…`).
   O alfanumérico é o mais barato em Portugal — mas não recebe respostas, por
   isso as mensagens dizem sempre para responder ao email.
3. Para WhatsApp: `SMS_CANAL="WHATSAPP"` e `TWILIO_WHATSAPP_REMETENTE`. Repare
   que o WhatsApp Business exige modelos de mensagem aprovados para conversas
   iniciadas pela empresa — o que estas notificações são.

## Faturação

Emitida automaticamente quando o pagamento é confirmado.
`FATURACAO_FORNECEDOR` escolhe o caminho:

- **`AUTO`** (omissão) — InvoiceXpress se estiver configurado; senão, PDF local.
- **`INVOICEXPRESS`** — certificado. Se falhar, gera o PDF local como rede de
  segurança e regista o motivo, para que alguém reemita.
- **`LOCAL`** — só PDF próprio. Não usar em produção.

> ⚠️ **Em Portugal, a emissão de faturas a consumidores exige software
> certificado pela AT** (Portaria 363/2010). O PDF gerado por
> `servidor/lib/faturacao/local.js` **não é certificado**, não tem ATCUD nem
> código QR, e sai marcado como provisório com o número prefixado por `PROV`.
> Serve para desenvolvimento e como comprovativo quando o fornecedor está em
> baixo — não substitui a certificação.

O PDF é gerado sem dependências (`servidor/lib/faturacao/pdf.js`, ~150 linhas):
o documento é texto numa página A4 com as fontes standard do PDF. Os PDFs ficam
em `FATURAS_DIR` (por omissão `dados/faturas/`), **fora** do que o
`express.static` serve — o acesso passa sempre por `/faturas/:id`, que verifica
o token ou a sessão. Essa pasta contém dados pessoais: está no `.gitignore` e
deve entrar nas cópias de segurança.

`IVA_PERCENTAGEM` é 6 (taxa reduzida do azeite no Continente). Os preços do
catálogo são **com IVA incluído**; a fatura decompõe-nos, atribuindo os
cêntimos de arredondamento à base para que base + IVA dê sempre exactamente o
total.

## Notificações (email e SMS/WhatsApp)

Um ponto de saída único, `servidor/lib/notificacoes/`, com o texto de cada
evento em `modelos.js` — email e SMS saem dos mesmos dados, para que não haja
um caminho em que o cliente recebe a referência por email e outra coisa por SMS.

| Evento | Quando | Leva |
|---|---|---|
| `ENCOMENDA_CRIADA` | Ao finalizar | Total e, se pendente, os dados MB WAY / Multibanco |
| `PAGAMENTO_CONFIRMADO` | Webhook do pagamento | Confirmação e link da encomenda |
| `FATURA_EMITIDA` | Após a fatura | Link direto para o PDF |
| `ENCOMENDA_EXPEDIDA` | Ao expedir | Transportadora e link de rastreio |
| `PRONTA_LEVANTAMENTO` | Estado no painel | Morada e horário do lagar |

Três garantias:

1. **Nunca lança.** Quem chama isto são o checkout e os webhooks de pagamento.
   Um gateway de SMS em baixo não pode fazer um pagamento confirmado parecer
   falhado, nem provocar um 500 que faça o fornecedor repetir o evento em ciclo.
2. **Tudo fica registado** na tabela `Notificacao`, visível na página da
   encomenda no painel. É o que permite responder a "o cliente diz que não
   recebeu a referência".
3. **Não repete.** O `@@unique([encomendaId, canal, evento])` torna "já foi
   enviado?" num `create` que falha com P2002 — um webhook repetido não gera um
   segundo SMS.

Sem `SMTP_HOST` os emails vão para a consola (só em desenvolvimento); sem
credenciais Twilio, os SMS também, e ficam registados como `IGNORADA`.
`SMS_CANAL="WHATSAPP"` usa o mesmo mecanismo pelo WhatsApp Business da Twilio.

## Checkout

- **Com ou sem conta.** Sem conta, a encomenda guarda o contacto e um token de
  acesso; o link vai por email e SMS. O id da encomenda **nunca** chega para a
  ver — é preciso o token, ou uma sessão que seja dona dela.
- **Email confirmado duas vezes**, com sugestão de correção de gralhas comuns
  no domínio (`gmial.com` → `gmail.com`). A sugestão nunca é aplicada sozinha.
- **Telemóvel obrigatório**, normalizado para E.164 (`+351912345678`). É o
  formato que os gateways exigem, e é o que torna o MB WAY elegível.
- **NIF opcional**, validado pelo dígito de controlo (módulo 11) — um NIF
  inválido só seria descoberto quando o software de faturação recusasse o
  documento, ou seja, depois de o cliente já ter pago.
- **Morada de faturação independente**, opcional. Ou está completa, ou não
  existe: uma morada pela metade é recusada pelo software de faturação.
- **Aceitação dos termos obrigatória**, gravada com data e versão
  (`TERMOS_VERSAO`) — é isso que a torna demonstrável.
- **Newsletter opcional**, guardada também no perfil de quem tem conta.

Quem compra sem conta pode criar uma depois, a partir da página da encomenda.
A encomenda só é reclamada se apresentar o **token** — reclamar apenas pelo
email daria a quem se registasse com o endereço de outra pessoa o histórico de
compras dessa pessoa.

## Estrutura

```
src/
├── _data/                  Conteúdo editável sem tocar em HTML
│   ├── site.json           Nome, contactos, morada, empresa, menu, rodapé
│   ├── carrossel.json      Slides do topo da homepage
│   └── produtos.json       Semente do catálogo (a fonte de verdade é a BD)
│
├── _includes/
│   ├── layouts/
│   │   ├── base.njk        Esqueleto HTML: <head>, header, main, footer
│   │   └── pagina.njk      Layout das páginas de texto (usa base.njk)
│   ├── partials/
│   │   ├── header.njk      Cabeçalho + navegação
│   │   └── footer.njk      Rodapé
│   └── components/         Macros reutilizáveis
│       ├── botao.njk  hero.njk  carrossel.njk
│       ├── cartao-produto.njk  grelha-produtos.njk
│       └── contactos.njk  cabecalho-pagina.njk
│
├── paginas/                Páginas de texto (herdam layout de paginas.json)
│   ├── origem.md  o-lagar.md
│   ├── faqs.md  envios-e-devolucoes.md  politica-de-reembolso.md
│   └── aviso-legal.md  politica-de-privacidade.md
│       politica-de-cookies.md  termos-e-condicoes.md
│
└── assets/
    ├── css/                ver secção seguinte
    ├── js/menu.js          Menu mobile
    ├── js/carrossel.js     Rotação e controlos do carrossel da homepage
    ├── js/mapa.js          Carrega o mapa do OpenStreetMap depois do clique
    ├── js/confirmar.js     Confirmação em formulários destrutivos (painel)
    ├── js/checkout.js      Morada condicional + estimativa de portes
    ├── js/alternar.js      Blocos condicionais (data-controla / data-*)
    └── img/                Imagens (os SVG são placeholders — substituir)

servidor/
├── index.js                App Express: vistas, estáticos, routers
├── config.js               Variáveis de ambiente
├── prisma/
│   ├── schema.prisma       Modelos e migrações
│   └── seed.js             Produtos, portes e admin inicial
│
├── lib/
│   ├── prisma.js  password.js  sessao.js  tentativas.js
│   ├── tokens.js           Tokens de acesso sem sessão (guest, faturas)
│   ├── dinheiro.js  precos.js   Cêntimos e preço por litro (obrigação UE)
│   ├── validacoes.js       Telefone E.164, NIF, código postal, email
│   ├── carrinho.js  envio.js  stock.js
│   ├── numeracao.js        Números de encomenda (contador + auto-correção)
│   ├── transportadoras.js  Links de rastreio por transportadora
│   ├── papeis.js  auditoria.js  email.js
│   ├── pagamentos/         index (registo) · nucleo · stripe · ifthenpay
│   ├── faturacao/          indice · local (PDF) · invoicexpress · pdf · comum
│   └── notificacoes/       indice (orquestra) · modelos (textos) · sms
│
├── middleware/             autenticacao (RBAC), csrf, validacao, https
├── rotas/                  loja, auth, carrinho, checkout, conta, painel,
│                           publico (encomenda/fatura por token), api/,
│                           webhooks/{stripe,ifthenpay}
└── vistas/                 Páginas dinâmicas (reutilizam src/_includes)

dados/faturas/              PDFs de faturas (fora do git; fazer backup)
scripts/limpeza.js          Retenção de dados (correr em cron, diariamente)

testes/                     node:test + supertest
```

A homepage, `/comprar` e `/azeite/<slug>/` são servidas pelo Express a partir da
base de dados. O Eleventy gera apenas `/origem/`, `/o-lagar/` e os assets.

## Organização do CSS

Só `main.css` é ligado ao HTML; importa as restantes folhas pela ordem de
especificidade (do mais genérico para o mais específico):

```
assets/css/
├── main.css                Índice — só @import, sem regras
├── base/
│   ├── reset.css           Reset mínimo
│   ├── tokens.css          Variáveis: cores, tipos, espaços, medidas
│   └── tipografia.css      Estilos globais de texto
├── layout/
│   ├── pagina.css          Esqueleto header/main/footer
│   ├── container.css       Larguras máximas e margens
│   ├── grelha.css          Grelhas reutilizáveis
│   ├── painel.css          Painel de gestão e sub-navegação
│   ├── site-header.css
│   └── site-footer.css
├── components/             Um ficheiro por componente (BEM)
│   ├── botao.css  eyebrow.css  hero.css  carrossel.css  section.css
│   ├── cartao-produto.css  cabecalho-pagina.css  contactos.css
│   ├── produto.css  prose.css
│   └── formulario.css  tabela.css  alerta.css  resumo.css
└── utils/
    ├── acessibilidade.css  .visually-hidden, .skip-link
    └── helpers.css         Utilitários pontuais
```

Regras de convivência:

1. **Todas as cores, espaços e tamanhos vêm de `base/tokens.css`.** Mudar a marca
   deve resumir-se a editar esse ficheiro.
2. **Nomes em BEM**: `.bloco`, `.bloco__elemento`, `.bloco--variante`, estado `.is-*`.
3. **Um componente = um ficheiro CSS + (se tiver marcação) um macro em
   `_includes/components/`.** Ao criar um novo, acrescentar o `@import` em `main.css`.

## Tarefas comuns

**Adicionar um produto** — em `/painel/produtos` (admin). A homepage, a página
`/comprar` e a página própria em `/azeite/<slug>/` aparecem logo, sem rebuild.
`src/_data/produtos.json` só serve para semear uma base de dados nova.

**Mudar um preço ou o custo de envio** — `/painel/produtos` e
`/painel/definicoes`. Só afeta encomendas novas.

**Mudar contactos ou menu** — `src/_data/site.json`.

**Adicionar uma página de texto** — criar um `.md` em `src/paginas/` com
`title`, `subtitulo` e `eyebrow` no front matter, e juntar a entrada ao array
`navegacao` em `site.json`.

**Substituir as imagens** — colocar os ficheiros reais em `src/assets/img/`,
actualizar o caminho de cada produto em `/painel/produtos` e o do hero em
`servidor/vistas/loja/inicio.njk`. Os SVG actuais são marcadores de posição.

**Enviar emails a sério** — definir `SMTP_HOST` e companhia no `.env`. Sem isso,
`servidor/lib/email.js` escreve na consola em desenvolvimento e **falha o
arranque do envio em produção** — a recuperação de password e a confirmação de
pagamento precisam dele.

**Mudar os textos legais** — `src/paginas/*.md`. Os rascunhos estão marcados com
`[A CONFIRMAR POR ADVOGADO]` e `[SUBSTITUIR POR DADOS REAIS]`:

```bash
grep -rn "A CONFIRMAR\|SUBSTITUIR" src/paginas/ src/_data/site.json
```

**Mudar a morada, o mapa ou os dados da empresa** — `src/_data/site.json`
(`morada`, `empresa`, `horario`, `rodape`). As coordenadas alimentam o pin do
OpenStreetMap; confirmar em openstreetmap.org depois de as trocar.

**Mudar os slides do carrossel** — `src/_data/carrossel.json`, com as imagens em
`src/assets/img/carrossel/`. Os SVG atuais são marcadores de posição e dizem-no
em cima da própria imagem.

**Corrigir os pesos das garrafas** — em `/painel/produtos`. O peso alimenta o
cálculo dos portes, por isso um peso errado dá um porte errado em todas as
encomendas. O seed preenche-o na primeira vez a partir de
`src/_data/produtos.json`, e deixa de lhe mexer assim que o admin o alterar.

**Ligar a gestão de stock** — em `/painel/produtos/<id>`, marcar "Gerir stock"
e indicar as unidades. Desligada (o estado de origem), quem manda é
"Disponível para venda", como sempre.

**Expedir uma encomenda** — em `/painel/encomendas/<id>`, no formulário de
expedição: transportadora + código de rastreio. Ao guardar, passa a `ENVIADA` e
o cliente recebe email e SMS com o link de seguimento.

**Descobrir se um cliente recebeu o aviso** — na página da encomenda no painel,
"Notificações enviadas" mostra o que saiu, por que canal e com que resultado.

**Reemitir uma fatura que falhou** — a página da encomenda no painel mostra o
estado e o motivo. Corrigir a causa (normalmente a configuração do
InvoiceXpress) e apagar o registo em `Fatura` pelo Prisma Studio; a próxima
confirmação de pagamento volta a emitir.

**Mudar os termos e condições** — editar `src/paginas/termos-e-condicoes.md`
**e** incrementar `TERMOS_VERSAO` no `.env`. Cada encomenda guarda a versão que
o cliente aceitou; sem incrementar, deixa de ser possível saber quem aceitou o
quê.
