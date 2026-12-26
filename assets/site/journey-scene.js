/*
  The drawn world behind the journey: a person walking through time.
  Two canvases with the photos in between:
    back   the star dial and drifting clouds
    front  hills, buildings, trees, the path and the walker
  Everything is placed from one number, "pos": 0 is the first milestone, 1 the second, and so on.
*/
window.JourneyScene = function (back, front, items) {
  var b = back.getContext('2d'), f = front.getContext('2d');
  var last = items.length - 1, W, H, dial, ground, walker, wide, STEP = 250;
  var CREAM = '#f5f1e6', LAMP = '#ffc777', PATHS = { academic: '#c6b6ff', professional: '#7fe3bf', both: '#ffc777' };

  // ---- colours: dusk in Sri Lanka, night in between, blue hour in Finland ----
  var LOOKS = {
    d1: ['#3a2a66', '#1d2559', '#0e3550'], d2: ['#5b3a7c', '#2d3580', '#15546c'], d3: ['#a9547e', '#5355aa', '#2b858b'], d4: ['#ec9270', '#9c8cda', '#90e2be'],
    cloud: ['#9a5f8c', '#474e96', '#2f6d80'], mist: ['#d98a86', '#6d70b8', '#69aeb0'],
    far: ['#573a75', '#2b3170', '#1c5064'], mid: ['#35265a', '#1d2154', '#113b4d'], near: ['#1b153c', '#11143c', '#08202f'], path: ['#f0b08a', '#a9a4e6', '#e3f1f2']
  };
  function rgb(h) { return [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16); }); }
  Object.keys(LOOKS).forEach(function (k) { LOOKS[k] = LOOKS[k].map(rgb); });
  var C = {};
  function mixColours(p) {
    var t = p * 2, n = t < 1 ? 0 : 1;
    Object.keys(LOOKS).forEach(function (k) {
      var from = LOOKS[k][n], to = LOOKS[k][n + 1];
      C[k] = 'rgb(' + from.map(function (v, i) { return Math.round(v + (to[i] - v) * (t - n)); }).join(',') + ')';
    });
  }
  function noise(n) { var s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); }

  // ---- what stands along the way: [milestone, layer (0 far, 1 mid), drawing, size] ----
  var arrive = items.findIndex(function (it) { return it.look === 'winter'; });
  var sydney = items.findIndex(function (it) { return it.photo === 'sydneyreactor'; });
  var props = [];
  function put(at, layer, what, size) { props.push({ at: at, layer: layer, what: what, size: size, n: props.length }); }
  for (var i = -4; i < last + 6; i += 0.5) {
    var r = noise(i * 3.3 + 5), abroad = i > sydney - 1 && i < sydney + 5;
    if (i < arrive - 0.5) {
      if (!abroad && r > 0.42) put(i + r * 0.3, 1, 'palm', 74 + noise(i) * 60);
      if (abroad && r > 0.5) put(i, 1, 'block', 60 + noise(i) * 60);
    } else {
      put(i + r * 0.3, 1, 'spruce', 62 + noise(i) * 84);
      if (r > 0.3) put(i + 0.2 + r * 0.2, 1, 'spruce', 40 + noise(i + 9) * 50);
    }
  }
  put(1.6, 0, 'stupa', 120); put(4.4, 1, 'campus', 74);
  put(8, 0, 'block', 120); put(8.5, 0, 'block', 168); put(9.1, 0, 'tower', 210); put(9.8, 0, 'block', 130);
  put(13, 1, 'office', 96); put(sydney + 1.6, 0, 'bridge', 150);
  put(23, 0, 'stupa', 100); put(26.2, 1, 'office', 116); put(27.6, 0, 'block', 150); put(28.2, 0, 'tower', 200); put(30, 0, 'block', 120);
  put(32, 1, 'campus', 84);
  put(arrive + 0.7, 0, 'church', 170); put(arrive + 1.5, 1, 'cabin', 58); put(arrive + 2.6, 1, 'office', 92); put(arrive + 3.8, 1, 'cabin', 52); put(last - 0.6, 0, 'church', 190); put(last + 1.4, 1, 'cabin', 60);

  function box(c, x, y, w, h) { c.fillRect(x, y, w, h); }
  function windows(c, x, y, w, h, seed) {
    var fill = c.fillStyle; c.fillStyle = LAMP;
    for (var yy = y + 8, k = 0; yy < y + h - 12; yy += 13) for (var xx = x + 6; xx < x + w - 7; xx += 11, k++) {
      c.globalAlpha = noise(seed * 7 + k) > 0.55 ? 0.75 : 0.1; c.fillRect(xx, yy, 4, 6);
    }
    c.globalAlpha = 1; c.fillStyle = fill;
  }
  var DRAW = {
    palm: function (c, s, n) {
      var lean = (noise(n) - 0.5) * s * 0.5, tx = lean, ty = -s;
      c.lineWidth = s * 0.045; c.lineCap = 'round'; c.strokeStyle = c.fillStyle;
      c.beginPath(); c.moveTo(0, 4); c.quadraticCurveTo(lean * 0.1, -s * 0.6, tx, ty); c.stroke();
      for (var k = 0; k < 8; k++) {
        var a = -Math.PI * (0.06 + k * 0.126), L = s * 0.42, ex = tx + Math.cos(a) * L, ey = ty + Math.sin(a) * L * 0.45 + L * 0.34;
        c.beginPath(); c.moveTo(tx, ty);
        c.quadraticCurveTo(tx + Math.cos(a) * L * 0.6, ty + Math.sin(a) * L * 0.8 - L * 0.08, ex, ey);
        c.quadraticCurveTo(tx + Math.cos(a) * L * 0.5, ty + Math.sin(a) * L * 0.3 + L * 0.10, tx, ty); c.fill();
      }
    },
    spruce: function (c, s) {
      for (var k = 0; k < 4; k++) {
        var top = -s + k * s * 0.2, w = s * (0.12 + k * 0.055);
        c.beginPath(); c.moveTo(0, top); c.lineTo(w, top + s * 0.34); c.lineTo(-w, top + s * 0.34); c.fill();
      }
      box(c, -s * 0.02, -s * 0.1, s * 0.04, s * 0.14);
    },
    stupa: function (c, s) {
      box(c, -s * 0.52, -s * 0.1, s * 1.04, s * 0.14);
      c.beginPath(); c.ellipse(0, -s * 0.1, s * 0.42, s * 0.46, 0, Math.PI, 0); c.fill();
      box(c, -s * 0.09, -s * 0.64, s * 0.18, s * 0.11);
      c.beginPath(); c.moveTo(-s * 0.07, -s * 0.64); c.lineTo(0, -s); c.lineTo(s * 0.07, -s * 0.64); c.fill();
    },
    tower: function (c, s) {
      box(c, -s * 0.018, -s, s * 0.036, s);
      c.beginPath(); c.ellipse(0, -s * 0.74, s * 0.085, s * 0.05, 0, 0, 7); c.fill();
      c.beginPath(); c.moveTo(-s * 0.02, -s * 0.5); c.lineTo(-s * 0.06, 0); c.lineTo(s * 0.06, 0); c.lineTo(s * 0.02, -s * 0.5); c.fill();
    },
    block: function (c, s, n) { var w = 34 + noise(n + 3) * 26; box(c, -w / 2, -s, w, s + 6); windows(c, -w / 2, -s, w, s, n); },
    office: function (c, s, n) { box(c, -s * 0.7, -s, s * 1.4, s + 6); windows(c, -s * 0.7, -s, s * 1.4, s, n); box(c, s * 0.3, -s * 1.12, s * 0.2, s * 0.14); },
    campus: function (c, s, n) {
      box(c, -s * 1.1, -s * 0.5, s * 2.2, s * 0.56); windows(c, -s * 1.1, -s * 0.5, s * 2.2, s * 0.5, n);
      c.beginPath(); c.moveTo(-s * 0.42, -s * 0.5); c.lineTo(0, -s * 0.92); c.lineTo(s * 0.42, -s * 0.5); c.fill();
    },
    bridge: function (c, s) {
      c.strokeStyle = c.fillStyle; c.lineWidth = 7; c.beginPath(); c.arc(0, s * 0.35, s * 1.15, Math.PI * 1.13, Math.PI * 1.87); c.stroke();
      c.lineWidth = 4; c.beginPath(); c.arc(0, s * 0.62, s * 1.25, Math.PI * 1.17, Math.PI * 1.83); c.stroke();
      box(c, -s * 1.5, -s * 0.2, s * 3, 6);
      for (var x = -s * 0.9; x <= s * 0.9; x += s * 0.15) { var y = s * 0.35 - Math.sqrt(Math.max(0, s * s * 1.32 - x * x)); box(c, x - 1, y, 2, -s * 0.2 - y); }
      box(c, -s * 1.12, -s * 0.5, s * 0.14, s * 0.56); box(c, s * 0.98, -s * 0.5, s * 0.14, s * 0.56);
    },
    church: function (c, s) {
      box(c, -s * 0.14, -s * 0.6, s * 0.28, s * 0.66);
      c.beginPath(); c.moveTo(-s * 0.17, -s * 0.6); c.lineTo(0, -s); c.lineTo(s * 0.17, -s * 0.6); c.fill();
      c.beginPath(); c.moveTo(s * 0.1, -s * 0.28); c.lineTo(s * 0.32, -s * 0.46); c.lineTo(s * 0.86, -s * 0.46); c.lineTo(s * 0.98, -s * 0.28); c.lineTo(s * 0.98, 6); c.lineTo(s * 0.1, 6); c.fill();
      c.fillStyle = LAMP; c.globalAlpha = 0.7; for (var k = 0; k < 4; k++) box(c, s * (0.26 + k * 0.18), -s * 0.2, s * 0.03, s * 0.11); c.globalAlpha = 1;
    },
    cabin: function (c, s) {
      var roof = c.fillStyle; c.fillStyle = '#9c4450'; box(c, -s * 0.7, -s * 0.62, s * 1.4, s * 0.68); c.fillStyle = C.path;   // snow on the roof
      c.beginPath(); c.moveTo(-s * 0.86, -s * 0.58); c.lineTo(0, -s * 1.12); c.lineTo(s * 0.86, -s * 0.58); c.fill();
      box(c, s * 0.3, -s * 1.12, s * 0.16, s * 0.34);
      c.fillStyle = LAMP; box(c, -s * 0.36, -s * 0.42, s * 0.24, s * 0.24); box(c, s * 0.12, -s * 0.42, s * 0.24, s * 0.24);
    }
  };

  // ---- the star dial: a ring of years that turns as you travel ----
  var years = [];
  items.forEach(function (it, i) { if (!i || items[i - 1].year !== it.year) years.push([it.year, i]); });
  var TURN = Math.PI * 2 / (items.length + 3);
  function star4(c, x, y, r) {
    c.beginPath();
    for (var k = 0; k < 8; k++) { var a = k * Math.PI / 4, q = k % 2 ? r * 0.28 : r; c.lineTo(x + Math.sin(a) * q, y - Math.cos(a) * q); }
    c.fill();
  }
  function disc(r, fill, alpha) { b.globalAlpha = alpha; b.fillStyle = fill; b.beginPath(); b.arc(dial.x, dial.y, r, 0, 7); b.fill(); }
  function hand(angle, len, w) {
    b.save(); b.translate(dial.x, dial.y); b.rotate(angle);
    b.beginPath(); b.moveTo(0, len * 0.16); b.lineTo(w, -len * 0.55); b.lineTo(0, -len); b.lineTo(-w, -len * 0.55); b.closePath(); b.fill();
    b.restore();
  }
  function drawDial(pos) {
    var R = dial.r, a, k;
    disc(R * 1.17, C.d1, 0.55); disc(R, C.d2, 0.85); disc(R * 0.8, C.d3, 0.7); disc(R * 0.52, C.d4, 0.6);
    b.globalAlpha = 1; b.strokeStyle = CREAM; b.fillStyle = CREAM;
    b.lineWidth = 1.5; b.beginPath(); b.arc(dial.x, dial.y, R * 1.17, 0, 7); b.stroke();
    b.lineWidth = 1; b.globalAlpha = 0.7; b.beginPath(); b.arc(dial.x, dial.y, R, 0, 7); b.stroke();
    // one tick per milestone, longer where a year begins
    items.forEach(function (it, i) {
      a = (i - pos) * TURN; var first = !i || items[i - 1].year !== it.year;
      var s = Math.sin(a), c = -Math.cos(a), len = first ? 0.055 : 0.025;
      b.globalAlpha = first ? 1 : 0.8; b.strokeStyle = PATHS[it.path]; b.lineWidth = 2; b.beginPath(); b.moveTo(dial.x + s * R, dial.y + c * R); b.lineTo(dial.x + s * R * (1 + len), dial.y + c * R * (1 + len)); b.stroke();
    });
    // years, written around the ring
    b.font = '600 ' + Math.max(12, R * 0.062) + 'px Familjen, sans-serif'; b.textAlign = 'center'; b.textBaseline = 'middle';
    var now = items[Math.max(0, Math.min(last, Math.round(pos)))].year;
    years.forEach(function (y) {
      b.save(); b.translate(dial.x, dial.y); b.rotate((y[1] - pos) * TURN);
      b.globalAlpha = y[0] === now ? 1 : 0.7; b.fillStyle = y[0] === now ? LAMP : CREAM; b.fillText(y[0], 0, -R * 1.105); b.restore();
    });
    // little stars on the inner ring turn the other way
    b.fillStyle = CREAM;
    for (k = 0; k < 12; k++) { a = k * Math.PI / 6 - pos * 0.12; b.globalAlpha = 0.85; star4(b, dial.x + Math.sin(a) * R * 0.9, dial.y - Math.cos(a) * R * 0.9, k % 3 ? R * 0.018 : R * 0.04); }
    b.globalAlpha = 0.95; hand(pos * Math.PI * 2 / 6 + 0.5, R * 0.97, R * 0.024); hand(pos * TURN - 0.9, R * 0.74, R * 0.034);
    // marker for "now"
    b.globalAlpha = 1; b.fillStyle = LAMP; b.beginPath(); b.moveTo(dial.x, dial.y - R * 1.19); b.lineTo(dial.x - 7, dial.y - R * 1.19 - 11); b.lineTo(dial.x + 7, dial.y - R * 1.19 - 11); b.fill();
  }

  // ---- clouds: flat scalloped shapes ----
  function cloud(c, x, y, s, seed) {   // a heap of round puffs on a flat base
    function heap(k, up) {
      c.beginPath(); c.roundRect(x - s * k, y - s * 0.2 * k - up, s * 2 * k, s * 0.2 * k, s * 0.1 * k);
      [[-0.62, 0.17], [-0.3, 0.27], [0.06, 0.38], [0.4, 0.25], [0.68, 0.15]].forEach(function (p, n) {
        var r = s * p[1] * (0.85 + noise(seed + n) * 0.35) * k, px = x + s * p[0] * k, py = y - up - s * 0.13 * k;
        c.moveTo(px + r, py); c.arc(px, py, r, 0, 7);
      });
      c.save(); c.clip(); c.fillRect(x - s * 1.5, y - s, s * 3, s - up); c.restore();   // clip keeps the base flat
    }
    heap(1, 0);
    var a = c.globalAlpha; c.globalAlpha = a * 0.35; c.fillStyle = CREAM; heap(0.66, 0); c.globalAlpha = a;
  }
  function wrap(v, m) { return ((v % m) + m) % m; }
  function drawClouds(pos, time) {
    [[0.52, 0.20, 0.09, 0.5], [0.99, 0.33, 0.07, 0.4], [0.40, 0.66, 0.12, 0.75], [0.86, 0.70, 0.14, 0.8], [0.70, 0.79, 0.17, 0.9]].forEach(function (k, i) {
      var span = W * 1.5, x = wrap(k[0] * W - pos * (10 + i * 7) + time * 0.004 * (1 + i * 0.3) + W * 0.25, span) - W * 0.25;
      // keep the words on the left clear
      var clear = wide ? Math.min(1, Math.max(0, (x - W * 0.36) / (W * 0.08))) : 1;
      b.globalAlpha = k[3] * clear; b.fillStyle = i > 2 ? C.mist : C.cloud; cloud(b, x, k[1] * ground, Math.max(64, k[2] * W), i * 9);
    });
    b.globalAlpha = 1;
  }

  // ---- hills and path ----
  function hill(wx, layer) {   // height of the land at a world position
    return layer ? Math.sin(wx / 310) * 13 + Math.sin(wx / 127) * 6 : Math.sin(wx / 420 + 2) * 26 + Math.sin(wx / 170) * 10;
  }
  var DEPTH = [0.42, 0.8], LIFT = [58, 22];
  function land(layer, pos) {
    var k = DEPTH[layer], base = ground - LIFT[layer] * (wide ? 1 : 0.6), shrink = wide ? 1 : 0.62;
    f.fillStyle = layer ? C.mid : C.far;
    props.forEach(function (p) {
      if (p.layer !== layer) return;
      var wx = p.at * STEP, x = walker.x + (wx - pos * STEP) * k;
      if (x < -320 || x > W + 320) return;
      f.save(); f.translate(x, base - hill(wx * k, layer) * shrink + 3); f.scale(shrink, shrink); f.fillStyle = layer ? C.mid : C.far; DRAW[p.what](f, p.size, p.n); f.restore();
    });
    f.fillStyle = layer ? C.mid : C.far;
    f.beginPath(); f.moveTo(0, H);
    for (var x = 0; x <= W + 12; x += 12) f.lineTo(x, base - hill((x - walker.x) + pos * STEP * k, layer) * shrink);
    f.lineTo(W, H); f.fill();
  }
  function pathY(wx) { return ground + Math.sin(wx / 260) * 5; }
  function drawPath(pos) {
    var x, off = pos * STEP;
    f.fillStyle = C.near; f.beginPath(); f.moveTo(0, H); for (x = 0; x <= W + 10; x += 10) f.lineTo(x, pathY(x - walker.x + off)); f.lineTo(W, H); f.fill();
    f.strokeStyle = C.path; f.lineWidth = 3; f.beginPath(); for (x = 0; x <= W + 10; x += 10) f.lineTo(x, pathY(x - walker.x + off)); f.stroke();
    // each stretch of the path is academic, professional, or both
    f.lineWidth = 5; f.lineCap = 'round';
    items.forEach(function (it, i) {
      var from = walker.x + (i - 0.42) * STEP - off, to = from + 0.84 * STEP; if (to < 0 || from > W) return;
      f.strokeStyle = PATHS[it.path]; f.beginPath(); for (x = from; x <= to; x += 10) f.lineTo(x, pathY(x - walker.x + off)); f.stroke();
    });
    // a stone with the year, wherever a new year starts
    f.font = '600 13px Familjen, sans-serif'; f.textAlign = 'center'; f.textBaseline = 'middle';
    years.forEach(function (y) {
      var wx = (y[1] + 0.32) * STEP, sx = walker.x + wx - off; if (sx < -40 || sx > W + 40) return;
      var sy = pathY(wx);
      f.fillStyle = C.path; f.beginPath(); f.moveTo(sx - 21, sy + 2); f.lineTo(sx - 21, sy - 20); f.arc(sx, sy - 20, 21, Math.PI, 0); f.lineTo(sx + 21, sy + 2); f.fill();
      f.fillStyle = C.near; f.fillText(y[0], sx, sy - 17);
    });
  }

  // ---- the walker ----
  var SKIN = '#b87950', SKIN2 = '#9a6240', HAIR = '#17122b';
  var OUTFIT = {
    student: { top: '#45b3a4', top2: '#2f8c85', legs: '#4a66b0', legs2: '#374d8c', shoe: '#f5f1e6', bare: true },
    engineer: { top: '#dfe5fb', top2: '#b4bde0', legs: '#39406f', legs2: '#2a3056', shoe: '#c98a5b' },
    gown: { top: '#221b45', top2: '#19143a', legs: '#2c2852', legs2: '#221f44', shoe: '#0f0c24' },
    winter: { top: '#cf4d62', top2: '#a83a50', legs: '#2f3b66', legs2: '#232d50', shoe: '#7a4b32' },
    master: { top: '#b3b0c0', top2: '#918ea3', legs: '#a5a2b4', legs2: '#858297', shoe: '#5b3b2a' }
  };
  function limb(x, y, a1, l1, a2, l2, w1, w2, c1, c2) {
    var kx = x + Math.sin(a1) * l1, ky = y + Math.cos(a1) * l1, ex = kx + Math.sin(a2) * l2, ey = ky + Math.cos(a2) * l2;
    f.lineCap = 'round'; f.lineJoin = 'round';
    f.strokeStyle = c2; f.lineWidth = w2; f.beginPath(); f.moveTo(kx, ky); f.lineTo(ex, ey); f.stroke();
    f.strokeStyle = c1; f.lineWidth = w1; f.beginPath(); f.moveTo(x, y); f.lineTo(kx, ky); f.stroke();
    return [ex, ey];
  }
  function shoe(p, a, col) { f.save(); f.translate(p[0], p[1]); f.rotate(-a * 0.6); f.fillStyle = col; f.beginPath(); f.moveTo(-4.5, -2); f.lineTo(3, -2.5); f.quadraticCurveTo(10, 0, 10, 4.5); f.lineTo(-5, 4.5); f.closePath(); f.fill(); f.restore(); }
  function figure(x, y, size, step, moving, look, dir, time) {
    var o = OUTFIT[look] || OUTFIT.student, s = size / 100, breathe = Math.sin(time / 900) * 0.5;
    f.save(); f.translate(x, y); f.scale(s * dir, s);
    f.fillStyle = 'rgba(0,0,0,.28)'; f.beginPath(); f.ellipse(2, 1, 21, 3, 0, 0, 7); f.fill();
    f.translate(0, -4.5 - Math.abs(Math.sin(step)) * 1.8 * moving);
    var swing = Math.sin(step) * 0.52 * moving, lift = function (p) { return Math.max(0, Math.cos(p)) * 0.95 * moving; };
    var hip = [0, -45], sh = [1, -76 + breathe * 0.6], armA = -swing * 0.95 + 0.06, armB = swing * 0.95 - 0.04;
    var carry = look === 'master' || look === 'engineer';
    var coat = o.bare ? SKIN2 : o.top2;
    // far arm and leg
    var hB = limb(sh[0], sh[1] + 3, armB, 14, armB + 0.28, 13, 6.4, 5, o.top2, coat);
    f.fillStyle = SKIN2; f.beginPath(); f.arc(hB[0], hB[1], 3, 0, 7); f.fill();
    if (look === 'master') {   // a pink rose, as on graduation day
      f.strokeStyle = '#4fae73'; f.lineWidth = 1.6; f.beginPath(); f.moveTo(hB[0] - 2, hB[1] + 8); f.quadraticCurveTo(hB[0] + 4, hB[1] - 6, hB[0] + 7, hB[1] - 20); f.stroke();
      f.fillStyle = '#ff4f93'; f.beginPath(); f.arc(hB[0] + 7.5, hB[1] - 23, 4.6, 0, 7); f.fill(); f.fillStyle = '#d42f74'; f.beginPath(); f.arc(hB[0] + 8.5, hB[1] - 22.4, 2.2, 0, 7); f.fill();
    }
    shoe(limb(hip[0], hip[1], -swing, 22, -swing - lift(step + Math.PI), 22, 9.5, 8, o.legs2, o.legs2), -swing - lift(step + Math.PI), o.shoe);
    if (look === 'student') {   // backpack
      f.fillStyle = '#ffc777'; f.beginPath(); f.roundRect(-19, -79, 14, 27, 6); f.fill();
      f.fillStyle = '#e09a4f'; f.beginPath(); f.roundRect(-21, -66, 9, 12, 3); f.fill();
    }
    shoe(limb(hip[0], hip[1], swing, 22, swing - lift(step), 22, 10, 8.4, o.legs, o.legs), swing - lift(step), o.shoe);
    // body
    f.fillStyle = o.top;
    var hem = look === 'gown' ? -17 : look === 'winter' ? -34 : look === 'master' ? -39 : -43, flare = look === 'gown' ? 12 : look === 'winter' ? 9.5 : 8;
    f.beginPath(); f.moveTo(-6, sh[1] - 5); f.quadraticCurveTo(-10, -66, -8.5, -50); f.lineTo(-flare - Math.abs(swing) * 4, hem); f.lineTo(flare + 1 + Math.abs(swing) * 3, hem); f.lineTo(9, -50); f.quadraticCurveTo(11, -66, 7, sh[1] - 5); f.closePath(); f.fill();
    if (look === 'gown') { f.fillStyle = '#d64587'; f.beginPath(); f.moveTo(2, sh[1] - 5); f.lineTo(8, sh[1] - 4); f.lineTo(8.5, -50); f.lineTo(5, -52); f.fill(); }
    if (look === 'master') { f.fillStyle = CREAM; f.beginPath(); f.moveTo(3, sh[1] - 5); f.lineTo(8, sh[1] - 5); f.lineTo(9, -62); f.fill(); f.fillStyle = '#3d3a5c'; f.fillRect(7, sh[1] - 3, 2, 14); }
    if (look === 'engineer') { f.strokeStyle = '#a5643f'; f.lineWidth = 2; f.beginPath(); f.moveTo(5, sh[1] - 4); f.lineTo(-7, -48); f.stroke(); f.fillStyle = '#a5643f'; f.beginPath(); f.roundRect(-16, -53, 16, 13, 3); f.fill(); }
    if (look === 'student') { f.strokeStyle = '#e09a4f'; f.lineWidth = 2.6; f.beginPath(); f.moveTo(-3, sh[1] - 4); f.quadraticCurveTo(5, -70, -6, -57); f.stroke(); }
    // head: neck, face, beard, hair
    f.fillStyle = SKIN2; f.fillRect(-1, sh[1] - 11, 6.5, 9);
    f.fillStyle = SKIN; f.beginPath(); f.ellipse(4, -91 + breathe, 7.6, 8.8, 0.08, 0, 7); f.fill();
    f.beginPath(); f.moveTo(10.6, -92); f.lineTo(13.4, -88.6); f.lineTo(10, -88); f.fill();
    f.fillStyle = HAIR; f.beginPath(); f.moveTo(11, -86.6 + breathe); f.quadraticCurveTo(10.5, -81, 5, -81.6); f.quadraticCurveTo(0, -82, 0.4, -90); f.quadraticCurveTo(4, -85, 11, -86.6 + breathe); f.fill();
    f.beginPath(); f.moveTo(10.8, -95.6); f.quadraticCurveTo(12.5, -102, 5, -102.4); f.quadraticCurveTo(-5.5, -103, -5, -92); f.quadraticCurveTo(-4.6, -86, -0.5, -84.6); f.lineTo(1, -92); f.quadraticCurveTo(5, -96.6, 10.8, -95.6); f.fill();
    if (look === 'winter') {
      f.fillStyle = '#ffc777'; f.beginPath(); f.moveTo(-6, -93.5); f.quadraticCurveTo(-6, -106, 4, -106); f.quadraticCurveTo(13, -105, 12, -95); f.closePath(); f.fill();
      f.fillStyle = '#e09a4f'; f.beginPath(); f.roundRect(-7, -96, 20, 4, 2); f.fill(); f.fillStyle = CREAM; f.beginPath(); f.arc(3, -107.5, 3.2, 0, 7); f.fill();
      f.fillStyle = CREAM; f.beginPath(); f.roundRect(-5.5, sh[1] - 7, 15, 5.6, 2.8); f.fill();
      var blow = Math.sin(time / 320) * 2.4 - moving * 5;
      f.beginPath(); f.moveTo(-3, sh[1] - 5); f.quadraticCurveTo(-13, sh[1] - 3 + blow * 0.4, -21, sh[1] + 4 + blow); f.lineTo(-19, sh[1] + 9 + blow); f.quadraticCurveTo(-11, sh[1] + 3 + blow * 0.4, -2, sh[1] - 1); f.fill();
    }
    // near arm, and what he carries
    var bend = carry ? 0.95 : 0.3, a1 = carry ? armA * 0.35 : armA;
    var hA = limb(sh[0], sh[1] + 3, a1, 14, a1 + bend, 13, 6.8, 5.4, o.top, o.bare ? SKIN : o.top);
    f.save(); f.translate(hA[0], hA[1]);
    if (look === 'engineer') { f.rotate(-0.12); f.fillStyle = '#8f98c4'; f.beginPath(); f.roundRect(-4, -11, 19, 13, 2); f.fill(); f.fillStyle = LAMP; f.beginPath(); f.arc(5.5, -4.5, 1.8, 0, 7); f.fill(); }
    if (look === 'master') { f.rotate(0.12); f.fillStyle = '#0f5a5c'; f.beginPath(); f.roundRect(-3, -15, 14, 19, 1.5); f.fill(); f.fillStyle = CREAM; f.fillRect(0, -10, 5, 1.4); }
    if (look === 'gown') { f.rotate(-0.9); f.fillStyle = '#c2354a'; f.beginPath(); f.roundRect(-8, -2.6, 18, 5.2, 2.6); f.fill(); }
    f.restore();
    f.fillStyle = SKIN; f.beginPath(); f.arc(hA[0], hA[1], 3.1, 0, 7); f.fill();
    f.restore();
  }

  // ---- snow, once in Finland ----
  function drawSnow(pos, time) {
    var amount = Math.min(1, Math.max(0, pos - arrive + 0.6)); if (!amount) return;
    f.fillStyle = '#fff';
    for (var k = 0; k < 70; k++) {
      var y = wrap(noise(k) * H + time * (0.012 + noise(k + 50) * 0.02), ground), x = wrap(noise(k + 20) * W + Math.sin(time / 1700 + k) * 18 - pos * 60 * (0.4 + noise(k + 50)), W);
      f.globalAlpha = amount * (0.25 + noise(k + 80) * 0.5) * (wide && x < W * 0.34 ? 0.35 : 1); f.beginPath(); f.arc(x, y, 0.8 + noise(k + 50) * 1.5, 0, 7); f.fill();
    }
    f.globalAlpha = 1;
  }

  var step = 0, moving = 0, dir = 1, before = 0, look = null, changed = -1e9;
  return {
    size: function (w, h, places) {
      var ratio = Math.min(2, window.devicePixelRatio || 1); W = w; H = h;
      dial = places.dial; ground = places.ground; walker = places.walker; wide = places.wide;
      [[back, b], [front, f]].forEach(function (c) { c[0].width = W * ratio; c[0].height = H * ratio; c[1].setTransform(ratio, 0, 0, ratio, 0, 0); });
    },
    draw: function (pos, time) {
      var move = pos - before; before = pos;
      if (Math.abs(move) > 0.0004) dir = move > 0 ? 1 : -1;
      moving += (Math.min(1, Math.abs(move) * 420) - moving) * 0.16;
      step += Math.min(0.26, Math.abs(move) * 15);           // legs never spin, however far the jump
      if (moving < 0.02) dir = 1;                            // at rest, face the future
      var now = 'student'; for (var k = 0; k <= Math.round(Math.max(0, pos)) && k <= last; k++) now = items[k].look || now;
      if (now !== look) { if (look) changed = time; look = now; }
      mixColours(Math.min(1, Math.max(0, pos / last)));
      b.clearRect(0, 0, W, H); f.clearRect(0, 0, W, H);
      b.save(); b.beginPath(); b.rect(0, 0, W, ground); b.clip(); drawDial(pos); drawClouds(pos, time); b.restore();
      land(0, pos); land(1, pos); drawPath(pos); drawSnow(pos, time);
      var y = pathY(pos * STEP); figure(walker.x, y, walker.size, step, moving, look, dir, time);
      var t = (time - changed) / 900;                        // a burst of stars when the outfit changes
      if (t > 0 && t < 1) { f.fillStyle = LAMP; for (k = 0; k < 9; k++) { var a = k * 0.7, q = walker.size * (0.25 + t * 0.55); f.globalAlpha = 1 - t; star4(f, walker.x + Math.sin(a) * q, y - walker.size * 0.55 - Math.cos(a) * q, 6 * (1 - t) + 2); } f.globalAlpha = 1; }
    }
  };
};
