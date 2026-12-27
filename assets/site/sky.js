/*
  The background sky.
  - Star positions are real. For a place (latitude, longitude) and the current time,
    each star is turned into "how high above the horizon" and "which direction".
  - We always look north, so the North Star's height equals the latitude:
    7 degrees up in Sri Lanka, 60 degrees up in Helsinki.
  - Scrolling changes the place. That one number (progress, 0 to 1) drives everything.
*/
(function () {
  var FROM = { lat: 6.93, lon: 79.86 };   // Colombo
  var TO   = { lat: 60.17, lon: 24.94 };  // Helsinki

  // Sky colours from top to horizon, at the start, middle and end of the page
  var PALETTES = [
    [[20, 24, 62], [55, 44, 104], [150, 84, 122], [240, 166, 120]],
    [[10, 15, 42], [16, 24, 62], [24, 36, 82], [34, 50, 100]],
    [[6, 13, 32], [8, 28, 54], [14, 58, 80], [48, 116, 122]]
  ];

  var D = Math.PI / 180;
  var canvas = document.getElementById('sky');
  var ctx = canvas.getContext('2d');
  var lands = [].slice.call(document.querySelectorAll('.land'));
  var mark = document.getElementById('lat-mark');
  var latText = document.getElementById('lat-text');
  var clearBtn = document.getElementById('clear');
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)');

  var W, H, R, centreX, horizonY, progress = 0, target = 0;
  var mouse = { x: 0, y: 0, on: false, sx: 0, sy: 0 };  // sx, sy: smoothed offset for parallax
  var drawn = [];      // stars the visitor clicked, in order
  var litAmount = {};  // constellation index -> 0..1, so lines fade in and out

  // ---- prepare the data once ----
  var raw = window.SKY.stars, count = raw.length / 4;
  function unit(ra, dec) {
    ra *= D; dec *= D;
    return [Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec)];
  }
  var stars = [];
  for (var i = 0; i < count; i++) {
    var mag = raw[i * 4 + 2], bv = raw[i * 4 + 3];
    stars.push({
      v: unit(raw[i * 4], raw[i * 4 + 1]), mag: mag, name: window.SKY.names[i],
      size: Math.max(0.55, 2.9 - mag * 0.48), alpha: Math.min(1, 1.12 - mag * 0.15),
      color: bv < 0.1 ? '#cfe0ff' : bv < 0.7 ? '#fdf9f0' : bv < 1.2 ? '#ffe6bf' : '#ffcf9e',
      seed: (i * 2.399) % 6.283, x: 0, y: 0, seen: false
    });
  }
  var figures = window.SKY.figures.map(function (f) {
    return {
      name: f[0],
      lines: f[1].map(function (l) {
        var out = [];
        for (var k = 0; k < l.length; k += 2) out.push(unit(l[k], l[k + 1]));
        return out;
      })
    };
  });

  // ---- Milky Way ----
  // Faint dust scattered around the real plane of our galaxy (north pole of the galaxy: RA 192.86, Dec 27.13)
  var seed = 11;
  function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
  function bell() { return (rnd() + rnd() + rnd() + rnd() - 2) / 2; }
  function galactic(l, b) {
    l *= D; b *= D;
    var pole = 192.8595 * D, dec = 27.1283 * D, node = 122.932 * D;
    var sd = Math.sin(dec) * Math.sin(b) + Math.cos(dec) * Math.cos(b) * Math.cos(node - l);
    var y = Math.cos(b) * Math.sin(node - l);
    var x = Math.cos(dec) * Math.sin(b) - Math.sin(dec) * Math.cos(b) * Math.cos(node - l);
    return unit((pole + Math.atan2(y, x)) / D, Math.asin(sd) / D);
  }
  var dust = [], clouds = [];
  for (var m = 0; m < 2600; m++) dust.push({ v: galactic(rnd() * 360, bell() * 17), a: 0.12 + rnd() * 0.4 });
  for (m = 0; m < 90; m++) clouds.push({ v: galactic(m * 4, bell() * 9), s: 0.13 + rnd() * 0.15, a: 0.035 + rnd() * 0.05, warm: rnd() > 0.6 });
  function puff(r, g, b) {   // one soft round glow, drawn once and reused
    var c = document.createElement('canvas'); c.width = c.height = 128;
    var x = c.getContext('2d'), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(' + r + ',' + g + ',' + b + ',1)');
    gr.addColorStop(0.5, 'rgba(' + r + ',' + g + ',' + b + ',.32)');
    gr.addColorStop(1, 'rgba(' + r + ',' + g + ',' + b + ',0)');
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    return c;
  }
  var coolPuff = puff(150, 170, 235), warmPuff = puff(226, 176, 190), pt = {};
  function drawMilkyWay(amount) {
    // it sinks into the haze near the horizon, as in real life
    function haze(y) { return Math.min(1, Math.max(0, (horizonY - y) / (H * 0.5))); }
    ctx.globalCompositeOperation = 'lighter';
    clouds.forEach(function (c) {
      if (!project(c.v, pt)) return;
      var size = c.s * H * 2.2;
      ctx.globalAlpha = c.a * amount * 2 * haze(pt.y);
      ctx.drawImage(c.warm ? warmPuff : coolPuff, pt.x - size / 2, pt.y - size / 2, size, size);
    });
    ctx.fillStyle = '#dfe4ff';
    dust.forEach(function (d) {
      if (!project(d.v, pt)) return;
      ctx.globalAlpha = d.a * amount * haze(pt.y);
      ctx.fillRect(pt.x, pt.y, 1, 1);
    });
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  // ---- aurora ----
  // Painted small on its own canvas, one thin ray at a time, then stretched. The stretch makes it soft.
  var AW = 180, AH = 110, aur = document.createElement('canvas'), actx = aur.getContext('2d');
  aur.width = AW; aur.height = AH;
  var ray = document.createElement('canvas'), rctx = ray.getContext('2d');
  ray.width = 1; ray.height = 64;
  var rg = rctx.createLinearGradient(0, 0, 0, 64);   // violet on top, green below, sharp lower edge
  rg.addColorStop(0, 'rgba(120,80,200,0)');
  rg.addColorStop(0.3, 'rgba(132,92,205,.28)');
  rg.addColorStop(0.62, 'rgba(48,190,160,.55)');
  rg.addColorStop(0.88, 'rgba(110,255,170,1)');
  rg.addColorStop(1, 'rgba(110,255,170,0)');
  rctx.fillStyle = rg; rctx.fillRect(0, 0, 1, 64);
  var CURTAINS = [
    { y: 0.80, tall: 0.62, speed: 1, seed: 0, a: 0.62 },
    { y: 0.62, tall: 0.50, speed: -0.7, seed: 4, a: 0.42 },
    { y: 0.84, tall: 0.40, speed: 0.5, seed: 9, a: 0.34 }
  ];
  var frame = 0;
  function drawAurora(amount, time) {
    var t = time / 5200, wide = W > 960;
    frame++;
    if (frame % 2 || calm.matches) paintCurtains(t, wide);   // every other frame is enough
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = amount * (wide ? 0.85 : 0.6);
    var top = wide ? 0.06 : 0.5, bottom = wide ? 0.82 : 0.9;
    ctx.drawImage(aur, -20 + mouse.sx * 14, H * top, W + 40, H * (bottom - top));
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
  function paintCurtains(t, wide) {
    actx.globalCompositeOperation = 'source-over';
    actx.clearRect(0, 0, AW, AH);
    actx.globalCompositeOperation = 'lighter';
    CURTAINS.forEach(function (c) {
      for (var i = 0; i < AW; i++) {
        var u = i / AW, s = t * c.speed + c.seed;
        var fold = Math.sin(u * 5.2 + s) * 0.09 + Math.sin(u * 12.5 - s * 1.7) * 0.035;
        var bright = 0.55 + 0.45 * Math.sin(u * 7 + s * 1.3 + Math.sin(u * 17 + s));
        var rays = 0.72 + 0.28 * Math.sin(u * 95 + Math.sin(u * 21 + s) * 5 + s * 3);
        var h = c.tall * (0.65 + 0.35 * Math.sin(u * 9 - s)) * AH;
        // on wide screens the text is on the left, so the light gathers on the right
        var place = wide ? Math.min(1, Math.max(0.1, (u - 0.34) * 2.6)) : 1;
        // and it glows a little where the cursor is
        if (mouse.on) { var near = u - mouse.x / W; bright += 0.55 * Math.exp(-near * near * 90); }
        actx.globalAlpha = Math.min(1, Math.max(0, c.a * bright * rays * place));
        actx.drawImage(ray, i, (c.y + fold) * AH - h, 1.6, h);
      }
    });
    actx.globalAlpha = 1;
  }

  // ---- projection ----
  var M;             // rows: east, up, north axes for the current place and time
  var LOOK = 32 * D; // height of the view centre above the horizon
  function aim(p) {
    var lat = (FROM.lat + (TO.lat - FROM.lat) * p) * D;
    var lon = FROM.lon + (TO.lon - FROM.lon) * p;
    var days = Date.now() / 86400000 + 2440587.5 - 2451545;
    var lst = ((280.46062 + 360.98564737 * days + lon) % 360) * D; // local star time
    var sl = Math.sin(lat), cl = Math.cos(lat), st = Math.sin(lst), ct = Math.cos(lst);
    M = [-st, ct, 0, cl * ct, cl * st, sl, -sl * ct, -sl * st, cl];
  }
  var cosL = Math.cos(LOOK), sinL = Math.sin(LOOK);
  function project(v, out) {
    var e = M[0] * v[0] + M[1] * v[1];
    var u = M[3] * v[0] + M[4] * v[1] + M[5] * v[2];
    var n = M[6] * v[0] + M[7] * v[1] + M[8] * v[2];
    var depth = n * cosL + u * sinL, up = u * cosL - n * sinL;
    if (depth < -0.35) return false;
    var k = 2 * R / (1 + depth);
    out.x = centreX + e * k + mouse.sx * 7;
    out.y = horizonY - 2 * R * Math.tan(LOOK / 2) - up * k + mouse.sy * 5;
    return out.x > -200 && out.x < W + 200 && out.y > -200 && out.y < H + 200;
  }

  // ---- drawing ----
  function mix(a, b, t) { return Math.round(a + (b - a) * t); }
  function paintSky(p) {
    var i = p < 0.5 ? 0 : 1, t = p < 0.5 ? p * 2 : p * 2 - 1;
    // leave the colourful ends quickly so the middle of the page stays dark and readable
    t = i === 0 ? 1 - Math.pow(1 - t, 3) : t * t * t;
    var g = ctx.createLinearGradient(0, 0, 0, H * 0.86);
    [0, 0.42, 0.78, 1].forEach(function (stop, s) {
      var a = PALETTES[i][s], b = PALETTES[i + 1][s];
      g.addColorStop(stop, 'rgb(' + mix(a[0], b[0], t) + ',' + mix(a[1], b[1], t) + ',' + mix(a[2], b[2], t) + ')');
    });
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  var a = {}, b = {};
  function drawFigure(f, amount) {
    var minX = 1e9, maxX = -1e9, maxY = -1e9;
    ctx.strokeStyle = 'rgba(214,222,250,' + 0.62 * amount + ')';
    ctx.lineWidth = 1;
    ctx.beginPath();
    f.lines.forEach(function (l) {
      for (var k = 1; k < l.length; k++) {
        if (!project(l[k - 1], a) || !project(l[k], b)) continue;
        ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
        minX = Math.min(minX, a.x, b.x); maxX = Math.max(maxX, a.x, b.x); maxY = Math.max(maxY, a.y, b.y);
      }
    });
    ctx.stroke();
    if (maxX < 0) return;
    ctx.fillStyle = 'rgba(245,241,230,' + 0.9 * amount + ')';
    ctx.font = 'italic 19px Newsreader, Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(f.name, (minX + maxX) / 2, maxY + 26);
  }

  function nearestFigure() {
    var best = -1, bestD = 95 * 95;
    figures.forEach(function (f, i) {
      var closest = 1e9;
      f.lines.forEach(function (l) {
        for (var k = 1; k < l.length; k++) {
          if (!project(l[k - 1], a) || !project(l[k], b)) continue;
          var dx = b.x - a.x, dy = b.y - a.y, len = dx * dx + dy * dy || 1;
          var t = Math.max(0, Math.min(1, ((mouse.x - a.x) * dx + (mouse.y - a.y) * dy) / len));
          var ex = a.x + t * dx - mouse.x, ey = a.y + t * dy - mouse.y, d = ex * ex + ey * ey;
          if (d < closest) closest = d;
        }
      });
      if (closest < bestD && clearOfText(f)) { bestD = closest; best = i; }
    });
    return best;
  }
  // True when this point of the screen has text on it
  function overText(x, y) {
    var el = document.elementFromPoint(x, y);
    return !!(el && el.closest('h1, h2, h3, p, dl, ol, ul'));
  }
  // Skip a constellation if any of its corners would run through text
  function clearOfText(f) {
    return f.lines.every(function (l) {
      return l.every(function (v) { return !project(v, a) || !overText(a.x, a.y); });
    });
  }
  var home = figures.findIndex(function (f) { return f.name === 'Ursa Minor'; });

  function render(time) {
    // on wide screens the North Star drifts right, to stay clear of the rock and then of the text
    centreX = W > 960 ? W * (0.52 + 0.24 * progress) : W * 0.5;
    aim(progress);
    paintSky(progress);
    // quieter sky behind the reading sections
    var ends = Math.max(1 - progress * 7, (progress - 0.84) * 6.5, 0);
    var strength = 0.5 + 0.5 * Math.min(1, ends);

    drawMilkyWay(0.3 + 0.5 * Math.min(1, Math.max(0, (progress - 0.8) * 6)));
    var north = Math.min(1, Math.max(0, (progress - 0.8) * 6));
    if (north) drawAurora(north, time);

    var lit = mouse.on && !overText(mouse.x, mouse.y) ? nearestFigure() : -1;
    if (lit < 0 && ends > 0.3 && W > 960 && clearOfText(figures[home])) lit = home;
    figures.forEach(function (f, i) {
      var goal = i === lit ? (ends > 0.3 ? 1 : 0.35) : 0, now = litAmount[i] || 0;
      now = calm.matches ? goal : now + (goal - now) * 0.12;
      litAmount[i] = now < 0.01 ? 0 : now;
      if (litAmount[i]) drawFigure(f, litAmount[i]);
    });

    var near = [];
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      s.seen = project(s.v, s);
      if (!s.seen) continue;
      var fade = Math.min(1, Math.max(0.12, (horizonY + 30 - s.y) / (H * 0.3)));
      if (ends < 0.3) fade = 1;
      var tw = s.mag < 3 && !calm.matches ? 0.82 + 0.18 * Math.sin(time / 700 + s.seed) : 1;
      ctx.globalAlpha = Math.max(0, s.alpha * strength * fade * tw);
      ctx.fillStyle = s.color;
      if (s.size < 1) ctx.fillRect(s.x, s.y, 1.3, 1.3);
      else { ctx.beginPath(); ctx.arc(s.x, s.y, s.size, 0, 6.284); ctx.fill(); }
      if (s.name === 'Polaris') {
        ctx.globalAlpha = strength;
        ctx.beginPath(); ctx.arc(s.x, s.y, 3.2, 0, 6.284); ctx.fill();
        if (ends > 0.3 && !overText(s.x + 12, s.y - 12) && !overText(s.x + 150, s.y - 12)) {
          ctx.globalAlpha = Math.min(1, ends);
          ctx.font = 'italic 17px Newsreader, Georgia, serif'; ctx.textAlign = 'left';
          ctx.fillText('Polaris, the North Star', s.x + 12, s.y - 9);
        }
      }
      if (mouse.on && s.mag < 4.9) {
        var d = Math.hypot(s.x - mouse.x, s.y - mouse.y);
        if (d < 150) near.push([d, s]);
      }
    }
    ctx.globalAlpha = 1;

    // lines from the cursor to the closest stars
    near.sort(function (p, q) { return p[0] - q[0]; });
    near.slice(0, 5).forEach(function (n) {
      ctx.strokeStyle = 'rgba(255,199,119,' + (1 - n[0] / 150) * 0.75 * strength + ')';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(mouse.x, mouse.y); ctx.lineTo(n[1].x, n[1].y); ctx.stroke();
    });

    // the visitor's own constellation
    if (drawn.length) {
      ctx.strokeStyle = ctx.fillStyle = '#ffc777';
      ctx.lineWidth = 1.5;
      for (var k = 0; k < drawn.length; k++) {
        if (!drawn[k].seen) continue;
        ctx.beginPath(); ctx.arc(drawn[k].x, drawn[k].y, 3.6, 0, 6.284); ctx.fill();
        if (k && drawn[k - 1].seen) { ctx.beginPath(); ctx.moveTo(drawn[k - 1].x, drawn[k - 1].y); ctx.lineTo(drawn[k].x, drawn[k].y); ctx.stroke(); }
      }
    }
    moveLand();
  }

  // Parallax: near layers sink faster than far ones, as if you were lifting off
  function moveLand() {
    var y = window.scrollY, left = document.documentElement.scrollHeight - H - y;
    lands.forEach(function (el) {
      var depth = +el.dataset.depth;
      var away = el.dataset.land === 'lk' ? y : left;
      var h = el.offsetHeight;
      var sink = Math.min(h + 40, away * (0.35 + depth * 0.22));
      var px = calm.matches ? 0 : mouse.sx * depth * -9;
      el.style.transform = 'translate3d(' + px.toFixed(1) + 'px,' + sink.toFixed(1) + 'px,0)';
      el.style.visibility = sink > h + 20 ? 'hidden' : 'visible';
    });
    var lat = FROM.lat + (TO.lat - FROM.lat) * progress;
    mark.style.bottom = progress * 100 + '%';
    latText.textContent = lat.toFixed(0) + '° N';
  }

  // ---- loop ----
  function readScroll() {
    var max = document.documentElement.scrollHeight - window.innerHeight;
    target = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
  }
  function tick(time) {
    if (!calm.matches) {
      progress += (target - progress) * 0.14;
      if (Math.abs(target - progress) < 0.0002) progress = target;
      var tx = mouse.on ? mouse.x / W * 2 - 1 : 0, ty = mouse.on ? mouse.y / H * 2 - 1 : 0;
      mouse.sx += (tx - mouse.sx) * 0.06; mouse.sy += (ty - mouse.sy) * 0.06;
      render(time);
      requestAnimationFrame(tick);   // browsers pause this in hidden tabs
    }
  }
  // With reduced motion there is no loop: draw only when something changes
  function still() { if (calm.matches) { progress = target; mouse.sx = mouse.sy = 0; render(0); } }

  function resize() {
    var ratio = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = W * ratio; canvas.height = H * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    R = H * 0.62; horizonY = H * 0.82;
    readScroll(); still();
  }

  window.addEventListener('resize', resize);
  window.addEventListener('scroll', function () { readScroll(); still(); }, { passive: true });
  window.addEventListener('pointermove', function (e) {
    mouse.x = e.clientX; mouse.y = e.clientY;
    mouse.on = !(e.target.closest && e.target.closest('.journey, a, button'));
    still();
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', function () { mouse.on = false; still(); });
  window.addEventListener('click', function (e) {
    if (e.target.closest('a, button, .journey')) return;
    mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = true;
    var best = null, bestD = 40;
    stars.forEach(function (s) {
      if (!s.seen || s.mag > 4.9) return;
      var d = Math.hypot(s.x - mouse.x, s.y - mouse.y);
      if (d < bestD) { bestD = d; best = s; }
    });
    if (best && drawn[drawn.length - 1] !== best) { drawn.push(best); clearBtn.hidden = false; }
    still();
  });
  function clear() { drawn = []; clearBtn.hidden = true; still(); }
  clearBtn.addEventListener('click', clear);
  window.addEventListener('keydown', function (e) { if (e.key === 'Escape') clear(); });

  function start() { if (calm.matches) still(); else requestAnimationFrame(tick); }
  calm.addEventListener('change', start);
  resize();
  progress = target;
  start();
  if (document.fonts) document.fonts.ready.then(still);
})();
