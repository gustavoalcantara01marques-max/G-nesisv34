# Gênesis v33 — notas

## O que mudou
- **Programa, testa e corrige sozinho** (`js/v33.js`): o Groq escreve o programa e os testes; o Gênesis roda os testes
  ISOLADO, lê os erros e pede a correção (até 5 tentativas). Fala o resultado; o código e o
  `registro-dos-testes.txt` aparecem quando você diz “mostre”.
  - **JavaScript:** Worker sem `fetch`, `XMLHttpRequest`, `WebSocket`, `importScripts`, IndexedDB; `require('./arquivo.js')`,
    `test()`, `assert` (e `expect` simples). Limite de 20 s.
  - **Python:** Pyodide 0.26.4 (Python no navegador, ~10 MB na primeira vez, baixado do jsDelivr) num Worker; as bibliotecas
    importadas (ex.: numpy) são baixadas ANTES e a rede é cortada antes de rodar o código. `unittest` em `test_*.py`.
    Limite de 180 s na primeira vez (download) e 60 s depois.
  - **HTML:** `iframe` com `sandbox="allow-scripts"` e CSP sem rede; os testes rodam depois da página carregar.
  - Outras linguagens: o fluxo antigo escreve o código, sem rodar. “desligue o teste automático” volta ao fluxo antigo.
- **Sem tela INICIAR:** o `#boot` saiu do `index.html`; o Gênesis entra direto no HUD quando os módulos carregam
  (no navegador do PC, o som é liberado no primeiro toque).
- **Sem o Estúdio:** `EstudioActivity.kt` (~2.050 linhas) e `ProgressHud` saíram. O diagnóstico virou `Genesis.diagnostics`
  (“mostre o diagnóstico do motor 3D”), o registro aparece com “mostre o registro do motor 3D”, a pirâmide abre o modelo
  na mesa e entra sozinha. A notificação “modelo pronto” abre o HUD com o modelo na mesa.
- **“escaneie este objeto”:** abre a `ScanActivity` pela `MainActivity`; a foto volta e vira 3D (`Genesis.genScanFile`).
- **Hologramas novos:** ESCANEANDO (mira, varredura e pontos) e GERANDO 3D (cubo enchendo por camadas, com anéis girando),
  este visível enquanto o motor trabalha, com a porcentagem.
- **Celular pela cortina:** Wi-Fi, Bluetooth, modo avião, dados, localização e NFC agora são tocados nas Configurações
  rápidas pela Acessibilidade, sem abrir a tela de configurações. Último recurso (bloco fora da cortina): a tela oficial, e
  o Gênesis diz qual bloco pôr na cortina.
- **Logo nova:** ícone adaptativo (fundo, frente e versão monocromática para o ícone temático do Android 13+), PNGs dos
  tamanhos antigos, notificação (o G), tela de abertura do Android 12+, ícones da página e o G do HUD (uma peça só).

## Limites conhecidos (honesto)
- Nada da v33 rodou num celular de verdade: Groq, motor e celular **simulados** nos testes; o código gerado roda de
  verdade no navegador de teste (JavaScript e HTML). O Python (Pyodide) **não** foi testado aqui (sem internet no
  ambiente); o teste confere só que, sem conseguir baixar o Python, o Gênesis avisa em vez de fingir.
- Com o Groq, programas grandes podem não fechar em 5 tentativas.
- No Pixel, o bloco “Internet” junta Wi-Fi e dados e abre um painel pequeno; aí o Gênesis ainda precisa da tela.
- A cortina aparece por ~1 s ao ligar/desligar. Sem nada aparecer, só com o Shizuku.

## Correção da Cloudflare (HTTP 400)
Formatos oficiais conferidos na documentação da Cloudflare:
- **FLUX.1 [schnell]** (`@cf/black-forest-labs/flux-1-schnell`): `POST /client/v4/accounts/{ID}/ai/run/{modelo}`,
  `Authorization: Bearer {token}`, `Content-Type: application/json`, corpo **com os parâmetros na raiz**:
  `{"prompt": 1–2048, "steps": ≤8, "seed"}` → `{"result":{"image":"<base64>"}}`.
- **FLUX.2 [klein] 4B** (`@cf/black-forest-labs/flux-2-klein-4b`): **sempre multipart/form-data**; `prompt`, `seed`,
  `width`/`height` (256–1920), `input_image_0` (< 512×512); passos fixos (não se envia `steps`).

O que mudou no `FluxClient.kt`:
- ID da conta e token **limpos** antes do pedido (ID de 32 caracteres achado mesmo colado com o link; `Bearer `
  duplicado, aspas, espaços e quebras de linha saem). ID em formato errado é avisado antes de chamar a Cloudflare.
- Prompt sem caracteres de controle nem emoji partido (deixavam o JSON inválido) e cortado em 2048 sem partir emoji.
- Registro detalhado: modelo, conta mascarada (`0123…cdef`), tipo e tamanho do corpo, campos enviados, código HTTP,
  `cf-ray`, tempo, e os códigos/mensagens de erro da Cloudflare. O token nunca vai para o registro.
- 400 de **validação** (campo errado/faltando): uma nova tentativa com o mínimo documentado (só `prompt`; no klein, só
  `prompt` + `input_image_0`). 400 de filtro NSFW (3030) e modelo inexistente (5007) não repetem e são explicados.
- Resposta aceita em JSON com base64 ou como imagem direta (`image/png`/`image/jpeg`).
- “teste a Cloudflare” (voz) e o botão Testar: prompt simples no FLUX.1 e depois uma vista no FLUX.2 klein.
