/* © 2026 Cheng Yin. All rights reserved.
   Two interactive figures under the journal papers, on the IEEE 33-node network.
   1) IEEE Trans. Smart Grid 15(6), 2024. "Case study" replays Case 1: switch states and zones
      from Fig. 14, crews and trucks from Figs. 10 to 12, sources from Tables II and III, load
      shedding measured on Figs. 7 and 8. "Try it" shows the zoning rule itself.
   2) Sustain. Energy Grids Netw. 39, 2024. A small live model of rolling recovery, solved in the
      browser by recovery(): active power only. Not the MILP of the paper. */
(function () {
  'use strict';
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  function both(en, zh) { return '<span class="en">' + en + '</span><span class="zh" lang="zh-CN">' + zh + '</span>'; }
  var isZh = function () { return document.documentElement.dataset.lang === 'zh'; };
  var GOLD = [240, 205, 134], BLUE = [116, 187, 210], GREEN = [146, 204, 158], LILAC = [188, 168, 230], CORAL = [236, 158, 118], DARK = [84, 106, 114], CREAM = [236, 230, 216], PINK = [242, 164, 186], RED = [245, 128, 88];
  var INK = '#10232B', SANS = '"Hanken Grotesk","Noto Sans SC",system-ui,sans-serif';
  function rgba(c, a) { return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + a + ')'; }

  /* ---------- Icons: [fill or stroke, path, line width, 1 = dark part] on a 24-unit grid ---------- */
  var C = function (x, y, r) { return 'M' + (x - r) + ' ' + y + 'a' + r + ' ' + r + ' 0 1 0 ' + 2 * r + ' 0a' + r + ' ' + r + ' 0 1 0 ' + -2 * r + ' 0z'; };
  var TRUCK = [['f', 'M1 3.5h21v14H1z'], ['f', 'M23.2 8h5.6l5.4 5.2v4.3H23.2z'], ['f', 'M25.2 9.8h2.9l3 3h-5.9z', 0, 1], ['f', C(8, 19, 4), 0, 1], ['f', C(27.5, 19, 4), 0, 1], ['f', C(8, 19, 2.6)], ['f', C(27.5, 19, 2.6)]];
  var ICO = {
    crew: [['f', 'M5 10.6a7 7 0 0 1 14 0z'], ['f', 'M3 11.2h18v2H3z'], ['f', 'M7.2 14h9.6a4.8 4.8 0 0 1-9.6 0z'], ['f', 'M2.5 24c.3-4 4-5 9.5-5s9.2 1 9.5 5z']],
    gen: [['s', 'M3 12c2.4-7.5 6.4-7.5 9 0s6.6 7.5 9 0', 2.8]],
    bat: [['f', 'M2 7h17v10H2zM4.4 9.4v5.2h3V9.4zM9 9.4v5.2h3V9.4z'], ['f', 'M20 10h2.4v4H20z']],
    sun: [['f', C(12, 12, 4.6)], ['s', 'M12 1.6v3M12 19.4v3M1.6 12h3M19.4 12h3M4.6 4.6l2.2 2.2M17.2 17.2l2.2 2.2M19.4 4.6l-2.2 2.2M6.8 17.2l-2.2 2.2', 2.3]],
    wind: [['s', 'M12 10V1.6M12 10l7.3 4.2M12 10l-7.3 4.2', 2.8], ['s', 'M12 13v9.6', 2]],
    grid: [['s', C(9, 9.5, 5.4), 2.2], ['s', C(15, 14.5, 5.4), 2.2]],
    bolt: [['f', 'M13.5 1.5L4.5 13.5h6L9 22.5l10-12.5h-6.4z']],
    tick: [['s', 'M4.5 12.5l5 5L19.5 7', 3.4]],
    open: [['s', 'M0 16h6M18 16h6M6.5 15.5L17 7', 2.2], ['f', C(6.5, 16, 2.4)], ['f', C(18, 16, 2.4)]],
    truckgen: TRUCK.concat([['f', 'M13 4.8L6.8 11.4h3.9l-.9 4.6 6.4-6.8h-4z', 0, 1]]),
    truckbat: TRUCK.concat([['f', 'M4.5 6.8h12v7.4h-12zM17.2 9.2h1.8v2.6h-1.8z', 0, 1], ['f', 'M6.3 8.5h2.5v4H6.3zM10 8.5h2.5v4H10z']]),
    thermo: [['s', 'M9.5 13.6V5a2.5 2.5 0 0 1 5 0v8.6a4.6 4.6 0 1 1-5 0z', 1.8], ['s', 'M12 8.5V17', 2.6]],
    pylon: [['s', 'M12 2L6 22M12 2l6 20M8.4 14h7.2M7 18.5h10M4 8h16M4 8v3M20 8v3M9.9 9l5.3 5M14.1 9l-5.3 5', 1.6]],
    paddle: [['s', C(9.5, 9.5, 6.6), 1.8], ['s', 'M14.4 14.4L20.5 20.5', 3.4], ['f', C(20, 4.5, 2)]],
    people: [['s', C(12, 7.5, 3.4), 1.8], ['s', 'M5.5 20.5c0-4.4 2.8-6.6 6.5-6.6s6.5 2.2 6.5 6.6', 1.8], ['s', 'M4.5 5.5a2.6 2.6 0 0 0 0 5M1.5 17c0-2 .8-3.4 2.3-4M19.5 5.5a2.6 2.6 0 0 1 0 5M22.5 17c0-2-.8-3.4-2.3-4', 1.6]],
    heart: [['s', 'M12 20.5S3 15.4 3 9.2A4.8 4.8 0 0 1 12 7a4.8 4.8 0 0 1 9 2.2c0 6.2-9 11.3-9 11.3z', 1.8]]
  };
  Object.keys(ICO).forEach(function (k) { ICO[k] = ICO[k].map(function (p) { return { f: p[0] === 'f', d: p[1], w: p[2], ink: p[3], p: new Path2D(p[1]) }; }); });
  function icon(x, name, cx, cy, size, col, flip) {
    var w = name.indexOf('truck') ? 24 : 36, k = size / w; x.save(); x.translate(cx, cy); x.scale(flip ? -k : k, k); x.translate(-w / 2, -12); x.lineCap = 'round'; x.lineJoin = 'round';
    ICO[name].forEach(function (p) { x.fillStyle = x.strokeStyle = p.ink ? INK : col; if (p.f) x.fill(p.p, 'evenodd'); else { x.lineWidth = p.w; x.stroke(p.p); } }); x.restore();
  }
  document.querySelectorAll('[data-ico]').forEach(function (e) {
    var n = e.dataset.ico; e.setAttribute('aria-hidden', 'true');
    e.innerHTML = '<svg viewBox="0 0 ' + (n.indexOf('truck') ? 24 : 36) + ' 24">' + ICO[n].map(function (p) { var c = p.ink ? INK : 'currentColor'; return '<path d="' + p.d + '" ' + (p.f ? 'fill-rule="evenodd" fill="' + c + '"' : 'fill="none" stroke-linecap="round" stroke-linejoin="round" stroke="' + c + '" stroke-width="' + p.w + '"') + '/>'; }).join('') + '</svg>';
  });

  /* ---------- The 33-node network, laid out as in the papers ---------- */
  var XY = [null], LINES = [], ID = {}, i;
  for (i = 1; i <= 33; i++) XY.push(i < 19 ? [i - 1, 0] : i < 23 ? [i - 18, 1.35] : i < 26 ? [i - 21, -1.9] : [i - 21, -0.95]);
  function line(a, b, tie, via) { ID[a + '-' + b] = LINES.length; LINES.push({ a: a, b: b, name: a + '-' + b, tie: !!tie, via: via || [] }); }
  for (i = 1; i < 33; i++) if (i !== 18 && i !== 22 && i !== 25) line(i, i + 1);
  line(2, 19); line(3, 23); line(6, 26);
  line(8, 21, 1, [[7, 0.7]]); line(9, 15, 1, [[8, -0.48], [14, -0.48]]); line(12, 22, 1, [[11, 1.35]]); line(18, 33, 1, [[17, -0.95]]); line(25, 29, 1);
  var DEPOT = { crew: [0, -1.35], gen: [14.8, -1.9] };
  var DOCK = { 14: { gen: [12.1, 0.78], bat: [14.1, 0.78] }, 30: { gen: [8.6, -1.72], bat: [10.5, -1.72] }, 19: { gen: [-0.4, 1.35], bat: [-0.4, 0.75] } };

  function ranges(list) {
    var out = [], s = list[0], p = s;
    for (var k = 1; k <= list.length; k++) { if (list[k] === p + 1) { p = list[k]; continue; } out.push(s === p ? s : s + '–' + p); s = p = list[k]; }
    return out.join(', ');
  }
  function clock(step) { var m = 840 + Math.round(step * 15); return (m / 60 | 0) + ':' + ('0' + m % 60).slice(-2); }

  /* ---------- Shared player: map, timeline, play and drag ---------- */
  function player(fig, cfg) {
    var map = fig.querySelector('.map'), tl = fig.querySelector('.tl'), say = fig.querySelector('.say'), btn = fig.querySelector('.play');
    var g = map.getContext('2d'), c = tl.getContext('2d'), fa = document.createElement('canvas'), fb = document.createElement('canvas');
    var W = 0, H = 0, TW = 0, TH = 0, L = 0, R = 14, q = 1, tall = false, ux = 1, uy = 1, r0 = 15, big = 1, fs = 11;
    var crews = 2, tau = 0, playing = false, visible = false, started = false, looping = false, last = 0, awake = 0, hover = 0, over = -1, bolts = [], noteKey = '', t = 0, lab = '', dirty = true;
    var ln = LINES.map(function () { return { on: 0, ph: Math.random(), dir: 0, pts: null, len: 0 }; });
    var bus = XY.map(function () { return { col: GOLD.slice(), lit: 1, zone: 0 }; });
    var zones = [];
    var api = { get tau() { return tau; }, set: function (v) { tau = clamp(v, 0, cfg.T); label(); }, play: setPlay, wake: wake, strike: strike, note: function () { noteKey = ''; }, relayout: function () { layout(); frame(1, false); } };

    function pt(u) { return tall ? [W / 2 + (-u[1] - 0.27) * uy, 34 + (u[0] + 0.4) * ux] : [58 + u[0] * ux, 42 + (u[1] + 1.9) * uy]; }
    function layout() {
      q = Math.min(devicePixelRatio || 1, 2);
      W = map.clientWidth; tall = W < 600;
      if (tall) { ux = 35; uy = (W - 70) / 3.25; H = 34 + 17.8 * ux + 26; r0 = 13; big = 0.8; } else { ux = (W - 100) / 17; uy = clamp(ux * 1.6, 56, 94); H = 42 + 3.25 * uy + 52; r0 = Math.min(19, ux * 0.4); big = clamp(ux / 52, 0.74, 1.05); }
      fs = tall ? 10.5 : 11.5;
      map.style.height = H + 'px'; [map, fa, fb].forEach(function (m) { m.width = W * q; m.height = H * q; });
      TW = tl.clientWidth; pen.small = TW < 560; pen.rh = pen.small ? 20 : 25; L = pen.small ? 34 : 164; TH = Math.round(cfg.height(pen)); tl.style.height = TH + 'px'; tl.width = TW * q; tl.height = TH * q;
      LINES.forEach(function (l, k) {
        var p = [XY[l.a]].concat(l.via, [XY[l.b]]).map(pt), d = [0];
        for (var j = 1; j < p.length; j++) d.push(d[j - 1] + Math.hypot(p[j][0] - p[j - 1][0], p[j][1] - p[j - 1][1]));
        ln[k].pts = p; ln[k].d = d; ln[k].len = d[d.length - 1];
      });
      dirty = true;
    }
    function at(k, s) {
      var n = ln[k], v = clamp(s, 0, 1) * n.len, j = 1; while (j < n.d.length - 1 && n.d[j] < v) j++;
      var f = (v - n.d[j - 1]) / (n.d[j] - n.d[j - 1] || 1), a = n.pts[j - 1], b = n.pts[j];
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    }
    function trace(x, k, s0, s1) {
      var n = ln[k], p = at(k, s0); x.beginPath(); x.moveTo(p[0], p[1]);
      for (var j = 1; j < n.d.length - 1; j++) { var s = n.d[j] / n.len; if (s > s0 && s < s1) x.lineTo(n.pts[j][0], n.pts[j][1]); }
      p = at(k, s1); x.lineTo(p[0], p[1]);
    }
    function mid(name) { return at(ID[name], 0.5); }

    /* Connected parts of the network at this moment, their colour and the flow direction. */
    function topology(st) {
      var seen = {}, adj = {}, first = st.roots || [1].concat(cfg.sources); zones = [];
      LINES.forEach(function (l, k) { ln[k].dir = 0; if (st.closed[k]) { (adj[l.a] = adj[l.a] || []).push([l.b, k, 1]); (adj[l.b] = adj[l.b] || []).push([l.a, k, -1]); } });
      first.concat(XY.map(function (_, k) { return k; }).slice(1)).forEach(function (s) {
        if (seen[s]) return;
        var z = { list: [s] }; seen[s] = 1;
        for (var h = 0; h < z.list.length; h++) (adj[z.list[h]] || []).forEach(function (e) { if (seen[e[0]]) return; seen[e[0]] = 1; z.list.push(e[0]); ln[e[1]].dir = e[2]; });
        var has = function (b) { return z.list.indexOf(b) >= 0; };
        z.main = has(1); z.live = z.main || (st.info ? st.info(z.list[0]).on : cfg.sources.some(has));
        z.col = z.main ? GOLD : !z.live ? DARK : st.roots ? { 10: GREEN, 20: LILAC, 24: BLUE, 26: PINK, 29: CORAL, 3: CREAM }[s] || BLUE : cfg.plain ? BLUE : has(23) ? BLUE : has(10) ? GREEN : has(20) ? LILAC : CORAL;
        zones.push(z);
        z.list.forEach(function (b) { bus[b].zone = zones.length - 1; });
        z.list.sort(function (a, b) { return a - b; });
      });
    }

    /* Membranes: one film around each zone. Where a switch opens, the film pulls apart. */
    function film(x, grow) {
      x.lineCap = 'round'; x.lineJoin = 'round'; x.lineWidth = 2 * (r0 + grow);
      LINES.forEach(function (l, k) {
        var e = ln[k].on; if (e < 0.02) return;
        var A = pt(XY[l.a]), B = pt(XY[l.b]), gr = x.createLinearGradient(A[0], A[1], B[0], B[1]);
        gr.addColorStop(0, rgba(bus[l.a].col, 1)); gr.addColorStop(1, rgba(bus[l.b].col, 1)); x.strokeStyle = gr;
        if (e > 0.985) { trace(x, k, 0, 1); x.stroke(); } else { trace(x, k, 0, e / 2); x.stroke(); trace(x, k, 1 - e / 2, 1); x.stroke(); }
      });
      for (var b = 1; b <= 33; b++) { var p = pt(XY[b]); x.fillStyle = rgba(bus[b].col, 1); x.beginPath(); x.arc(p[0], p[1], r0 + grow, 0, 7); x.fill(); }
    }
    function membranes() {
      if (dirty) {
        [fa, fb].forEach(function (m, k) {
          var o = m.getContext('2d'); o.setTransform(q, 0, 0, q, 0, 0); o.globalCompositeOperation = 'source-over'; o.clearRect(0, 0, W, H); film(o, k ? 1.7 : 0);
          if (k) { o.globalCompositeOperation = 'destination-out'; film(o, 0); }
        });
        dirty = false;
      }
      g.globalAlpha = 0.17; g.drawImage(fa, 0, 0, W, H); g.globalAlpha = 0.95; g.drawImage(fb, 0, 0, W, H); g.globalAlpha = 1;
    }

    /* Trips follow a gentle arc, so that they stay clear of the lines. */
    function arc(A, B) { var dx = B[0] - A[0], dy = B[1] - A[1], d = Math.hypot(dx, dy) || 1, k = Math.min(54, d * 0.2), n = tall ? (dy > 0 ? 1 : -1) : dx > 0 ? 1 : -1; return { A: A, B: B, d: d, M: [(A[0] + B[0]) / 2 + dy / d * k * n, (A[1] + B[1]) / 2 - dx / d * k * n] }; }
    function on(a, s) { var m = 1 - s; return [m * m * a.A[0] + 2 * m * s * a.M[0] + s * s * a.B[0], m * m * a.A[1] + 2 * m * s * a.M[1] + s * s * a.B[1]]; }
    /* Depots: a building with one bay per vehicle. */
    function depot(kind) {
      var crew = kind === 'crew', n = crew ? crews : 2, cols = crew ? 2 : tall ? 1 : 2, rows = Math.ceil(n / cols), bw = (crew ? 42 : 56) * big, bh = (crew ? 38 : 36) * big, w = cols * bw + 10 * big, h = rows * bh + 6 * big, p = pt(DEPOT[crew ? 'crew' : 'gen']);
      return { x: clamp(p[0], w / 2 + 8, W - w / 2 - 8), y: Math.max(p[1], h / 2 + 20 * big), w: w, h: h, bw: bw, bh: bh, cols: cols, rows: rows };
    }
    function home(v) { var d = depot(v.kind), k = v.kind === 'crew' ? +v.tag - 1 : v.kind === 'gen' ? 0 : 1; return [d.x + (k % d.cols - (d.cols - 1) / 2) * d.bw, d.y + ((k / d.cols | 0) - (d.rows - 1) / 2) * d.bh]; }
    function spot(v, s) {
      if (s.bus) return pt(DOCK[s.bus][v.kind]);
      if (s.home) return home(v);
      var n = ln[ID[s.line]], p = mid(s.line), flat = Math.abs(n.pts[1][0] - n.pts[0][0]) > Math.abs(n.pts[1][1] - n.pts[0][1]);
      return flat ? [p[0], p[1] - 34 * big - 4] : [p[0] + (tall ? -36 : 36 * big), p[1]];
    }
    /* Where a vehicle is at time tau. Every stop has a (arrival) and b (end of work or stay);
       d is the departure towards it, by default the end of the stop before. */
    function place(v) {
      var p = home(v), t0 = 0, was = { home: 1 };
      for (var j = 0; j < v.stops.length; j++) {
        var s = v.stops[j], P = spot(v, s), dep = s.d === undefined ? t0 : s.d;
        if (tau < dep) return { p: p, next: j, home: was.home };
        if (tau < s.a) { var f = clamp((tau - dep) / (s.a - dep || 1), 0, 1), z = f * f * (3 - 2 * f), a = arc(p, P); return { p: on(a, z), next: j, go: true, left: P[0] < p[0], path: a, s: z }; }
        if (tau <= s.b) return { p: P, next: j, at: s.home ? null : s, home: s.home, work: s.line ? (tau - s.a) / (s.b - s.a) : 0 };
        p = P; t0 = s.b; was = s;
      }
      return { p: p, next: v.stops.length, home: was.home };
    }

    function drawMap(k, flow) {
      var st = cfg.state(tau), x, y, p, b, m, move = 0;
      topology(st); crews = st.crews || 2;
      LINES.forEach(function (l, j) { var d = ((st.closed[j] ? 1 : 0) - ln[j].on) * k; ln[j].on += d; move += Math.abs(d); });
      for (b = 1; b <= 33; b++) { var z = zones[bus[b].zone]; for (m = 0; m < 3; m++) { var dc = (z.col[m] - bus[b].col[m]) * k; bus[b].col[m] += dc; move += Math.abs(dc) / 99; } bus[b].lit += ((z.live ? 1 : 0) - bus[b].lit) * k; }
      if (move > 0.004) dirty = true;
      g.setTransform(q, 0, 0, q, 0, 0); g.clearRect(0, 0, W, H); g.lineCap = 'round'; g.lineJoin = 'round';
      membranes();
      if (over >= 0) { g.strokeStyle = 'rgba(236,230,216,.28)'; g.lineWidth = 16; trace(g, over, 0, 1); g.stroke(); }

      /* Lines: closed, open at a switch, or damaged */
      LINES.forEach(function (l, j) {
        if (l.tie && cfg.noTies) return;
        var n = ln[j], e = n.on, col = bus[l.a].col, gap = Math.min(0.3, (st.cut[j] ? 15 : 9) * big / n.len);
        if (st.cut[j]) { g.strokeStyle = rgba(RED, 0.95); g.lineWidth = 3; trace(g, j, 0, 0.5 - gap); g.stroke(); trace(g, j, 0.5 + gap, 1); g.stroke(); return; }
        var shut = e > 0.985;
        g.strokeStyle = shut ? rgba(col, 0.9) : 'rgba(178,196,200,' + (0.5 + 0.3 * e) + ')'; g.lineWidth = shut ? 2.6 : 1.5;
        if (shut) { trace(g, j, 0, 1); g.stroke(); } else {
          trace(g, j, 0, 0.5 - gap); g.stroke(); trace(g, j, 0.5 + gap, 1); g.stroke();
          var a = at(j, 0.5 - gap), d = at(j, 0.5 + gap), an = Math.atan2(d[1] - a[1], d[0] - a[0]) - 0.62 * (1 - e), w = Math.hypot(d[0] - a[0], d[1] - a[1]);
          g.strokeStyle = g.fillStyle = 'rgba(214,226,228,.95)'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(a[0] + Math.cos(an) * w, a[1] + Math.sin(an) * w); g.stroke();
          [a, d].forEach(function (u) { g.beginPath(); g.arc(u[0], u[1], 2.4, 0, 7); g.fill(); });
        }
        if (shut && n.dir && bus[l.a].lit > 0.5) {
          var dots = Math.max(1, Math.round(n.len / 26)); if (flow) n.ph = (n.ph + 0.45 / n.len) % 1; g.fillStyle = 'rgba(255,250,234,.95)';
          for (var i = 0; i < dots; i++) { var s = (i / dots + n.ph) % 1, u = at(j, n.dir > 0 ? s : 1 - s); g.beginPath(); g.arc(u[0], u[1], 1.7, 0, 7); g.fill(); }
        }
      });

      /* Trucks at a bus: a cable to the node they feed */
      var vs = cfg.vehicles(tau).map(function (v) { var r = place(v); r.v = v; return r; });
      vs.forEach(function (r) {
        if (!r.at || !r.at.bus) return;
        var kw = r.at.kw(tau), n = pt(XY[r.at.bus]), v = r.p, col = r.v.col, side = tall || Math.abs(n[1] - v[1]) < 30, tx = v[0] + (side ? (n[0] > v[0] ? 20 : -20) * big : 0), ty = v[1] + (side ? 0 : (n[1] < v[1] ? -14 : 14) * big);
        var cb = { A: [tx, ty], B: n, M: side ? [(tx + n[0]) / 2, v[1]] : [tx, (ty + n[1]) / 2] };
        (kw > 0 ? [[8, 0.22], [3, 1]] : [[2, 0.55]]).forEach(function (w) { g.strokeStyle = rgba(col, w[1]); g.lineWidth = w[0]; g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo(cb.M[0], cb.M[1], n[0], n[1]); g.stroke(); });
        if (!(kw > 0)) return; g.fillStyle = '#FFFAEA'; for (var i = 0; i < 3; i++) { var u = on(cb, (i / 3 + t * 0.012) % 1); g.beginPath(); g.arc(u[0], u[1], 2.1, 0, 7); g.fill(); }
        var pu = 0.5 + 0.5 * Math.sin(t * 0.08); g.strokeStyle = rgba(col, 0.95 - 0.5 * pu); g.lineWidth = 2.6; g.beginPath(); g.arc(n[0], n[1], r0 + 2 + pu * 4, 0, 7); g.stroke();
      });

      /* Buses: a dot for a load, a badge with icons for sources */
      for (b = 1; b <= 33; b++) {
        p = pt(XY[b]); var src = b === 1 ? ['grid'] : cfg.der[b], cc = rgba(bus[b].col, 1);
        if (src) {
          var h = 10.5 * big, sw = (src.length - 1) * 17 * big, lead = !st.roots || st.roots.indexOf(b) >= 0;
          g.beginPath(); if (b === 1) g.rect(p[0] - h - 2, p[1] - h - 2, 2 * h + 4, 2 * h + 4); else { g.arc(p[0] - sw / 2, p[1], h, 1.571, 4.712); g.arc(p[0] + sw / 2, p[1], h, 4.712, 7.854); g.closePath(); }
          g.fillStyle = lead ? cc : INK; g.fill(); g.strokeStyle = cc; g.lineWidth = 1.8; g.stroke();
          src.forEach(function (s, j) { icon(g, s, p[0] - sw / 2 + j * 17 * big, p[1], (b === 1 ? 19 : 14.5) * big, lead ? INK : cc); });
          if (st.pick && st.pick.indexOf(b) >= 0) { g.strokeStyle = lead ? '#FFF6DC' : 'rgba(255,246,220,.55)'; g.lineWidth = hover === b ? 3 : 2; if (!lead) g.setLineDash([3, 4]); g.beginPath(); g.arc(p[0], p[1], h + sw / 2 + 5, 0, 7); g.stroke(); g.setLineDash([]); }
        } else { g.fillStyle = bus[b].lit > 0.5 ? cc : INK; g.strokeStyle = cc; g.lineWidth = 1.8; g.beginPath(); g.arc(p[0], p[1], 4.4 * big, 0, 7); g.fill(); g.stroke(); }
        g.fillStyle = 'rgba(206,218,219,.85)'; g.font = '500 ' + fs + 'px ' + SANS; g.textAlign = tall ? 'left' : 'center';
        if (tall) g.fillText(b, p[0] + r0 + 6, p[1] + 4); else g.fillText(b, p[0], p[1] + r0 + 14);
      }
      g.textAlign = 'center';

      /* What each vehicle still has ahead of it */
      vs.forEach(function (r) { if (r.v.kind !== 'crew') { if (r.go && r.path) route(r, 1); } else if (cfg.routes) route(r, 99); });
      var due = {}; if (cfg.routes) vs.forEach(function (r) { var n = 0; r.v.stops.slice(r.next).forEach(function (s) { if (s.line) due[s.line] = [r.v.col, ++n]; }); });
      LINES.forEach(function (l, j) {
        p = at(j, 0.5); x = p[0]; y = p[1]; var s = 10 * big;
        if (st.cut[j]) {
          var w = vs.filter(function (r) { return r.at && r.at.line === l.name; })[0];
          if (st.cut[j] > 1) { g.strokeStyle = rgba(RED, 0.45 + 0.4 * Math.sin(t * 0.09)); g.lineWidth = 2.4; g.beginPath(); g.arc(x, y, s + 6, 0, 7); g.stroke(); }
          g.fillStyle = rgba(RED, 1); g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill(); g.stroke(); icon(g, 'bolt', x, y, 14 * big, INK);
          var o = due[l.name]; if (o && !w) { g.strokeStyle = rgba(o[0], 1); g.lineWidth = 2.6; g.beginPath(); g.arc(x, y, s + 3, 0, 7); g.stroke(); var ox = x + s * 1.15, oy = y + s * 1.15; g.fillStyle = rgba(o[0], 1); g.strokeStyle = INK; g.lineWidth = 1.5; g.beginPath(); g.arc(ox, oy, 7 * big, 0, 7); g.fill(); g.stroke(); g.fillStyle = INK; g.font = '600 ' + 10 * big + 'px ' + SANS; g.fillText(o[1], ox, oy + 3.5 * big); }
          if (w) { g.strokeStyle = 'rgba(16,35,43,.9)'; g.lineWidth = 6; g.beginPath(); g.arc(x, y, s + 4, 0, 7); g.stroke(); g.strokeStyle = rgba(w.v.col, 1); g.lineWidth = 3.6; g.beginPath(); g.arc(x, y, s + 4, -1.57, -1.57 + 6.283 * w.work); g.stroke(); }
        } else if (st.fix && st.fix[j] !== undefined) {
          var ag = tau - st.fix[j]; if (ag >= 0 && ag < 1.2) { g.globalAlpha = Math.min(1, (1.2 - ag) * 2); g.fillStyle = '#92CC9E'; g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill(); g.stroke(); icon(g, 'tick', x, y, 14 * big, INK); g.globalAlpha = 1; }
        }
      });
      if (vs.length) { hut('crew', isZh() ? '抢修基地' : 'Crew depot', vs); hut('gen', isZh() ? '移动电源车库' : 'Truck depot', vs); }
      vs.forEach(function (r) { if (r.v.kind !== 'crew') truck(r); }); vs.forEach(function (r) { if (r.v.kind === 'crew') crew(r); });
      bolts = bolts.filter(function (w) {
        g.strokeStyle = 'rgba(255,240,214,' + w.life + ')'; g.shadowColor = '#F0B27A'; g.shadowBlur = 18; g.lineWidth = 1 + 2.4 * w.life; g.beginPath();
        w.pts.forEach(function (u) { g.lineTo(u[0], u[1]); }); g.stroke(); g.shadowBlur = 0; w.life -= 0.035; return w.life > 0;
      });
      if (hover) tip(hover, st);
    }
    function crew(r) {
      var x = r.p[0], y = r.p[1], s = 14 * big, bx = x + s * 0.8, by = y + s * 0.72;
      g.fillStyle = rgba(r.v.col, 1); g.strokeStyle = INK; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill(); g.stroke(); icon(g, 'crew', x, y - 1, 19 * big, INK);
      g.fillStyle = INK; g.strokeStyle = rgba(r.v.col, 1); g.lineWidth = 1.5; g.beginPath(); g.arc(bx, by, 7.4 * big, 0, 7); g.fill(); g.stroke(); g.fillStyle = rgba(r.v.col, 1); g.font = '600 ' + 10.5 * big + 'px ' + SANS; g.fillText(r.v.tag, bx, by + 3.7 * big);
    }
    function truck(r) {
      var w = 42 * big, x = r.p[0], y = r.p[1];
      if (!r.home) { g.fillStyle = 'rgba(13,30,37,.88)'; g.beginPath(); g.rect(x - w / 2 - 3, y - w / 3 - 2, w + 6, w * 0.7 + 3); g.fill(); }
      icon(g, r.v.kind === 'gen' ? 'truckgen' : 'truckbat', x, y, w, rgba(r.v.col, 1), r.go && r.left);
      if (r.at) { var above = !tall && r.at.bus === 30; g.fillStyle = rgba(r.v.col, 1); g.font = '600 ' + fs + 'px ' + SANS; g.fillText(Math.round(r.at.kw(tau)) + ' kW', x, y + (above ? -w * 0.36 - 6 : w * 0.36 + 13)); }
    }
    /* A depot. Vehicles that are out leave a faint outline in their bay. */
    function hut(kind, name, vs) {
      var d = depot(kind), x = d.x - d.w / 2, y = d.y - d.h / 2, rf = 15 * big;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + d.h); g.lineTo(x + d.w, y + d.h); g.lineTo(x + d.w, y); g.fillStyle = 'rgba(206,218,219,.09)'; g.fill(); g.strokeStyle = 'rgba(206,218,219,.75)'; g.lineWidth = 1.8; g.stroke();
      g.beginPath(); g.moveTo(x - 6 * big, y + 1); g.lineTo(d.x, y - rf); g.lineTo(x + d.w + 6 * big, y + 1); g.closePath(); g.fillStyle = 'rgba(206,218,219,.22)'; g.fill(); g.stroke();
      vs.forEach(function (r) { if ((r.v.kind === 'crew') !== (kind === 'crew') || r.home) return; var p = home(r.v), c = r.v.kind === 'crew'; icon(g, c ? 'crew' : r.v.kind === 'gen' ? 'truckgen' : 'truckbat', p[0], p[1], (c ? 22 : 40) * big, rgba(r.v.col, 0.2)); });
      g.fillStyle = 'rgba(206,218,219,.9)'; g.font = '500 ' + fs + 'px ' + SANS; g.fillText(name, clamp(d.x, 40, W - 44), y + d.h + 15);
    }
    function route(r, max) {
      var v = r.v, p = r.p;
      v.stops.slice(r.next + (r.at ? 1 : 0)).slice(0, max).forEach(function (s, j) {
        if (s.home && (j || !r.go)) return; var P = s.line ? mid(s.line) : spot(v, s), a = arc(p, P); p = P; if (a.d < 30) return;
        g.strokeStyle = g.fillStyle = rgba(v.col, max === 1 ? 0.75 : j ? 0.3 : 0.95); g.lineWidth = j ? 1.5 : 2.6; g.setLineDash([7, 6]); g.lineDashOffset = -t * 0.4; g.beginPath();
        var s0 = Math.min(0.4, 17 * big / a.d), s1 = 1 - Math.min(0.4, 21 * big / a.d); for (var k = 0; k <= 20; k++) { var u = on(a, s0 + (s1 - s0) * k / 20); g.lineTo(u[0], u[1]); } g.stroke(); g.setLineDash([]);
        var e = on(a, s1), b = on(a, s1 - 0.03), an = Math.atan2(e[1] - b[1], e[0] - b[0]); g.beginPath(); [0, 2.5, -2.5].forEach(function (o) { g.lineTo(e[0] + Math.cos(an + o) * 7, e[1] + Math.sin(an + o) * 7); }); g.fill();
      });
    }
    function tip(b, st) {
      var z = zones[bus[b].zone], p = pt(XY[b]), zh = isZh(), who = z.list.filter(function (k) { return k > 1 && cfg.der[k]; });
      var s = [(z.main ? (zh ? '主网' : 'Main grid') : !z.live ? (zh ? '停电' : 'No supply') : zh ? '微电网' : 'Microgrid') + (zh ? '：节点 ' : ': buses ') + ranges(z.list)];
      if (st.pick && st.pick.indexOf(b) >= 0) s.push(st.forced.indexOf(b) >= 0 ? (zh ? '孤岛中唯一的根，必须自立' : 'Has to lead: the island has no other root') : st.roots.indexOf(b) >= 0 ? (zh ? '点击：并入相邻分区' : 'Click: join a neighbour') : zh ? '点击：自立一区' : 'Click: lead a zone of its own');
      else if (st.info && !z.main && z.live) { var q = st.info(b); s.push(zh ? '供电 ' + Math.round(q.got) + ' / ' + q.load + ' kW' : 'Supplies ' + Math.round(q.got) + ' of ' + q.load + ' kW'); }
      else if (who.length && !z.main) s.push((zh ? '电源位于节点 ' : 'Sources at ') + who.join(', '));
      g.font = '500 12.5px ' + SANS; var w = Math.max.apply(null, s.map(function (k) { return g.measureText(k).width; })) + 22, h = 9 + 18 * s.length, x = clamp(p[0] - w / 2, 4, Math.max(4, W - w - 4)), y = p[1] - r0 - h - 10 > 2 ? p[1] - r0 - h - 10 : p[1] + r0 + 20;
      g.fillStyle = 'rgba(8,20,26,.96)'; g.strokeStyle = rgba(z.col, 0.9); g.lineWidth = 1; g.beginPath(); g.rect(x, y, w, h); g.fill(); g.stroke();
      g.textAlign = 'left'; s.forEach(function (k, j) { g.fillStyle = j ? 'rgba(178,194,196,1)' : '#ECE6D8'; g.fillText(k, x + 11, y + 18 + 18 * j); }); g.textAlign = 'center';
    }

    /* Timeline helpers handed to each figure */
    var pen = {
      small: false, rh: 25, c: c, x: function (s) { return L + s / cfg.T * (TW - L - R); }, get w() { return TW; }, get l() { return L; }, get r() { return R; }, get h() { return TH; },
      text: function (s, x, y, col, al, size) { c.font = '500 ' + (size || (pen.small ? 11 : 12.5)) + 'px ' + SANS; c.textAlign = al || 'left'; c.fillStyle = col || 'rgba(178,194,196,.98)'; c.fillText(s, x, y); },
      row: function (y, v, name) {
        var h = pen.rh - 5; icon(c, v.kind === 'crew' ? 'crew' : v.kind === 'gen' ? 'truckgen' : 'truckbat', 13, y + h / 2, v.kind === 'crew' ? 16 : 26, rgba(v.col, 1)); if (!pen.small) pen.text(name, 34, y + h / 2 + 4.5);
        c.fillStyle = 'rgba(236,230,216,.07)'; c.fillRect(L, y, TW - L - R, h);
        var t0 = 0, zh = isZh();
        v.stops.forEach(function (s) {
          var from = s.d === undefined ? t0 : s.d, on = function (t) { return rgba(v.col, tau >= t ? 1 : 0.45); }; t0 = s.b;
          c.fillStyle = on(s.a); c.fillRect(pen.x(from), y + h / 2 - 1, pen.x(s.a) - pen.x(from), 2); if (s.home) return;
          var bars = [], t, k; if (s.line) bars.push([s.a, s.b]); else { c.globalAlpha = 0.3; c.fillRect(pen.x(s.a), y, pen.x(s.b) - pen.x(s.a), h); c.globalAlpha = 1; for (t = s.a; t < s.b - 1e-9; t += 0.25) if (s.kw(t + 0.1) > 0.5) { k = bars[bars.length - 1]; if (k && Math.abs(k[1] - t) < 1e-9) k[1] = t + 0.25; else bars.push([t, t + 0.25]); } }
          var n = s.line ? [(zh ? '线路 ' : 'line ') + s.line.replace('-', '–'), s.line.replace('-', '–')] : [(zh ? '节点 ' : 'bus ') + s.bus, String(s.bus)];
          bars.forEach(function (u) {
            var a = pen.x(u[0]), w = pen.x(u[1]) - a; c.fillStyle = on(u[0]); c.fillRect(a, y, w - 1.5, h);
            c.font = '600 ' + (pen.small ? 10 : 11.5) + 'px ' + SANS; for (var k = 0; k < n.length; k++) if (c.measureText(n[k]).width < w - 5) { c.textAlign = 'center'; c.fillStyle = INK; c.fillText(n[k], a + w / 2, y + h / 2 + 4); break; }
          });
        });
      }
    };
    function drawTl() {
      c.setTransform(q, 0, 0, q, 0, 0); c.clearRect(0, 0, TW, TH); cfg.timeline(pen, tau);
      var every = pen.small ? cfg.tick * 2 : cfg.tick, x = pen.x(tau);
      for (var s = 0; s <= cfg.T; s += every) pen.text(clock(s), clamp(pen.x(s), L, TW - 18), TH - 3, null, s === 0 ? 'left' : 'center', 11.5);
      c.strokeStyle = '#ECE6D8'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x, cfg.head); c.lineTo(x, TH - 20); c.stroke();
      c.fillStyle = '#ECE6D8'; c.beginPath(); c.arc(x, TH - 22, 6, 0, 7); c.fill();
    }
    function write() {
      var n = cfg.note(tau), key = n.join('|') + (n[2] ? '' : Math.floor(tau)); if (key === noteKey) return; noteKey = key;
      var h = n[2] ? '' : '<b>' + clock(Math.min(tau, cfg.T)) + '</b> '; say.innerHTML = both(h + n[0], h + n[1]);
      tl.setAttribute('aria-valuemax', cfg.T); tl.setAttribute('aria-valuenow', tau.toFixed(1)); tl.setAttribute('aria-valuetext', clock(tau) + '. ' + (isZh() ? n[1] : n[0]));
    }
    function label() {
      var s = playing ? both('Pause', '暂停') : tau >= cfg.T ? both('Play again', '重新播放') : both('Play', '播放');
      if (s !== lab) { lab = s; btn.innerHTML = s; }
    }
    function setPlay(on) { if (on && tau >= cfg.T) tau = 0; playing = on; started = true; label(); wake(); }
    function wake() { awake = performance.now() + 1500; if (!looping) { looping = true; last = 0; requestAnimationFrame(loop); } }
    function loop(ts) {
      if (!visible || (reduce && !playing && ts > awake)) { looping = false; return; }
      requestAnimationFrame(loop);
      var dt = last ? Math.min(60, ts - last) : 16; last = ts; t++;
      if (playing) {
        var was = tau; tau = Math.min(cfg.T, tau + dt / cfg.pace);
        if (cfg.strikes) cfg.strikes().forEach(function (s) { if ((was < s.at || (was === 0 && s.at === 0)) && tau >= s.at) s.lines.forEach(strike); });
        if (tau >= cfg.T) { playing = false; label(); }
      }
      frame(1 - Math.pow(0.9, dt / 16), !reduce || playing || ts < awake);
    }
    function strike(name) {
      var m = mid(name), x = m[0] + (Math.random() - 0.5) * 160, pts = [[x, -8]];
      for (var j = 1; j <= 12; j++) pts.push([x + (m[0] - x) * j / 12 + (j < 12 ? (Math.random() - 0.5) * 26 : 0), -8 + (m[1] + 8) * j / 12]);
      bolts.push({ pts: pts, life: 1 });
    }
    function frame(k, flow) { drawMap(k, flow); if (!tl.hidden) drawTl(); write(); }

    btn.addEventListener('click', function () { setPlay(!playing); });
    var drag = false;
    function seek(e) { var r = tl.getBoundingClientRect(); tau = clamp((e.clientX - r.left - L) / (TW - L - R) * cfg.T, 0, cfg.T); playing = false; started = true; label(); wake(); }
    tl.addEventListener('pointerdown', function (e) { drag = true; tl.setPointerCapture(e.pointerId); seek(e); });
    tl.addEventListener('pointermove', function (e) { if (drag) seek(e); });
    ['pointerup', 'pointercancel'].forEach(function (n) { tl.addEventListener(n, function () { drag = false; }); });
    tl.addEventListener('keydown', function (e) {
      var d = { ArrowRight: 0.5, ArrowUp: 0.5, ArrowLeft: -0.5, ArrowDown: -0.5, Home: -99, End: 99 }[e.key]; if (!d) return;
      e.preventDefault(); playing = false; started = true; api.set(tau + d); wake();
    });
    tl.setAttribute('aria-valuemin', 0);
    function near(e) {
      var r = map.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, best = 0, bd = cfg.click ? 17 : 26, k = -1;
      for (var b = 1; b <= 33; b++) { var p = pt(XY[b]), d = Math.hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; best = b; } }
      if (cfg.click && !(best && cfg.tap && cfg.tap(best, true))) { bd = 14; LINES.forEach(function (l, j) { if (!cfg.click(l, true)) return; for (var s = 0.2; s < 0.85; s += 0.1) { var p = at(j, s), d = Math.hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; k = j; } } }); if (k >= 0) best = 0; }
      map.style.cursor = k >= 0 || (best && cfg.tap && cfg.tap(best, true)) ? 'pointer' : '';
      if (best !== hover || k !== over) { hover = best; over = k; wake(); }
    }
    map.addEventListener('pointermove', near); map.addEventListener('pointerdown', near);
    map.addEventListener('pointerleave', function () { hover = 0; over = -1; wake(); });
    map.addEventListener('click', function (e) { near(e); if (hover && cfg.tap && cfg.tap(hover)) wake(); else if (over >= 0 && cfg.click) { started = true; cfg.click(LINES[over]); over = -1; wake(); } });
    new MutationObserver(function () { noteKey = ''; wake(); if (!visible) frame(1, false); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-lang'] });
    new ResizeObserver(function () { if (Math.abs(map.clientWidth - W) > 1 && map.clientWidth) { layout(); frame(1, false); } }).observe(map);
    layout(); frame(1, false); label();
    new IntersectionObserver(function (es) { visible = es[es.length - 1].isIntersecting; if (visible) wake(); }).observe(fig);
    if (!reduce) new IntersectionObserver(function (es, ob) { if (!es[es.length - 1].isIntersecting) return; ob.disconnect(); setTimeout(function () { if (!started) setPlay(true); }, 500); }, { threshold: 0.6 }).observe(map);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { frame(1, false); });
    api.frame = frame;
    return api;
  }

  function closedBut(open) { var c = LINES.map(function () { return true; }); open.forEach(function (n) { c[ID[n]] = false; }); return c; }
  function group(fig, attr, fn) {
    var bs = fig.querySelectorAll('[data-' + attr + ']');
    bs.forEach(function (b) { b.addEventListener('click', function () { bs.forEach(function (k) { k.setAttribute('aria-pressed', String(k === b)); }); fn(b.dataset[attr]); }); });
  }
  function act(fig, name, fn) { fig.querySelector('[data-act=' + name + ']').addEventListener('click', fn); }
  var TIES = ['8-21', '9-15', '12-22', '18-33', '25-29'];

  /* ---------- Paper 1: zoning and merging ---------- */
  var F1 = document.getElementById('viz-izmm');
  if (F1) (function () {
    var fixed = { '9-10': 4.7, '2-19': 2.7, '3-23': 8.4, '27-28': 8.5 }, FIX = LINES.map(function (l) { return fixed[l.name]; });
    /* Lines that are open in each 15-minute step, damaged ones included. */
    var OPEN = [
      ['9-10', '2-19', '3-23', '27-28'].concat(TIES),
      ['9-10', '2-19', '3-23', '27-28', '21-22'],
      ['9-10', '2-19', '3-23', '27-28', '14-15', '12-22'],
      ['9-10', '3-23', '27-28', '6-26', '7-8', '21-22', '32-33'],
      ['3-23', '27-28', '5-6', '9-10', '14-15', '32-33'],
      ['3-23', '27-28', '19-20', '12-13', '16-17', '12-22'],
      ['3-23', '27-28', '6-7', '9-10', '21-22', '32-33'],
      ['3-23', '27-28', '7-8', '14-15', '16-17', '21-22'],
      ['3-23', '27-28', '9-10', '4-5', '9-15', '12-22', '25-29'],
      TIES
    ].map(closedBut);
    var COUNT = [5, 1, 2, 3, 2, 2, 2, 2, 3, 1];
    var A = [30.7, 11.9, 3.3, 10.5, 3.5, 7.3, 3.2, 6.7, 6.4, 0], B = [30.7, 19.3, 11.4, 9.2, 7.7, 7.8, 7.9, 8.5, 8.5, 15.2];
    var NOTE = [
      ['Four lines are down. The network falls apart into the main grid and four isolated microgrids.', '四条线路受损，网络解体为主网和四个孤立微电网。'],
      ['Tie lines close and all islands merge into one zone.', '联络线闭合，所有孤岛融合成一个区。'],
      ['Buses 10 to 14 split off and run on their own sources, backed by the generator truck.', '节点 10–14 主动分出，靠自身电源和发电车供电。'],
      ['A new split: 26–27 stand alone, 23–25 join up with 28–32.', '重新分区：26–27 独立运行，23–25 与 28–32 合为一个微电网。'],
      ['26–27 merge back into the main grid. Crew 1 finishes line 9–10.', '26–27 重新并入主网，抢修队 1 修完线路 9–10。'],
      ['The remaining microgrid grows and takes over 33, 18 and 17.', '余下的微电网向外扩展，接管节点 33、18、17。'],
      ['It hands those buses back to the main grid.', '它又把这些节点交还主网。'],
      ['And takes them over once more, as load and sources shift.', '随着负荷与电源变化，再次接管这些节点。'],
      ['It splits in two: 23–25 stand alone, 28–33 merge with 10–18. The crews finish the last two lines.', '它一分为二：23–25 独立，28–33 与 10–18 融合。抢修队修完最后两条线路。'],
      ['One grid again, and all load is served. Crews and trucks are back at their depots.', '恢复为一张完整的网，全部负荷恢复供电，车辆与人员回到基地。']
    ];
    var P = function (b, a, z, kw, on) { return { bus: b, a: a, b: z, kw: function (t) { return on.indexOf(t | 0) >= 0 ? kw : 0; } }; }, H = function (d, a) { return { home: 1, d: d, a: a, b: 99 }; };
    var V = [
      { kind: 'crew', tag: '1', col: CREAM, stops: [{ line: '9-10', a: 2.7, b: 4.7 }, { line: '27-28', a: 6.5, b: 8.5 }, H(8.5, 9.8)] },
      { kind: 'crew', tag: '2', col: PINK, stops: [{ line: '2-19', a: 1.65, b: 2.7 }, { line: '3-23', a: 5.4, b: 8.4 }, H(8.4, 9.6)] },
      { kind: 'gen', col: GOLD, stops: [P(14, 2, 9, 500, [2, 4, 6, 8]), H(9, 9.9)] },
      { kind: 'bat', col: BLUE, stops: [P(14, 3, 6, 300, [3, 5]), P(30, 8, 9, 300, [8]), H(9, 9.9)] }
    ];
    var step = function (t) { return Math.min(9, t | 0); };

    /* "Try it": every source that leads becomes the root of one radial zone. Zones grow bus by
       bus from their roots over the healthy lines. An island without a root promotes a source.
       Shows the rule only: which buses are energised, not how much load is served. */
    var PICK = [10, 20, 24, 26, 29, 3], lead = [20, 29], broken = {}, free = null, mode = 'paper';
    function grow() {
      var own = {}, closed = LINES.map(function () { return false; }), roots = [1].concat(lead), adj = {}, dark = 0;
      LINES.forEach(function (l, k) { if (broken[l.name]) return; (adj[l.a] = adj[l.a] || []).push([l.b, k]); (adj[l.b] = adj[l.b] || []).push([l.a, k]); });
      function spread(qs) { while (qs.length) { var b = qs.shift(); (adj[b] || []).forEach(function (e) { if (own[e[0]]) return; own[e[0]] = own[b]; closed[e[1]] = true; qs.push(e[0]); }); } }
      roots.forEach(function (r) { own[r] = r; });
      /* No zone of a single bus where it can be avoided: the most confined root picks a neighbour first. */
      var open = function (r) { return (adj[r] || []).filter(function (e) { return !own[e[0]]; }); }, wait = roots.slice(), first = [];
      while (wait.length) { wait.sort(function (a, b) { return open(a).length - open(b).length; }); var r0 = wait.shift(), e0 = open(r0).sort(function (a, b) { return open(a[0]).length - open(b[0]).length; })[0]; if (e0) { own[e0[0]] = r0; closed[e0[1]] = true; first.push(e0[0]); } }
      spread(roots.concat(first));
      PICK.forEach(function (r) { if (!own[r]) { own[r] = r; roots.push(r); spread([r]); } });
      for (var b = 1; b <= 33; b++) if (!own[b]) { var was = Object.keys(own).length; own[b] = b; spread([b]); dark += Object.keys(own).length - was; }
      free = { closed: closed, cut: LINES.map(function (l) { return broken[l.name] ? 1 : 0; }), roots: roots, pick: PICK, n: 33 - dark, z: roots.length, forced: roots.slice(1).filter(function (r) { return lead.indexOf(r) < 0; }) };
    }
    grow();
    var api = window.vizIzmm = player(F1, {
      T: 10, tick: 2, pace: 2100, head: 34, sources: [3, 4, 6, 9, 10, 11, 12, 20, 23, 24, 26, 29], der: { 3: ['gen'], 4: ['bat'], 6: ['sun'], 9: ['sun'], 10: ['gen'], 11: ['bat'], 12: ['wind'], 20: ['sun', 'bat'], 23: ['wind', 'bat'], 24: ['gen'], 26: ['sun', 'bat'], 29: ['gen'] },
      height: function (p) { return 180 + 4 * p.rh + 30; },
      state: function (t) { return mode === 'paper' ? { closed: OPEN[step(t)], cut: FIX.map(function (f) { return f && t < f ? 1 : 0; }), fix: FIX } : free; },
      vehicles: function () { return mode === 'paper' ? V : []; },
      note: function (t) {
        if (mode === 'paper') return NOTE[step(t)];
        var z = free.z, n = free.n, f = free.forced, d = 33 - n;
        return ['<b>' + z + (z === 1 ? ' zone' : ' zones') + '.</b> ' + (n - z) + ' closed lines = ' + n + ' energised buses − ' + z + ', so every zone is a tree without loops.' + (f.length ? ' Bus ' + f.join(' and ') + ' has to lead: its island has no other root.' : '') + (d ? ' ' + d + (d === 1 ? ' bus has' : ' buses have') + ' no source left.' : ''),
          '<b>' + z + ' 个分区。</b>闭合线路 ' + (n - z) + ' 条 = 带电节点 ' + n + ' − ' + z + '，因此每个分区都是无环的树。' + (f.length ? '节点 ' + f.join('、') + ' 必须自立：所在孤岛没有其他根节点。' : '') + (d ? '另有 ' + d + ' 个节点已无电源可用。' : ''), 1];
      },
      tap: function (b, ask) {
        if (mode === 'paper' || PICK.indexOf(b) < 0) return false; if (ask) return true;
        var k = lead.indexOf(b); if (k >= 0) lead.splice(k, 1); else lead.push(b); grow(); return true;
      },
      get click() {
        return mode === 'paper' ? null : function (l, ask) { if (ask) return true; if (broken[l.name]) delete broken[l.name]; else { broken[l.name] = 1; api.strike(l.name); } grow(); return true; };
      },
      timeline: function (p, tau) {
        var c = p.c, zh = isZh(), top = 40, bot = 144, k = step(tau), y = function (v) { return bot - v / 32 * (bot - top); };
        c.fillStyle = 'rgba(236,230,216,.06)'; c.fillRect(p.x(k), top - 4, p.x(1) - p.x(0), p.h - top - 26);
        if (!p.small) p.text(zh ? '未供负荷占比' : 'Load not served', 0, top + 5);
        [0, 15, 30].forEach(function (v) { c.strokeStyle = 'rgba(236,230,216,.14)'; c.lineWidth = 1; c.beginPath(); c.moveTo(p.l, y(v)); c.lineTo(p.w - p.r, y(v)); c.stroke(); p.text(v + (p.small ? '' : ' %'), p.l - 8, y(v) + 4, null, 'right', 11); });
        [[B, 'rgba(168,185,187,1)', 2], [A, '#F0CD86', 3]].forEach(function (s) {
          c.strokeStyle = s[1]; c.lineWidth = s[2]; c.lineJoin = 'round'; c.beginPath(); s[0].forEach(function (v, j) { c.lineTo(p.x(j + 0.5), y(v)); }); c.stroke();
          c.fillStyle = s[1]; c.beginPath(); c.arc(p.x(k + 0.5), y(s[0][k]), 5, 0, 7); c.fill();
        });
        var f = function (v) { return Math.round(v) + ' %'; };
        p.text((zh ? '智能分区与合并 ' : 'With zoning and merging ') + f(A[k]), p.w - p.r, 12, '#F0CD86', 'right'); p.text((zh ? '微电网数量固定 ' : 'Fixed number of microgrids ') + f(B[k]), p.w - p.r, 28, 'rgba(178,194,196,1)', 'right');
        if (!p.small) p.text(zh ? '分区数' : 'Zones', 34, 169); COUNT.forEach(function (n, j) { p.text(String(n), p.x(j + 0.5), 169, j === k ? '#F0CD86' : 'rgba(178,194,196,.9)', 'center', j === k ? 16 : 13); });
        var n = zh ? ['抢修队 1', '抢修队 2', '移动发电车', '移动储能车'] : ['Repair crew 1', 'Repair crew 2', 'Mobile generator', 'Mobile storage'];
        V.forEach(function (v, j) { p.row(180 + j * p.rh, v, n[j]); });
      }
    });
    group(F1, 'mode', function (m) {
      mode = m; var tr = m !== 'paper'; F1.querySelector('.tl').hidden = tr; F1.querySelectorAll('[data-for]').forEach(function (e) { e.hidden = e.dataset.for !== m; });
      api.note(); if (!tr) api.relayout(); api.play(!tr);
    });
    act(F1, 'all', function () { lead = lead.length === PICK.length ? [] : PICK.slice(); grow(); api.wake(); });
    act(F1, 'heal', function () { broken = {}; grow(); api.wake(); });
    act(F1, 'storm', function () {
      var ok = LINES.filter(function (l) { return !broken[l.name] && l.a > 1; });
      for (var j = 0; j < 3 && ok.length; j++) { var l = ok.splice(Math.random() * ok.length | 0, 1)[0]; broken[l.name] = 1; api.strike(l.name); }
      grow(); api.wake();
    });
  })();

  /* ---------- Paper 2: rolling recovery, computed live ----------
     Unit of time: 15 min, from 14:00. Every time is a multiple of a quarter unit (one slot), so
     nothing changes within a slot and the sums are exact. Active power only: an island serves as
     much load as its sources can carry. No voltage limits, no reactive power. */
  function recovery() {
    var DT = 0.25, H = 1 / 16, INF = 1e9;
    var KW = [0, 0, 100, 90, 120, 60, 60, 200, 200, 60, 60, 45, 60, 60, 120, 60, 60, 60, 90, 90, 90, 90, 90, 90, 420, 420, 60, 60, 60, 120, 200, 150, 210, 60];
    /* Table II of the paper. Storage: kW, and the kWh it can deliver from 50 % down to 10 % charge at 90 % efficiency. */
    var DDG = { 10: 300, 14: 300, 24: 200, 29: 400 }, PV = { 20: 300, 26: 200 }, WT = { 23: 200 };
    var ESS = [[20, 300, 540], [23, 200, 432], [26, 100, 216]], TRUCK = [[500, INF], [400, 360]], ROOM = { 14: 2, 19: 1, 30: 1 }, STOPS = [14, 19, 30];
    /* Sun: clear-day half sine from 6:00 to 20:00, by slot. Wind: steady at half power. */
    var SUN = [], WIND = 0.5; for (var n = 0; n < 400; n++) SUN.push(Math.max(0, n < 96 ? Math.sin(Math.PI * (8 + (n + 0.5) / 16) / 14) : 0));
    var REAL = LINES.filter(function (l) { return !l.tie; }), IDX = {}, TOTAL = KW.reduce(function (a, b) { return a + b; });
    var KNOWN = { '9-10': 2, '2-19': 1, '3-23': 3, '27-28': 2, '7-8': 1, '14-15': 2, '31-32': 2 };
    var MID = REAL.map(function (l, k) { IDX[l.name] = k; return [(XY[l.a][0] + XY[l.b][0]) / 2, (XY[l.a][1] + XY[l.b][1]) / 2]; });
    var DUR = REAL.map(function (l, k) { return KNOWN[l.name] || 1 + k * 7 % 3; });
    function trip(p, q) { return Math.ceil((0.7 + Math.hypot(p[0] - q[0], (p[1] - q[1]) * 1.4) / 7) * 4 - 1e-9) / 4; }
    var copy = function (o) { return o.map(function (s) { return s.map(function (x) { return Object.assign({}, x); }); }); };

    /* Islands without the substation, for a set of broken lines (bit mask). */
    var cache = {};
    function islands(mask) {
      if (cache[mask]) return cache[mask];
      var p = KW.map(function (_, k) { return k; }), f = function (k) { while (p[k] !== k) k = p[k] = p[p[k]]; return k; };
      REAL.forEach(function (l, k) { if (!(mask >>> k & 1)) p[f(l.a)] = f(l.b); });
      var of = [], list = [], m = {}, main = f(1);
      for (var b = 1; b <= 33; b++) { var r = f(b); if (r === main) continue; if (!m[r]) list.push(m[r] = { load: 0, ddg: 0, pv: 0, wt: 0, ess: [] }); of[b] = m[r]; m[r].load += KW[b]; m[r].ddg += DDG[b] || 0; m[r].pv += PV[b] || 0; m[r].wt += WT[b] || 0; }
      ESS.forEach(function (s, k) { if (of[s[0]]) of[s[0]].ess.push(k); });
      return cache[mask] = { list: list, of: of };
    }
    /* Load that stays unserved (kWh) from slot t0 to t1, and the energy left in each storage. */
    function sim(faults, trucks, from, t1, rec, cap) {
      var e = from.e.slice(), lost = 0;
      for (var t = from.t; t < t1 - 1e-9; t += DT) {
        var mask = 0, i, j, z, out = 0, sky = SUN[Math.round(t * 4)], slot = rec && { z: [], pw: [0, 0], of: null };
        for (i = 0; i < faults.length; i++) if (faults[i].hit <= t && t < faults[i].fix) mask |= 1 << faults[i].i;
        if (mask) {
          var is = islands(mask), at = [null, null]; if (slot) slot.of = is.of;
          for (j = 0; j < 2; j++) for (i = 0; i < trucks[j].length; i++) { var x = trucks[j][i]; if (x.bus && x.a <= t && t < x.b) at[j] = is.of[x.bus]; }
          for (i = 0; i < is.list.length; i++) {
            z = is.list[i]; var gen = at[0] === z ? TRUCK[0][0] : 0, own = z.ddg + z.pv * sky + z.wt * WIND, tot = 0, av = [], k;
            for (k = 0; k < z.ess.length; k++) { var s = z.ess[k], a = Math.min(ESS[s][1], e[s] / H); if (a > 1e-6) { av.push([s, a]); tot += a; } }
            if (at[1] === z) { a = Math.min(TRUCK[1][0], e[3] / H); if (a > 1e-6) { av.push([3, a]); tot += a; } }
            /* Sun and wind alone cannot hold an island: it needs a generator or storage. */
            var got = z.ddg || gen || tot ? Math.min(z.load, own + gen + tot) : 0, use = Math.max(0, got - own - gen);
            for (k = 0; k < av.length; k++) { var w = av[k][1] * use / tot; e[av[k][0]] -= w * H; if (slot && av[k][0] === 3) slot.pw[1] = w; }
            if (slot && gen) slot.pw[0] = Math.max(0, Math.min(gen, got - own));
            if (slot) slot.z.push([z, got]); out += z.load - got;
          }
        }
        lost += out * H; if (lost > cap) break; if (slot) { slot.out = out; rec.push(slot); }
      }
      return { lost: lost, e: e };
    }

    /* What is already under way at time T stays: a crew or truck completes the trip it is on. */
    function commit(legs, T) { return legs.filter(function (x) { return x.d <= T; }); }
    function crewStart(legs, T, base) { var l = legs[legs.length - 1]; return !l ? { p: base, t: T } : l.home ? { p: base, t: Math.max(T, l.a) } : { p: MID[l.i], t: Math.max(T, l.b), out: 1 }; }
    function run(seq, start) {
      var p = start.p, t = start.t, out = [];
      seq.forEach(function (n) { var a = t + trip(p, MID[n]), b = a + DUR[n]; out.push({ i: n, line: REAL[n].name, d: t, a: a, b: b }); p = MID[n]; t = b; });
      if (out.length || start.out) out.push({ home: 1, d: t, a: t + trip(p, DEPOT.crew), b: INF });
      return out;
    }
    /* Search over who repairs what in which order: move or swap repairs as long as that helps. */
    function search(seq, cost) {
      var best = cost(seq), again = true;
      while (again) {
        again = false;
        for (var k = 0; k < seq.length; k++) for (var i = 0; i < seq[k].length; i++) {
          var n = seq[k][i], hit = null; seq[k].splice(i, 1);
          seq.forEach(function (s, q) { for (var r = 0; r <= s.length; r++) { s.splice(r, 0, n); var c = cost(seq, best); s.splice(r, 1); if (c < best - 1e-6) { best = c; hit = [q, r]; } } });
          if (hit) { seq[hit[0]].splice(hit[1], 0, n); again = true; } else seq[k].splice(i, 0, n);
        }
        for (k = 0; k < seq.length; k++) for (i = 0; i < seq[k].length; i++) for (var q = k; q < seq.length; q++) for (var r = q === k ? i + 1 : 0; r < seq[q].length; r++) {
          var u = seq[k][i]; seq[k][i] = seq[q][r]; seq[q][r] = u; var c = cost(seq, best); if (c < best - 1e-6) { best = c; again = true; } else { seq[q][r] = seq[k][i]; seq[k][i] = u; }
        }
      }
      return best;
    }
    function build(jobs, n, cost) {
      var seq = []; while (seq.length < n) seq.push([]);
      jobs.forEach(function (j) { var lim = Infinity, hit; seq.forEach(function (s, q) { for (var r = 0; r <= s.length; r++) { s.splice(r, 0, j); var c = cost(seq, lim); s.splice(r, 1); if (!hit || c < lim) { lim = c; hit = [q, r]; } } }); seq[hit[0]].splice(hit[1], 0, j); });
      return seq;
    }
    /* Trucks, one after the other: try every pair of stations and every time of changing over. */
    function drive(trucks, held, T, faults, from, end) {
      var total = function (tr, cap) { var m = 5 * (tr[0].length + tr[1].length); return sim(faults, tr, from, end, null, cap - m).lost + m; }, best = total(trucks, Infinity);
      for (var round = 0, again = true; again && round < 3; round++) {
        again = false;
        [0, 1].forEach(function (j) {
          var other = trucks[1 - j], keep = held[j], l = keep[keep.length - 1], s0 = !l || l.home ? { p: DEPOT.gen, t: l ? Math.max(T, l.a) : T } : { bus: l.bus, p: XY[l.bus], t: Math.max(T, l.a) }, top = [];
          function clash(x) { return ROOM[x.bus] === 1 && other.some(function (o) { return o.bus === x.bus && o.a < x.b && x.a < o.b; }); }
          function test(add) {
            var legs = keep.map(function (x) { return Object.assign({}, x); }), m = legs[legs.length - 1]; if (m && m.bus) m.b = add.length ? add[0].d : INF;
            add.forEach(function (x, k) { legs.push({ bus: x.bus, d: x.d, a: x.a, b: add[k + 1] ? add[k + 1].d : INF }); });
            if (legs.some(function (x) { return x.bus && x.b > T && clash(x); })) return;
            var tr = []; tr[j] = legs; tr[1 - j] = other; var c = total(tr, best * 1.1 + 30); top.push([c, add]); if (c < best - 1e-6) { best = c; trucks[j] = legs; again = true; }
          }
          function next(add) { var u = add.length ? add[add.length - 1] : s0, t = add.length ? u.a + 1 : s0.t, res = []; STOPS.forEach(function (b) { if (b === u.bus) return; for (var d = t; d < end; d += 1) { res.push(add.concat({ bus: b, d: d, a: d + trip(u.bus ? XY[u.bus] : u.p, XY[b]) })); if (!u.bus) break; } }); return res; }
          test([]); next([]).forEach(function (a) { test(a); next(a).forEach(test); });
          top.sort(function (a, b) { return a[0] - b[0]; }).slice(0, 2).forEach(function (x) { next(x[1]).forEach(test); });
        });
      }
    }
    /* A truck goes home once it is no longer needed. */
    function retire(trucks, T, faults, end) {
      var rec = []; sim(faults, trucks, { t: 0, e: FULL }, end, rec);
      trucks.forEach(function (legs, j) {
        for (var k = legs.length - 1; k >= 0; k--) {
          var x = legs[k]; if (x.home) return; var b = 0; for (var s = Math.round(x.a / DT); s < rec.length && s * DT < x.b - 1e-9; s++) if (rec[s].pw[j] > 0.5) b = (s + 1) * DT;
          if (b || x.d <= T) { x.b = Math.max(b, x.a, x.a <= T ? T : 0); legs.push({ home: 1, d: x.b, a: x.b + trip(XY[x.bus], DEPOT.gen), b: INF }); return; }
          legs.pop();
        }
      });
    }
    var FULL = ESS.map(function (s) { return s[2]; }).concat(TRUCK[1][1]);
    var last = function (f) { return f.reduce(function (a, x) { return Math.max(a, x.fix); }, 0); };

    /* Plan crews and trucks from time T on. seed: a plan that is already feasible, never made worse. */
    function decide(st, T, jobs, base, seed) {
      var keep = st.crews.map(function (c) { return commit(c, T); }), starts = keep.map(function (c) { return crewStart(c, T, DEPOT.crew); }), old = st.faults.filter(function (f) { return jobs.indexOf(f.i) < 0; });
      var held = st.trucks.map(function (l) { return commit(l, T); }), from = { t: T, e: sim(st.faults.map(function (f) { return jobs.indexOf(f.i) < 0 ? f : { i: f.i, hit: f.hit, fix: INF }; }), st.trucks, { t: 0, e: FULL }, T).e }, trucks, limit = INF, weight = seed ? 1 : 40;
      function faults(seq) { var f = old.slice(); seq.forEach(function (s, k) { run(s, starts[k]).forEach(function (x) { if (!x.home) f.push({ i: x.i, hit: 0, fix: x.b }); }); }); return f; }
      function cost(seq, cap) { var f = faults(seq), end = last(f), m = weight * end + 5 * (trucks[0].length + trucks[1].length); return end > limit + 1e-9 || m > cap ? Infinity : sim(f, trucks, from, end, null, cap === undefined ? Infinity : cap - m).lost + m; }
      /* Crews and trucks in turn until neither helps the other any more. Several starts, the best one wins. */
      function settle(s, tr) {
        trucks = copy(tr); var c = cost(s), first = 1, was; do { was = c; search(s, cost); if (first) { first = 0; var key = s.map(String).sort().join('|') + trucks.map(function (l) { return l.length ? l[l.length - 1].bus : 0; }); if (seen[key]) return; seen[key] = 1; } var end = last(faults(s)); drive(trucks, held, T, faults(s), from, end); c = cost(s); } while (c < was - 1e-6);
        if (!win || c < win.c - 1e-6) win = { c: c, s: s.map(function (x) { return x.slice(); }), t: copy(trucks) };
      }
      var seen = {}, win = null, desc = jobs.slice().sort(function (a, b) { return DUR[b] - DUR[a]; }), starts0 = [held].concat(STOPS.map(function (b) { return park(b); }));
      function park(b) { return held.map(function (l, j) { var m = l[l.length - 1]; if (m && m.bus) return l; var d = m ? Math.max(T, m.a) : T, o = j ? (b === 14 ? 30 : 14) : b, u = held[1 - j][held[1 - j].length - 1]; if (u && u.bus === o) o = 14; return l.concat({ bus: o, d: d, a: d + trip(DEPOT.gen, XY[o]), b: INF }); }); }
      if (seed) { limit = last(faults(seed.seq)); settle(seed.seq.map(function (s) { return s.slice(); }), seed.trucks); }
      starts0.forEach(function (tr) { [jobs, desc, jobs.slice().reverse()].forEach(function (o) { trucks = copy(tr); var s = build(o, starts.length, cost); if (cost(s) < Infinity) settle(s, tr); }); });
      if (seed && win) settle(win.s, win.t);
      var seq = win.s; trucks = win.t;
      st.crews = keep.map(function (c, k) { return c.concat(run(seq[k], starts[k])); });
      st.crews.forEach(function (c) { c.forEach(function (x) { if (!x.home) st.faults.forEach(function (f) { if (f.i === x.i) f.fix = x.b; }); }); });
      st.trucks = trucks; retire(trucks, T, st.faults, last(st.faults)); return st;
    }
    /* Separate: the new job starts when the last repair of the one before is done. */
    function separate(st, s, no) {
      var S = Math.max(s.at, last(st.faults)), jobs = s.lines.map(function (n) { return IDX[n]; });
      jobs.forEach(function (i) { st.faults.push({ i: i, hit: s.at, fix: INF, no: no, wait: S }); }); return decide(st, S, jobs);
    }
    /* Rolling: plan again at once, together with everything not yet begun. */
    function rolling(st, s, no) {
      var T = s.at, pre = separate({ crews: copy(st.crews), trucks: copy(st.trucks), faults: st.faults.map(function (f) { return Object.assign({}, f); }) }, s, no);
      var owner = {}, seq = pre.crews.map(function (c, k) { return c.filter(function (x) { return !x.home && (x.d > T || s.lines.indexOf(x.line) >= 0); }).map(function (x) { return x.i; }); }), jobs = [].concat.apply([], seq);
      st.crews.forEach(function (c, k) { c.forEach(function (x) { if (!x.home && x.d > T) owner[x.i] = k; }); });
      s.lines.forEach(function (n) { st.faults.push({ i: IDX[n], hit: T, fix: INF, no: no, wait: T }); });
      decide(st, T, jobs, null, { seq: seq, trucks: pre.trucks });
      st.moved = 0; st.crews.forEach(function (c, k) { c.forEach(function (x) { if (!x.home && x.d >= T && owner[x.i] !== undefined && owner[x.i] !== k) st.moved++; }); }); return st;
    }
    var first = {};
    function solve(kind, strikes, n) {
      var st = { crews: [], trucks: [[], []], faults: [] }, log = [], moved = []; while (st.crews.length < n) st.crews.push([]);
      strikes.forEach(function (s, no) {
        var key = no ? '' : n + JSON.stringify(s); if (key && first.key === key) st = { crews: copy(first.st.crews), trucks: copy(first.st.trucks), faults: first.st.faults.map(function (f) { return Object.assign({}, f); }) };
        else (kind === 'roll' && no ? rolling : separate)(st, s, no);
        if (key && first.key !== key) first = { key: key, st: { crews: copy(st.crews), trucks: copy(st.trucks), faults: st.faults.map(function (f) { return Object.assign({}, f); }) } };
        log.push({ crews: copy(st.crews), trucks: copy(st.trucks) }); moved.push(st.moved || 0); });
      var rec = [], end = last(st.faults), r = sim(st.faults, st.trucks, { t: 0, e: FULL }, end, rec), fault = {}, back = end;
      st.faults.forEach(function (f) { fault[REAL[f.i].name] = f; }); st.crews.concat(st.trucks).forEach(function (c) { c.forEach(function (x) { back = Math.max(back, x.home ? x.a : x.b); }); });
      return { log: log, fault: fault, end: end, back: back, lost: r.lost / 1000, rec: rec, moved: moved };
    }
    return { solve: solve, REAL: REAL, TOTAL: TOTAL, DT: DT, DUR: DUR, trip: trip, MID: MID, sim: sim, run: run, last: last, FULL: FULL, IDX: IDX };
  }
  var F2 = document.getElementById('viz-roll');
  if (F2) (function () {
    var M = recovery(), DER = { 10: ['gen'], 14: ['gen'], 24: ['gen'], 29: ['gen'], 20: ['sun', 'bat'], 26: ['sun', 'bat'], 23: ['wind', 'bat'] }, COL = [PINK, GREEN, LILAC, CREAM];
    var strikes, crews = 3, method = 'roll', RUN = {}, cfg;
    function start() { strikes = [{ at: 0, lines: ['30-31', '19-20', '14-15', '31-32', '6-26', '15-16'] }, { at: 4, lines: ['11-12', '24-25', '9-10', '3-23'] }]; }
    function compute() {
      RUN = { roll: M.solve('roll', strikes, crews), sep: M.solve('sep', strikes, crews) };
      ['roll', 'sep'].forEach(function (k) { var r = RUN[k]; r.log.forEach(function (l) { l.trucks.forEach(function (c, j) { c.forEach(function (x) { if (x.bus) x.kw = function (t) { var s = RUN[k].rec[Math.floor(t / M.DT + 1e-6)]; return s ? s.pw[j] : 0; }; }); }); }); });
      var T = Math.ceil(Math.max(RUN.roll.back, RUN.sep.back) + 0.25); if (cfg) cfg.T = T; return T;
    }
    start();
    function phase(t) { var n = 0; strikes.forEach(function (s, k) { if (s.at <= t) n = k; }); return n; }
    function down(run, t) { return Object.keys(run.fault).filter(function (n) { var f = run.fault[n]; return f.hit <= t && t < f.fix; }); }
    function fleet(t) {
      var l = RUN[method].log[phase(t)];
      return l.crews.map(function (s, k) { return { kind: 'crew', tag: String(k + 1), col: COL[k], stops: s }; }).concat([{ kind: 'gen', col: GOLD, stops: l.trucks[0] }, { kind: 'bat', col: BLUE, stops: l.trucks[1] }]);
    }
    cfg = {
      T: compute(), tick: 4, pace: 1150, head: 38, noTies: true, plain: true, routes: true, sources: [], der: DER,
      height: function (p) { return 156 + (crews + 2) * p.rh + 30; }, strikes: function () { return strikes; },
      state: function (t) {
        var r = RUN[method], fix = {}, slot = r.rec[Math.floor(t / M.DT + 1e-6)], cut = LINES.map(function (l, k) { var f = r.fault[l.name]; if (!f) return 0; fix[k] = f.fix; return f.hit <= t && t < f.fix ? (f.wait > t ? 2 : 1) : 0; });
        return {
          cut: cut, fix: fix, crews: crews, closed: LINES.map(function (l, k) { return !l.tie && !cut[k]; }),
          info: function (b) { var z = slot && slot.of && slot.of[b], e = z && slot.z.filter(function (x) { return x[0] === z; })[0]; return e ? { on: e[1] > 0, got: e[1], load: z.load } : { on: true, got: 0, load: 0 }; }
        };
      },
      vehicles: fleet,
      click: function (l, ask) {
        if (l.tie) return false; if (ask) return api.tau <= 24 && !strikes.some(function (s) { return s.at <= api.tau && s.lines.indexOf(l.name) >= 0; });
        hitNow([l.name]); return true;
      },
      note: function (t) {
        var n = phase(t), r = RUN[method], s = strikes[n], open = down(r, t).length, all = Object.keys(r.fault), done = all.filter(function (k) { return r.fault[k].fix <= t; }).length, m = s.lines.length, mv = r.moved[n] || 0;
        if (n && t - s.at < 2.4 && r.fault[s.lines[0]].wait <= s.at) return ['New damage on ' + m + (m === 1 ? ' line' : ' lines') + '. Whoever is on a trip or a repair completes it. Everything after that is planned again' + (mv ? ', and ' + mv + (mv === 1 ? ' repair moves' : ' repairs move') + ' to another crew.' : '.'), '新增 ' + m + ' 处故障。正在途中或抢修中的队伍先完成当前任务，之后的安排全部重新规划' + (mv ? '，' + mv + ' 处改派给其他队伍。' : '。')];
        if (n && t - s.at < 2.4) return ['New damage on ' + m + (m === 1 ? ' line. It has' : ' lines. They have') + ' to wait until the job before is done.', '新增 ' + m + ' 处故障，要等上一次抢修结束才开始处理。'];
        if (!open) return t >= r.back ? ['All lines are repaired, and every crew and truck is back at its depot.', '全部线路修复，抢修队和车辆都已回到基地。'] : ['All lines are repaired and all load is served. Crews and trucks drive home.', '全部线路修复，负荷全部供电，抢修队和车辆正在返回基地。'];
        var w = all.filter(function (k) { var f = r.fault[k]; return f.hit <= t && f.wait > t; }).length;
        return [(n === 0 && t < 2 ? 'Crews and trucks leave their depots. ' : '') + done + ' repaired, ' + open + ' open' + (w ? ', ' + w + ' of them waiting for the job before to end.' : '.'), (n === 0 && t < 2 ? '抢修队和移动电源从基地出发。' : '') + '已修复 ' + done + ' 处，剩余 ' + open + ' 处' + (w ? '，其中 ' + w + ' 处在等上一次抢修结束。' : '。')];
      },
      timeline: function (p, tau) {
        var c = p.c, zh = isZh(), top = 44, bot = 134, mx = 10, pc = function (r, j) { return r.rec[j] ? r.rec[j].out / M.TOTAL * 100 : 0; }; ['roll', 'sep'].forEach(function (k) { RUN[k].rec.forEach(function (s, j) { mx = Math.max(mx, pc(RUN[k], j)); }); }); mx = Math.ceil(mx / 20) * 20;
        var y = function (v) { return bot - v / mx * (bot - top); };
        if (!p.small) p.text(zh ? '未供负荷占比' : 'Load not served', 0, top + 5);
        [0, mx / 2, mx].forEach(function (v) { c.strokeStyle = 'rgba(236,230,216,.14)'; c.lineWidth = 1; c.beginPath(); c.moveTo(p.l, y(v)); c.lineTo(p.w - p.r, y(v)); c.stroke(); p.text(v + (p.small ? '' : ' %'), p.l - 8, y(v) + 4, null, 'right', 11); });
        (method === 'roll' ? ['sep', 'roll'] : ['roll', 'sep']).forEach(function (k) {
          var sel = k === method, col = k === 'roll' ? '240,205,134' : '176,190,214', r = RUN[k]; c.lineJoin = 'round'; c.beginPath(); for (var j = 0; j < cfg.T / M.DT; j++) { c.lineTo(p.x(j * M.DT), y(pc(r, j))); c.lineTo(p.x((j + 1) * M.DT), y(pc(r, j))); }
          c.strokeStyle = 'rgba(' + col + ',' + (sel ? 1 : 0.65) + ')'; c.lineWidth = sel ? 3 : 1.8; if (!sel) c.setLineDash([5, 4]); c.stroke(); c.setLineDash([]);
          if (sel) { c.lineTo(p.x(cfg.T), y(0)); c.lineTo(p.x(0), y(0)); c.fillStyle = 'rgba(' + col + ',.13)'; c.fill(); }
          c.strokeStyle = 'rgba(' + col + ',1)'; c.lineWidth = 3; c.beginPath(); c.moveTo(p.x(r.end), bot + 3); c.lineTo(p.x(r.end), bot + 15); c.stroke();
        });
        strikes.forEach(function (s) { var x = p.x(s.at), o = s.at ? 0 : 8; c.strokeStyle = rgba(RED, 0.8); c.lineWidth = 1.4; c.setLineDash([3, 4]); c.beginPath(); c.moveTo(x, 40); c.lineTo(x, p.h - 26); c.stroke(); c.setLineDash([]); c.fillStyle = rgba(RED, 1); c.beginPath(); c.arc(x + o, 31, 8, 0, 7); c.fill(); icon(c, 'bolt', x + o, 31, 11, INK); });
        var sum = function (k) { var r = RUN[k]; return (k === 'roll' ? (zh ? '滚动重规划：' : 'Rolling: ') : zh ? '分次处理：' : 'Separate: ') + clock(r.end) + (zh ? ' 修完，缺供 ' : p.small ? ', ' : ' last repair, ') + r.lost.toFixed(2) + ' MWh' + (zh || p.small ? '' : ' not served'); };
        p.text(sum('roll'), p.w - p.r, 11, '#F0CD86', 'right'); p.text(sum('sep'), p.w - p.r, 27, 'rgba(186,200,222,1)', 'right');
        fleet(tau).forEach(function (v, k) { p.row(156 + k * p.rh, v, v.kind === 'crew' ? (zh ? '抢修队 ' : 'Repair crew ') + (k + 1) : v.kind === 'gen' ? (zh ? '移动发电车' : 'Mobile generator') : zh ? '移动储能车' : 'Mobile storage'); });
      }
    };
    var api = window.vizRoll = player(F2, cfg);
    function past(t) { return [].concat.apply([], strikes.filter(function (s) { return s.at < t; }).map(function (s) { return s.lines; })); }
    function hitNow(names) {
      var t = Math.max(0.25, Math.round(api.tau * 4) / 4), used = past(t); names = names.filter(function (n) { return used.indexOf(n) < 0; }); if (!names.length || t > 24) return;
      strikes = strikes.filter(function (s) { return s.at < t; }); strikes.push({ at: t, lines: names }); compute(); names.forEach(api.strike); api.note(); api.set(t); api.relayout(); api.play(true);
    }
    act(F2, 'hit', function () {
      if (api.tau >= cfg.T || api.tau > 24) api.set(3); var used = past(api.tau), ok = M.REAL.map(function (l) { return l.name; }).filter(function (n) { return used.indexOf(n) < 0 && n !== '1-2'; }), pick = [];
      while (pick.length < 3 && ok.length) pick.push(ok.splice(Math.random() * ok.length | 0, 1)[0]); hitNow(pick);
    });
    act(F2, 'reset', function () { start(); compute(); api.note(); api.set(0); api.relayout(); api.play(true); });
    group(F2, 'plan', function (m) { method = m; api.note(); if (api.tau >= cfg.T) api.set(Math.max(0, strikes[strikes.length - 1].at - 1)); api.play(true); });
    group(F2, 'crews', function (m) { crews = +m; compute(); api.note(); api.set(api.tau); api.relayout(); api.play(true); });
    window.vizRun = function (n, st) { if (n) { crews = n; if (st) strikes = st; compute(); } return { run: RUN, T: cfg.T, strikes: strikes }; };
  })();
})();
