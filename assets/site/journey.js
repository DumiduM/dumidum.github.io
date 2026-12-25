/* Draws window.JOURNEY twice: as photos coming out of a wormhole, and as a star chart below it.
   The two stay in step: pick a star and you travel to its photo. */
(function () {
  var items = window.JOURNEY, lines = window.JOURNEY_LINES;
  var chart = document.getElementById('chart');
  var $ = function (id) { return document.getElementById(id); };
  var NS = 'http://www.w3.org/2000/svg';
  var ZIG = [0.1, -0.75, 0.55, -0.35, 0.8, -0.6, 0.3, -0.85, 0.5]; // up and down shifts, so lines look like constellations

  // 1. Each year gets width in proportion to how much happened in it
  var years = [];
  items.forEach(function (it) { if (years.indexOf(it.year) < 0) years.push(it.year); });
  var total = items.length + years.length * 1.6, x = 0, spans = {};
  years.forEach(function (y) {
    var n = items.filter(function (it) { return it.year === y; }).length;
    spans[y] = { from: x, width: (n + 1.6) / total * 100, n: n, used: 0 };
    x += spans[y].width;
  });

  // 2. Place every star, in percent of the chart
  var rowH = 92 / lines.length, seen = {};
  items.forEach(function (it) {
    var s = spans[it.year], row = lines.findIndex(function (l) { return l[0] === it.line; });
    var k = seen[it.line] = (seen[it.line] || 0) + 1;
    s.used++;
    it.x = s.from + s.width * (s.used - 0.1) / (s.n + 0.8);
    it.y = rowH * (row + 0.64) + ZIG[(k + row * 2) % ZIG.length] * rowH * 0.24;
  });

  // 3. Lines
  var svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  function line(parent, x1, y1, x2, y2, cls) {
    var l = document.createElementNS(NS, 'line');
    l.setAttribute('x1', x1); l.setAttribute('y1', y1); l.setAttribute('x2', x2); l.setAttribute('y2', y2);
    if (cls) l.setAttribute('class', cls);
    parent.appendChild(l);
  }
  chart.appendChild(svg);
  years.forEach(function (y) {
    line(svg, spans[y].from, 0, spans[y].from, 100, 'year');
    var t = document.createElement('span');
    t.className = 'yl'; t.textContent = y;
    t.style.left = 'calc(' + spans[y].from + '% + 8px)';
    chart.appendChild(t);
  });
  var groups = {}, labels = {};
  lines.forEach(function (l, row) {
    var g = groups[l[0]] = document.createElementNS(NS, 'g');
    var mine = items.filter(function (it) { return it.line === l[0]; });
    for (var i = 1; i < mine.length; i++) line(g, mine[i - 1].x, mine[i - 1].y, mine[i].x, mine[i].y);
    svg.appendChild(g);
    var t = labels[l[0]] = document.createElement('span');
    t.className = 'fl'; t.textContent = l[1];
    t.style.left = '8px'; t.style.top = rowH * row + 1 + '%';
    chart.appendChild(t);
  });

  // 4. Stars are real buttons, so keyboard and screen readers work
  var current = -1;
  var buttons = items.map(function (it, i) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'star';
    b.style.left = it.x + '%'; b.style.top = it.y + '%';
    b.style.setProperty('--s', 3 + it.size * 2.6 + 'px');
    b.setAttribute('aria-label', it.year + ': ' + it.title);
    b.title = it.title;
    b.addEventListener('click', function () { goTo(i); });
    chart.appendChild(b);
    return b;
  });

  // 5. The wormhole
  // "pos" is where we are in time: 0 is the first milestone, 1 the second, and so on.
  // A photo's distance is its index minus pos. Far photos sit small in the wormhole's mouth,
  // the one at distance 0 is right in front of us, and passed ones fly by and vanish.
  var stage = $('stage'), shots = $('shots'), hole = $('hole'), g = hole.getContext('2d');
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  var last = items.length - 1, pos = 0, speed = 0, trip = null, current = -1;
  var W, H, mouth, near, unit, offsetY, wide;

  var shotEls = items.map(function (it, i) {
    var d = document.createElement('div'), inner;
    d.className = 'shot';
    if (it.photo) {
      inner = document.createElement('img');
      inner.alt = ''; inner.draggable = false;
    } else {
      inner = document.createElement('div');
      inner.className = 'art scene-' + (it.scene || 'fi');
      inner.style.setProperty('--at', (i * 37) % 100 + '%');
    }
    d.appendChild(inner);
    d.addEventListener('click', function () { if (!moved && i !== current) goTo(i); });
    shots.appendChild(d);
    return d;
  });

  function measure() {
    var r = stage.getBoundingClientRect(), ratio = Math.min(1.5, window.devicePixelRatio || 1);
    W = r.width; H = r.height; wide = W > 760;
    offsetY = -hole.offsetTop;
    hole.width = W * ratio; hole.height = hole.offsetHeight * ratio;
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    mouth = wide ? { x: W * 0.755, y: H * 0.27, r: Math.min(W * 0.075, H * 0.14) } : { x: W * 0.79, y: 44, r: 44 };
    near = wide ? { x: W * 0.335, y: H * 0.5 } : { x: W * 0.5, y: 242 };
    // --u is a formula, so let the browser work it out
    var probe = document.createElement('i'); probe.style.cssText = 'position:absolute;width:var(--u)';
    stage.appendChild(probe); unit = probe.offsetWidth; probe.remove();
    items.forEach(function (it, i) {
      var shape = it.photo ? it.shape || 1.5 : 1.25;
      var w = Math.min(unit * Math.pow(shape, 0.7), W * (wide ? 0.52 : 0.9));
      it.w = w; it.h = w / shape;
      shotEls[i].style.width = it.w + 'px'; shotEls[i].style.height = it.h + 'px';
    });
  }

  function placeShots() {
    items.forEach(function (it, i) {
      var z = i - pos, el = shotEls[i];
      if (z < -0.95 || z > 5) { el.style.visibility = 'hidden'; return; }
      if (it.photo && !el.firstChild.src) el.firstChild.src = 'assets/site/photos/' + it.photo + '.webp';
      var x, y, scale, alpha, turn;
      if (z >= 0) {
        var t = 1 - Math.exp(-z * 0.95);                  // 0 up close, 1 inside the mouth
        var bend = Math.sin(t * Math.PI) * H * (wide ? 0.10 : 0.03);   // a curved way in
        x = near.x + (mouth.x - near.x) * t;
        y = near.y + (mouth.y - near.y) * t - bend;
        scale = Math.exp(-z * 1.12);
        alpha = Math.min(1, 1.15 - z * 0.3) * Math.min(1, (5 - z) / 2);
        turn = z * 11;
      } else {
        x = near.x + z * W * 0.22; y = near.y - z * H * 0.12;
        scale = 1 - z * 1.3; alpha = 1 + z * 1.25; turn = z * 9;
      }
      el.style.visibility = alpha > 0.02 ? 'visible' : 'hidden';
      el.style.opacity = Math.max(0, alpha).toFixed(3);
      el.style.zIndex = 100 - Math.round(z * 10);
      el.style.pointerEvents = z < -0.4 ? 'none' : 'auto';
      el.style.transform = 'translate3d(' + (x - it.w / 2).toFixed(1) + 'px,' + (y - it.h / 2).toFixed(1) + 'px,0) rotate(' + turn.toFixed(2) + 'deg) scale(' + scale.toFixed(4) + ')';
    });
  }

  // 6. Drawing the wormhole: light rushing out, a glowing ring, and a tilted disc around it
  // Its colour follows the trip: dusk orange in Sri Lanka, violet in between, aurora green in Finland
  var COLOURS = [[255, 150, 92], [186, 132, 255], [96, 245, 178]];
  function tint(k, a) {
    var p = Math.min(1, Math.max(0, k)) * 2, n = p < 1 ? 0 : 1;
    return 'rgba(' + COLOURS[n].map(function (v, i) { return Math.round(v + (COLOURS[n + 1][i] - v) * (p - n)); }).join(',') + ',' + a + ')';
  }
  var rays = [], disc = [], i;
  for (i = 0; i < 210; i++) rays.push({ a: Math.random() * 6.283, d: Math.random(), w: 0.5 + Math.random() * 1.1, warm: Math.random() });
  for (i = 0; i < 460; i++) disc.push({ a: Math.random() * 6.283, r: 1.35 + Math.pow(Math.random(), 1.7) * 2.1, s: 0.5 + Math.random() * 1.2, k: Math.random() });
  var TILT = -0.32, FLAT = 0.24;

  function drawDisc(front, cx, cy, R, time, hue) {
    var ct = Math.cos(TILT), st = Math.sin(TILT);
    // smooth bands of light first, dust on top
    g.lineCap = 'butt';
    [[1.45, 9, 0.30], [1.75, 13, 0.20], [2.15, 17, 0.12], [2.7, 22, 0.06]].forEach(function (b) {
      var band = g.createLinearGradient(cx - b[0] * R, cy, cx + b[0] * R, cy);
      band.addColorStop(0, tint(hue - 0.06, b[2] * 1.7)); band.addColorStop(0.5, tint(hue, b[2])); band.addColorStop(1, tint(hue + 0.12, b[2] * 0.35));
      g.strokeStyle = band; g.lineWidth = b[1] * R / 90;
      g.beginPath(); g.ellipse(cx, cy, b[0] * R, b[0] * R * FLAT, TILT, front ? 0 : Math.PI, front ? Math.PI : Math.PI * 2); g.stroke();
    });
    disc.forEach(function (p) {
      var a = p.a + time * 0.00042 / Math.pow(p.r, 1.5) * (1 + Math.min(6, Math.abs(speed) * 700));   // inner dust orbits faster
      if ((Math.sin(a) > 0) !== front) return;
      var ex = Math.cos(a) * p.r * R, ey = Math.sin(a) * p.r * R * FLAT;
      var bright = 0.55 + 0.45 * -Math.cos(a);          // the side turning towards us looks brighter
      g.globalAlpha = Math.max(0, (1 - (p.r - 1.35) / 2.3) * bright * 0.95);
      g.fillStyle = p.k > 0.72 ? '#fff4df' : tint(hue + (p.k - 0.4) * 0.35, 1);
      g.fillRect(cx + ex * ct - ey * st, cy + ex * st + ey * ct, p.s * 1.7, p.s * 1.1);
    });
    g.globalAlpha = 1;
  }

  function drawHole(time) {
    var hue = pos / last, cx = mouth.x, cy = mouth.y + offsetY, R = mouth.r, full = hole.offsetHeight;
    g.clearRect(0, 0, W, full);

    // a darker, deeper sky around the mouth
    var far = Math.max(W, full) * 0.72, dark = g.createRadialGradient(cx, cy, R, cx, cy, far);
    dark.addColorStop(0, 'rgba(5,5,20,.92)'); dark.addColorStop(0.35, 'rgba(9,9,34,.62)'); dark.addColorStop(1, 'rgba(10,12,40,0)');
    g.fillStyle = dark; g.fillRect(0, 0, W, full);

    g.globalCompositeOperation = 'lighter';
    var glow = g.createRadialGradient(cx, cy, R * 0.8, cx, cy, R * 4.6);
    glow.addColorStop(0, tint(hue, 0.42)); glow.addColorStop(0.3, 'rgba(120,84,200,.20)'); glow.addColorStop(1, 'rgba(60,60,160,0)');
    g.fillStyle = glow; g.fillRect(0, 0, W, full);

    // light travelling out of the mouth. The faster we move in time, the longer the streaks
    var rush = Math.min(1, Math.abs(speed) * 110), flow = calm.matches ? 0 : 0.0011 + rush * 0.02;
    g.lineCap = 'round';
    rays.forEach(function (p) {
      p.d -= flow * (0.5 + p.w) * (speed < 0 ? -1 : 1);
      if (p.d <= 0.05) { p.d = 1; p.a = Math.random() * 6.283; }
      if (p.d > 1) { p.d = 0.06; p.a = Math.random() * 6.283; }
      var r1 = R * 1.08 / p.d, r2 = R * 1.08 / Math.min(1.05, p.d + 0.012 + rush * 0.10);
      var a1 = p.a + 0.9 * p.d, a2 = p.a + 0.9 * Math.min(1.05, p.d + 0.012 + rush * 0.10);
      g.strokeStyle = p.warm > 0.62 ? tint(hue, 1) : p.warm > 0.3 ? '#dfe6ff' : '#a99cf0';
      g.globalAlpha = Math.min(1, (1 - p.d) * 1.7) * Math.min(1, (p.d - 0.04) * 5) * (0.42 + rush * 0.5);
      g.lineWidth = p.w * (0.7 + (1 - p.d) * 0.9);
      g.beginPath(); g.moveTo(cx + Math.cos(a1) * r1, cy + Math.sin(a1) * r1); g.lineTo(cx + Math.cos(a2) * r2, cy + Math.sin(a2) * r2); g.stroke();
    });
    g.globalAlpha = 1;
    drawDisc(false, cx, cy, R, time, hue);

    // the mouth: dark, with a faint violet depth
    g.globalCompositeOperation = 'source-over';
    var inside = g.createRadialGradient(cx, cy, 0, cx, cy, R);
    inside.addColorStop(0, 'rgba(60,44,120,.9)'); inside.addColorStop(0.55, 'rgba(20,14,52,.96)'); inside.addColorStop(1, 'rgba(3,3,14,1)');
    g.fillStyle = '#04040f'; g.beginPath(); g.arc(cx, cy, R, 0, 6.284); g.fill();
    g.fillStyle = inside; g.fill();

    // light bent around the edge
    g.globalCompositeOperation = 'lighter';
    var pulse = 1 + Math.sin(time / 900) * 0.05 + rush * 0.8;
    [[16, 0.05], [9, 0.11], [4, 0.28], [1.4, 0.95]].forEach(function (l) {
      g.lineWidth = l[0] * pulse; g.strokeStyle = l[0] < 2 ? 'rgba(255,246,226,' + l[1] + ')' : tint(hue, l[1]);
      g.beginPath(); g.arc(cx, cy, R * 1.03, 0, 6.284); g.stroke();
    });
    drawDisc(true, cx, cy, R, time, hue);
    g.globalCompositeOperation = 'source-over';
  }

  // 7. Travelling
  function mark(i) {
    if (i === current) return;
    current = i;
    stage.dataset.current = i;
    buttons.forEach(function (b, k) { b.setAttribute('aria-pressed', k === i); });
    lines.forEach(function (l) {
      groups[l[0]].classList.toggle('on', l[0] === items[i].line);
      labels[l[0]].classList.toggle('on', l[0] === items[i].line);
    });
    $('ev-year').textContent = items[i].year;
    $('prev').disabled = i === 0; $('next').disabled = i === last;
    if (!trip || i === trip.to) tell(i);
    var box = chart.parentNode;   // on small screens the chart scrolls sideways
    if (box.scrollWidth > box.clientWidth) box.scrollLeft = items[i].x / 100 * chart.offsetWidth - box.clientWidth / 2;
  }
  function tell(i) { $('ev-title').textContent = items[i].title; $('ev-text').textContent = items[i].text; }

  function goTo(i) {
    i = Math.max(0, Math.min(last, i));
    // from the chart, bring the wormhole back into view
    var top = stage.getBoundingClientRect().top;
    if (top < -40) window.scrollBy({ top: top - 20, behavior: calm.matches ? 'auto' : 'smooth' });
    if (calm.matches) { pos = i; mark(i); tell(i); draw(0); return; }
    trip = { from: pos, to: i, start: performance.now(), time: 750 + Math.min(1700, Math.abs(i - pos) * 130) };
    wake();
  }
  function planned() { return trip ? trip.to : Math.round(pos); }

  function draw(time) { placeShots(); drawHole(time); }
  var visible = false, running = false;
  function frame(now) {
    if (!visible || calm.matches) { running = false; return; }
    var before = pos;
    if (trip) {
      var k = Math.min(1, Math.max(0, (now - trip.start) / trip.time));
      pos = trip.from + (trip.to - trip.from) * (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
      if (k === 1) { var to = trip.to; pos = to; trip = null; mark(to); tell(to); }
    }
    speed += ((pos - before) * 0.06 - speed) * 0.25;      // smoothed, so streaks grow and shrink gently
    mark(Math.round(Math.max(0, Math.min(last, pos))));
    stage.classList.toggle('fast', !!trip && Math.abs(trip.to - pos) > 0.3);
    draw(now);
    requestAnimationFrame(frame);
  }
  function wake() { if (visible && !running && !calm.matches) { running = true; requestAnimationFrame(frame); } }
  // only draw while the wormhole is on screen
  new IntersectionObserver(function (e) { visible = e[0].isIntersecting; wake(); }, { rootMargin: '200px' }).observe(stage);

  // Drag or swipe sideways to move through time
  var hold = null, moved = false;
  stage.addEventListener('pointerdown', function (e) {
    moved = false;
    if (e.button || e.target.closest('.stop') || calm.matches) return;
    hold = { x: e.clientX, pos: pos, at: performance.now() };
  });
  window.addEventListener('pointermove', function (e) {
    if (!hold) return;
    var dx = e.clientX - hold.x;
    if (Math.abs(dx) > 6) { moved = true; trip = null; }
    if (moved) pos = Math.max(-0.3, Math.min(last + 0.3, hold.pos - dx / (wide ? 320 : 190)));
  });
  function release(e) {
    if (!hold) return;
    var h = hold; hold = null;
    if (!moved) return;
    var dx = e.clientX - h.x, quick = performance.now() - h.at < 300 && Math.abs(dx) > 30;
    goTo(quick && Math.round(pos) === Math.round(h.pos) ? Math.round(h.pos) - Math.sign(dx) : Math.round(pos));
  }
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);

  stage.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight') { e.preventDefault(); goTo(planned() + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(planned() - 1); }
  });
  $('prev').addEventListener('click', function () { goTo(planned() - 1); });
  $('next').addEventListener('click', function () { goTo(planned() + 1); });

  function resize() { measure(); draw(performance.now()); }
  window.addEventListener('resize', resize);
  calm.addEventListener('change', function () { resize(); wake(); });
  resize(); mark(0); tell(0);
})();
