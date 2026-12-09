/* ======================================================= Gênesis v34 — PONTE COM O TERMUX (sem servidor)
   Você fala em português ("escaneie a porta 80 do IP 192.168.0.1"); o Gênesis MONTA o comando
   (nmap -p 80 192.168.0.1), MOSTRA/fala antes, e EXECUTA no Termux do próprio celular. Ações sensíveis
   (instalar, apagar, mudar o sistema) pedem seu "sim". Também aceita o comando direto: "no termux rode …".
   HONESTO: para montar comandos complexos ele usa o Groq (precisa de internet nessa hora); sem internet,
   reconhece alguns padrões simples por regra e, no resto, avisa. Precisa do Termux instalado e configurado. */
const TX = { pend: new Map(), seq: 0, last: '' };

window.__termux = (id, obj) => { const f = TX.pend.get(id); if (f) { TX.pend.delete(id); f(obj || {}); } };

function txInfo() { try { return JSON.parse(AurenNative.termuxInfo() || '{}'); } catch (e) { return {}; } }
function txHas() { return typeof AurenNative !== 'undefined' && typeof AurenNative.termuxRun === 'function'; }
function txRun(cmd) {
  return new Promise(res => {
    const id = 't' + (++TX.seq); TX.pend.set(id, res);
    try { AurenNative.termuxRun(id, cmd); } catch (e) { TX.pend.delete(id); res({ ok: false, err: 'nativo' }); }
    setTimeout(() => { if (TX.pend.has(id)) { TX.pend.delete(id); res({ ok: false, err: 'tempo' }); } }, 130000);
  });
}

