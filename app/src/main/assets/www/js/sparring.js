/* ======================================================= Gênesis v34 — OPONENTE HOLOGRÁFICO (sparring)
   Um lutador de contorno luminoso, em 3D (projetado por um motor próprio e leve, sem dependências),
   que desfere golpes de kickboxing telegrafados para você treinar reação. Usa o rastreamento do corpo
   do modo de combate para julgar se você DEFENDEU, ESQUIVOU, TOMOU o golpe ou CONTRA-ATACOU. A IA
   observa o seu jeito (lado da guarda mais baixa, tempo de reação, se você morde finta) e adapta.
   HONESTO: os golpes são geométricos e telegrafados, a leitura é aproximada e a IA é por regras —
   é TREINO, não luta real. Mantenha espaço livre em volta. */
const SP = {
  on: false, raf: 0, last: 0, cv: null, ctx: null,
  diff: 2, kicks: true, auto: true,
  anim: null, nextAt: 0, lastHit: 0, lastSay: 0, warnSide: null,
  score: { def: 0, dodge: 0, taken: 0, counter: 0, combo: 0 },
  learn: { guardL: [], guardR: [], react: [], feintBite: 0, feintShown: 0, hits: [] },
  user: null, pressure: 0,
};

/* ---------- esqueleto base (metros; pélvis na origem, +X direita do oponente, +Z em direção a você, Y para cima) ---------- */
const SP_REST = {
  head: [0, 1.62, 0.03], neck: [0, 1.50, 0], pelvis: [0, 1.00, 0],
  shL: [-0.19, 1.45, 0], shR: [0.19, 1.45, 0],
  elL: [-0.17, 1.18, 0.10], elR: [0.17, 1.18, 0.10],
  wrL: [-0.10, 1.42, 0.18], wrR: [0.10, 1.42, 0.18],   // guarda alta (mãos perto do queixo)
  hipL: [-0.10, 1.00, 0], hipR: [0.10, 1.00, 0],
  knL: [-0.12, 0.55, 0.12], anL: [-0.12, 0.08, 0.20],  // perna da frente (esquerda) um pouco à frente
  knR: [0.12, 0.55, -0.10], anR: [0.12, 0.08, -0.14],
};
const SP_BONES = [['head', 'neck'], ['neck', 'shL'], ['neck', 'shR'], ['shL', 'elL'], ['elL', 'wrL'],
  ['shR', 'elR'], ['elR', 'wrR'], ['neck', 'pelvis'], ['pelvis', 'hipL'], ['pelvis', 'hipR'],
  ['hipL', 'knL'], ['knL', 'anL'], ['hipR', 'knR'], ['knR', 'anR']];

/* ---------- golpes: cada um define o quadro de PICO (joelho/extensão) e o lado da sua guarda que defende ----------
   guard: 'L' ou 'R' = o lado que VOCÊ precisa manter alto. tel: fração de telegrafia (aviso). kick: é chute. */
const SP_MOVES = {
  jab:      { nome: 'jab', guard: 'R', tel: .32, dur: 420, kick: false, peak: { wrL: [-0.04, 1.55, 0.64], elL: [-0.10, 1.46, 0.38] } },
  direto:   { nome: 'direto', guard: 'L', tel: .34, dur: 480, kick: false, twist: -14, peak: { wrR: [0.00, 1.53, 0.70], elR: [0.07, 1.42, 0.42] } },
  ganchoE:  { nome: 'gancho esquerdo', guard: 'R', tel: .40, dur: 520, kick: false, twist: 10, pre: { wrL: [-0.30, 1.46, 0.20] }, peak: { wrL: [0.16, 1.52, 0.46], elL: [-0.02, 1.42, 0.40] } },
  ganchoD:  { nome: 'gancho direito', guard: 'L', tel: .40, dur: 520, kick: false, twist: -10, pre: { wrR: [0.30, 1.46, 0.20] }, peak: { wrR: [-0.16, 1.52, 0.46], elR: [0.02, 1.42, 0.40] } },
  uppercut: { nome: 'uppercut', guard: 'L', tel: .42, dur: 520, kick: false, pre: { wrR: [0.12, 1.10, 0.26] }, peak: { wrR: [0.00, 1.70, 0.42], elR: [0.10, 1.30, 0.34] } },
  frontal:  { nome: 'chute frontal', guard: 'B', tel: .50, dur: 640, kick: true, pre: { knR: [0.10, 1.08, 0.22], anR: [0.10, 0.80, 0.26] }, peak: { knR: [0.10, 1.00, 0.52], anR: [0.10, 1.00, 0.80] } },
  circular: { nome: 'chute circular', guard: 'L', tel: .52, dur: 680, kick: true, twist: -18, pre: { knR: [0.22, 1.08, 0.10], anR: [0.30, 0.95, 0.05] }, peak: { knR: [0.30, 1.08, 0.20], anR: [0.55, 1.08, 0.40] } },
  joelhada: { nome: 'joelhada', guard: 'B', tel: .40, dur: 520, kick: true, pre: { knR: [0.12, 1.00, 0.30] }, peak: { knR: [0.08, 1.12, 0.42], anR: [0.12, 0.78, 0.30] } },
};
const SP_PUNCH = ['jab', 'direto', 'ganchoE', 'ganchoD', 'uppercut'];
const SP_KICK = ['frontal', 'circular', 'joelhada'];

