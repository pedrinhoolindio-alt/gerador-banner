# Integração Quasar Studio ↔ CRM (WhatsApp) ↔ Mercado Pago

## Regras de negócio implementadas
- **Teste grátis:** 3 dias com todas as ferramentas liberadas + **1 token** de vídeo com narração. Anti-duplicidade por telefone (`55 + DDD + 9 dígitos`) e e-mail (normalizado no Gmail).
- **Planos para cliente final (mensalidade):**
  - **P1 — Imagem:** R$ 29,90/mês (`imagem`)
  - **P2 — Vídeo com animação:** R$ 49,90/mês (`video`)
  - **P3 — Vídeo com narração:** R$ 69,90/mês (`narracao`)
- **Revendedor (créditos):** 1 crédito = 1 cliente/mês, do plano comprado. Preço por crédito, só na regra `precos_creditos_centavos`: P1 Imagem R$ 10, P2 Vídeo R$ 15, P3 Narração R$ 25. Compra mínima de 10. Cada compra é um lote com validade própria de 90 dias; o lote que vence primeiro é gasto primeiro, e comprar de novo não renova os antigos. Só Pedro cadastra revendedor. Para comprar ou ativar, ele precisa estar com a mensalidade em dia e a política aceita.
- **Controle total do dono:** Pedro visualiza e gerencia **todos** os cadastros no painel (diretos, clientes de revendedores e sub-revendedores), mas o **Mercado Pago e os disparos automáticos do CRM** atuam **somente nos clientes diretos do dono (`de IS NULL`)**.

## 1. Banco de dados (Supabase SQL Editor)
Execute na ordem (os que ainda não rodaram):
1. `servidor-contas/planos.sql`
2. `servidor-contas/painel.sql`
3. `servidor-contas/limites.sql`
4. `servidor-contas/crm-integracao.sql`
5. `servidor-contas/pagamentos.sql`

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
- `MERCADOPAGO_WEBHOOK_SECRET` — assinatura secreta configurada no painel Webhooks do Mercado Pago. **Obrigatória:** sem ela não há cobrança nem liberação
- `CRM_WEBHOOK_URL` — endereço do CRM que recebe os avisos: `https://<endereço do CRM>/api/apps/webhook/quasar-studio`

## 4. Contrato da API para o CRM (`WhatsApp-CRM-Teste`)
Todas as chamadas do CRM enviam `POST` com header `X-Quasar-Crm-Key: <QUASAR_CRM_API_KEY>`.

### `POST /functions/v1/clientes`
- `{ "acao": "crm_catalogo" }` → retorna planos, `teste_dias` (3), `teste_narrados` (1), `precos`, `precos_creditos_centavos` (`{ imagem, video, narracao }`; plano sem preço não é vendido), `creditos_minimo_compra`, `creditos_validade_dias` e `politica_revenda_versao`. O CRM lê os preços daqui e não guarda cópia.
- `{ "acao": "crm_consultar", "email": "...", "fone": "859..." }` → retorna `{ encontrado, ja_testou, cliente }`.
- `{ "acao": "crm_enviar_codigo", "nome": "...", "email": "...", "fone": "859..." }` → envia código OTP de 6 dígitos para o e-mail.
- `{ "acao": "crm_confirmar_teste", "nome": "...", "email": "...", "fone": "859...", "codigo": "123456" }` → valida OTP, cria cliente com teste de 3 dias e retorna `{ id, link_acesso, vence_em, teste_dias, teste_narrados }`.
- `{ "acao": "crm_link", "id": "<uuid>" }` → gera novo link de acesso para cliente direto.
- `{ "acao": "crm_avisos" }` → lista clientes diretos (`de IS NULL`) vencendo em até 3 dias ou vencidos há até 14 dias, e revendedores com crédito vencendo, vencido ou acabando. `creditos_valem_ate`, `dias_creditos` e `creditos_vencendo` falam do lote que vence primeiro; `creditos_vencidos` e `creditos_vencidos_em`, do que venceu nos últimos 3 dias.
- `{ "acao": "crm_nota", "atendimento": "...", "nota": 10, "motivo": "...", "fone": "...", "cliente_id": "<uuid>" }` → registra pesquisa NPS.

### `POST /functions/v1/mercado-pago`
- `{ "acao": "criar_pix", "cliente_id": "<uuid>", "tipo": "plano", "plano": "imagem|video|narracao", "meses": 1|3|6|12 }` → `{ cobranca_id, pagamento_id, valor_centavos, descricao, pix_copia_cola, qr_base64, ticket_url, expira_em }`. O Pix vale 24 horas. O mesmo pedido, com o Pix ainda valendo, devolve o mesmo Pix.
- `{ "acao": "criar_pix", "cliente_id": "<uuid>", "tipo": "creditos", "plano": "imagem|video|narracao", "creditos": 10 a 100 }` → igual, para créditos de revenda.
- `{ "acao": "ja_paguei", "cliente_id": "<uuid>" }` → confere na hora e devolve `{ situacao: "aberta|paga|vencida|cancelada|conferir|nenhuma", ... }` da última cobrança.
- `{ "acao": "conferir" }` → o CRM chama a cada 5 minutos: confere as cobranças abertas e reenvia os avisos da fila.

Quando recusa, a resposta traz `erro` (frase que pode ir para o cliente) e `motivo`: `bloqueado` (chamar o Pedro), `cliente_revendedor`, `sem_vencimento` (já tem acesso sem prazo), `sem_preco`, `nao_revendedor`, `mensalidade_vencida`, `sem_aceite_politica`, `plano_nao_liberado`, `minimo_creditos`, `limite_mensal`, `nao_achei`, `pedido`, `mercado_pago`, `nao_configurado`.

**Webhook do Mercado Pago:** aponte o evento `payment` para `https://<projeto>.supabase.co/functions/v1/mercado-pago`. A liberação só acontece por aqui ou pela conferência, sempre com o pagamento consultado no Mercado Pago.

### Avisos do Studio para o CRM (`POST` em `CRM_WEBHOOK_URL`, com `X-Quasar-Crm-Key`)
- `evento: "pagamento_aprovado"` → avisar o cliente no WhatsApp. Traz `tipo`, `origem`, `pagamento_id`, `nome`, `fone`, `plano`, `meses`, `vence_em`, `creditos`, `saldo`, `valor_centavos`.
- `evento: "aviso_dono"` → avisar o Pedro, nunca o cliente. `motivo`: `valor_diferente`, `pagamento_em_dobro`, `sem_cadastro`, `pagou_bloqueado`, `devolucao`, `devolucao_parcial`, `contestacao`.

O CRM responde `{ "ok": true, "whatsapp_enviado": true }`. Sem isso, o aviso volta depois: 1, 2, 4 minutos, até de 6 em 6 horas. O CRM guarda `evento` + `motivo` + `pagamento_id` para não mandar duas vezes.

## 5. Testes
`servidor-contas/testes/pagamento.test.mjs` roda o código de verdade num Postgres local e vazio, sem internet e sem chave. O comando está no começo do arquivo.
