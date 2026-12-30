# Operação por Agentes — Eventos e Reality (Quasar Studio)

Fluxo 100% automático (igual Jogos), sem trabalho manual repetitivo de upload de áudio/vídeo.

## Orquestração e Governança
- **Orquestração:** Muse (decide prioridade, aprova entrega e coordena fila).
- **Revisão de Segurança:** GPT (valida allowlist de domínios oficiais, proteção anti-SSRF em `/evento-img`, CORS, escopo de sessão e ausência de chaves no cliente enquanto Claude está fora até quinta).
- **Construção:** Antigravity (rotina automática, API, renderização, vídeo e provas reais).

## Agentes por Função
1. **Agente de Notícias Oficiais (`servidor-filmes/realities.js`)**
   - **Fontes permitidas (estritas):** somente `gshow.globo.com` (Globo/Globoplay), `record.r7.com` (Record) e `playplus.com` (PlayPlus).
   - **Rotina:** atualização automática a cada 15 minutos (cache R2 `eventos/auto.json` + Cron `scheduled` no Worker + `?atualizar=1`).
   - **Entrega na interface:** notícias aparecem **somente** no botão/filtro `Notícias` lá em cima (sem Amostras prontas, sem mosaico de notícia).

2. **Agente de Imagens em Tempo Real (`servidor-filmes/realities.js` + `/evento-img`)**
   - Extrai a imagem oficial da matéria em tempo real e associa ao momento exato detectado (`Quem será? / Estreia`, `Paredão`, `Votação`, `Eliminação`, `Prova do Líder`, `Festa`, `Episódio`).
   - Entrega via proxy seguro `/evento-img` com allowlist estrita de domínios oficiais (anti-SSRF + CORS limpo para `<canvas>`).

3. **Agente de Vídeos & Cortes (`video-evento.js` + `servidor-voz/index.ts`)**
   - Gera MP4 H.264 + AAC 48 kHz em 1 clique (**Tela cheia literal** ou **Cinema 16:9**).
   - **Cortes dinâmicos em momentos bombásticos:** quando `bombastico: true`, aplica zoom-cuts e flashes sincronizados a cada `1,15s` sobre a imagem/vídeo oficial.
   - **Áudio automático:** mixa música oficial do acervo (ou trilha rítmica de palco automática quando sem arquivo manual) + locutor **ElevenLabs** (`servidor-voz/index.ts`).

4. **CEO de Marketing (Gate de Qualidade da Chamada)**
   - Avalia cada chamada automática antes da liberação:
     - Título do programa separado e imediato (**BBB**, **A Fazenda**).
     - Chamada curta de impacto (`QUEM SERÁ?`, `PAREDÃO FORMADO!`, `VOTAÇÃO ABERTA!`, `NOITE DE ELIMINAÇÃO!`).
     - Máximo de **2 cliques** desde a categoria até baixar (`1º clique`: escolher card → `2º clique`: **Baixar banner / Baixar vídeo**).

5. **Analista de RH (Auditoria de SLA e Substituição)**
   - Audita continuamente os agentes acima:
     - Fonte não oficial detectada → bloqueio imediato e descarte automático.
     - Feed atrasado (> 15 min) ou imagem quebrada → troca automática pelo fallback e alerta no log do Worker.
     - Módulo que falhar no E2E real ou aumentar cliques do cliente leigo → substituído/corrigido antes de subir para produção.
