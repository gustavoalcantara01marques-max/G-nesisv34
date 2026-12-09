# Gênesis v34 — notas

Base: v33. Terminal/servidor da v34 antiga foram descartados a pedido.

## 1. Modo espacial removido
`js/spatial25.js` saiu do app e do carregamento; referências em slam25/autonomy25/agent limpas. Os
mapas (cidade 3D, mapa do ambiente) continuam, por voz.

## 2. Blindagem contra travadas (`js/v34.js`)
- Captura global de erros (`error`/`unhandledrejection`): mostra aviso curto e **continua**, sem fechar.
- O laço do HUD é protegido: um quadro com erro não para a animação para sempre.
- Cão de guarda: se o Gênesis ficar “ocupado” travado por mais de 30 s, destrava sozinho.

## 3. Modo sem internet
- O reconhecimento de voz pede o modelo **offline** do Android quando não há internet
  (`EXTRA_PREFER_OFFLINE`). Precisa do pacote de português baixado (Configurações do Android › Idioma ›
  Reconhecimento de voz offline).
- Comandos por regra (Wi-Fi, Bluetooth, lanterna, ligar, alarme, abrir app, volume, infravermelho,
  configurações rápidas, listas/notas) e a base de conhecimento funcionam sem internet.
- “o que você faz sem internet” lista o que dá. O que precisa da IA avisa na hora.

## 4. Ponte com o Termux (`TermuxBridge.java` + `js/termux34.js`) — sem servidor
- Você fala em português ("escaneie a porta 80 do IP 192.168.0.1"); o Gênesis **monta o comando**
  (`nmap -p 80 192.168.0.1`), **mostra/fala** antes e **executa** no Termux pelo intent RUN_COMMAND,
  devolvendo a saída. Também aceita o comando direto: "no termux rode …".
- Ações sensíveis (pkg, apt, rm, sudo, reboot…) pedem seu "sim" (categoria de segurança “termux”).
  Comandos destrutivos óbvios (`rm -rf /`, `mkfs`, `dd of=/dev…`) são recusados mesmo com "sim".
- Para montar comandos complexos usa o Groq (internet nessa hora); offline reconhece padrões simples.
- **Configuração do Termux (uma vez):** instale pela F-Droid, ponha `allow-external-apps=true` em
  `~/.termux/termux.properties`, reinicie o Termux, e conceda a permissão quando o Gênesis pedir.
- Se o Termux não estiver instalado/configurado, o Gênesis avisa com erro claro (nada simulado).

## 5. Oponente holográfico de treino (`js/sparring.js`)
- Um lutador de **contorno 3D luminoso** (motor de projeção próprio e leve — não usa three.js, que não
  pôde ser baixado aqui; o visual holográfico fica igual e sem dependência) que desfere **kickboxing**
  (jab, direto, ganchos, uppercut, chute frontal, circular, joelhada) telegrafados.
- Usa o rastreamento do corpo do **modo de combate** para julgar se você **defendeu, esquivou, tomou**
  ou **contra-atacou**, com placar e aviso direcional do golpe que vem.
- **IA adaptativa por regras:** observa seu lado de guarda mais fraco, se você morde finta e como
  defende, e mira as aberturas; o nível sobe/desce sozinho (ou por voz).
- Voz: "lute comigo", "mais rápido/devagar", "só socos" / "pode chutar", "pare o oponente".
- HONESTO: golpes geométricos e telegrafados, leitura aproximada, IA por regras (não é luta real nem
  um sparring humano). É treino — mantenha espaço livre. Precisa do modo de combate (câmera/AR) ligado.

## 6. Limpeza
Função sem uso removida (`lic27Merge`). O grosso do código morto já saíra neste ciclo (a tela antiga de
RA, o Estúdio, funções sem uso, o modo espacial).

## Limites (honesto)
Nada testado em celular real; Groq, motor, Termux e câmera simulados nos testes. O **visual** do oponente
3D foi feito sem Android à mão — você precisa ver no celular e me dizer o que ajustar. O Termux executa de
verdade só com ele instalado e configurado.
