/* Syzybeam homepage: the language switch, the rise of sections, and the hero's star system. */
(function () {
  'use strict';
  var root = document.documentElement;
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Language ---------- */
  function setLang(lang, keep) {
    lang = lang === 'en' ? 'en' : 'ko';
    root.setAttribute('data-lang', lang);
    root.setAttribute('lang', lang);
    var imgs = document.querySelectorAll('img[data-ko]');
    for (var i = 0; i < imgs.length; i++) {
      var im = imgs[i], src = im.getAttribute('data-' + lang);
      if (src && im.getAttribute('src') !== src) im.setAttribute('src', src);
      if (im.hasAttribute('data-alt-en')) {
        if (!im.hasAttribute('data-alt-ko')) im.setAttribute('data-alt-ko', im.getAttribute('alt'));
        im.setAttribute('alt', im.getAttribute('data-alt-' + lang));
      }
    }
    var btns = document.querySelectorAll('[data-set-lang]');
    for (var b = 0; b < btns.length; b++) btns[b].setAttribute('aria-pressed', String(btns[b].getAttribute('data-set-lang') === lang));
    if (keep) { try { localStorage.setItem('syzybeam-lang', lang); } catch (e) {} }
  }
  var asked = (location.search.match(/[?&]lang=(ko|en)/) || [])[1];
  var kept = null;
  try { kept = localStorage.getItem('syzybeam-lang'); } catch (e) {}
  setLang(asked || kept || ((navigator.language || 'ko').toLowerCase().indexOf('ko') === 0 ? 'ko' : 'en'), false);
  document.addEventListener('click', function (ev) {
    var t = ev.target.closest ? ev.target.closest('[data-set-lang]') : null;
    if (t) setLang(t.getAttribute('data-set-lang'), true);
  });

  /* ---------- The top bar turns solid once the page has moved ---------- */
  var bar = document.querySelector('.bar');
  function barState() { if (bar) bar.classList.toggle('solid', window.scrollY > 24); }
  window.addEventListener('scroll', barState, { passive: true }); barState();

  /* ---------- Sections rise as they come into view ---------- */
  var rising = document.querySelectorAll('.name, .feature-shot, .feature-copy, .mode, .terms-list li, .get');
  if (!still && 'IntersectionObserver' in window) {
    var seen = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('seen'); seen.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    for (var r = 0; r < rising.length; r++) { rising[r].classList.add('rise'); seen.observe(rising[r]); }
  }

  /* ---------- The hero's star system ----------
     Five planets on five orbits. One number, the turn, sets them all: the planet on orbit i stands at turn * k[i],
     so whenever the turn comes back to a whole circle they stand in one line and the beam fires.
     The turn runs by itself, and a drag turns it by hand, as a finger does in the game. */
  var canvas = document.getElementById('orbit');
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext('2d');
  var flag = document.getElementById('alignFlag');
  var hint = document.querySelector('.stage-hint');
  var TAU = Math.PI * 2;
  var TILT = -0.30;      /* the whole system leans a little */
  var FLAT = 0.44;       /* orbits are seen from above and to the side */
  var HEAD = -0.10;      /* where the line of the alignment points, in the system's own plane */
  var bodies = [
    { src: 'img/p124.webp', r: 0.27, k: 5, size: 0.066 },
    { src: 'img/p136.webp', r: 0.42, k: 4, size: 0.084 },
    { src: 'img/p58.webp', r: 0.57, k: 3, size: 0.058 },
    { src: 'img/p12.webp', r: 0.74, k: 2, size: 0.13 },
    { src: 'img/p142.webp', r: 0.93, k: 1, size: 0.115 }
  ];
  var star = { src: 'img/p0.webp', size: 0.19 };
  var pending = bodies.length + 1;
  function load(o) { o.img = new Image(); o.img.onload = o.img.onerror = function () { pending--; if (still) frame(0); }; o.img.src = o.src; }
  bodies.forEach(load); load(star);

  var W = 0, H = 0, cx = 0, cy = 0, R = 0, dpr = 1;
  function size() {
    var box = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = box.width; H = box.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    var wide = W > H * 1.15;
    cx = W * (wide ? 0.56 : 0.5); cy = H * (wide ? 0.5 : 0.52);
    R = Math.min(W * (wide ? 0.4 : 0.47), H * (wide ? 0.78 : 0.62));
    if (still) frame(0);
  }
  /* A point of the system's plane, put on the screen. */
  function place(r, a) {
    var x = Math.cos(a) * r * R, y = Math.sin(a) * r * R * FLAT;
    return { x: cx + x * Math.cos(TILT) - y * Math.sin(TILT), y: cy + x * Math.sin(TILT) + y * Math.cos(TILT), front: Math.sin(a) };
  }

  var turn = still ? 0 : -1.1;  /* a little before the line, so the first alignment comes within a few seconds */
  var push = 0;                 /* what a drag left behind */
  var fire = 0;                 /* 1 at the moment the beam fires, falling to 0 */
  var armed = true;
  var dragging = false, lastX = 0, last = 0, onScreen = true, fired = 0, looping = false;

  function offLine() { var d = turn % TAU; if (d < 0) d += TAU; return Math.min(d, TAU - d); }

  function drawOrbit(r, glow) {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(TILT); ctx.scale(1, FLAT);
    ctx.beginPath(); ctx.arc(0, 0, r * R, 0, TAU); ctx.restore();
    ctx.lineWidth = 1 + glow * 1.4;
    ctx.strokeStyle = 'rgba(' + Math.round(150 + 105 * glow) + ',' + Math.round(170 + 50 * glow) + ',' + Math.round(255 - 110 * glow) + ',' + (0.2 + 0.5 * glow) + ')';
    ctx.stroke();
  }
  function drawBody(o, p) {
    if (!o.img || !o.img.naturalWidth) return;
    var s = o.size * R * 2 * (1 + 0.1 * p.front), w = s, h = s * o.img.naturalHeight / o.img.naturalWidth;
    if (o.img.naturalHeight > o.img.naturalWidth) { h = s; w = s * o.img.naturalWidth / o.img.naturalHeight; }
    ctx.drawImage(o.img, p.x - w / 2, p.y - h / 2, w, h);
  }
  function drawStar() {
    var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.62);
    g.addColorStop(0, 'rgba(255,224,170,' + (0.75 + 0.25 * fire) + ')'); g.addColorStop(0.3, 'rgba(255,150,70,' + (0.3 + 0.3 * fire) + ')'); g.addColorStop(1, 'rgba(255,120,50,0)');
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R * 0.62, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'source-over';
    drawBody(star, { x: cx, y: cy, front: 0 });
  }
  function drawBeam() {
    if (fire <= 0.01) return;
    var a = place(0, HEAD), b = place(2.6, HEAD), grow = Math.min(1, (1 - fire) * 5);
    var ex = a.x + (b.x - a.x) * grow, ey = a.y + (b.y - a.y) * grow;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    var widths = [R * 0.2, R * 0.085, R * 0.03], cols = ['rgba(255,150,70,', 'rgba(255,214,150,', 'rgba(255,255,255,'], alphas = [0.2, 0.55, 0.95];
    for (var i = 0; i < 3; i++) {
      ctx.strokeStyle = cols[i] + (alphas[i] * fire) + ')'; ctx.lineWidth = widths[i] * (0.6 + 0.4 * fire);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(ex, ey); ctx.stroke();
    }
    ctx.restore();
  }

  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
    if (!still) {
      var off = offLine();
      if (!dragging) {
        /* The turn slows as the planets near the line, so the moment can be seen. */
        var pace = 0.42 * (0.16 + 0.84 * Math.min(1, off / 0.5));
        turn += (pace + push) * dt; push *= Math.pow(0.02, dt);
      }
      off = offLine();
      if (armed && off < 0.035) {
        armed = false; fire = 1; fired++;
        if (flag) { flag.classList.add('on'); setTimeout(function () { flag.classList.remove('on'); }, 1500); }
        if (hint && fired > 1) hint.classList.add('gone');
      }
      if (off > 0.3) armed = true;
      fire = Math.max(0, fire - dt * 0.75);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    var near = Math.max(fire, still ? 1 : Math.max(0, 1 - offLine() / 0.35) * 0.6);
    var spots = bodies.map(function (o) { return { o: o, p: place(o.r, HEAD + turn * o.k) }; });
    bodies.forEach(function (o) { drawOrbit(o.r, near); });
    spots.filter(function (s) { return s.p.front < 0; }).forEach(function (s) { drawBody(s.o, s.p); });
    if (still) { fire = 0.55; drawBeam(); fire = 0; } else drawBeam();
    drawStar();
    spots.filter(function (s) { return s.p.front >= 0; }).forEach(function (s) { drawBody(s.o, s.p); });
    if (fire > 0.5) {   /* the flash stays round the star, so the canvas never shows its own edge */
      var fl = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 1.15);
      fl.addColorStop(0, 'rgba(255,236,200,' + ((fire - 0.5) * 0.7) + ')'); fl.addColorStop(1, 'rgba(255,236,200,0)');
      ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = fl; ctx.beginPath(); ctx.arc(cx, cy, R * 1.15, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'source-over';
    }
    looping = !still && onScreen && !document.hidden;
    if (looping) requestAnimationFrame(frame);
  }

  size();
  window.addEventListener('resize', size);
  if (still) { frame(0); return; }

  canvas.addEventListener('pointerdown', function (e) { dragging = true; lastX = e.clientX; push = 0; canvas.classList.add('dragging'); try { canvas.setPointerCapture(e.pointerId); } catch (x) {} });
  canvas.addEventListener('pointermove', function (e) {
    if (!dragging) return;
    var d = (e.clientX - lastX) * 0.0045; lastX = e.clientX; turn += d; push = d * 30;
  });
  function drop() { dragging = false; canvas.classList.remove('dragging'); if (hint) hint.classList.add('gone'); }
  canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop);

  function wake() { if (looping) return; looping = true; last = performance.now(); requestAnimationFrame(frame); }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { var was = onScreen; onScreen = es[0].isIntersecting; if (onScreen && !was) wake(); }).observe(canvas);
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden && onScreen) wake(); });
  wake();
})();