/* ---------- dificuldade: telegrafia, velocidade e ritmo ---------- */
function spTune() {
  const d = SP.diff;  // 1..5
  return {
    telMul: 1.6 - d * 0.18,            // fácil telegrafa mais
    speed: 0.8 + d * 0.14,             // acelera o golpe
    gap: Math.max(500, 1700 - d * 230),// intervalo entre golpes
    combo: 0.1 + d * 0.11,             // chance de emendar
    feint: 0.05 + d * 0.06,            // chance de finta
    block: 60 - d * 3,                 // guarda mínima para bloquear (mais difícil exige guarda mais alta)
  };
}

/* ======================================================= ligar / desligar */
async function spStart() {
  if (SP.on) return `O oponente já está no ar, ${U()}.`;
  if (typeof cbStart !== 'function') return `O modo de combate não está disponível, ${U()}.`;
  if (!CB.on) { const m = await cbStart(); if (!CB.on) return m; }   // precisa do rastreamento do corpo
  SP.on = true; SP.last = 0; SP.nextAt = performance.now() + 1500; SP.anim = null;
  SP.score = { def: 0, dodge: 0, taken: 0, counter: 0, combo: 0 };
  SP.learn = { guardL: [], guardR: [], react: [], feintBite: 0, feintShown: 0, hits: [] };
  spLayer(true);
  SP.raf = requestAnimationFrame(spTick);
  return `Oponente holográfico no ar, ${U()}. Ele vai atacar com golpes telegrafados; defenda, esquive ou contra-ataque. ` +
    `É treino: os golpes são aproximados, não é luta real — deixe espaço livre em volta. Diga “mais rápido”, “mais devagar” ou “pare o oponente”.`;
}
function spStop() {
  if (!SP.on) return `O oponente já está desligado, ${U()}.`;
  SP.on = false; cancelAnimationFrame(SP.raf); spLayer(false);
  const s = SP.score, tot = s.def + s.dodge + s.taken;
  return `Oponente desligado, ${U()}.` + (tot ? ` Você defendeu ${s.def}, esquivou ${s.dodge}, tomou ${s.taken} e contra-atacou ${s.counter}.` : '');
}
function spLayer(on) {
  let c = $('#spcv');
  if (!c && on) {
    coreCSS && coreCSS(`#spcv{position:fixed;inset:0;width:100%;height:100%;z-index:5;pointer-events:none}`);
    c = document.createElement('canvas'); c.id = 'spcv'; document.body.appendChild(c);
  }
  if (c) c.hidden = !on;
  SP.cv = c; SP.ctx = c ? c.getContext('2d') : null;
}

/* ======================================================= laço ======================================================= */
function spTick(now) {
  if (!SP.on) return;
  SP.raf = requestAnimationFrame(spTick);
  if (!CB.on) { spStop(); return; }
  const dt = SP.last ? now - SP.last : 16; SP.last = now;
  SP.user = spUser();
  spAnimate(now);
  if (!SP.anim && now >= SP.nextAt) spPick(now);
  spDraw(now);
}
/* a pessoa mais visível na câmera é "você" (o treino é sozinho contra o holograma) */
function spUser() {
  let best = null, ba = 0;
  for (const t of CB.tracks) { if (performance.now() - t.seen > 400) continue; const a = t.box ? t.box.w * t.box.h : 0; if (a > ba) { ba = a; best = t; } }
  return best;
}

