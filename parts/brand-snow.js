/* Falling snow for the boot scene and the blue menus: flakes settle
   into a bank, then melt and cycle. */
(function snowLayer() {
  var cvS = document.getElementById('snowCv');
  var handle = /** @type {any} */ ({ cycle: 16, running: function () { return false; }, amount: function () { return 0; }, ground: function () { return 0; }, flakes: /** @returns {any[]} */ function () { return []; } });
  window.__snow = handle;
  if (!cvS) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var SPECK = { per: 600, rMin: 0.5, rMax: 1.1, vMin: 14, vMax: 30, swayAmp: 3.5, swaySpeed: 0.5, alpha: 0.62 };
  var MID = { per: 4400, rMin: 1.8, rMax: 3.4, vMin: 26, vMax: 48, swayAmp: 7, swaySpeed: 0.6, alpha: 0.85 };
  var BLOB = { per: 45000, rMin: 26, rMax: 52, vMin: 34, vMax: 56, swayAmp: 12, swaySpeed: 0.25, alpha: 0.3 };
  var BANK_PEAK = 51; // the bank's peak in px: the tab bar's rendered height, so the pile stands as tall as the bar
  /** @param {number} a @param {number} b @returns {number} */
  function rand(a, b) { return a + Math.random() * (b - a); }
  var W = 0, H = 0, specks = /** @type {SnowFlake[]} */ ([]), mids = /** @type {SnowFlake[]} */ ([]), blobs = /** @type {SnowFlake[]} */ ([]), clock = 0, lastTs = 0, raf = 0, running = false, frames = 0, lastFrame = 0;
  var ctxS = cvS.getContext('2d');
  if (!ctxS) return;
  function resize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    var oW = W, oH = H;
    W = window.innerWidth; H = window.innerHeight;
    cvS.width = Math.round(W * dpr); cvS.height = Math.round(H * dpr);
    ctxS.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (oW > 0 && oH > 0 && (W !== oW || H !== oH)) { var sx = W / oW, sy = H / oH;
    var all = specks.concat(mids, blobs);
    for (var i = 0; i < all.length; i++) { all[i].bx *= sx; all[i].y *= sy; } } // Beta 1.159: a resize scales the field proportionally - positions are preserved, never re-scattered (Beta 1.161: every layer scales)
  }
  /** @param {number} size @param {number[][]} stops @returns {AppElement} */
  function makeSprite(size, stops) {
    var c = document.createElement('canvas'); c.width = size; c.height = size;
    var g = c.getContext('2d');
    if (!g) return c;
    var grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    for (var i = 0; i < stops.length; i++) grad.addColorStop(stops[i][0], 'rgba(255,255,255,' + stops[i][1] + ')');
    g.fillStyle = grad; g.fillRect(0, 0, size, size);
    return c;
  }
  var speckSprite = makeSprite(32, [[0, 1], [0.75, 1], [1, 0]]); // Beta 1.299: the specks draw from a sprite too - per-frame path fills cost the menus their frames (drive226)
  var midSprite = makeSprite(64, [[0, 1], [0.35, 0.8], [0.7, 0.28], [1, 0]]); // Beta 1.161: the mid layer's soft flake, rendered once
  var blobSprite = makeSprite(256, [[0, 0.55], [0.45, 0.34], [0.75, 0.13], [1, 0]]); // Beta 1.161: the near blobs' extra-soft disc, rendered once
  /** @param {boolean} scatter @returns {SnowFlake} */
  function newSpeck(scatter) {
    return { bx: rand(0, W),
      y: scatter ? rand(-4, H) : -4,
      r: rand(SPECK.rMin, SPECK.rMax),
      v: rand(SPECK.vMin, SPECK.vMax),
      phase: rand(0, Math.PI * 2),
      swayFreq: SPECK.swaySpeed * rand(0.6, 1.4),
      amp: SPECK.swayAmp * rand(0.5, 1.3),
      o: rand(0.45, 1),
      tw: rand(1.2, 2.6),
      twPhase: rand(0, Math.PI * 2),
      age: scatter ? rand(0.6, 3) : 0 };
  }
  /** @param {boolean} scatter @returns {SnowFlake} */
  function newMid(scatter) {
    return { bx: rand(0, W),
      y: scatter ? rand(-6, H) : -6,
      r: rand(MID.rMin, MID.rMax),
      v: rand(MID.vMin, MID.vMax),
      phase: rand(0, Math.PI * 2),
      swayFreq: MID.swaySpeed * rand(0.7, 1.3),
      amp: MID.swayAmp * rand(0.6, 1.2),
      o: rand(0.6, 1),
      age: scatter ? rand(0.6, 3) : 0 };
  }
  /** @param {boolean} scatter @returns {SnowFlake} */
  function newBlob(scatter) {
    return { bx: rand(0, W),
      y: scatter ? rand(-60, H) : -60,
      r: rand(BLOB.rMin, BLOB.rMax),
      v: rand(BLOB.vMin, BLOB.vMax),
      phase: rand(0, Math.PI * 2),
      swayFreq: BLOB.swaySpeed * rand(0.7, 1.3),
      amp: BLOB.swayAmp * rand(0.7, 1.3),
      o: rand(0.7, 1),
      age: 0 };
  }
  function settleAmount() {
    var t = clock % 16;
    if (t < 9) { var u = t / 9; return 1 - Math.pow(1 - u, 3); }
    if (t < 12) return 1;
    if (t < 15) return 1 - (t - 12) / 3;
    return 0;
  }
  /** @param {number} x @param {number} amount @returns {number} */
  function groundHeightAt(x, amount) {
    var maxH = BANK_PEAK * amount;
    if (maxH <= 0) return 0;
    return maxH * (0.72 + 0.16 * Math.sin(x * 0.045 + 1.7) + 0.12 * Math.sin(x * 0.013 + 0.4));
  }
  /** @param {number} amount @returns {void} */
  function render(amount) {
    frames++; // Beta 1.299: the painted-frame count drive226 times the menus against
    var ctx = ctxS;
    ctx.clearRect(0, 0, W, H);
    if (amount > 0) {
      var grad = ctx.createLinearGradient(0, H - BANK_PEAK * amount, 0, H); // the fade anchors at the bank's crest, not the canvas bottom
      grad.addColorStop(0, 'rgba(255,255,255,0.92)');
      grad.addColorStop(1, 'rgba(235,244,255,0.98)');
      ctx.beginPath();
      ctx.moveTo(0, H);
      var lastX = (Math.ceil(W / 6) + 1) * 6; // sample past the right edge so the canvas clips the wave there, never a closing chord
      for (var x = 0; x <= lastX; x += 6) ctx.lineTo(x, H - groundHeightAt(x, amount));
      ctx.lineTo(lastX, H);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.globalAlpha = Math.min(1, amount * 1.4);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    var i, f, fx;
    for (i = 0; i < specks.length; i++) { // Beta 1.161: the speck field - tiny, sharp, each twinkling on its own phase (Beta 1.299: drawn from speckSprite - the same disc, no per-frame path fill)
      f = specks[i];
      fx = f.bx + Math.sin(clock * f.swayFreq + f.phase) * f.amp;
      ctx.globalAlpha = SPECK.alpha * f.o * (0.55 + 0.45 * Math.sin(clock * f.tw + f.twPhase)) * Math.min(1, f.age / 0.6);
      var ds = f.r * 2;
      ctx.drawImage(speckSprite, fx - f.r, f.y - f.r, ds, ds);
    }
    for (i = 0; i < mids.length; i++) { // Beta 1.161: the mid layer - soft flakes from the pre-rendered sprite
      f = mids[i];
      fx = f.bx + Math.sin(clock * f.swayFreq + f.phase) * f.amp;
      ctx.globalAlpha = MID.alpha * f.o * Math.min(1, f.age / 0.6);
      var ms = f.r * 4;
      ctx.drawImage(midSprite, fx - ms / 2, f.y - ms / 2, ms, ms);
    }
    for (i = 0; i < blobs.length; i++) { // Beta 1.161: the near blobs - extra-soft discs passing in front, near the lens
      f = blobs[i];
      fx = f.bx + Math.sin(clock * f.swayFreq + f.phase) * f.amp;
      ctx.globalAlpha = BLOB.alpha * f.o;
      var bs = f.r * 2;
      ctx.drawImage(blobSprite, fx - f.r, f.y - f.r, bs, bs);
    }
    ctx.globalAlpha = 1;
  }
  var holdUntil = 0; // a menu exit's grace window: the field stays for the slide, then cuts
  function live() { // Beta 1.299: the scene is any open blue menu, plus the splash that carries the boot menu
    var rm = document.getElementById('routeMenu'), sm = document.getElementById('setMenu'), sp = document.getElementById('splash');
    if (sp && sp.classList.contains('go')) return true; // the pick fade: paint until finish() removes the splash
    if ((rm && (rm.classList.contains('open') || rm.classList.contains('show'))) || (sm && sm.classList.contains('open'))) return true;
    if (performance.now() < holdUntil) return true;
    if (sp && sp.style.visibility !== 'hidden') return true; // the splash is up and not parked for Create
    return false;
  }
  function park() { // Beta 1.299: parking freezes the clock and keeps the field - the pile is held, not ended
    if (!running) return;
    running = false;
    if (raf) window.cancelAnimationFrame(raf);
    raf = 0;
    ctxS.clearRect(0, 0, W, H);
    document.body.classList.remove('snow-scene'); // no menu open: the menus' own opaque blue is their background again
  }
  // Liveness is judged by executed frames: the boot scene is never re-opened to revive a stopped chain.
  function resume() { // Beta 1.299: the first frame paints synchronously, with the menu's first frame
    if (running && performance.now() - lastFrame <= 400) return; // alive: a frame executed just now
    if (raf) window.cancelAnimationFrame(raf); // Beta 1.300: a stopped chain leaves a stale id - clear it before the restart
    running = true;
    lastTs = 0;
    document.body.classList.add('snow-scene');
    render(settleAmount());
    raf = window.requestAnimationFrame(loop);
  }
  var menuOpenSeen = false; // the previous flip's menu state, so an exit can arm the hold
  function syncSnow() { // menu flips re-judge the scene: resume if live, park if not
    var rm = document.getElementById('routeMenu'), sm = document.getElementById('setMenu');
    var open = !!((rm && rm.classList.contains('open')) || (sm && sm.classList.contains('open')));
    if (menuOpenSeen && !open) holdUntil = performance.now() + 460; // the field outlives a menu exit, then cuts: the mirror of its instant arrival
    menuOpenSeen = open;
    if (live()) resume(); else park();
  }
  /** @param {number} ts @returns {void} */
  function loop(ts) {
    if (!running) return;
    lastFrame = performance.now(); // the liveness stamp resume() judges
    if (!live()) { park(); return; }
    if (!lastTs) lastTs = ts;
    var dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    clock += dt;
    var amount = settleAmount();
    var i, f;
    for (i = 0; i < specks.length; i++) {
      f = specks[i];
      f.age += dt;
      f.y += f.v * dt;
      if (f.y >= H - groundHeightAt(f.bx, amount) - f.r) specks[i] = newSpeck(false);
    }
    for (i = 0; i < mids.length; i++) {
      f = mids[i];
      f.age += dt;
      f.y += f.v * dt;
      if (f.y >= H - groundHeightAt(f.bx, amount) - f.r) mids[i] = newMid(false);
    }
    for (i = 0; i < blobs.length; i++) { // Beta 1.161: near-lens blobs do not land on the ground plane - they drift past it and out of the frame
      f = blobs[i];
      f.age += dt;
      f.y += f.v * dt;
      if (f.y - f.r > H) blobs[i] = newBlob(false);
    }
    render(amount);
    raf = window.requestAnimationFrame(loop);
  }
  resize();
  var area = W * H; // Beta 1.161: layer sizes follow the scene's area, so the approved sample's density is what any screen size sees
  var nSpeck = Math.min(1000, Math.round(area / SPECK.per)), nMid = Math.round(area / MID.per), nBlob = Math.max(4, Math.min(8, Math.round(area / BLOB.per)));
  // the speck count is CAPPED: density unchanged on phone-size screens, but uncapped counts billed huge screens thousands per frame
  for (var i = 0; i < nSpeck; i++) specks.push(newSpeck(true));
  for (var j = 0; j < nMid; j++) mids.push(newMid(true));
  for (var k = 0; k < nBlob; k++) blobs.push(newBlob(true));
  document.body.classList.add('snow-scene'); // Beta 1.159: while the scene is live the boot menu's background steps aside for the one field (head.html's body.snow-scene rule)
  var rzT = 0;
  window.addEventListener('resize', function () { window.clearTimeout(rzT); rzT = window.setTimeout(resize, 150); });
  running = true;
  handle.running = function () { return running; };
  handle.frames = function () { return frames; }; // Beta 1.299: drive226's frame-timing proof reads the painted count
  handle.amount = settleAmount;
  handle.ground = function () { return groundHeightAt(W / 2, settleAmount()); };
  handle.flakes = function () { var out = /** @type {{ x: number, y: number }[]} */ ([]);
    var push = /** @type {(f: SnowFlake) => void} */ (function (f) { out.push({ x: f.bx + Math.sin(clock * f.swayFreq + f.phase) * f.amp, y: f.y }); });
    specks.forEach(push); mids.forEach(push); blobs.forEach(push); return out; };
  // x is the RENDERED position (base + sway offset) - the painted one
  raf = window.requestAnimationFrame(loop);
  if (window.MutationObserver) { // Beta 1.299: menu class flips drive park/resume - the observer lands before the next paint
    /** @param {AppElement|null} el @param {any} attrs @returns {void} */
    var watch = function (el, attrs) { if (el) snowObs.observe(el, attrs); };
    var snowObs = new MutationObserver(syncSnow);
    watch(document.getElementById('routeMenu'), { attributes: true, attributeFilter: ['class'] });
    watch(document.getElementById('setMenu'), { attributes: true, attributeFilter: ['class'] });
    watch(document.getElementById('splash'), { attributes: true, attributeFilter: ['class', 'style'] });
    snowObs.observe(document.body, { childList: true }); // finish() removes the splash: the park signal
  }
})();