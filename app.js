(function () {
  'use strict';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function $(id) { return document.getElementById(id); }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[(Math.random() * a.length) | 0]; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  /* ---------- torn paper edges ---------- */
  function seeded(s) { return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
  function torn(sheet) {
    var r = seeded(+sheet.dataset.seed * 977 + 13), pts = [], i, x, n = 26;
    for (i = 0; i <= n; i++) { x = i / n * 100; pts.push(x.toFixed(1) + '% ' + (1 + r() * 9).toFixed(1) + 'px'); }
    for (i = n; i >= 0; i--) { x = i / n * 100; pts.push(x.toFixed(1) + '% calc(100% - ' + (1 + r() * 9).toFixed(1) + 'px)'); }
    var w = document.createElement('div'); w.className = 'sheet-w';
    sheet.parentNode.insertBefore(w, sheet); w.appendChild(sheet);
    sheet.style.setProperty('--clip', 'polygon(' + pts.join(',') + ')');
  }
  [].forEach.call(document.querySelectorAll('.sheet'), torn);

  /* everything is visible from the start; only the hero names do a short wipe once the envelope has opened */
  [].forEach.call(document.querySelectorAll('.rev:not(.nm)'), function (el) { el.classList.add('in'); });

  /* ---------- petals / hearts canvas ---------- */
  var cv = $('fx'), ctx = cv.getContext('2d'), W = 0, H = 0, petals = [], bursts = [], last = 0, running = false;
  var PAL = ['#cdb8ec', '#b9a4dc', '#e6dcf4', '#f2c6d6', '#fff', '#a98fd6'];
  function size() { var d = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = W * d; cv.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0); }
  function mk(init) { return { x: rnd(0, W), y: init ? rnd(-H * .1, H) : rnd(-30, -8), s: rnd(4, 8), vy: rnd(18, 38), sw: rnd(12, 34), ph: rnd(0, 6.3), r: rnd(0, 6.3), vr: rnd(-1.4, 1.4), c: pick(PAL), a: rnd(.5, .9) }; }
  function petal(s) { ctx.beginPath(); ctx.moveTo(0, -s); ctx.bezierCurveTo(s * .9, -s * .5, s * .7, s * .8, 0, s); ctx.bezierCurveTo(-s * .7, s * .8, -s * .9, -s * .5, 0, -s); ctx.fill(); }
  function heart(s) { ctx.beginPath(); ctx.moveTo(0, s * .9); ctx.bezierCurveTo(-s * 1.5, -s * .2, -s * .7, -s * 1.1, 0, -s * .4); ctx.bezierCurveTo(s * .7, -s * 1.1, s * 1.5, -s * .2, 0, s * .9); ctx.fill(); }
  function burst(x, y, hearts, cols) {
    if (reduce) return;
    cols = cols || ['#f2a8c0', '#cdb8ec', '#f7d6e0', '#b9a4dc'];
    for (var i = 0; i < (hearts ? 14 : 22); i++) {
      var a = rnd(0, 6.28), v = rnd(60, 200);
      bursts.push({ x: x, y: y, vx: hearts ? rnd(-70, 70) : Math.cos(a) * v, vy: hearts ? -rnd(90, 210) : Math.sin(a) * v - 70, s: hearts ? rnd(6, 11) : rnd(5, 9), r: rnd(0, 6), vr: rnd(-4, 4), c: pick(cols), h: hearts, life: rnd(1.2, 2), t: 0 });
    }
  }
  function frame(t) {
    var dt = Math.min((t - last) / 1000 || 0, .05); last = t; ctx.clearRect(0, 0, W, H);
    for (var i = 0; i < petals.length; i++) {
      var p = petals[i]; p.ph += dt * .9; p.r += p.vr * dt; p.y += p.vy * dt;
      if (p.y > H + 20) { petals[i] = mk(false); continue; }
      ctx.save(); ctx.translate(p.x + Math.sin(p.ph) * p.sw, p.y); ctx.rotate(p.r); ctx.globalAlpha = p.a; ctx.fillStyle = p.c; petal(p.s); ctx.restore();
    }
    for (var j = bursts.length - 1; j >= 0; j--) {
      var b = bursts[j]; b.t += dt; if (b.t > b.life) { bursts.splice(j, 1); continue; }
      b.vy += (b.h ? 30 : 260) * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.vr * dt;
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.h ? Math.sin(b.t * 4) * .3 : b.r); ctx.globalAlpha = 1 - b.t / b.life; ctx.fillStyle = b.c; (b.h ? heart : petal)(b.s); ctx.restore();
    }
    drawShower(dt); drawGold(dt, t);
    if (running) requestAnimationFrame(frame);
  }
  size(); addEventListener('resize', size);
  var n = innerWidth < 600 ? 14 : 22; for (var q = 0; q < n; q++) petals.push(mk(true));
  if (!reduce) { running = true; requestAnimationFrame(frame); }
  document.addEventListener('visibilitychange', function () { if (reduce) return; if (document.hidden) running = false; else if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } });
  function center(el) { var r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }

  /* ---------- audio ---------- */
  var bgm = $('bgm'), snd = $('snd'), wantMusic = true, started = false;
  function setSnd(on) { snd.setAttribute('aria-pressed', on ? 'true' : 'false'); }
  function fadeTo(v, ms) {
    var from = bgm.volume, t0 = performance.now();
    (function step(t) { var k = Math.min(1, (t - t0) / ms); bgm.volume = Math.max(0, Math.min(1, from + (v - from) * k)); if (k < 1) requestAnimationFrame(step); else if (v === 0) bgm.pause(); })(t0);
  }
  /* Music is on by default. Browsers only allow sound after a touch, so it starts silently on load
     (always allowed) and is un-muted by the very first touch, which is the tap on the envelope. */
  setSnd(true);
  function unmute() {
    if (!wantMusic) return;
    started = true; bgm.muted = false; bgm.volume = 0;
    var p = bgm.paused ? bgm.play() : null;
    if (p && p.catch) p.catch(function () { setSnd(false); });
    fadeTo(.9, 2500); setSnd(true); drop();
  }
  function kick(e) { if (started || (e && snd.contains(e.target))) return; unmute(); }
  function drop() { ['pointerdown', 'touchend', 'click', 'keydown'].forEach(function (t) { document.removeEventListener(t, kick, true); }); }
  ['pointerdown', 'touchend', 'click', 'keydown'].forEach(function (t) { document.addEventListener(t, kick, true); });
  function playMusic() { unmute(); }
  (function boot() {
    bgm.volume = .9;
    var p = bgm.play();
    if (p && p.then) p.then(function () { if (!bgm.muted) { started = true; drop(); } }, function () { bgm.muted = true; var q = bgm.play(); if (q && q.catch) q.catch(function () {}); });
  })();
  snd.addEventListener('click', function () {
    if (bgm.paused || bgm.muted || !started) { wantMusic = true; started = true; drop(); bgm.muted = false; bgm.volume = 0; var p = bgm.play(); if (p && p.catch) p.catch(function () {}); setSnd(true); fadeTo(.9, 1200); }
    else { wantMusic = false; setSnd(false); fadeTo(0, 600); }
  });

  /* ---------- lavender petal shower over the names ---------- */
  var shower = [];
  var SH = ['#5b3f78', '#6f4f8f', '#8a6aa8', '#a98bc0', '#4a2f66', '#cdb6dc'];
  function startShower() {
    if (reduce) return;
    for (var i = 0; i < 90; i++) {
      shower.push({ x: rnd(-10, W + 10), y: rnd(-H * .9, -20), s: rnd(7, 15), vy: rnd(150, 300), sw: rnd(10, 40), ph: rnd(0, 6.3), r: rnd(0, 6.3), vr: rnd(-3, 3), c: pick(SH), a: rnd(.7, .95), tilt: rnd(.35, 1) });
    }
  }
  var gold = [];
  function sparkBurst(x, y) {
    if (reduce) return;
    for (var i = 0; i < 46; i++) { var a = rnd(0, 6.28), v = rnd(60, 340); gold.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, s: rnd(2, 5.5), t: 0, life: rnd(.9, 1.8), r: rnd(0, 3) }); }
  }
  function star(s) { ctx.beginPath(); ctx.moveTo(0, -s * 2); ctx.quadraticCurveTo(0, 0, s * 2, 0); ctx.quadraticCurveTo(0, 0, 0, s * 2); ctx.quadraticCurveTo(0, 0, -s * 2, 0); ctx.quadraticCurveTo(0, 0, 0, -s * 2); ctx.fill(); }
  function drawGold(dt, tm) {
    for (var i = gold.length - 1; i >= 0; i--) {
      var p = gold[i]; p.t += dt; if (p.t > p.life) { gold.splice(i, 1); continue; }
      p.vy += 160 * dt; p.vx *= .985; p.x += p.vx * dt; p.y += p.vy * dt;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r + p.t * 3); ctx.globalAlpha = 1 - p.t / p.life; ctx.fillStyle = '#f4d77c'; star(p.s); ctx.restore();
    }
  }
  function drawShower(dt) {
    for (var i = shower.length - 1; i >= 0; i--) {
      var p = shower[i]; p.ph += dt * 1.6; p.r += p.vr * dt; p.y += p.vy * dt; p.vy *= 0.9992;
      if (p.y > H + 30) { shower.splice(i, 1); continue; }
      ctx.save(); ctx.translate(p.x + Math.sin(p.ph) * p.sw, p.y); ctx.rotate(p.r); ctx.scale(1, Math.abs(Math.cos(p.ph * 1.3)) * .6 + p.tilt * .4);
      ctx.globalAlpha = p.a; ctx.fillStyle = p.c; petal(p.s); ctx.restore();
    }
  }

  /* ---------- envelope: flap up, bottom down, sides out ---------- */
  var box = $('envBox'), env = $('env'), opened = false;
  function openEnv() {
    if (opened) return; opened = true;
    var r = $('pearl').getBoundingClientRect();
    env.classList.add('press');
    playMusic();
    sparkBurst(r.left + r.width / 2, r.top + r.height / 2);
    setTimeout(function () { box.classList.add('open'); }, 380);
    setTimeout(function () { startShower(); }, 1000);
    setTimeout(function () {
      env.classList.add('go'); document.body.classList.remove('locked'); window.scrollTo(0, 0);
      [].forEach.call(document.querySelectorAll('.nm.rev'), function (el, k) { setTimeout(function () { el.classList.add('in'); }, k * 350); });
    }, 2350);
  }
  box.addEventListener('click', openEnv);

  /* ---------- scratch heart ---------- */
  var wrap = $('heartwrap'), sc = $('scratchCv'), sx = sc.getContext('2d'), tip = $('scratchTip');
  var HP = new Path2D('M50 88C20 62 2 44 2 26C2 12 13 2 26 2C36 2 45 8 50 16C55 8 64 2 74 2C87 2 98 12 98 26C98 44 80 62 50 88Z');
  var scratching = false, lx = 0, ly = 0, done = false, mv = 0, CW = 300, CH = 270;
  function foil() {
    var r = sc.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
    CW = r.width || 300; CH = r.height || 270; sc.width = CW * d; sc.height = CH * d; sx.setTransform(d, 0, 0, d, 0, 0);
    sx.save(); sx.scale(CW / 100, CH / 90); sx.clip(HP);
    sx.setTransform(d * CW / 100, 0, 0, d * CH / 90, 0, 0);
    var g = sx.createLinearGradient(0, 0, 100, 90); g.addColorStop(0, '#9c86d0'); g.addColorStop(.5, '#c8b6ea'); g.addColorStop(1, '#8e76c6');
    sx.fillStyle = g; sx.fillRect(0, 0, 100, 90);
    for (var i = 0; i < 260; i++) { sx.fillStyle = Math.random() < .5 ? 'rgba(255,255,255,.7)' : 'rgba(255,255,255,.25)'; var s = Math.random() < .1 ? .9 : .4; sx.fillRect(rnd(0, 100), rnd(0, 90), s, s); }
    sx.restore();
    sx.setTransform(d, 0, 0, d, 0, 0);
  }
  foil();
  function pt(e) { var r = sc.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  function line(x, y) { sx.globalCompositeOperation = 'destination-out'; sx.lineCap = sx.lineJoin = 'round'; sx.lineWidth = 36; sx.beginPath(); sx.moveTo(lx, ly); sx.lineTo(x + .01, y + .01); sx.stroke(); lx = x; ly = y; }
  function cleared() { var d = sx.getImageData(0, 0, sc.width, sc.height).data, a = 0, t = 0; for (var i = 3; i < d.length; i += 48) { t++; if (d[i] < 40) a++; } return a / t; }
  sc.addEventListener('pointerdown', function (e) { if (done) return; scratching = true; sc.setPointerCapture(e.pointerId); var p = pt(e); lx = p[0]; ly = p[1]; line(lx, ly); tip.textContent = 'Keep going'; });
  sc.addEventListener('pointermove', function (e) { if (!scratching || done) return; var p = pt(e); line(p[0], p[1]); if (++mv % 8 === 0 && cleared() > .4) fin(); });
  function up() { if (!scratching) return; scratching = false; if (!done && cleared() > .4) fin(); }
  sc.addEventListener('pointerup', up); sc.addEventListener('pointercancel', up);
  function fin() { done = true; wrap.classList.add('done'); tip.textContent = 'Save the date!'; var c = center(wrap); burst(c[0], c[1], true); burst(c[0], c[1], false); }

  /* ---------- Maira's bells ---------- */
  var mc = $('mcard');
  if (mc) { var ring = function () { var c = center(mc); burst(c[0], c[1] - 40, true, ['#e9c872', '#f2a8c0', '#cdb8ec']); burst(c[0], c[1] - 40, false, ['#e9c872', '#f7d6e0']); }; mc.addEventListener('click', ring); mc.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') ring(); }); }
  var cb = $('coupleBox'); if (cb) cb.addEventListener('click', function () { var c = center(cb); burst(c[0], c[1], true); });

  var tlEl = document.querySelector('.tl'); if (tlEl) tlEl.style.setProperty('--p', '1');

  /* ---------- countdown ---------- */
  var target = Date.parse('2027-01-10T11:30:00+05:30'), dD = $('cdD'), dH = $('cdH'), dM = $('cdM'), dS = $('cdS');
  function setV(el, v) { if (el.textContent !== v) { el.textContent = v; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); } }
  function tick() {
    var ms = target - Date.now();
    if (ms <= 0) { dD.textContent = dH.textContent = dM.textContent = dS.textContent = '00'; $('cdNote').textContent = 'Mubarak!'; return; }
    var s = Math.floor(ms / 1000);
    setV(dD, pad(Math.floor(s / 86400))); setV(dH, pad(Math.floor(s % 86400 / 3600))); setV(dM, pad(Math.floor(s % 3600 / 60))); setV(dS, pad(s % 60));
  }
  tick(); setInterval(tick, 1000);

})();
