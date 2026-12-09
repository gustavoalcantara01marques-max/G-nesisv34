/* ======================================================= Gênesis v34 — blindagem contra travadas
   Se um módulo ou comando falhar, o Gênesis mostra um aviso curto e CONTINUA, em vez de travar o app.
   O laço do HUD é protegido (um quadro com erro não para a animação para sempre) e um cão de guarda
   destrava o assistente se ele ficar “ocupado” preso por muito tempo. (O terminal/servidor da v34
   antiga foi removido a pedido.) */
const V34 = { _busyAt: 0 };
(function hardening() {
  let lastToast = 0;
  const softFail = (where, msg) => {
    const now = Date.now();
    try { if (now - lastToast > 8000) { lastToast = now; toast('Tive uma falha interna, mas continuo funcionando.', 5000); } } catch (e) {}
    console.warn('[blindagem]', where, msg);
  };
  addEventListener('error', e => { softFail('erro', e && (e.message || (e.error && e.error.message))); }, true);
  addEventListener('unhandledrejection', e => { softFail('promessa', e && e.reason && (e.reason.message || e.reason)); });

  /* mantém o laço do HUD vivo mesmo se um quadro falhar (senão a animação para para sempre) */
  if (typeof frame === 'function') {
    const _frame = frame;
    frame = function (now) { try { return _frame.call(this, now); } catch (e) { softFail('HUD', e && e.message); try { requestAnimationFrame(frame); } catch (_) {} } };
    try { window.frame = frame; } catch (e) {}
  }

  /* cão de guarda: se o Gênesis ficar “pensando/ocupado” travado por mais de 30 s, destrava sozinho */
  setInterval(() => {
    try {
      if (typeof busy !== 'undefined') {
        if (busy && !V34._busyAt) V34._busyAt = Date.now();
        if (busy && V34._busyAt && Date.now() - V34._busyAt > 30000) {
          busy = false; if (typeof setState === 'function') setState('idle'); try { showSub(''); } catch (e) {}
          V34._busyAt = 0; softFail('travamento', 'destravei após 30 s sem resposta');
        }
        if (!busy) V34._busyAt = 0;
      }
    } catch (e) {}
  }, 5000);
})();
if (typeof AUREN !== 'undefined') AUREN.reg('v34', 'Blindagem', 'Erros não derrubam o app; o HUD não congela', () => ({ s: 'ok', d: 'ativa' }));

/* ---------- modo sem internet: o reconhecimento de voz offline é nativo (EXTRA_PREFER_OFFLINE);
   aqui fica a ajuda do que funciona offline, mais clara. ---------- */
const V34_OFFLINE = 'Sem internet eu faço o que não depende da IA: Wi-Fi, Bluetooth, dados, modo avião, lanterna, ' +
  'volume, não perturbe, abrir apps, ligar para contatos, alarmes, lembretes, listas e notas, controle da TV por ' +
  'infravermelho e as configurações rápidas. O que precisa da internet (conversar, criar imagem, modelo 3D na nuvem, ' +
  'traduzir com a IA) eu aviso na hora. O reconhecimento de voz offline usa o pacote de português do Android — se ele ' +
  'não estiver baixado, instale em Configurações do Android › Idioma › Reconhecimento de voz offline.';
if (typeof SKILLS !== 'undefined') SKILLS.unshift({
  n: 'offline-ajuda',
  t: /\b(o que (voce )?faz sem internet|funciona (sem internet|offline)|modo (sem internet|offline)|sem internet o que)\b/,
  run: () => (typeof U === 'function' ? `${V34_OFFLINE.replace('eu faço', U() + ', eu faço')}` : V34_OFFLINE),
});
/* mensagem offline mais útil (aponta o “o que funciona sem internet”) */
try {
  if (typeof FALLBACK_OFF !== 'undefined' && Array.isArray(FALLBACK_OFF)) {
    FALLBACK_OFF.length = 0;
    FALLBACK_OFF.push(
      `Estou sem internet, {U}. Faço os comandos do celular (Wi-Fi, lanterna, ligar, alarme, abrir app, listas); diga “o que você faz sem internet” para a lista. Conversar e criar coisas com a IA voltam quando a conexão voltar.`,
      `Sem conexão agora, {U}. Resolvo comandos locais e lembretes; o resto volta com a internet.`
    );
  }
} catch (e) {}