/* ---------- escolher o próximo golpe (IA adaptativa por regras) ---------- */
function spPick(now) {
  const T = spTune();
  // lado mais fraco do usuário (guarda média mais baixa) → ataca mais lá
  const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 50;
  const gL = avg(SP.learn.guardL.slice(-30)), gR = avg(SP.learn.guardR.slice(-30));
  const weak = gL < gR - 8 ? 'R' : gR < gL - 8 ? 'L' : null;   // guard side (defesa do usuário) a explorar
  let pool = SP_PUNCH.slice();
  if (SP.kicks && Math.random() < 0.3 + SP.diff * 0.04) pool = pool.concat(SP_KICK);
  if (weak) { const pref = pool.filter(m => SP_MOVES[m].guard === weak); if (pref.length && Math.random() < 0.7) pool = pref; }
  let name = pool[Math.floor(Math.random() * pool.length)];
  // finta: mostra a telegrafia e não completa — só se o usuário costuma morder
  const biteRate = SP.learn.feintShown ? SP.learn.feintBite / SP.learn.feintShown : 0;
  const feint = Math.random() < T.feint * (0.4 + biteRate);
  spLaunch(name, now, feint);
}
function spLaunch(name, now, feint) {
  const mv = SP_MOVES[name]; const T = spTune();
  SP.anim = { name, mv, t0: now, dur: mv.dur / T.speed, tel: Math.min(0.7, mv.tel * T.telMul), feint, impact: false, eval: false, side: mv.guard };
  SP.warnSide = mv.guard;
  if (feint) SP.learn.feintShown++;
  // aviso direcional (telegrafia) + vibração curta
  const txt = mv.guard === 'B' ? 'BAIXO/MEIO!' : mv.guard === 'L' ? 'GUARDA ESQUERDA!' : 'GUARDA DIREITA!';
  SP.warn = { txt, t: now };
  try { if (cfg.cb && cfg.cb.vib) navigator.vibrate && navigator.vibrate([25]); } catch (e) {}
}

/* ---------- avançar a animação e avaliar o impacto ---------- */
function spAnimate(now) {
  const A = SP.anim; if (!A) return;
  const p = (now - A.t0) / A.dur;
  if (p >= 1) { SP.anim = null; SP.warnSide = null; SP.nextAt = now + spTune().gap * (0.7 + Math.random() * 0.6); return; }
  // registra a guarda do usuário ao longo do golpe (aprendizado)
  const u = SP.user;
  if (u && u.guard) { SP.learn.guardL.push(u.guard.L); SP.learn.guardR.push(u.guard.R); if (SP.learn.guardL.length > 200) { SP.learn.guardL.shift(); SP.learn.guardR.shift(); } }
  // momento do impacto: fim da extensão (logo após a telegrafia + avanço)
  const impactP = A.tel + (1 - A.tel) * 0.55;
  if (!A.eval && p >= impactP) { A.eval = true; if (!A.feint) spEvaluate(A, now); else spEvalFeint(A, now); }
}
function spEvalFeint(A, now) {
  // o usuário "mordeu" a finta se reagiu (mexeu a guarda ou o corpo) durante a telegrafia
  const u = SP.user; if (!u) return;
  const moved = Math.abs(u.latS || 0) > 0.5 || (u.guard && Math.abs((u.guard[A.side] || 0) - 60) > 25);
  if (moved) { SP.learn.feintBite++; if (now - SP.lastSay > 2500) { SP.lastSay = now; spSay('Finta.'); } }
}
function spEvaluate(A, now) {
  const u = SP.user; const T = spTune();
  if (!u || !u.guard) { return; }  // sem leitura do corpo: não pontua
  const side = A.side;
  const dodged = Math.abs(u.latS || 0) > 0.75 || Math.abs(u.vDistS || 0) > 0.8;
  const guardUp = side === 'B' ? Math.min(u.guard.L, u.guard.R) > T.block - 6 : (u.guard[side] || 0) > T.block;
  // tempo de reação aproximado: quanto a guarda subiu desde o início do golpe
  SP.learn.react.push(now - A.t0);
  if (dodged) { SP.score.dodge++; spFx('dodge', now); if (now - SP.lastSay > 2600 && Math.random() < .5) { SP.lastSay = now; spSay('Boa esquiva.'); } }
  else if (guardUp) { SP.score.def++; spFx('block', now); }
  else {
    SP.score.taken++; SP.learn.hits.push(now); spFx('hit', now);
    try { if (cfg.cb && cfg.cb.vib) navigator.vibrate && navigator.vibrate([60, 40, 60]); } catch (e) {}
    if (now - SP.lastSay > 2200) { SP.lastSay = now; spSay(side === 'B' ? 'Tomou embaixo.' : 'Tomou. Suba a guarda.'); }
  }
  // contra-ataque: você golpeou logo após (evento do combate), com o oponente ainda estendido
  const ev = CB.ev && CB.ev.slice(-6).reverse().find(z => z.type !== 'finta' && now - z.t < 700 && u && z.id === u.id);
  if (ev) { SP.score.counter++; spFx('counter', now); }
  // emendar combo
  if (!dodged && !guardUp && Math.random() < T.combo) SP.nextAt = now + 260;
  // auto-ajuste da dificuldade
  if (SP.auto) spAutoTune(now);
}
function spAutoTune(now) {
  const recentHits = SP.learn.hits.filter(t => now - t < 15000).length;
  const total = SP.score.def + SP.score.dodge + SP.score.taken;
  const defRatio = total ? (SP.score.def + SP.score.dodge) / total : .5;
  if (defRatio > 0.8 && total > 8 && SP.diff < 5) { SP.diff++; SP.pressure = now; }
  else if (recentHits >= 4 && SP.diff > 1) { SP.diff--; SP.pressure = now; }
}

