/* Draws window.JOURNEY twice: as a star chart, and as a walk through time below it (see journey-scene.js).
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

  // 2. Place every star, in percent of the chart. The academic rows are above the middle line,
  //    the professional rows below it, and what belongs to both sits on the line itself
  var MIDDLE = 53, rowH = 11.6, rows = {}, seen = {}, n = { academic: 0, professional: 0 };
  lines.forEach(function (l) {
    rows[l[0]] = l[2] === 'academic' ? 6 + rowH * n.academic++ : MIDDLE + 14 + rowH * 1.1 * n.professional++;
  });
  items.forEach(function (it) {
    var s = spans[it.year], own = lines.filter(function (l) { return l[0] === it.line; })[0];
    var k = seen[it.line] = (seen[it.line] || 0) + 1;
    it.path = own ? own[2] : 'both';
    s.used++;
    it.x = s.from + s.width * (s.used - 0.1) / (s.n + 0.8);
    it.y = own ? rows[it.line] + ZIG[(k + lines.indexOf(own) * 2) % ZIG.length] * rowH * 0.32 : MIDDLE;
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
  line(svg, 0, MIDDLE, 100, MIDDLE, 'middle');
  var groups = {}, labels = {};
  lines.forEach(function (l) {
    var g = groups[l[0]] = document.createElementNS(NS, 'g');
    g.setAttribute('class', l[2]);
    var mine = items.filter(function (it) { return it.line === l[0]; });
    for (var i = 1; i < mine.length; i++) line(g, mine[i - 1].x, mine[i - 1].y, mine[i].x, mine[i].y);
    svg.appendChild(g);
    var t = labels[l[0]] = document.createElement('span');
    t.className = 'fl ' + l[2]; t.textContent = l[1];
    t.style.top = rows[l[0]] + '%';
    chart.appendChild(t);
  });
  // The professional path branches off the middle line, and both paths bend to the star they share
  function curve(a, b, path) {
    var c = document.createElementNS(NS, 'path'), m = (a.x + b.x) / 2;
    c.setAttribute('d', 'M' + a.x + ' ' + a.y + 'C' + m + ' ' + a.y + ' ' + m + ' ' + b.y + ' ' + b.x + ' ' + b.y);
    c.setAttribute('class', 'bend ' + path);
    svg.appendChild(c);
  }
  var job = items.filter(function (it) { return it.line === 'work'; })[0];
  curve({ x: job.x - 9, y: MIDDLE }, job, 'professional');
  items.forEach(function (it, i) {
    if (it.path !== 'both') return;
    function before(l) { return items.slice(0, i).filter(function (q) { return q.line === l; }).pop(); }
    if (before('study')) curve(before('study'), it, 'academic');
    if (before('work')) curve(before('work'), it, 'professional');
  });

  // 4. Stars are real buttons, so keyboard and screen readers work
  var current = -1;
  var buttons = items.map(function (it, i) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'star ' + it.path;
    b.style.left = it.x + '%'; b.style.top = it.y + '%';
    b.style.setProperty('--s', 3 + it.size * 2.6 + 'px');
    b.setAttribute('aria-label', it.year + ': ' + it.title);
    b.title = it.title;
    b.addEventListener('click', function () { pick(i); });
    chart.appendChild(b);
    return b;
  });

  // 5. The walk
  // "pos" is where we are in time: 0 is the first milestone, 1 the second, and so on.
  // Photos cross the sky like suns: the next one rises on the right, the current one stands
  // in the star dial, and the last one sets on the left.
  var stage = $('stage'), shots = $('shots');
  var scene = window.JourneyScene($('scene-back'), $('scene-front'), items);
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  var last = items.length - 1, pos = 0, trip = null, current = -1, W, H, dial, wide;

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
    d.addEventListener('click', function () { if (!moved && i !== current) pick(i); });
    shots.appendChild(d);
    return d;
  });

  function measure() {
    W = stage.clientWidth; H = stage.clientHeight; wide = W > 760;
    var r = wide ? Math.min(H * 0.385, W * 0.235) : Math.min(W * 0.36, 160);
    dial = wide ? { x: W * 0.63, y: H * 0.475, r: r } : { x: W * 0.5, y: r * 1.17 + 22, r: r };
    var ground = wide ? H * 0.885 : 424;
    scene.size(W, H, { dial: dial, ground: ground, wide: wide, walker: { x: wide ? W * 0.36 : W * 0.2, size: wide ? Math.min(185, H * 0.27) : 92 } });
    items.forEach(function (it, i) {
      var shape = it.photo ? it.shape || 1.5 : 1.25;
      // as large as fits inside the ring of years, corner to corner
      it.w = r * 2.16 * shape / Math.sqrt(1 + shape * shape); it.h = it.w / shape;
      shotEls[i].style.width = it.w + 'px'; shotEls[i].style.height = it.h + 'px';
    });
  }

  function placeShots() {
    var reach = wide ? W * 0.5 : W * 0.95;
    items.forEach(function (it, i) {
      var z = i - pos, el = shotEls[i], off = Math.abs(z);
      if (off > 2) { el.style.visibility = 'hidden'; return; }
      if (it.photo && !el.firstChild.src) el.firstChild.src = 'assets/site/photos/' + it.photo + '.webp';
      var a = z * 0.62, scale = 1 - 0.5 * Math.min(1, off);
      var alpha = z < 0 ? 1 - off * 1.25 : 1 - off * 0.45;
      el.style.visibility = alpha > 0.02 ? 'visible' : 'hidden';
      el.style.opacity = Math.max(0, alpha).toFixed(3);
      el.style.zIndex = 50 - Math.round(off * 10);
      el.style.transform = 'translate3d(' + (dial.x + Math.sin(a) * reach - it.w / 2).toFixed(1) + 'px,' + (dial.y + (1 - Math.cos(a)) * reach * 1.15 - it.h / 2).toFixed(1) + 'px,0) rotate(' + (a * 16).toFixed(2) + 'deg) scale(' + scale.toFixed(4) + ')';
    });
  }

  // 6. Travelling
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
    var chapter = ''; for (var k = 0; k <= i; k++) chapter = items[k].chapter || chapter;
    $('ev-chapter').textContent = chapter;
    $('ev-chapter').className = 'chapter ' + items[i].path;
    limits(i);
    if (!trip || i === trip.to) tell(i);
    var box = $('chart-top');   // on small screens the chart scrolls sideways
    if (box.scrollWidth > box.clientWidth) box.scrollLeft = buttons[i].getBoundingClientRect().left - box.getBoundingClientRect().left + box.scrollLeft - box.clientWidth / 2;
  }
  function tell(i) { $('ev-title').textContent = items[i].title; $('ev-text').textContent = items[i].text; $('ev-credit').textContent = items[i].credit ? 'Photo: ' + items[i].credit : ''; }

  function goTo(i) {
    i = Math.max(0, Math.min(last, i));
    // if the picture is partly below the screen, bring it up, but keep the chart in view when both fit
    var r = stage.getBoundingClientRect(), low = r.bottom - window.innerHeight;
    if (wide && low > 30) window.scrollBy({ top: Math.min(low, r.top - 10), behavior: calm.matches ? 'auto' : 'smooth' });
    if (!wide && r.top > window.innerHeight * 0.35) window.scrollBy({ top: r.top - 60, behavior: calm.matches ? 'auto' : 'smooth' });
    if (calm.matches) { pos = i; mark(i); tell(i); draw(0); return; }
    setStroll(false);              // the visitor has taken over
    travel(i);
  }
  function travel(i) {
    trip = { from: pos, to: i, start: performance.now(), time: 1000 + Math.min(2200, Math.abs(i - pos) * 150) };
    wake();
  }
  // Following one path: Back and Forward skip what is not on it
  var path = 'all';
  function onPath(i) { return path === 'all' || items[i].path === path || items[i].path === 'both'; }
  function next(i, d) {
    for (i += d; i >= 0 && i <= last; i += d) if (onPath(i)) return i;
    return -1;
  }
  function limits(i) { $('prev').disabled = next(i, -1) < 0; $('next').disabled = next(i, 1) < 0; }
  function walk(d) { var i = next(planned(), d); if (i >= 0) goTo(i); }
  var choices = [].slice.call(document.querySelectorAll('.paths button'));
  function follow(p) {
    path = p;
    choices.forEach(function (c) { c.setAttribute('aria-pressed', c.dataset.path === p); });
    $('chart').dataset.path = p;
    limits(planned());
  }
  choices.forEach(function (c) {
    c.addEventListener('click', function () {
      follow(c.dataset.path);
      var i = planned();
      if (!onPath(i)) goTo(next(i, 1) >= 0 ? next(i, 1) : next(i, -1));
    });
  });
  function pick(i) { if (!onPath(i)) follow('all'); goTo(i); }
  function planned() { return trip ? trip.to : Math.round(pos); }

  // 7. The stroll. Until the visitor takes over, he walks slowly on his own and the photos drift along,
  //    which shows that the scene can be moved. It lingers at each photo so there is time to read.
  var STROLL = 5600;               // higher is slower: 5600 is about 10 seconds a photo
  var strolling = !calm.matches, seen = false, hover = false, tick = 0, wait = 0;
  function setStroll(on) {
    strolling = on; wait = 0;
    $('play').classList.toggle('paused', !on);
    $('play').setAttribute('aria-label', on ? 'Pause the walk' : 'Let him walk');
    document.querySelector('.words').setAttribute('aria-live', on ? 'off' : 'polite');   // don't read every stop aloud
  }
  function stroll(now) {
    var dt = Math.min(50, now - tick); tick = now;
    if (!strolling || !seen || hover || trip || hold) return;
    if (path !== 'all') {          // following one path: step from stop to stop
      wait += dt;
      if (wait > STROLL * 1.3) { wait = 0; var i = next(planned(), 1); if (i < 0) setStroll(false); else travel(i); }
      return;
    }
    pos = Math.min(last, pos + dt / STROLL * (1 - 0.82 * Math.cos(pos * Math.PI * 2)));
    if (pos >= last - 0.004) { pos = last; setStroll(false); }
  }

  function draw(time) { placeShots(); scene.draw(pos, time); }
  var visible = false, running = false;
  function frame(now) {
    if (!visible || calm.matches) { running = false; return; }
    if (trip) {
      var k = Math.min(1, Math.max(0, (now - trip.start) / trip.time));
      pos = trip.from + (trip.to - trip.from) * (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
      if (k === 1) { var to = trip.to; pos = to; trip = null; mark(to); tell(to); }
    }
    mark(Math.round(Math.max(0, Math.min(last, pos))));
    stage.classList.toggle('fast', !!trip && Math.abs(trip.to - pos) > 0.3);
    stroll(now);
    draw(now);
    requestAnimationFrame(frame);
  }
  function wake() { if (visible && !running && !calm.matches) { running = true; requestAnimationFrame(frame); } }
  // only draw while the scene is on screen
  new IntersectionObserver(function (e) { visible = e[0].isIntersecting; wake(); }, { rootMargin: '200px' }).observe(stage);
  // he only sets off once enough of the scene is in view
  new IntersectionObserver(function (e) { seen = e[0].intersectionRatio >= 0.45; }, { threshold: [0, 0.45, 1] }).observe(stage);
  // wait while someone is reading the words, and stop when they touch the scene or the chart
  $('stop').addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') hover = true; });
  $('stop').addEventListener('pointerleave', function () { hover = false; });
  stage.addEventListener('click', function (e) { if (!e.target.closest('.stop')) setStroll(false); });
  $('chart-top').addEventListener('pointerdown', function () { setStroll(false); });
  $('play').addEventListener('click', function () {
    if (strolling) { setStroll(false); return; }
    hover = false;
    if (planned() >= last) travel(path === 'all' ? 0 : next(-1, 1));   // at the end, start again
    setStroll(true);
  });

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
    if (Math.abs(dx) > 6) { if (!moved) setStroll(false); moved = true; trip = null; }
    if (moved) pos = Math.max(-0.3, Math.min(last + 0.3, hold.pos - dx / (wide ? 340 : 200)));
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
    if (e.key === 'ArrowRight') { e.preventDefault(); walk(1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); walk(-1); }
  });
  $('prev').addEventListener('click', function () { walk(-1); });
  $('next').addEventListener('click', function () { walk(1); });

  function resize() { measure(); draw(performance.now()); }
  window.addEventListener('resize', resize);
  calm.addEventListener('change', function () { resize(); wake(); });
  resize(); mark(0); tell(0); setStroll(strolling);
  if (document.fonts) document.fonts.ready.then(function () { draw(performance.now()); });
})();