/* comandos que mexem no sistema / enviam coisas → pedem confirmação por voz */
const TX_SENS = /\b(rm|rmdir|mv|dd|mkfs|fdisk|chmod|chown|pkg|apt|apt-get|dpkg|pip|npm|curl\s+-O|wget|reboot|shutdown|kill|pkill|su|sudo|tsu|>|>>|format|parted)\b/;
/* aviso: comandos claramente destrutivos nem com "sim" (evita acidente grave) */
const TX_BLOCK = /\brm\s+-rf\s+(\/|~|\$HOME)(\s|$)|\bmkfs\b|\bdd\s+of=\/dev|\b:\(\)\s*\{/;

function txSummary(r) {
  if (!r.ok && r.err) {
    const m = { 'nao-instalado': 'o Termux não está instalado (use a F-Droid)', 'sem-permissao': 'falta a permissão do Termux — conceda quando pedir e mande de novo', 'falha-ao-iniciar': r.stderr || 'não consegui falar com o Termux; confira o allow-external-apps', 'tempo': 'o comando demorou demais', 'nativo': 'isso só funciona no app Android', 'sem-retorno': 'o Termux não devolveu a saída' };
    return m[r.err] || (r.stderr || r.err);
  }
  const out = String(r.stdout || '').trim();
  const first = out.split('\n').filter(Boolean).slice(0, 2).join(' ');
  if (r.ok) return out ? first.slice(0, 200) : 'comando executado, sem saída';
  return (String(r.stderr || '').split('\n').filter(Boolean)[0] || `terminou com código ${r.code}`).slice(0, 200);
}
async function txExec(cmd, desc) {
  if (!txHas()) return `A ponte com o Termux só funciona no app Android, ${U()}.`;
  const info = txInfo();
  if (!info.instalado) return `O Termux não está instalado, ${U()}. Instale pela F-Droid e configure (veja as instruções do app).`;
  if (TX_BLOCK.test(cmd)) return `Esse comando é perigoso demais e eu não vou rodar, ${U()}: ${cmd}`;
  TX.last = cmd;
  const go = async () => {
    try { speak(`Rodando: ${cmd}`); } catch (e) {}
    const r = await txRun(cmd);
    TX.out = r.stdout || r.stderr || '';
    const s = txSummary(r);
    return (r.ok ? `Pronto, ${U()}: ${s}` : `Não deu certo, ${U()}: ${s}`) + (String(TX.out).trim() ? ` Diga “mostre” para ver a saída.` : '');
  };
  if (TX_SENS.test(cmd)) {
    if (typeof secGate === 'function') return secGate('termux', `Rodar no Termux: ${cmd}`, go, { q: `Vou rodar no Termux: ${cmd}. Confirma? Diga “sim”.` });
    return go();
  }
  return go();
}

/* ---------- montar o comando a partir do português ---------- */
const TX_SYS = `Você converte um pedido em português num ÚNICO comando de terminal Linux (Termux, Android, sem root por padrão).
Responda SOMENTE com o comando, numa linha, sem crases, sem explicação. Se o pedido NÃO for uma tarefa de terminal, responda exatamente: NAO.
Ferramentas disponíveis: nmap, ping, curl, host, dig, ip, traceroute, whois, cat, ls, grep, uname, df, free.
Exemplos:
- "escaneie a porta 80 do ip 192.168.0.1" -> nmap -p 80 192.168.0.1
- "veja as portas abertas de 10.0.0.5" -> nmap -sV 10.0.0.5
- "pingue o google" -> ping -c 4 google.com
- "qual meu ip" -> ip addr
Nunca use rm, mkfs, dd, sudo, reboot. Não invente endereços: use os que a pessoa deu.`;

function txRule(n) {
  // sem internet: alguns padrões por regra
  let m = n.match(/\b(escane\w*|verific\w*|olh\w*)\b.*\bporta[s]?\s+([0-9,\-]+)\b.*\b(\d{1,3}(?:\.\d{1,3}){3}|[a-z0-9.\-]+\.[a-z]{2,})\b/);
  if (m) return `nmap -p ${m[2]} ${m[3]}`;
  m = n.match(/\b(porta[s]? abertas?|escane\w*|servi[çc]os?)\b.*\b(\d{1,3}(?:\.\d{1,3}){3}|[a-z0-9.\-]+\.[a-z]{2,})\b/);
  if (m) return `nmap -sV ${m[2]}`;
  m = n.match(/\bping\w*\b.*\b(\d{1,3}(?:\.\d{1,3}){3}|[a-z0-9.\-]+\.[a-z]{2,})\b/);
  if (m) return `ping -c 4 ${m[1]}`;
  if (/\bmeu ip\b|\bqual.*ip\b/.test(n)) return 'ip addr';
  return null;
}
async function txFromText(raw, n) {
  let cmd = txRule(n);
  if (!cmd) {
    if (!hasGroq() || !navigator.onLine) return `Para montar esse comando eu preciso de internet, ${U()}. Sem internet, eu só reconheço pedidos simples como “escaneie a porta 80 do IP …” ou “pingue tal site”.`;
    let t = '';
    try { t = await groqCall([{ role: 'system', content: TX_SYS }, { role: 'user', content: raw }], { max: 120, temp: .1, ms: 30000 }); } catch (e) { return `Não consegui montar o comando agora, ${U()}.`; }
    cmd = String(t || '').trim().split('\n')[0].replace(/^[`$\s]+|[`\s]+$/g, '');
    if (!cmd || /^NAO$/i.test(cmd)) return `Não entendi isso como um comando de terminal, ${U()}.`;
  }
  return txExec(cmd);
}

/* ---------- voz ---------- */
async function txRoute(raw, n) {
  n = n || norm(raw);
  if (/\b(mostr\w*|abr\w*|ver?)\b.*\b(saida|resultado|do termux)\b/.test(n) || (/^mostr\w*$/.test(n) && TX.out)) {
    if (!TX.out) return `Ainda não rodei nada no Termux, ${U()}.`;
    if (typeof showCode === 'function') { showCode([{ name: 'termux.txt', code: String(TX.out) }], 'Saída do Termux'); return `Saída na tela, ${U()}.`; }
    return String(TX.out).slice(0, 400);
  }
  if (/\b(termux (instalado|configurado|funciona)|checar o termux|testar o termux)\b/.test(n)) {
    const i = txInfo(); return !txHas() ? `Só no app Android, ${U()}.` : !i.instalado ? `O Termux não está instalado, ${U()}.` : i.permissao ? `Termux pronto, ${U()}.` : `Termux instalado, mas falta a permissão, ${U()}: mande um comando que eu peço.`;
  }
  // comando direto: "no termux rode/execute <cmd>"
  let m = raw.match(/\bno termux[,:]?\s+(?:rode|roda|execute|executa|digite)\s+(.+)$/i) || raw.match(/\btermux[,:]?\s+(?:rode|roda|execute|executa)\s+(.+)$/i);
  if (m) return txExec(m[1].trim());
  // pedido em português que vira comando — SÓ quando há contexto claro de terminal/rede,
  // para não roubar "escaneie este objeto" (que é o escâner 3D).
  const alvo = /\b\d{1,3}(?:\.\d{1,3}){3}\b/.test(n) || /\b[a-z0-9\-]+\.(?:com|net|org|br|io|gov|edu|lab|local|dev)\b/.test(n);
  const explicitoTermux = /\b(no termux|pelo termux|no terminal do celular)\b/.test(n);
  const pingVerbo = /\b(pingu\w*|fa[çc]a um ping|tracerout\w*|whois)\b/.test(n);   // verbos de rede inequívocos
  const scanVerbo = /\b(porta[s]? abertas?|servi[çc]os?)\b/.test(n) || (/\bescane\w*\b/.test(n) && /\bporta\b/.test(n));
  const meuIp = /\bmeu ip\b|\bqual.*\bip\b/.test(n);
  if (explicitoTermux || meuIp || pingVerbo || (scanVerbo && alvo)) {
    return txFromText(raw.replace(/\b(no|pelo) termux\b/gi, '').trim(), n);
  }
  return null;
}
if (typeof vuiRoute === 'function') { const _v = vuiRoute; vuiRoute = async function (t, nn) { let r = null; try { r = await txRoute(t, nn); } catch (e) { console.warn('termux', e); } if (r != null) return r; return _v.apply(this, arguments); }; }
if (typeof SKILLS !== 'undefined') SKILLS.unshift({ n: 'termux', t: /\btermux\b|\b(escane\w*|porta[s]? abertas?|pingu\w*)\b/, run: (m, raw, n) => txRoute(raw, n) });

/* categoria de segurança para o Termux (confirmar por padrão) */
if (typeof SEC_CATS !== 'undefined' && !SEC_CATS.some(c => c.id === 'termux'))
  SEC_CATS.push({ id: 'termux', nome: 'Comandos no Termux', info: 'o Gênesis rodar comandos que mexem no sistema (instalar, apagar)', def: 'confirmar' });

if (typeof AUREN !== 'undefined') AUREN.reg('termux', 'Ponte Termux', 'Interpreta o português, monta o comando e executa no Termux', () => ({ s: txHas() ? 'ok' : 'idle', d: TX.last ? TX.last.slice(0, 30) : 'pronto' }));