/* ---------- efeitos ---------- */
function spFx(kind, now) { SP.fx = { kind, t: now }; }
function spSay(t) { try { if (cfg.cb && cfg.cb.voz === false) return; if (state === 'speaking') return; speak(t); } catch (e) {} }

/* ======================================================= desenho (projeção 3D própria) ======================================================= */
function spPose() {
  const P = {}; for (const k in SP_REST) P[k] = SP_REST[k].slice();
  // respiração/balanço
  const now = performance.now(); const bob = Math.sin(now / 650) * 0.012;
  for (const k in P) P[k][1] += bob;
  const A = SP.anim;
  if (A) {
    const p = (now - A.t0) / A.dur; const tel = A.tel;
    let ph, blend;   // fase e mistura 0..1
    if (p < tel) { ph = 'tel'; blend = p / tel; }                          // telegrafia (puxa para trás, 'pre')
    else { ph = 'ext'; const q = (p - tel) / (1 - tel); blend = q < 0.55 ? q / 0.55 : 1 - (q - 0.55) / 0.45; } // estende e volta
    const mv = A.mv;
    const target = ph === 'tel' ? (mv.pre || {}) : mv.peak;
    const base = ph === 'tel' ? SP_REST : (mv.pre || SP_REST);
    const e = blend < 0.5 ? 2 * blend * blend : 1 - Math.pow(-2 * blend + 2, 2) / 2; // easeInOut
    for (const j in target) { const a = base[j] || SP_REST[j], b = target[j]; P[j] = [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e]; }
    // torção do tronco em diretos/ganchos/circular
    if (mv.twist && ph === 'ext') spTwist(P, mv.twist * e);
    A.impactGlow = ph === 'ext' && blend > 0.6;
  }
  return P;
}
function spTwist(P, deg) {
  const r = deg * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
  for (const k of ['shL', 'shR', 'elL', 'elR', 'wrL', 'wrR', 'head', 'neck']) {
    const q = P[k]; const x = q[0], z = q[2]; P[k][0] = x * c - z * s; P[k][2] = x * s + z * c;
  }
}
/* câmera: você olhando o oponente a ~2,4 m. Projeção perspectiva simples. */
function spProject(pt, W, H) {
  const camY = 1.35, camZ = 2.4, f = 1.5;
  const rx = pt[0], ry = pt[1] - camY, rz = camZ - pt[2];   // profundidade positiva à frente
  const depth = Math.max(0.3, rz);
  const scale = Math.min(W, H) * 0.62;
  return { x: W / 2 + (f * rx / depth) * scale, y: H * 0.52 - (f * ry / depth) * scale, d: depth };
}
function spDraw(now) {
  const c = SP.cv, x = SP.ctx; if (!c || !x) return;
  const d = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight;
  if (c.width !== Math.round(W * d)) { c.width = Math.round(W * d); c.height = Math.round(H * d); }
  x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, W, H);
  const P = spPose(); const J = {}; for (const k in P) J[k] = spProject(P[k], W, H);
  const A = SP.anim, glow = A && A.impactGlow;
  // sombra / anel holográfico no chão
  const feet = spProject([0, 0.02, 0], W, H);
  x.strokeStyle = 'rgba(91,230,255,.35)'; x.lineWidth = 2; x.beginPath(); x.ellipse(feet.x, feet.y, 70, 16, 0, 0, 7); x.stroke();
  // ossos (traço luminoso; mais perto = mais forte, dando sensação de 3D)
  x.lineCap = 'round'; x.lineJoin = 'round';
  for (const [a, b] of SP_BONES) {
    const pa = J[a], pb = J[b]; const near = 2.4 - (pa.d + pb.d) / 2; const op = Math.max(0.3, Math.min(1, 0.5 + near));
    const atk = glow && spBoneHot(a, b, A.mv);
    x.strokeStyle = atk ? `rgba(255,170,90,${op})` : `rgba(91,230,255,${op})`;
    x.shadowColor = atk ? '#ffb86b' : '#3fd8ff'; x.shadowBlur = atk ? 16 : 10;
    x.lineWidth = (atk ? 6 : 4) * (1.1 - (pa.d + pb.d) / 2 / 3);
    x.beginPath(); x.moveTo(pa.x, pa.y); x.lineTo(pb.x, pb.y); x.stroke();
  }
  // cabeça
  const h = J.head; x.shadowBlur = 12; x.strokeStyle = 'rgba(91,230,255,.9)'; x.lineWidth = 3; x.beginPath(); x.arc(h.x, h.y - 6, 18, 0, 7); x.stroke();
  // nós das articulações
  x.shadowBlur = 8; x.fillStyle = '#dffbff';
  for (const k of ['wrL', 'wrR', 'elL', 'elR', 'knL', 'knR', 'anL', 'anR']) { const q = J[k]; x.beginPath(); x.arc(q.x, q.y, 3.5, 0, 7); x.fill(); }
  x.shadowBlur = 0;
  spHud(x, W, H, now);
}
function spBoneHot(a, b, mv) {
  const arm = /R$/.test(mv.peak && Object.keys(mv.peak)[0] || '') ? 'R' : 'L';
  if (mv.kick) return /knR|anR/.test(a + b);
  return (a + b).indexOf('wr' + arm) >= 0 || (a + b).indexOf('el' + arm) >= 0;
}
function spHud(x, W, H, now) {
  // aviso de golpe vindo
  if (SP.warn && now - SP.warn.t < 520) {
    const a = 1 - (now - SP.warn.t) / 520; x.fillStyle = `rgba(255,120,90,${a})`; x.font = '800 22px Orbitron,Inter,sans-serif'; x.textAlign = 'center';
    x.fillText(SP.warn.txt, W / 2, 70); x.textAlign = 'left';
  }
  // flash do resultado
  if (SP.fx && now - SP.fx.t < 400) {
    const a = 1 - (now - SP.fx.t) / 400; const col = { hit: '255,70,90', block: '91,230,255', dodge: '57,217,138', counter: '255,210,80' }[SP.fx.kind] || '255,255,255';
    x.strokeStyle = `rgba(${col},${a})`; x.lineWidth = 6; x.strokeRect(6, 6, W - 12, H - 12);
    const lbl = { hit: 'TOMOU', block: 'DEFENDEU', dodge: 'ESQUIVOU', counter: 'CONTRA!' }[SP.fx.kind] || '';
    x.fillStyle = `rgba(${col},${a})`; x.font = '800 20px Orbitron,Inter,sans-serif'; x.textAlign = 'center'; x.fillText(lbl, W / 2, H - 40); x.textAlign = 'left';
  }
  // placar + dificuldade
  const s = SP.score; x.fillStyle = 'rgba(4,20,36,.6)'; x.fillRect(10, H - 34, 320, 24);
  x.fillStyle = '#bfe9f5'; x.font = '600 12px Inter,sans-serif';
  x.fillText(`Nível ${SP.diff}/5 · def ${s.def} · esq ${s.dodge} · tomou ${s.taken} · contra ${s.counter}`, 16, H - 18);
}

