/* «Мастер слова»: заголовок собирается из золотых искр, рассыпается под курсором/пальцем и собирается снова. */
(function () {
  var h1 = document.querySelector('.ms-hero h1');
  if (!h1 || !window.requestAnimationFrame) return;
  if (location.search.indexOf('fx=1') < 0 && window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var cv = document.createElement('canvas');
  if (!cv.getContext) return;
  var ctx = cv.getContext('2d');
  var PAD = 60, dpr = Math.min(window.devicePixelRatio || 1, 2);
  var parts = [], W = 0, H = 0, mouse = { x: -1e4, y: -1e4, on: false }, lastTouch = 0;
  var state = 'build', t0 = 0, settled = 0, raf = 0;

  h1.style.position = 'relative';
  var sec = h1.closest('section'); if (sec) sec.style.overflow = 'hidden';
  cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:absolute;left:' + -PAD + 'px;top:' + -PAD + 'px;pointer-events:none;z-index:2;transition:opacity .6s ease';
  h1.appendChild(cv);
  h1.style.transition = 'color .7s ease, text-shadow .7s ease';
  var baseColor = getComputedStyle(h1).color;

  function lines(text, font, maxW) {
    ctx.font = font;
    var words = text.split(/\s+/), out = [], cur = '';
    for (var i = 0; i < words.length; i++) {
      var tr = cur ? cur + ' ' + words[i] : words[i];
      if (ctx.measureText(tr).width > maxW && cur) { out.push(cur); cur = words[i]; } else cur = tr;
    }
    if (cur) out.push(cur);
    return out;
  }

  function build() {
    var r = h1.getBoundingClientRect(), cs = getComputedStyle(h1);
    W = Math.ceil(r.width + PAD * 2); H = Math.ceil(r.height + PAD * 2);
    cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px';
    var font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
    var lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.1;
    var text = h1.textContent.trim();
    var ls = lines(text, font, r.width);
    // рисуем текст во внеэкранный холст и снимаем точки
    var off = document.createElement('canvas'); off.width = W; off.height = H;
    var o = off.getContext('2d');
    o.font = font; o.textAlign = 'center'; o.textBaseline = 'middle'; o.fillStyle = '#fff';
    var top = PAD + (r.height - ls.length * lh) / 2;
    for (var i = 0; i < ls.length; i++) o.fillText(ls[i], W / 2, top + lh * (i + 0.5));
    var d = o.getImageData(0, 0, W, H).data;
    var step = W < 520 ? 3 : 4, old = parts;
    parts = [];
    for (var y = 0; y < H; y += step) for (var x = 0; x < W; x += step) {
      if (d[(y * W + x) * 4 + 3] > 140) {
        var a = Math.random() * Math.PI * 2, rad = Math.max(W, H) * (0.45 + Math.random() * 0.6);
        var p = old[parts.length];
        parts.push({
          tx: x, ty: y,
          x: p ? p.x : W / 2 + Math.cos(a) * rad, y: p ? p.y : H / 2 + Math.sin(a) * rad * 0.6,
          vx: 0, vy: 0,
          delay: Math.random() * 0.55 + (x / W) * 0.5,
          s: Math.random() * 1.1 + 0.9,
          hue: Math.random()
        });
      }
    }
  }

  function color(h, al) {
    // от светлого золота к меди
    var r = 245 - h * 40, g = 214 - h * 70, b = 150 - h * 80;
    return 'rgba(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ',' + al + ')';
  }

  function frame(ts) {
    if (!t0) t0 = ts;
    var t = (ts - t0) / 1000, moving = 0;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      if (t < p.delay && state === 'build') {
        ctx.fillStyle = color(p.hue, 0.25);
        ctx.fillRect(p.x, p.y, p.s, p.s);
        moving++;
        continue;
      }
      var dx = p.tx - p.x, dy = p.ty - p.y;
      p.vx += dx * 0.045; p.vy += dy * 0.045;
      // закрутка при сборке
      if (state === 'build') { p.vx += -dy * 0.006; p.vy += dx * 0.006; }
      if (mouse.on) {
        var mx = p.x - mouse.x, my = p.y - mouse.y, d2 = mx * mx + my * my, R = 70;
        if (d2 < R * R) { var f = (1 - Math.sqrt(d2) / R) * 4.2; var dd = Math.sqrt(d2) || 1; p.vx += mx / dd * f; p.vy += my / dd * f; }
      }
      p.vx *= 0.82; p.vy *= 0.82;
      p.x += p.vx; p.y += p.vy;
      var sp = Math.abs(p.vx) + Math.abs(p.vy), far = Math.abs(dx) + Math.abs(dy);
      if (sp > 0.08 || far > 0.6) moving++;
      var al = Math.min(1, 0.55 + sp * 0.12);
      ctx.fillStyle = color(p.hue, al);
      ctx.fillRect(p.x, p.y, p.s + Math.min(sp * 0.3, 2), p.s);
      if (sp > 2.2) { ctx.fillStyle = color(p.hue, 0.18); ctx.fillRect(p.x - p.vx * 2, p.y - p.vy * 2, p.s, p.s); }
    }
    ctx.globalCompositeOperation = 'source-over';
    if (moving < parts.length * 0.01 && !mouse.on) settled++; else settled = 0;
    if (settled > 12) { done(); return; }
    raf = requestAnimationFrame(frame);
  }

  function done() {
    state = 'rest'; raf = 0;
    h1.style.color = baseColor;
    h1.style.textShadow = '0 0 28px rgba(213,166,110,.45)';
    setTimeout(function () { h1.style.textShadow = ''; }, 900);
    cv.style.opacity = '0';
  }

  function wake() {
    if (state === 'build') return;
    state = 'play';
    h1.style.transition = 'none';
    h1.style.color = 'transparent';
    cv.style.transition = 'none'; cv.style.opacity = '1';
    requestAnimationFrame(function () { h1.style.transition = 'color .7s ease, text-shadow .7s ease'; cv.style.transition = 'opacity .6s ease'; });
    settled = 0;
    if (!raf) raf = requestAnimationFrame(frame);
  }

  function setPos(cx, cy) {
    var r = cv.getBoundingClientRect();
    mouse.x = cx - r.left; mouse.y = cy - r.top;
    var inside = mouse.x > 0 && mouse.y > 0 && mouse.x < W && mouse.y < H;
    if (inside) { mouse.on = true; wake(); } else mouse.on = false;
  }

  function start() {
    build();
    h1.style.color = 'transparent';
    raf = requestAnimationFrame(frame);
    window.addEventListener('mousemove', function (e) { if (Date.now() - lastTouch > 800) setPos(e.clientX, e.clientY); }, { passive: true });
    document.addEventListener('mouseleave', function () { mouse.on = false; });
    h1.addEventListener('touchstart', function (e) { lastTouch = Date.now(); var t = e.touches[0]; setPos(t.clientX, t.clientY); }, { passive: true });
    h1.addEventListener('touchmove', function (e) { lastTouch = Date.now(); var t = e.touches[0]; setPos(t.clientX, t.clientY); }, { passive: true });
    h1.addEventListener('touchend', function () { lastTouch = Date.now(); mouse.on = false; }, { passive: true });
    var rt;
    window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { var r = h1.getBoundingClientRect(); if (Math.abs(r.width + PAD * 2 - W) > 2) { build(); parts.forEach(function (p) { p.x = p.tx; p.y = p.ty; }); } }, 200); });
  }

  // ждём шрифты, чтобы частицы легли ровно по буквам
  var go = function () { setTimeout(start, 150); };
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(go); else window.addEventListener('load', go);
})();
