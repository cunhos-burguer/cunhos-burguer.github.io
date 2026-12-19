/* Alertas de pedido novo para Atendimento e Produção (carregado depois de painel.js).
   • Sirene ALTA e repetida até alguém tocar na tela (ou até o tempo máximo), vibração, voz "novo pedido", título piscando.
   • Notificação do sistema (Android/Windows/Mac) quando a aba está em segundo plano.
   • Mantém a tela ligada e a aba "viva" (sem isso o celular congela a aba e o pedido só aparece ao reabrir).
   • Faixa vermelha quando o som está desligado ou a conexão caiu: ninguém fica sem saber que o painel está cego.
   O navegador só libera som depois de um toque: o primeiro toque em QUALQUER lugar da página já liga os alertas. */
(function () {
  const AL = { ctx: null, armado: false, tocando: false, timer: null, ini: 0, max: PAPEL === 'producao' ? 90 : 180, reg: null, lock: null, manter: null, piscar: null, tituloBase: document.title, pend: '', off: 0 };
  window.AL = AL;

  const css = document.createElement('style');
  css.textContent = '#al-faixa{position:fixed;left:0;right:0;top:0;z-index:9000;padding:14px 16px;background:#d62300;color:#fff;font:800 22px/1.2 system-ui,sans-serif;text-align:center;cursor:pointer;display:none;animation:alPisca .9s infinite;box-shadow:0 4px 18px rgba(0,0,0,.6)}' +
    '#al-faixa small{display:block;font-weight:600;font-size:14px;opacity:.9;margin-top:3px}#al-faixa.on{display:block}' +
    '#al-barra{position:fixed;left:0;right:0;bottom:0;z-index:8999;padding:14px 16px;background:#7a1a00;color:#fff;font:800 17px/1.25 system-ui,sans-serif;text-align:center;cursor:pointer;display:none;border-top:3px solid #ff6a00}#al-barra.on{display:block}' +
    '#al-conexao{position:fixed;left:0;right:0;top:0;z-index:9001;padding:12px 16px;background:#000;color:#ffcc00;border-bottom:3px solid #ffcc00;font:800 18px/1.2 system-ui,sans-serif;text-align:center;display:none}#al-conexao.on{display:block}' +
    '@keyframes alPisca{0%,100%{background:#d62300}50%{background:#ff7a00}}';
  document.head.appendChild(css);
  const mk = (id) => { let e = document.getElementById(id); if (!e) { e = document.createElement('div'); e.id = id; document.body.appendChild(e); } return e; };
  const faixa = () => mk('al-faixa'), barra = () => mk('al-barra'), conexao = () => mk('al-conexao');

  /* ── som ── */
  function garantirCtx() { if (!AL.ctx) { const C = window.AudioContext || window.webkitAudioContext; if (C) AL.ctx = new C(); } return AL.ctx; }
  function sirene() {                                    // 1,2 s de duas notas alternadas, bem alto (o volume final é o do aparelho)
    const c = AL.ctx; if (!c || c.state !== 'running') return false;
    const t0 = c.currentTime, g = c.createGain(), g2 = c.createGain(), comp = c.createDynamicsCompressor(), o = c.createOscillator(), o2 = c.createOscillator();
    o.type = 'square'; o2.type = 'sawtooth'; g2.gain.value = 0.45;
    for (let k = 0; k < 4; k++) { const f = k % 2 ? 740 : 988; o.frequency.setValueAtTime(f, t0 + k * 0.3); o2.frequency.setValueAtTime(f * 2, t0 + k * 0.3); }
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.95, t0 + 0.03); g.gain.setValueAtTime(0.95, t0 + 1.12); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.2);
    o.connect(g); o2.connect(g2); g2.connect(g); g.connect(comp); comp.connect(c.destination);
    o.start(t0); o2.start(t0); o.stop(t0 + 1.25); o2.stop(t0 + 1.25); return true;
  }
  function falar(txt) { try { if (!AL.armado || !window.speechSynthesis) return; const u = new SpeechSynthesisUtterance(txt); u.lang = 'pt-BR'; u.volume = 1; u.rate = 1; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) { /* sem voz: segue só com a sirene */ } }

  /* ── manter o aparelho acordado ── */
  async function travarTela() { try { if ('wakeLock' in navigator && !AL.lock) { AL.lock = await navigator.wakeLock.request('screen'); AL.lock.addEventListener('release', () => { AL.lock = null; }); } } catch (e) { /* aparelho não permite */ } }
  function manterVivo() {                                // áudio inaudível em repetição: o navegador não congela a aba
    if (AL.manter) { AL.manter.play().catch(() => { }); return; }
    try {
      const sr = 8000, n = sr, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf), w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
      w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
      for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.round(Math.sin(2 * Math.PI * 40 * i / sr) * 24), true);
      const a = new Audio(URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }))); a.loop = true; a.volume = 0.05; a.play().catch(() => { }); AL.manter = a;
    } catch (e) { /* sem isso o painel funciona igual, só pode congelar com a tela apagada */ }
  }
  async function registrarSW() { try { if ('serviceWorker' in navigator && !AL.reg) AL.reg = await navigator.serviceWorker.register('sw.js'); } catch (e) { /* sem notificação do sistema */ } }

  /* ── ligar os alertas (precisa de um toque do usuário) ── */
  async function armar(teste) {
    const c = garantirCtx(); try { if (c) await c.resume(); } catch (e) { /* tenta de novo no próximo toque */ }
    AL.armado = !!c && c.state === 'running';
    try { if ('Notification' in window && Notification.permission === 'default') await Notification.requestPermission(); } catch (e) { /* ok */ }
    registrarSW(); travarTela(); if (AL.armado) manterVivo();
    if (AL.armado && teste) { sirene(); aviso('🔊 Teste do alarme: se não ouviu, aumente o volume do aparelho'); }
    atualizar(); return AL.armado;
  }
  function atualizar() {
    const b = $('#btn-som'); if (b) b.textContent = AL.armado ? '🔔 Alertas ativos · testar' : '🔕 Ativar alertas';
    const br = barra(); br.textContent = '🔕 ALERTAS DESLIGADOS — toque aqui para ligar o som e as notificações de pedido novo'; br.classList.toggle('on', !AL.armado);
    document.body.style.paddingBottom = AL.armado ? '' : '64px';
  }
  barra().addEventListener('click', () => armar(true));
  ['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, e => {
    if (!AL.armado) { armar(false); return; }
    if (AL.tocando && Date.now() - AL.ini > 800) silenciar();
  }, true));
  setInterval(() => {                                    // se o sistema pausou o som (ligação, outro app), tenta voltar e, se não der, avisa
    if (AL.armado && AL.ctx && AL.ctx.state !== 'running') { AL.ctx.resume().catch(() => { }); setTimeout(() => { if (AL.ctx.state !== 'running') { AL.armado = false; atualizar(); } }, 600); }
    if (AL.armado && AL.manter && AL.manter.paused) AL.manter.play().catch(() => { });
  }, 5000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && AL.armado) { travarTela(); AL.ctx && AL.ctx.resume().catch(() => { }); } });
  window.ativarSom = () => armar(true);                  // compatibilidade com o botão antigo
  const btn = $('#btn-som'); if (btn) btn.addEventListener('click', ev => { ev.stopPropagation(); armar(true); });

  /* ── alarme de pedido novo ── */
  function notificarSistema(titulo, corpo) {
    try {
      if (!('Notification' in window) || Notification.permission !== 'granted' || (!document.hidden && document.hasFocus())) return;
      const op = { body: corpo, tag: 'pedido-novo', renotify: true, requireInteraction: true, vibrate: [300, 100, 300, 100, 600], icon: 'icone-192.png', badge: 'icone-192.png', silent: false };
      if (AL.reg && AL.reg.showNotification) AL.reg.showNotification(titulo, op); else new Notification(titulo, op);
    } catch (e) { /* ok */ }
  }
  function silenciar() {
    AL.tocando = false; clearTimeout(AL.timer); clearInterval(AL.piscar); AL.piscar = null; document.title = AL.tituloBase;
    faixa().classList.remove('on'); try { speechSynthesis.cancel(); } catch (e) { /* ok */ } if (navigator.vibrate) navigator.vibrate(0);
  }
  function passo() {
    if (!AL.tocando) return;
    if (Date.now() - AL.ini > AL.max * 1000) { silenciar(); return; }
    sirene(); if (navigator.vibrate) navigator.vibrate([400, 150, 400, 150, 400]);
    AL.timer = setTimeout(passo, 2200);
  }
  window.alertaNovo = function (titulo, detalhe) {
    titulo = titulo || 'Novo pedido'; detalhe = detalhe || '';
    const f = faixa(); f.innerHTML = '🔔 ' + esc(titulo) + '<small>' + esc(detalhe) + (AL.armado ? ' · toque para silenciar' : ' · SOM DESLIGADO: toque aqui para ligar') + '</small>'; f.classList.add('on');
    f.onclick = () => { if (!AL.armado) armar(false); else silenciar(); };
    if (!AL.piscar) { let alt = false; AL.tituloBase = document.title.replace(/^🔔 NOVO PEDIDO · /, ''); AL.piscar = setInterval(() => { alt = !alt; document.title = alt ? '🔔 NOVO PEDIDO · ' + AL.tituloBase : AL.tituloBase; }, 800); }
    notificarSistema('🔔 ' + titulo, detalhe);
    if (!AL.tocando) { AL.tocando = true; AL.ini = Date.now(); passo(); falar(titulo); } else { AL.ini = Date.now(); }    // pedido novo durante o alarme: reinicia o tempo
  };

  /* ── conexão caída: o painel está "cego" ── */
  const setStatusOrig = window.setStatus;
  window.setStatus = function (on) {
    setStatusOrig(on);
    if (on) { if (AL.off) { AL.off = 0; conexao().classList.remove('on'); aviso('✅ Conexão restabelecida'); } } else if (!AL.off) AL.off = Date.now();
  };
  setInterval(() => { if (AL.off && Date.now() - AL.off > 20000) { const c = conexao(); c.textContent = '⚠️ SEM CONEXÃO COM O SERVIDOR — pedidos novos podem não aparecer. Verifique a internet do aparelho.'; c.classList.add('on'); if (AL.armado && !AL.tocando && Date.now() - AL.off < 25000) sirene(); } }, 3000);

  /* ── pedidos que chegaram com o painel fechado/congelado: este aparelho lembra quais pedidos já viu (só números de pedido, nada pessoal) ── */
  window.idsVistos = () => { try { const j = localStorage.getItem('cunhos_vistos_' + PAPEL); return j ? new Set(JSON.parse(j)) : null; } catch (e) { return null; } };
  window.guardarIds = ids => { try { const antes = window.idsVistos() || new Set(); [...ids].forEach(i => antes.add(i)); localStorage.setItem('cunhos_vistos_' + PAPEL, JSON.stringify([...antes].slice(-300))); } catch (e) { /* ok */ } };
  faixa(); conexao(); atualizar();
})();