/* ======================================================= voz ======================================================= */
async function spRoute(raw, n) {
  n = n || norm(raw);
  if (/\b(pare?|parar|deslig\w*|chega|encerr\w*)\b.*\b(oponente|sparring|luta|treino de luta|holograma)\b/.test(n) ||
      (SP.on && /\b(parar|pare|chega)\b.*\b(luta|treino)\b/.test(n))) return spStop();
  if (/\b(lut\w*|trein\w*|spar\w*)\b.*\b(oponente|holograma|hologr\w*|comigo|contra)\b/.test(n) ||
      /\boponente holograf\w*\b|\bmodo sparring\b|\blute comigo\b|\bquero treinar luta\b/.test(n)) return spStart();
  if (!SP.on) return null;
  if (/\bmais (rapido|dificil|forte)\b/.test(n)) { SP.auto = false; SP.diff = Math.min(5, SP.diff + 1); return `Nível ${SP.diff}, ${U()}.`; }
  if (/\bmais (devagar|facil|leve|lento)\b/.test(n)) { SP.auto = false; SP.diff = Math.max(1, SP.diff - 1); return `Nível ${SP.diff}, ${U()}.`; }
  if (/\b(pode chutar|com chutes?|kickboxing)\b/.test(n)) { SP.kicks = true; return `Com chutes, ${U()}.`; }
  if (/\b(so socos?|sem chutes?|boxe)\b/.test(n)) { SP.kicks = false; return `Só socos, ${U()}.`; }
  if (/\b(ajuste automatico|adapte?|se adapta)\b/.test(n)) { SP.auto = true; return `Vou adaptar ao seu nível, ${U()}.`; }
  return null;
}
if (typeof vuiRoute === 'function') { const _v = vuiRoute; vuiRoute = async function (t, n) { let r = null; try { r = await spRoute(t, n); } catch (e) { console.warn('sparring', e); } if (r != null) return r; return _v.apply(this, arguments); }; }
if (typeof SKILLS !== 'undefined') SKILLS.unshift({ n: 'sparring', t: /\b(oponente|sparring|lute comigo|treinar? luta|holograma)\b|\bmais (rapido|devagar|dificil|facil)\b/, run: (m, raw, n) => spRoute(raw, n) });

