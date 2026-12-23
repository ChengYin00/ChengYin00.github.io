/* © 2026 Cheng Yin. All rights reserved.
   Two interactive figures under the journal papers, on the IEEE 33-node network.
   1) IEEE Trans. Smart Grid 15(6), 2024. "Case study" replays Case 1: switch states and zones
      from Fig. 14, crews and trucks from Figs. 10 to 12, sources from Tables II and III, load
      shedding measured on Figs. 7 and 8. "Try it" shows the zoning rule itself.
   2) Sustain. Energy Grids Netw. 39, 2024. A simplified live model of rolling recovery: standard
      33-bus loads, sources of Table II, no power flow. Not the MILP of the paper. */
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
  var DEPOT = { crew: [0, -1.35], gen: [13.6, -1.9], bat: [16, -1.9] };
  var DOCK = { 14: { gen: [12.1, 0.78], bat: [14.1, 0.78] }, 30: { gen: [8.6, -1.72], bat: [10.5, -1.72] }, 19: { gen: [-0.4, 1.35], bat: [-0.4, 0.75] }, 25: { gen: [5.6, -1.9], bat: [5.6, -1.45] } };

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
    var tau = 0, playing = false, visible = false, started = false, looping = false, last = 0, awake = 0, hover = 0, over = -1, bolts = [], noteKey = '', t = 0, lab = '', dirty = true;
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
        z.main = has(1); z.live = z.main || cfg.sources.some(has) || (st.fed || []).some(has);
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
    function home(v) { var p = pt(DEPOT[v.kind]), k = +v.tag - 1; return v.kind === 'crew' ? [p[0] + (tall ? 30 : 38) * big + (k % 2) * 34 * big, p[1] - 8 + (k >> 1) * 34 * big] : p; }
    function spot(v, s) {
      if (s.bus) return pt(DOCK[s.bus][v.kind]);
      if (!s.line) return home(v);
      var n = ln[ID[s.line]], p = mid(s.line), flat = Math.abs(n.pts[1][0] - n.pts[0][0]) > Math.abs(n.pts[1][1] - n.pts[0][1]);
      return flat ? [p[0], p[1] - 34 * big - 4] : [p[0] + (tall ? -36 : 36 * big), p[1]];
    }
    /* Where a vehicle is at time tau. A stop may carry d, the time of departure towards it,
       and h, when that trip starts at the depot. */
    function place(v) {
      var p = home(v), t0 = 0, away = false, s, P;
      function back(u, until) { var E = home(v), a = arc(u, E), f = clamp((tau - until) / 1.6, 0, 1); f = f * f * (3 - 2 * f); return a.d < 4 ? { p: E } : { p: on(a, f), go: f < 1, left: E[0] < u[0] }; }
      for (var j = 0; j < v.stops.length; j++) {
        s = v.stops[j]; P = spot(v, s);
        if (tau < s.a) {
          var dep = s.d === undefined ? t0 : s.d, r;
          if (tau < dep) { r = s.h && away ? back(p, t0) : { p: p }; r.next = j; return r; }
          if (s.h) p = home(v);
          var f = clamp((tau - dep) / (s.a - dep || 1), 0, 1), z = f * f * (3 - 2 * f), a = arc(p, P);
          if (a.d < 4) { if (!s.bus) return { p: p, next: j }; var o = Math.sin(f * Math.PI) * 40; return { p: tall ? [p[0] - o, p[1]] : [p[0], p[1] + (p[1] > H / 2 ? o : -o)], next: j, go: true, left: f > 0.5 }; }
          return { p: on(a, z), next: j, go: true, left: P[0] < p[0], path: a, s: z };
        }
        if (tau <= s.b) return { p: P, next: j, at: s, work: s.line ? (tau - s.a) / (s.b - s.a) : 0 };
        p = P; t0 = s.b; away = !!(s.line || s.bus);
      }
      r = back(p, t0); r.next = v.stops.length; return r;
    }

    function drawMap(k, flow) {
      var st = cfg.state(tau), x, y, p, b, m, move = 0;
      topology(st);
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
        var n = pt(XY[r.at.bus]), v = r.p, col = r.v.col, side = tall || Math.abs(n[1] - v[1]) < 30, tx = v[0] + (side ? (n[0] > v[0] ? 20 : -20) * big : 0), ty = v[1] + (side ? 0 : (n[1] < v[1] ? -14 : 14) * big);
        var cb = { A: [tx, ty], B: n, M: side ? [(tx + n[0]) / 2, v[1]] : [tx, (ty + n[1]) / 2] };
        [[8, 0.22], [3, 1]].forEach(function (w) { g.strokeStyle = rgba(col, w[1]); g.lineWidth = w[0]; g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo(cb.M[0], cb.M[1], n[0], n[1]); g.stroke(); });
        g.fillStyle = '#FFFAEA'; for (var i = 0; i < 3; i++) { var u = on(cb, (i / 3 + t * 0.012) % 1); g.beginPath(); g.arc(u[0], u[1], 2.1, 0, 7); g.fill(); }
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
      if (vs.length) { hut(DEPOT.crew, isZh() ? '抢修基地' : 'Crew depot'); hut([14.8, -1.9], isZh() ? '移动电源车库' : 'Truck depot'); }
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
      var w = 42 * big, x = r.p[0], y = r.p[1]; g.globalAlpha = r.at || r.go ? 1 : 0.6;
      g.fillStyle = 'rgba(13,30,37,.88)'; g.beginPath(); g.rect(x - w / 2 - 3, y - w / 3 - 2, w + 6, w * 0.7 + 3); g.fill();
      icon(g, r.v.kind === 'gen' ? 'truckgen' : 'truckbat', x, y, w, rgba(r.v.col, 1), r.go && r.left); g.globalAlpha = 1;
      if (r.at) { var above = !tall && r.at.bus === 30; g.fillStyle = rgba(r.v.col, 1); g.font = '600 ' + fs + 'px ' + SANS; g.fillText(r.at.kw + ' kW', x, y + (above ? -w * 0.36 - 6 : w * 0.36 + 13)); }
    }
    function hut(u, name) {
      var p = pt(u), s = tall ? 15 : 21; g.strokeStyle = 'rgba(206,218,219,.6)'; g.lineWidth = 1.6; g.beginPath();
      g.moveTo(p[0] - s, p[1] - s * 0.35); g.lineTo(p[0], p[1] - s * 1.1); g.lineTo(p[0] + s, p[1] - s * 0.35); g.moveTo(p[0] - s * 0.75, p[1] - s * 0.45); g.lineTo(p[0] - s * 0.75, p[1] + s * 0.75); g.lineTo(p[0] + s * 0.75, p[1] + s * 0.75); g.lineTo(p[0] + s * 0.75, p[1] - s * 0.45); g.stroke();
      g.fillStyle = 'rgba(206,218,219,.85)'; g.font = '500 ' + fs + 'px ' + SANS; g.fillText(name, clamp(p[0], 36, W - 40), p[1] + s * 0.75 + 15);
    }
    function route(r, max) {
      var v = r.v, p = r.p;
      v.stops.slice(r.next + (r.at ? 1 : 0)).slice(0, max).forEach(function (s, j) {
        if (!s.line && !s.bus) { p = home(v); return; } var P = s.line ? mid(s.line) : spot(v, s), a = arc(p, P); p = P; if (a.d < 30) return;
        g.strokeStyle = g.fillStyle = rgba(v.col, max === 1 ? 0.75 : j ? 0.3 : 0.95); g.lineWidth = j ? 1.5 : 2.6; g.setLineDash([7, 6]); g.lineDashOffset = -t * 0.4; g.beginPath();
        var s0 = Math.min(0.4, 17 * big / a.d), s1 = 1 - Math.min(0.4, 21 * big / a.d); for (var k = 0; k <= 20; k++) { var u = on(a, s0 + (s1 - s0) * k / 20); g.lineTo(u[0], u[1]); } g.stroke(); g.setLineDash([]);
        var e = on(a, s1), b = on(a, s1 - 0.03), an = Math.atan2(e[1] - b[1], e[0] - b[0]); g.beginPath(); [0, 2.5, -2.5].forEach(function (o) { g.lineTo(e[0] + Math.cos(an + o) * 7, e[1] + Math.sin(an + o) * 7); }); g.fill();
      });
    }
    function tip(b, st) {
      var z = zones[bus[b].zone], p = pt(XY[b]), zh = isZh(), who = z.list.filter(function (k) { return k > 1 && cfg.der[k]; });
      var s = [(z.main ? (zh ? '主网' : 'Main grid') : !z.live ? (zh ? '停电' : 'No supply') : zh ? '微电网' : 'Microgrid') + (zh ? '：节点 ' : ': buses ') + ranges(z.list)];
      if (st.pick && st.pick.indexOf(b) >= 0) s.push(st.forced.indexOf(b) >= 0 ? (zh ? '孤岛中唯一的根，必须自立' : 'Has to lead: the island has no other root') : st.roots.indexOf(b) >= 0 ? (zh ? '点击：并入相邻分区' : 'Click: join a neighbour') : zh ? '点击：自立一区' : 'Click: lead a zone of its own');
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
        v.stops.forEach(function (s) {
          if (!s.line && !s.bus) return; var a = pen.x(s.a), w = pen.x(s.b) - a; c.fillStyle = rgba(v.col, tau >= s.a ? 1 : 0.45); c.fillRect(a, y, w - 1.5, h);
          var zh = isZh(), n = s.line ? [(zh ? '线路 ' : 'line ') + s.line.replace('-', '–'), s.line.replace('-', '–')] : [(zh ? '节点 ' : 'bus ') + s.bus + (zh ? '，' : ', ') + s.kw + ' kW', (zh ? '节点 ' : 'bus ') + s.bus, String(s.bus)];
          c.font = '600 ' + (pen.small ? 10 : 11.5) + 'px ' + SANS; for (var k = 0; k < n.length; k++) if (c.measureText(n[k]).width < w - 5) { c.textAlign = 'center'; c.fillStyle = INK; c.fillText(n[k], a + w / 2, y + h / 2 + 4); break; }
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
      ['26–27 merge back into the main grid. Line 9–10 is repaired.', '26–27 重新并入主网，线路 9–10 修复。'],
      ['The remaining microgrid grows and takes over 33, 18 and 17.', '余下的微电网向外扩展，接管节点 33、18、17。'],
      ['It hands those buses back to the main grid.', '它又把这些节点交还主网。'],
      ['And takes them over once more, as load and sources shift.', '随着负荷与电源变化，再次接管这些节点。'],
      ['It splits in two: 23–25 stand alone, 28–33 merge with 10–18. The last two lines are repaired.', '它一分为二：23–25 独立，28–33 与 10–18 融合。最后两条线路修复。'],
      ['One grid again, and all load is served.', '恢复为一张完整的网，全部负荷恢复供电。']
    ];
    var G = function (b, a, kw) { return { bus: b, a: a, b: a + 1, kw: kw }; };
    var V = [
      { kind: 'crew', tag: '1', col: CREAM, stops: [{ line: '9-10', a: 2.7, b: 4.7 }, { line: '27-28', a: 6.5, b: 8.5 }] },
      { kind: 'crew', tag: '2', col: PINK, stops: [{ line: '2-19', a: 1.65, b: 2.7 }, { line: '3-23', a: 5.4, b: 8.4 }] },
      { kind: 'gen', col: GOLD, stops: [G(14, 2, 500), G(14, 4, 500), G(14, 6, 500), G(14, 8, 500)] },
      { kind: 'bat', col: BLUE, stops: [G(14, 3, 300), G(14, 5, 300), G(30, 8, 300)] }
    ];
    var step = function (t) { return Math.min(9, t | 0); };

    /* "Try it": every source that leads becomes the root of one radial zone. Zones grow bus by
       bus from their roots over the healthy lines. An island without a root promotes a source. */
    var PICK = [10, 20, 24, 26, 29, 3], lead = [20, 29], broken = {}, free = null, mode = 'paper';
    function grow() {
      var own = {}, closed = LINES.map(function () { return false; }), roots = [1].concat(lead), adj = {}, dark = 0;
      LINES.forEach(function (l, k) { if (broken[l.name]) return; (adj[l.a] = adj[l.a] || []).push([l.b, k]); (adj[l.b] = adj[l.b] || []).push([l.a, k]); });
      function spread(qs) { while (qs.length) { var b = qs.shift(); (adj[b] || []).forEach(function (e) { if (own[e[0]]) return; own[e[0]] = own[b]; closed[e[1]] = true; qs.push(e[0]); }); } }
      roots.forEach(function (r) { own[r] = r; }); spread(roots.slice());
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
        return ['<b>' + z + (z === 1 ? ' zone' : ' zones') + '.</b> ' + (n - z) + ' closed lines = ' + n + ' supplied buses − ' + z + ', so every zone is a tree without loops.' + (f.length ? ' Bus ' + f.join(' and ') + ' has to lead: its island has no other root.' : '') + (d ? ' ' + d + (d === 1 ? ' bus has' : ' buses have') + ' no source left.' : ''),
          '<b>' + z + ' 个分区。</b>闭合线路 ' + (n - z) + ' 条 = 有电节点 ' + n + ' − ' + z + '，因此每个分区都是无环的树。' + (f.length ? '节点 ' + f.join('、') + ' 必须自立：所在孤岛没有其他根节点。' : '') + (d ? '另有 ' + d + ' 个节点已无电源可用。' : ''), 1];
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

  /* ---------- Paper 2: rolling recovery, solved live ---------- */
  var F2 = document.getElementById('viz-roll');
  if (F2) (function () {
    var KW = [0, 0, 100, 90, 120, 60, 60, 200, 200, 60, 60, 45, 60, 60, 120, 60, 60, 60, 90, 90, 90, 90, 90, 90, 420, 420, 60, 60, 60, 120, 200, 150, 210, 60];
    /* Bus, kW, and what drives it: 0 steady, 1 sun, 2 wind */
    var CAP = [[10, 300, 0], [14, 300, 0], [24, 200, 0], [29, 400, 0], [20, 300, 1], [26, 200, 1], [23, 200, 2], [20, 300, 0], [23, 200, 0], [26, 100, 0]];
    var DER = { 10: ['gen'], 14: ['gen'], 24: ['gen'], 29: ['gen'], 20: ['sun', 'bat'], 26: ['sun', 'bat'], 23: ['wind', 'bat'] };
    var sun = function (t) { return Math.max(0, Math.cos((t + 4) / 20 * 1.35)); }, wind = function (t) { return 0.6 + 0.3 * Math.sin(t * 0.5 + 1); }, want = function (t) { return 0.86 + 0.24 * Math.sin(Math.min(1.57, t * 0.09)); };
    var REAL = LINES.filter(function (l) { return !l.tie; }), TOTAL = KW.reduce(function (a, b) { return a + b; }), MID = {}, DUR = {};
    REAL.forEach(function (l, k) { MID[l.name] = [(XY[l.a][0] + XY[l.b][0]) / 2, (XY[l.a][1] + XY[l.b][1]) / 2]; DUR[l.name] = 1 + (k * 7 % 5) * 0.5; });
    var trip = function (a, b) { return 0.7 + Math.hypot(a[0] - b[0], (a[1] - b[1]) * 1.4) / 7; }, HOME = DEPOT.crew, COL = [PINK, GREEN, LILAC, CREAM], STOPS = [14, 19, 30, 25], NS = STOPS.length;

    /* Islands for a set of broken lines (cached), then the load they cannot serve at time t. */
    var cache = {};
    function islands(names) {
      var key = names.slice().sort().join(); if (cache[key]) return cache[key];
      var p = KW.map(function (_, k) { return k; }), f = function (k) { while (p[k] !== k) k = p[k] = p[p[k]]; return k; };
      REAL.forEach(function (l) { if (names.indexOf(l.name) < 0) p[f(l.a)] = f(l.b); });
      var m = {}, list = [], find = {}; for (var b = 1; b <= 33; b++) { var r = f(b); (m[r] = m[r] || { load: 0, src: [0, 0, 0], id: r }).load += KW[b]; }
      CAP.forEach(function (c) { m[f(c[0])].src[c[2]] += c[1]; }); Object.keys(m).forEach(function (k) { if (+k !== f(1)) list.push(m[k]); });
      STOPS.forEach(function (s) { find[s] = f(s); }); return cache[key] = { list: list, find: find };
    }
    function unserved(names, t, extra) {
      var is = islands(names), s = 0, w = want(t);
      is.list.forEach(function (z) { var c = z.src[0] + z.src[1] * sun(t) + z.src[2] * wind(t); if (extra) extra.forEach(function (e) { if (is.find[e[0]] === z.id) c += e[1]; }); s += Math.max(0, z.load * w - c); });
      return s;
    }

    /* Assign and order repairs so that as little load as possible goes unserved. Local search:
       move one repair to another place in any crew's list as long as that helps. */
    function plan(starts, jobs) {
      function times(seq) { return seq.map(function (s, k) { var p = starts[k].p, t = starts[k].t; return s.map(function (n) { var a = t + trip(p, MID[n]), x = { line: n, d: t, h: p === HOME, a: a, b: a + DUR[n] }; p = MID[n]; t = x.b; return x; }); }); }
      function cost(seq) {
        var all = [].concat.apply([], times(seq)), t0 = 1e9, end = 0; starts.forEach(function (s) { t0 = Math.min(t0, s.t); }); all.forEach(function (s) { end = Math.max(end, s.b); });
        var c = end * 40; for (var t = t0; t < end; t += 0.5) c += unserved(all.filter(function (s) { return s.b > t; }).map(function (s) { return s.line; }), t);
        return c;
      }
      var seq = starts.map(function () { return []; }), best = 1e18;
      function insert(n, limit) {
        var hit = null; seq.forEach(function (s, k) { for (var i = 0; i <= s.length; i++) { s.splice(i, 0, n); var c = cost(seq); s.splice(i, 1); if (c < limit - 1) { limit = c; hit = [k, i]; } } });
        if (hit) { best = limit; seq[hit[0]].splice(hit[1], 0, n); } return hit;
      }
      jobs.forEach(function (n) { insert(n, 1e18); });
      for (var round = 0, better = jobs.length > 0; better && round < 12; round++) {
        better = false;
        jobs.forEach(function (n) { var k0 = 0, i0 = 0; seq.forEach(function (s, k) { var i = s.indexOf(n); if (i >= 0) { k0 = k; i0 = i; } }); seq[k0].splice(i0, 1); if (insert(n, best)) better = true; else seq[k0].splice(i0, 0, n); });
      }
      return times(seq);
    }
    /* Truck: best sequence of stations by dynamic programming. A move takes two steps. */
    function drive(gain, from, loc, T) {
      var F = [], go = [], k, s, n; F[T] = STOPS.map(function () { return 0; }).concat(0);
      for (k = T - 1; k >= from; k--) {
        F[k] = []; go[k] = []; var here = STOPS.map(function (b) { return gain(k, b); }).concat(0);
        for (s = 0; s <= NS; s++) { var v = here[s] + F[k + 1][s], to = s; for (n = 0; n < NS; n++) if (n !== s && k + 2 <= T && F[k + 2][n] - 60 > v + 1) { v = F[k + 2][n] - 60; to = n; } F[k][s] = v; go[k][s] = to; }
      }
      var out = [], cur = loc; k = from; while (k < T) { var d = go[k][cur]; if (d === cur) out[k++] = cur; else { out[k] = out[k + 1] = -1; cur = d; k += 2; } }
      return out;
    }

    var strikes, crews = 3, method = 'roll', RUN = {}, cfg;
    function start() { strikes = [{ at: 0, lines: ['30-31', '19-20', '14-15', '31-32', '6-26', '15-16'] }, { at: 4, lines: ['11-12', '24-25', '9-10', '3-23'] }]; }
    function solve(kind) {
      var fault = {}, F = [], moved = [], log = [], done = [], end = 0;
      for (var k = 0; k < crews; k++) F.push([]);
      strikes.forEach(function (st, no) {
        var T0 = st.at, jobs = st.lines.slice(), before = {}, starts; st.lines.forEach(function (n) { fault[n] = { hit: T0, no: no }; });
        if (kind === 'roll') {
          /* Each crew finishes the fault it is at or heading for. Everything after that is open again. */
          starts = F.map(function (s, k) {
            var keep = s.filter(function (x) { return x.b <= T0 || x.d <= T0; }); s.slice(keep.length).forEach(function (x) { before[x.line] = k; jobs.push(x.line); }); F[k] = keep;
            var l = keep[keep.length - 1]; return !l || T0 - l.b > 1.6 ? { p: HOME, t: T0 } : { p: MID[l.line], t: Math.max(T0, l.b) };
          });
        } else {
          var S = Math.max(T0, end); starts = F.map(function (s) { var l = s[s.length - 1]; if (l && l.line) s.push({ d: l.b, a: Math.min(S, l.b + trip(MID[l.line], HOME)), b: S }); else if (l) l.b = S; return { p: HOME, t: S }; });
          st.lines.forEach(function (n) { fault[n].wait = S; });
        }
        plan(starts, jobs).forEach(function (s, k) { s.forEach(function (x) { F[k].push(x); fault[x.line].fix = x.b; if (before[x.line] !== undefined && before[x.line] !== k) moved[no] = (moved[no] || 0) + 1; }); });
        end = 0; Object.keys(fault).forEach(function (n) { end = Math.max(end, fault[n].fix); }); done.push(end); log.push(JSON.parse(JSON.stringify(F)));
      });
      return { log: log, fault: fault, end: end, moved: moved, done: done };
    }
    function down(run, t, known) { return Object.keys(run.fault).filter(function (n) { var f = run.fault[n]; return f.hit <= t && t < f.fix && (known === undefined || f.no <= known); }); }
    function trucks(run, kind, T) {
      var plan = [[], []], KWS = [500, 300];
      strikes.forEach(function (st, no) {
        var from = Math.ceil(kind === 'roll' || !no ? st.at : Math.max(st.at, run.done[no - 1])); if (from >= T) return;
        KWS.forEach(function (kw, j) {
          var s = plan[j], k = from, o = plan[1 - j]; while (k < T && s[k] === -1) k++;
          var loc = s[k] >= 0 ? s[k] : NS, next = drive(function (k, b) { var d = down(run, k + 0.5, no), e = j && o[k] >= 0 && o[k] < NS ? [[STOPS[o[k]], KWS[0]]] : []; return unserved(d, k + 0.5, e) - unserved(d, k + 0.5, e.concat([[b, kw]])); }, k, loc, T);
          plan[j] = s.slice(0, k); for (var m = k; m < T; m++) plan[j][m] = next[m];
        });
      });
      run.trucks = plan.map(function (s, j) {
        var out = [], cur = null; s.forEach(function (v, k) { if (!(v >= 0 && v < NS)) { cur = null; return; } if (cur) cur.b = k + 1; else out.push(cur = { bus: STOPS[v], d: Math.max(0, k - 2), a: k, b: k + 1, kw: KWS[j] }); if (unserved(down(run, k + 0.02), k) > 1 || unserved(down(run, k + 0.5), k + 0.5) > 1) cur.used = k + 1; });
        return out.filter(function (x) { return x.used; }).map(function (x) { x.b = x.used; return x; });
      });
      run.curve = []; run.lost = 0;
      for (var t = 0; t < T; t += 0.25) { var ex = []; run.trucks.forEach(function (s) { s.forEach(function (x) { if (x.a <= t && t < x.b) ex.push([x.bus, x.kw]); }); }); var u = unserved(down(run, t), t, ex); run.curve.push(u / (TOTAL * want(t)) * 100); run.lost += u * 0.0625 / 1000; }
    }
    function compute() {
      cache = {}; RUN = { roll: solve('roll'), sep: solve('sep') }; var T = Math.max(16, Math.ceil(Math.max(RUN.roll.end, RUN.sep.end)) + 1);
      trucks(RUN.roll, 'roll', T); trucks(RUN.sep, 'sep', T); if (cfg) cfg.T = T; return T;
    }
    start();
    function phase(t) { var n = 0; strikes.forEach(function (s, k) { if (s.at <= t) n = k; }); return n; }
    function fleet(t) {
      var r = RUN[method];
      return r.log[phase(t)].map(function (s, k) { return { kind: 'crew', tag: String(k + 1), col: COL[k], stops: s }; }).concat([{ kind: 'gen', col: GOLD, stops: r.trucks[0] }, { kind: 'bat', col: BLUE, stops: r.trucks[1] }]);
    }
    cfg = {
      T: compute(), tick: 4, pace: 1150, head: 38, noTies: true, plain: true, routes: true, sources: [10, 14, 20, 23, 24, 26, 29], der: DER,
      height: function (p) { return 156 + (crews + 2) * p.rh + 30; }, strikes: function () { return strikes; },
      state: function (t) {
        var r = RUN[method], fix = {}, fed = [], cut = LINES.map(function (l, k) { var f = r.fault[l.name]; if (!f) return 0; fix[k] = f.fix; return f.hit <= t && t < f.fix ? (f.wait > t ? 2 : 1) : 0; });
        r.trucks.forEach(function (s) { s.forEach(function (x) { if (x.a <= t && t < x.b) fed.push(x.bus); }); });
        return { cut: cut, fix: fix, fed: fed, closed: LINES.map(function (l, k) { return !l.tie && !cut[k]; }) };
      },
      vehicles: fleet,
      click: function (l, ask) {
        if (l.tie) return false; if (ask) return !strikes.some(function (s) { return s.at <= api.tau && s.lines.indexOf(l.name) >= 0; });
        hitNow([l.name]); return true;
      },
      note: function (t) {
        var n = phase(t), r = RUN[method], s = strikes[n], open = down(r, t).length, all = Object.keys(r.fault), done = all.filter(function (k) { return r.fault[k].fix <= t; }).length;
        if (n && t - s.at < 2.4) {
          var m = s.lines.length, mv = r.moved[n] || 0;
          return method === 'roll' ? [m + (m === 1 ? ' new fault' : ' new faults') + '. Each crew finishes the fault it is on, and everything after that is planned again from there' + (mv ? ': ' + mv + (mv === 1 ? ' repair moves' : ' repairs move') + ' to another crew.' : '.'), '新增 ' + m + ' 处故障。每支队伍先完成手头的故障，之后的任务从当前位置重新规划' + (mv ? '，' + mv + ' 处改派给其他队伍。' : '。')]
            : [m + (m === 1 ? ' new fault has' : ' new faults have') + ' to wait. The crews carry on with the old plan.', '新增 ' + m + ' 处故障只能等待，队伍继续执行旧方案。'];
        }
        if (!open) return ['All lines are up and all load is served.', '全部线路完好，负荷全部供电。'];
        var w = all.filter(function (k) { var f = r.fault[k]; return f.hit <= t && f.wait > t; }).length;
        return [(n === 0 && t < 2 ? 'Crews and trucks leave their depots. ' : '') + done + ' repaired, ' + open + ' open' + (w ? ', ' + w + ' of them waiting for the first job to end.' : '.'), (n === 0 && t < 2 ? '抢修队和移动电源从基地出发。' : '') + '已修复 ' + done + ' 处，剩余 ' + open + ' 处' + (w ? '，其中 ' + w + ' 处在等上一次抢修结束。' : '。')];
      },
      timeline: function (p, tau) {
        var c = p.c, zh = isZh(), top = 44, bot = 134, mx = 10; ['roll', 'sep'].forEach(function (k) { mx = Math.max(mx, Math.max.apply(null, RUN[k].curve)); }); mx = Math.ceil(mx / 20) * 20;
        var y = function (v) { return bot - v / mx * (bot - top); };
        if (!p.small) p.text(zh ? '未供负荷占比' : 'Load not served', 0, top + 5);
        [0, mx / 2, mx].forEach(function (v) { c.strokeStyle = 'rgba(236,230,216,.14)'; c.lineWidth = 1; c.beginPath(); c.moveTo(p.l, y(v)); c.lineTo(p.w - p.r, y(v)); c.stroke(); p.text(v + (p.small ? '' : ' %'), p.l - 8, y(v) + 4, null, 'right', 11); });
        (method === 'roll' ? ['sep', 'roll'] : ['roll', 'sep']).forEach(function (k) {
          var sel = k === method, col = k === 'roll' ? '240,205,134' : '176,190,214', r = RUN[k]; c.lineJoin = 'round'; c.beginPath(); r.curve.forEach(function (v, j) { c.lineTo(p.x(j / 4), y(v)); c.lineTo(p.x((j + 1) / 4), y(v)); });
          c.strokeStyle = 'rgba(' + col + ',' + (sel ? 1 : 0.65) + ')'; c.lineWidth = sel ? 3 : 1.8; if (!sel) c.setLineDash([5, 4]); c.stroke(); c.setLineDash([]);
          if (sel) { c.lineTo(p.x(cfg.T), y(0)); c.lineTo(p.x(0), y(0)); c.fillStyle = 'rgba(' + col + ',.13)'; c.fill(); }
          c.strokeStyle = 'rgba(' + col + ',1)'; c.lineWidth = 3; c.beginPath(); c.moveTo(p.x(r.end), bot + 3); c.lineTo(p.x(r.end), bot + 15); c.stroke();
        });
        strikes.forEach(function (s) { var x = p.x(s.at), o = s.at ? 0 : 8; c.strokeStyle = rgba(RED, 0.8); c.lineWidth = 1.4; c.setLineDash([3, 4]); c.beginPath(); c.moveTo(x, 40); c.lineTo(x, p.h - 26); c.stroke(); c.setLineDash([]); c.fillStyle = rgba(RED, 1); c.beginPath(); c.arc(x + o, 31, 8, 0, 7); c.fill(); icon(c, 'bolt', x + o, 31, 11, INK); });
        var sum = function (k) { var r = RUN[k]; return (k === 'roll' ? (zh ? '滚动重规划：' : 'Rolling: ') : zh ? '分次处理：' : 'Separate: ') + clock(r.end) + (zh ? ' 修完，缺供 ' : p.small ? ', ' : ' last repair, ') + r.lost.toFixed(1) + ' MWh' + (zh || p.small ? '' : ' not served'); };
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
      if (api.tau >= cfg.T) api.set(3); var used = past(api.tau), ok = REAL.map(function (l) { return l.name; }).filter(function (n) { return used.indexOf(n) < 0 && n !== '1-2'; }), pick = [];
      while (pick.length < 3 && ok.length) pick.push(ok.splice(Math.random() * ok.length | 0, 1)[0]); hitNow(pick);
    });
    act(F2, 'reset', function () { start(); compute(); api.note(); api.set(0); api.relayout(); api.play(true); });
    group(F2, 'plan', function (m) { method = m; api.note(); if (api.tau >= cfg.T) api.set(Math.max(0, strikes[strikes.length - 1].at - 1)); api.play(true); });
    group(F2, 'crews', function (m) { crews = +m; compute(); api.note(); api.set(api.tau); api.relayout(); api.play(true); });
    window.vizRun = function (n, st) { if (n) { crews = n; if (st) strikes = st; compute(); } return { run: RUN, T: cfg.T }; };
  })();
})();
