# MEI Blindado

Assistente para o dono de MEI acompanhar vendas, compras e DAS, e receber alertas antes de estourar o limite anual e perder o enquadramento.

Projeto do canal **Independência Artificial**. Código aberto, para você ler, rodar e adaptar.

---

## Parte 1: para quem usa

### O que o app faz

Tudo abaixo existe no código hoje.

- **Limite anual do MEI.** Soma as vendas do ano e mostra quanto do teto você já usou. O valor do limite no código é **R$ 81.000,00 por ano** (`constants.ts`).
- **Regra dos 80%.** Compara suas compras com suas vendas. O app trata 80% das vendas como o limite de compras (`constants.ts`).
- **Semáforo fiscal.** Verde, amarelo ou vermelho. Amarelo: compras a partir de 60% das vendas ou teto a partir de 80%. Vermelho: compras a partir de 80% ou teto a partir de 90%.
- **Alertas.** Avisos na tela sobre o teto anual, sobre as compras e sobre o DAS. O alerta de DAS começa a partir do dia 15 e avisa quando passou do dia 20.
- **Calendário do DAS.** Doze meses; você marca os que já pagou. O app considera o vencimento todo dia 20.
- **Lançamentos.** Vendas e compras cadastradas à mão, com data, valor, CNPJ e origem (categoria).
- **Leitura de notas por IA.** Você envia foto, PDF ou extrato. A IA extrai data, valor, tipo (venda ou compra), CNPJ e origem, e cria o lançamento.
- **Origens de receita.** No primeiro acesso você escolhe um perfil (marketplace, serviços, comércio físico ou delivery, profissional liberal, outro). O app sugere categorias e você pode editar.
- **Chat com IA.** Assistente que responde dúvidas de MEI.
- **Relatórios.** Relatório detalhado, tabela consolidada de vendas, tabela consolidada de compras, divisão por origem e relatório executivo do ano.
- **Auditoria com IA.** Relatório de análise de risco gerado pela IA.
- **Alerta por voz (ainda não ligado).** A função `speakAlert` existe em `services/aiService.ts`, mas nenhuma tela a chama hoje.
- **Backup.** Baixar os dados em arquivo JSON e restaurar depois.
- **Histórico por ano.** Você escolhe o ano a consultar.
- **Login com Google.**
- **Instalável.** Roda no navegador (PWA) e como app Android.

### Para quem é

- MEI que usa computador e celular, mas não programa.
- Quem vende por marketplace, presta serviço, tem comércio ou é profissional liberal (são os perfis do primeiro acesso).
- Quem quer saber "quanto falta para o teto" sem abrir planilha.

### Como funciona por dentro

- **Onde ficam os dados.** No Supabase (banco de dados na nuvem). Há quatro tabelas: perfis, categorias, transações e pagamentos de DAS. Cada pessoa só enxerga os próprios dados (segurança por linha, em `supabase/schema.sql`).
- **Login.** Pelo Supabase, com conta Google.
- **IA.** O app usa o **Gemini** (Google). O chat e a auditoria usam o Gemini por padrão e **dá para trocar para a OpenAI** editando `config/aiModels.ts`. A leitura de notas fica fixa no Gemini (a voz, hoje sem uso, também).
- **Chaves de IA.** Ficam no servidor (pasta `api/`), não no celular nem no navegador do usuário.

### Plano grátis e plano pago

O que o código faz:

- **Grátis:** 5 lançamentos manuais e 5 leituras de nota por IA (`hooks/useFiscalState.ts`).
- **Pro:** lançamentos e leituras sem limite, auditoria com IA, exportar e importar backup, histórico completo por ano e alertas avançados (lista em `components/UpgradeModal.tsx`).
- **Como se paga, conforme o código:**
  - No **Android**: assinatura mensal pelo Google Play (`services/playBilling.ts`).
  - Na **web**: links de pagamento do PagSeguro, um mensal e um anual. O modal mostra **R$ 14,90 por mês** e **R$ 99 por ano**.
  - Há também um webhook do **Stripe** (`api/stripe-webhook.ts`), mas a tela do app não tem botão do Stripe. A confirmar se está em uso.
- Esses valores são os que estão escritos no código. A confirmar nos painéis de cada serviço.

### Aviso

O app ajuda a organizar. **Não substitui contador.** As regras do MEI (limite, DAS, prazos) podem mudar; confira sempre nos canais oficiais do governo. Os textos de alerta e do chat são orientações gerais.

---

## Parte 2: para quem vai instalar e hospedar

### Pré-requisitos

