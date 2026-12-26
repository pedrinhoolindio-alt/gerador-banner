# Servidor de voz e pacotes do Quasar Studio (ElevenLabs + Supabase)

Controla os **4 pacotes** (`teste` 7 dias, `estatico`, `video` com áudio nativo sem narração, `audio` com narração por créditos), o **catálogo de vozes do dono** e a **geração de narração** pela ElevenLabs sem expor chaves no navegador.

## Instalação (uma vez só)

1. **Banco no Supabase:** abra o **SQL Editor** do projeto Supabase, cole o conteúdo de `servidor-voz/banco.sql` e clique em **Run**.
2. **Segredos no GitHub** (`Settings > Secrets and variables > Actions`):
   - `ELEVENLABS_API_KEY`: sua chave de API da ElevenLabs.
   - `SUPABASE_SERVICE_ROLE_KEY`: a chave `service_role` (secreta) do projeto Supabase (`Project Settings > API`).
3. **Instalar na Cloudflare:** em **Actions**, rode **"Filmes: conferir ou instalar"** com a opção **`voz`** (e depois **`site`** e **`instalar`** para atualizar o site e o servidor de filmes).

## Pacotes suportados

- **`teste` (7 dias):** acesso completo por 7 dias (`teste_ate`) + **1 crédito de narração** liberado para o cliente experimentar o vídeo com voz.
- **`estatico`:** apenas banners em imagem.
- **`video`:** banners em imagem + vídeos em Movimento com **áudio nativo (torcida e efeitos, sem narração)**.
- **`audio`:** tudo liberado + vídeos narrados e locuções de Marketing consumindo créditos de pacote (`creditos_voz`), com limite de 500 caracteres por crédito e estorno automático se a ElevenLabs falhar.
