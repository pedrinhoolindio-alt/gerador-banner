# Integração Quasar Studio ↔ CRM (WhatsApp) ↔ Mercado Pago

## Regras de negócio implementadas
- **Teste grátis:** 3 dias com todas as ferramentas liberadas + **1 token** de vídeo com narração. Anti-duplicidade por telefone (`55 + DDD + 9 dígitos`) e e-mail (normalizado no Gmail).
- **Planos para cliente final (mensalidade):**
  - **P1 — Imagem:** R$ 29,90/mês (`imagem`)
  - **P2 — Vídeo com animação:** R$ 49,90/mês (`video`)
  - **P3 — Vídeo com narração:** R$ 69,90/mês (`narracao`)
- **Revendedor (créditos):** **R$ 10,00 por crédito** (1 crédito = 1 cliente/mês). O revendedor cobra seus clientes e sub-revendedores da própria forma, podendo credenciar sub-revendedores e transferir créditos do próprio saldo.
- **Controle total do dono:** Pedro visualiza e gerencia **todos** os cadastros no painel (diretos, clientes de revendedores e sub-revendedores), mas o **Mercado Pago e os disparos automáticos do CRM** atuam **somente nos clientes diretos do dono (`de IS NULL`)**.

## 1. Banco de dados (Supabase SQL Editor)
Execute na ordem (se ainda não rodou os dois primeiros):
1. `servidor-contas/planos.sql`
2. `servidor-contas/painel.sql`
3. `servidor-contas/crm-integracao.sql`

## 2. Edge Functions no Supabase
Publique as duas funções (com `--no-verify-jwt` para que o webhook do Mercado Pago e a chave do CRM funcionem sem JWT de navegador):
- `clientes` ← `servidor-contas/clientes.ts`
- `mercado-pago` ← `servidor-contas/mercado-pago.ts`

## 3. Segredos (Supabase Secrets)
Configure em **Project Settings → Edge Functions → Secrets**:
- `QUASAR_CRM_API_KEY` — chave aleatória forte compartilhada com o `.env` do `WhatsApp-CRM-Teste`
- `QUASAR_SITE_URL` — ex.: `https://quasar-studio.pedrinhoolindio.workers.dev/entrar/`
- `RESEND_API_KEY` — chave da Resend para enviar o código OTP de 6 dígitos na validação do e-mail
- `EMAIL_REMETENTE` — remetente verificado na Resend (ex.: `Quasar Studio <acesso@seudominio.com.br>`)
- `MERCADOPAGO_ACCESS_TOKEN` — Access Token de produção do Mercado Pago
- `MERCADOPAGO_WEBHOOK_SECRET` — assinatura secreta configurada no painel Webhooks do Mercado Pago
- `CRM_WEBHOOK_URL` — URL do seu `WhatsApp-CRM-Teste` para receber `pagamento_aprovado` e disparar a confirmação no WhatsApp (ex.: `https://seu-crm.com/api/quasar/webhook`)

## 4. Contrato da API para o CRM (`WhatsApp-CRM-Teste`)
Todas as chamadas do CRM enviam `POST` com header `X-Quasar-Crm-Key: <QUASAR_CRM_API_KEY>`.

### `POST /functions/v1/clientes`
- `{ "acao": "crm_catalogo" }` → retorna planos, `teste_dias` (3), `teste_narrados` (1), `precos`, `preco_credito_centavos` (1000) e `pacotes_creditos`.
- `{ "acao": "crm_consultar", "email": "...", "fone": "859..." }` → retorna `{ encontrado, ja_testou, cliente }`.
- `{ "acao": "crm_enviar_codigo", "nome": "...", "email": "...", "fone": "859..." }` → envia código OTP de 6 dígitos para o e-mail.
- `{ "acao": "crm_confirmar_teste", "nome": "...", "email": "...", "fone": "859...", "codigo": "123456" }` → valida OTP, cria cliente com teste de 3 dias e retorna `{ id, link_acesso, vence_em, teste_dias, teste_narrados }`.
- `{ "acao": "crm_link", "id": "<uuid>" }` → gera novo link de acesso para cliente direto.
- `{ "acao": "crm_avisos" }` → lista clientes diretos (`de IS NULL`) vencendo em até 3 dias ou vencidos há até 14 dias.
- `{ "acao": "crm_nota", "atendimento": "...", "nota": 10, "motivo": "...", "fone": "...", "cliente_id": "<uuid>" }` → registra pesquisa NPS.

### `POST /functions/v1/mercado-pago`
- `{ "acao": "criar_pix", "cliente_id": "<uuid>", "tipo": "plano", "plano": "imagem|video|narracao", "meses": 1 }` → gera PIX no Mercado Pago e retorna `{ pagamento_id, valor_centavos, pix_copia_cola, qr_base64, expira_em }`.
- `{ "acao": "criar_pix", "cliente_id": "<uuid>", "tipo": "creditos", "creditos": 10 }` → gera PIX de créditos de revenda (R$ 10,00 cada).
- **Webhook Mercado Pago:** aponte o webhook do Mercado Pago para `https://<projeto>.supabase.co/functions/v1/mercado-pago` (evento `payment`). Ao aprovar, o plano ou os créditos são ativados automaticamente e o evento `pagamento_aprovado` é enviado para `CRM_WEBHOOK_URL`.