- Node.js e npm (versão mínima a confirmar; o projeto usa Vite 6, React 19 e TypeScript 5.8).
- Conta no [Supabase](https://supabase.com).
- Chave de API do Gemini. Opcional: chave da OpenAI, se for trocar o provedor.
- Conta na Vercel (ver "Deploy").
- Para Android: Android Studio e JDK.

### Variáveis de ambiente

Nenhum valor está neste repositório. Em desenvolvimento, crie `.env.local` na raiz. Em produção, cadastre no painel do host.

**Lidas pelo app (navegador):**

| Variável | Para que serve |
|---|---|
| `VITE_SUPABASE_URL` | Endereço do seu projeto Supabase. Obrigatória. |
| `VITE_SUPABASE_ANON_KEY` | Chave pública (anon) do Supabase. Obrigatória. |
| `VITE_PLAY_BILLING_PRODUCT_ID` | ID do produto de assinatura no Google Play. Opcional; sem ela usa `mei_blindado_mensal`. |

**Lidas pelas funções do servidor (`api/`):**

| Variável | Para que serve |
|---|---|
| `GEMINI_API_KEY` | Chave do Gemini (`api/gemini.ts`). |
| `OPENAI_API_KEY` | Chave da OpenAI (`api/openai.ts`). Só se trocar o provedor. |
| `SUPABASE_URL` | Endereço do Supabase para o servidor (excluir conta, webhooks). |
| `SUPABASE_SERVICE_ROLE_KEY` | Chave administrativa do Supabase. Exclui contas e ativa o Pro pelos webhooks. **Segredo: nunca no navegador, nunca no Git.** |
| `STRIPE_SECRET_KEY` | Chave secreta do Stripe (webhook do Stripe). |
| `STRIPE_WEBHOOK_SECRET` | Segredo de assinatura do webhook do Stripe. |
| `PAGSEGURO_EMAIL` | E-mail da conta PagSeguro, para consultar a transação. |
| `PAGSEGURO_TOKEN` | Token do PagSeguro. |

**Lida só na configuração do Vite:** `vite.config.ts` lê `GEMINI_API_KEY` no build e a define como `process.env.API_KEY` e `process.env.GEMINI_API_KEY`. Nenhum arquivo do app usa esses nomes, então a chave não deve entrar no pacote do navegador. A confirmar inspecionando `dist/` após o build. Para garantir, não defina `GEMINI_API_KEY` no ambiente de build do front-end.

Stripe e PagSeguro só são necessários se você for cobrar pelo Pro.

### Criar o banco

1. No Supabase, abra o **SQL Editor**.
2. Cole o conteúdo de `supabase/schema.sql` e execute. (A raiz tem um `schema.sql` com o mesmo conteúdo.)
3. Isso cria as tabelas, ativa a segurança por linha e cria um perfil automático quando alguém se cadastra.
4. Em **Authentication > Providers**, ative o Google e cadastre as URLs de retorno.

### Rodar na sua máquina

```bash
npm install
npm run dev
```

O servidor abre na porta 3000.

As rotas de IA ficam em `api/` e são funções da Vercel. O `npm run dev` (Vite) não as executa. Para testar a IA localmente, a confirmar se `vercel dev` resolve; ou teste direto no deploy.

### Build

```bash
npm run build
```

Gera a pasta `dist/` com três páginas: o app, `privacy-policy.html` e `account-deletion.html`.

### Deploy

- As funções em `api/` usam `runtime: 'edge'`, o formato das Edge Functions da **Vercel**. No Android, o app chama `https://mei-blindado.vercel.app` (`services/apiBaseUrl.ts`). Troque pelo seu endereço.
- Não há `vercel.json`. Importe o projeto na Vercel e cadastre as variáveis acima.
- Webhooks, se for cobrar:
  - Stripe: `/api/stripe-webhook`, evento `checkout.session.completed`.
  - PagSeguro: `/api/pagseguro-webhook`.
  - Os dois procuram o usuário pelo **e-mail da compra**. O comprador precisa pagar com o mesmo e-mail do login.
- Os links do PagSeguro estão fixos em `components/UpgradeModal.tsx`. Troque pelos seus.
- O `sw.js` está desativado (só repassa as requisições). Não há uso offline.

### Android (Capacitor)

- ID do app: `com.meiblinado.app` (`capacitor.config.ts`).
- Há um plugin próprio de cobrança do Google Play em `android/app/src/main/java/com/meiblinado/app/PlayBillingPlugin.java`.

```bash
npm run build
npx cap sync android
npx cap open android
```

No Android Studio, gere o app assinado. Arquivos `*.jks` estão no `.gitignore`: guarde a chave de assinatura fora do repositório. Para vender a assinatura, crie o produto no Google Play Console com o mesmo ID de `VITE_PLAY_BILLING_PRODUCT_ID`.

### Privacidade e exclusão de conta

- `privacy-policy.html`: política de privacidade. Diz que o app trata dados de login, perfil, lançamentos, arquivos enviados e mensagens ao assistente, e que usa serviços de terceiros de infraestrutura, autenticação, banco de dados e IA.
- `account-deletion.html` e `account-deletion.ts`: página pública para pedir a exclusão (exigida pelo Google Play).
- `api/delete-account.ts`: apaga transações, pagamentos de DAS, categorias, perfil e o usuário de login. Exige sessão válida.
- A política remete o contato ao canal informado no Google Play Console. Se você hospedar o seu, ajuste.

### Pontos a confirmar

- Versão mínima do Node.
- Se `vercel dev` roda as funções de `api/`.
- Uso real do Stripe (há webhook, não há botão).
- Se a chave do Gemini fica fora do pacote do navegador (inspecionar `dist/`).
- Preços reais nos painéis do PagSeguro e do Google Play.
- Segurança da ativação do Pro: hoje o app grava `is_pro` no perfil pelo próprio navegador (`hooks/useAuth.ts`, `syncProStatus`), e a regra do perfil em `supabase/schema.sql` deixa o usuário alterar a própria linha. Quem hospedar deve revisar isso antes de cobrar.

---

Licença: MIT. Veja o arquivo [LICENSE](LICENSE).