/* ---------- configurações ---------- */
(function () {
  if (typeof coreSettingsGroup !== 'function' || typeof CORE === 'undefined') return;
  const grp = coreSettingsGroup('setSP', 'Oponente de treino', `
   <label class="set-row"><span class="t">Começar fácil<small>O oponente começa devagar e vai adaptando ao seu nível (você também muda por voz: “mais rápido”).</small></span><input type="checkbox" class="sw" id="spEasy"></label>
   <label class="set-row"><span class="t">Permitir chutes<small>Kickboxing (socos + chutes). Desligado = só boxe.</small></span><input type="checkbox" class="sw" id="spKick"></label>
   <label class="set-row"><span class="t">Adaptar sozinho<small>Sobe/baixa o nível conforme você defende</small></span><input type="checkbox" class="sw" id="spAuto"></label>`);
  const g = s => grp.querySelector(s);
  CORE.onSettings.push(() => { g('#spEasy').checked = (cfg.spDiff || 2) <= 2; g('#spKick').checked = SP.kicks; g('#spAuto').checked = SP.auto; });
  CORE.onSave.push(() => { SP.diff = g('#spEasy').checked ? 2 : 3; cfg.spDiff = SP.diff; SP.kicks = g('#spKick').checked; SP.auto = g('#spAuto').checked; });
})();
if (typeof AUREN !== 'undefined') AUREN.reg('sparring', 'Oponente de treino', 'Lutador holográfico 3D que adapta ao seu jeito (treino)', () => ({ s: SP.on ? 'ok' : 'idle', d: SP.on ? `nível ${SP.diff}` : 'desligado' }));
