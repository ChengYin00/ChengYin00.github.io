/* © 2026 Cheng Yin. All rights reserved.
   Two interactive figures under the journal papers. Both replay published results of the
   IEEE 33-node cases:
   1) IEEE Trans. Smart Grid 15(6), 2024, Case 1: switch states and zones from Fig. 14,
      crews and mobile sources from Fig. 10, load shedding read off Figs. 7 and 8.
   2) Sustain. Energy Grids Netw. 39, 2024, Cases 1 and 2: repair order, repair times and
      finishing steps from Section 5, load shedding read off Fig. 5. Travel times are not
      published, so they are drawn schematically (each within the 60 minutes of the paper). */
(function () {
  'use strict';
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  function both(en, zh) { return '<span class="en">' + en + '</span><span class="zh" lang="zh-CN">' + zh + '</span>'; }
  var isZh = function () { return document.documentElement.dataset.lang === 'zh'; };
  var GOLD = [240, 205, 134], BLUE = [116, 187, 210], GREEN = [146, 204, 158], LILAC = [188, 168, 230], CORAL = [236, 158, 118], DARK = [84, 106, 114], CREAM = [236, 230, 216];
  function rgba(c, a) { return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + a + ')'; }

  /* ---------- The 33-node network, laid out as in the papers ---------- */
  var XY = [null], LINES = [], ID = {}, i;
  for (i = 1; i <= 33; i++) XY.push(i < 19 ? [i - 1, 0] : i < 23 ? [i - 18, 1.35] : i < 26 ? [i - 21, -1.9] : [i - 21, -0.95]);
  function line(a, b, tie, via) { ID[a + '-' + b] = LINES.length; LINES.push({ a: a, b: b, tie: !!tie, via: via || [] }); }
  for (i = 1; i < 33; i++) if (i !== 18 && i !== 22 && i !== 25) line(i, i + 1);
  line(2, 19); line(3, 23); line(6, 26);
  line(8, 21, 1, [[7, 0.7]]); line(9, 15, 1, [[8, -0.48], [14, -0.48]]); line(12, 22, 1, [[11, 1.35]]); line(18, 33, 1, [[17, -0.95]]); line(25, 29, 1);
  var DEPOT = { crew: [0, -1.25], gen: [14.2, -1.9], bat: [16, -1.9] };

  function ranges(list) {
    var out = [], s = list[0], p = s;
    for (var k = 1; k <= list.length; k++) { if (list[k] === p + 1) { p = list[k]; continue; } out.push(s === p ? s : s + '–' + p); s = p = list[k]; }
    return out.join(', ');
  }
  function clock(step) { var m = 840 + Math.round(step * 15); return (m / 60 | 0) + ':' + ('0' + m % 60).slice(-2); }

  /* ---------- Shared player: map, timeline, play and drag ---------- */
  function player(fig, cfg) {
    var map = fig.querySelector('.map'), tl = fig.querySelector('.tl'), say = fig.querySelector('.say'), btn = fig.querySelector('.play');
    var g = map.getContext('2d'), c = tl.getContext('2d'), off = document.createElement('canvas'), o = off.getContext('2d');
    var W = 0, H = 0, TW = 0, TH = cfg.tlHeight, L = 0, R = 12, q = 1, tall = false, ux = 1, uy = 1, r0 = 15;
    var tau = 0, playing = false, visible = false, started = false, looping = false, last = 0, awake = 0, hover = 0, bolts = [], noteKey = '', t = 0, lab = '';
    var ln = LINES.map(function () { return { on: 0, ph: Math.random(), dir: 0, pts: null, len: 0 }; });
    var bus = XY.map(function () { return { col: GOLD.slice(), lit: 1, zone: 0 }; });
    var zones = [];
    var api = { get tau() { return tau; }, ghost: 0, set: function (v) { tau = clamp(v, 0, cfg.T); }, play: function (on) { setPlay(on); }, wake: wake, note: function () { noteKey = ''; } };

    function pt(u) { return tall ? [W / 2 + (-u[1] - 0.27) * uy, 30 + (u[0] + 0.3) * ux] : [30 + u[0] * ux, 34 + (u[1] + 1.9) * uy]; }
    function layout() {
      q = Math.min(devicePixelRatio || 1, 2);
      W = map.clientWidth; tall = W < 560;
      if (tall) { ux = 31; uy = (W - 64) / 3.25; H = 30 + 17.6 * ux + 24; r0 = 12; } else { ux = (W - 60) / 17; uy = clamp(ux * 1.55, 48, 66); H = 34 + 3.25 * uy + 34; r0 = Math.min(16, ux * 0.42); }
      map.style.height = H + 'px'; map.width = off.width = W * q; map.height = off.height = H * q;
      TW = tl.clientWidth; tl.style.height = TH + 'px'; tl.width = TW * q; tl.height = TH * q; L = TW < 480 ? 66 : 104;
      LINES.forEach(function (l, k) {
        var p = [XY[l.a]].concat(l.via, [XY[l.b]]).map(pt), d = [0];
        for (var j = 1; j < p.length; j++) d.push(d[j - 1] + Math.hypot(p[j][0] - p[j - 1][0], p[j][1] - p[j - 1][1]));
        ln[k].pts = p; ln[k].d = d; ln[k].len = d[d.length - 1];
      });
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
      var seen = {}, adj = {}; zones = [];
      LINES.forEach(function (l, k) { ln[k].dir = 0; if (st.closed[k]) { (adj[l.a] = adj[l.a] || []).push([l.b, k, 1]); (adj[l.b] = adj[l.b] || []).push([l.a, k, -1]); } });
      [1].concat(cfg.sources, XY.map(function (_, k) { return k; }).slice(1)).forEach(function (s) {
        if (seen[s]) return;
        var z = { list: [s] }; seen[s] = 1;
        for (var h = 0; h < z.list.length; h++) (adj[z.list[h]] || []).forEach(function (e) { if (seen[e[0]]) return; seen[e[0]] = 1; z.list.push(e[0]); ln[e[1]].dir = e[2]; });
        var has = function (b) { return z.list.indexOf(b) >= 0; };
        z.main = has(1); z.live = z.main || cfg.sources.some(has);
        z.col = z.main ? GOLD : !z.live ? DARK : has(23) ? BLUE : has(10) ? GREEN : has(20) ? LILAC : CORAL;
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
        if (e > 0.97) { trace(x, k, 0, 1); x.stroke(); } else { trace(x, k, 0, e / 2); x.stroke(); trace(x, k, 1 - e / 2, 1); x.stroke(); }
      });
      for (var b = 1; b <= 33; b++) { var p = pt(XY[b]); x.fillStyle = rgba(bus[b].col, 1); x.beginPath(); x.arc(p[0], p[1], r0 + grow, 0, 7); x.fill(); }
    }
    function membranes() {
      o.setTransform(q, 0, 0, q, 0, 0); o.globalCompositeOperation = 'source-over'; o.clearRect(0, 0, W, H); film(o, 0);
      g.globalAlpha = 0.2; g.drawImage(off, 0, 0, W, H);
      o.clearRect(0, 0, W, H); film(o, 1.6); o.globalCompositeOperation = 'destination-out'; film(o, 0);
      g.globalAlpha = 0.95; g.drawImage(off, 0, 0, W, H); g.globalAlpha = 1;
    }

    function place(v) {
      /* Position of a vehicle at time tau: at a stop, or on the way to the next one. */
      var from = DEPOT[v.kind], t0 = 0, p = null, work = 0;
      for (var j = 0; j < v.stops.length; j++) {
        var s = v.stops[j], to = s.bus ? XY[s.bus] : s.line ? null : DEPOT[v.kind];
        var P = to ? pt(to) : mid(s.line);
        if (s.bus) P = [P[0] + (v.kind === 'gen' ? -10 : 10), P[1] - (tall ? 0 : 22)];
        if (tau < s.a) {
          var F = p || pt(from), f = (tau - t0) / (s.a - t0); f = f * f * (3 - 2 * f);
          var d = Math.hypot(P[0] - F[0], P[1] - F[1]), out = d < 4 ? -26 * Math.sin(f * Math.PI) : 0;
          return { p: [F[0] + (P[0] - F[0]) * f, F[1] + (P[1] - F[1]) * f + out], work: 0, next: j, go: true };
        }
        if (tau <= s.b) { work = s.b > s.a ? (tau - s.a) / (s.b - s.a) : 0; return { p: P, work: s.line ? work : 0, next: j, at: s, go: false }; }
        p = P; t0 = s.b;
      }
      var E = pt(from), S = p || E, z = clamp((tau - t0) / 1.5, 0, 1); z = z * z * (3 - 2 * z);
      return { p: [S[0] + (E[0] - S[0]) * z, S[1] + (E[1] - S[1]) * z], work: 0, next: v.stops.length, go: z < 1 };
    }

    function drawMap(k, flow) {
      var st = cfg.state(tau), x, y, p;
      topology(st);
      LINES.forEach(function (l, j) { ln[j].on += ((st.closed[j] ? 1 : 0) - ln[j].on) * k; });
      for (var b = 1; b <= 33; b++) { var z = zones[bus[b].zone]; for (var m = 0; m < 3; m++) bus[b].col[m] += (z.col[m] - bus[b].col[m]) * k; bus[b].lit += ((z.live ? 1 : 0) - bus[b].lit) * k; }
      g.setTransform(q, 0, 0, q, 0, 0); g.clearRect(0, 0, W, H); g.lineCap = 'round'; g.lineJoin = 'round';
      if (cfg.film) membranes();
      LINES.forEach(function (l, j) {
        if (l.tie && !cfg.ties) return;
        var e = ln[j].on, col = bus[l.a].col, cut = st.cut[j];
        if (e < 0.97 && !cut) { g.setLineDash([2, 5]); g.strokeStyle = rgba([150, 172, 178], 0.6); g.lineWidth = 1.2; trace(g, j, 0, 1); g.stroke(); g.setLineDash([]); }
        if (e > 0.03) { g.strokeStyle = rgba(col, 0.35 + 0.45 * e); g.lineWidth = 2; trace(g, j, 0, e / 2); g.stroke(); trace(g, j, 1 - e / 2, 1); g.stroke(); }
        if (e > 0.6 && ln[j].dir && bus[l.a].lit > 0.5) {
          var n = Math.max(1, Math.round(ln[j].len / 24)); if (flow) ln[j].ph = (ln[j].ph + 0.42 / ln[j].len) % 1;
          g.fillStyle = 'rgba(255,248,228,.9)';
          for (m = 0; m < n; m++) { var s = (m / n + ln[j].ph) % 1, p = at(j, ln[j].dir > 0 ? s : 1 - s); g.beginPath(); g.arc(p[0], p[1], 1.35, 0, 7); g.fill(); }
        }
      });
      g.font = '500 10px "Hanken Grotesk",system-ui,sans-serif'; g.textAlign = 'center';
      for (b = 1; b <= 33; b++) {
        p = pt(XY[b]); g.fillStyle = bus[b].lit > 0.5 ? rgba(bus[b].col, 1) : '#10232B'; g.strokeStyle = rgba(bus[b].col, 1); g.lineWidth = 1.4;
        g.beginPath(); if (b === 1) g.rect(p[0] - 6, p[1] - 6, 12, 12); else g.arc(p[0], p[1], 3.6, 0, 7); g.fill(); g.stroke();
        g.fillStyle = 'rgba(200,212,212,.78)'; var gap = cfg.film ? r0 + 11 : b === 1 ? 19 : 16; if (tall) g.fillText(b, p[0] + gap, p[1] + 4); else g.fillText(b, p[0] + (!cfg.film && (b === 2 || b === 3 || b === 6) ? 8 : 0), p[1] + gap);
      }
      /* Plans still ahead of each crew */
      var vs = cfg.vehicles(tau).map(function (v) { var r = place(v); r.v = v; return r; });
      if (cfg.routes) vs.forEach(function (r) { route(r.p, r.v.stops.slice(r.next + (r.at ? 1 : 0)), r.v.col, 0.85); });
      if (api.ghost > 0 && cfg.old) { route(mid(cfg.old[0]), [{ line: cfg.old[1] }], CORAL, api.ghost); }
      LINES.forEach(function (l, j) {
        if (!st.cut[j]) return; p = at(j, 0.5); x = p[0]; y = p[1]; var e = 5;
        if (st.cut[j] > 1) { g.strokeStyle = 'rgba(240,154,106,' + (0.35 + 0.3 * Math.sin(t * 0.09)) + ')'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, 11, 0, 7); g.stroke(); }
        g.strokeStyle = '#10232B'; g.lineWidth = 6; cross(x, y, e); g.strokeStyle = '#F5925E'; g.lineWidth = 2.5; cross(x, y, e);
      });
      hut(DEPOT.crew, isZh() ? '抢修基地' : 'Crew depot');
      vs.forEach(function (r) {
        x = r.p[0]; y = r.p[1]; g.fillStyle = rgba(r.v.col, 1); g.strokeStyle = '#10232B'; g.lineWidth = 2; g.beginPath();
        if (r.v.kind === 'crew') g.arc(x, y, 9, 0, 7); else { if (r.v.kind === 'gen' || r.v.kind === 'bat') { g.globalAlpha = r.go ? 0.55 : 1; } g.rect(x - 8, y - 8, 16, 16); }
        g.fill(); g.stroke(); g.fillStyle = '#10232B'; g.font = '600 11px "Hanken Grotesk",system-ui,sans-serif'; g.fillText(r.v.tag, x, y + 4); g.globalAlpha = 1;
        if (r.work > 0) { g.strokeStyle = rgba(CREAM, 1); g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, 14, -1.57, -1.57 + 6.283 * r.work); g.stroke(); }
      });
      bolts = bolts.filter(function (w) {
        g.strokeStyle = 'rgba(255,240,214,' + w.life + ')'; g.shadowColor = '#F0B27A'; g.shadowBlur = 16; g.lineWidth = 1 + 2 * w.life; g.beginPath();
        w.pts.forEach(function (p) { g.lineTo(p[0], p[1]); }); g.stroke(); g.shadowBlur = 0; w.life -= 0.035; return w.life > 0;
      });
      if (hover) tip(hover);
    }
    function cross(x, y, e) { g.beginPath(); g.moveTo(x - e, y - e); g.lineTo(x + e, y + e); g.moveTo(x + e, y - e); g.lineTo(x - e, y + e); g.stroke(); }
    function hut(u, name) {
      var p = pt(u); g.strokeStyle = 'rgba(200,212,212,.7)'; g.lineWidth = 1.5; g.beginPath();
      g.moveTo(p[0] - 15, p[1] - 5); g.lineTo(p[0], p[1] - 17); g.lineTo(p[0] + 15, p[1] - 5); g.moveTo(p[0] - 11, p[1] - 5); g.lineTo(p[0] - 11, p[1] + 12); g.lineTo(p[0] + 11, p[1] + 12); g.lineTo(p[0] + 11, p[1] - 5); g.stroke();
      g.fillStyle = 'rgba(200,212,212,.78)'; g.font = '500 10px "Hanken Grotesk","Noto Sans SC",system-ui,sans-serif'; g.fillText(name, clamp(p[0], 28, W - 28), p[1] + 25);
    }
    function route(p, stops, col, a) {
      stops.forEach(function (s) {
        if (!s.line) return; var m = mid(s.line), d = Math.hypot(m[0] - p[0], m[1] - p[1]) || 1, vx = (m[0] - p[0]) / d, vy = (m[1] - p[1]) / d;
        var e = [m[0] - vx * 12, m[1] - vy * 12]; g.strokeStyle = g.fillStyle = rgba(col, a); g.lineWidth = 1.6; g.setLineDash([5, 5]); g.lineDashOffset = -t * 0.35;
        g.beginPath(); g.moveTo(p[0] + vx * 12, p[1] + vy * 12); g.lineTo(e[0], e[1]); g.stroke(); g.setLineDash([]);
        g.beginPath(); g.moveTo(e[0] + vx * 5, e[1] + vy * 5); g.lineTo(e[0] - vx * 4 - vy * 4, e[1] - vy * 4 + vx * 4); g.lineTo(e[0] - vx * 4 + vy * 4, e[1] - vy * 4 - vx * 4); g.fill(); p = m;
      });
    }
    function tip(b) {
      var z = zones[bus[b].zone], p = pt(XY[b]), zh = isZh();
      var s = (z.main ? (zh ? '主网' : 'Main grid') : !z.live ? (zh ? '停电' : 'No supply') : zh ? '微电网' : 'Microgrid') + (zh ? '：节点 ' : ': buses ') + ranges(z.list);
      g.font = '500 12px "Hanken Grotesk","Noto Sans SC",system-ui,sans-serif'; var w = g.measureText(s).width + 20, x = clamp(p[0] - w / 2, 4, Math.max(4, W - w - 4)), y = p[1] > 52 ? p[1] - 46 : p[1] + 20;
      g.fillStyle = 'rgba(10,24,30,.95)'; g.strokeStyle = rgba(z.col, 0.9); g.lineWidth = 1; g.beginPath(); g.rect(x, y, w, 25); g.fill(); g.stroke();
      g.fillStyle = '#ECE6D8'; g.textAlign = 'left'; g.fillText(s, x + 10, y + 17); g.textAlign = 'center';
    }

    /* Timeline helpers handed to each figure */
    var pen = {
      x: function (s) { return L + s / cfg.T * (TW - L - R); }, get w() { return TW; }, get l() { return L; }, get small() { return TW < 480; }, c: c,
      text: function (s, x, y, col, al, size) { c.font = '500 ' + (size || 11) + 'px "Hanken Grotesk","Noto Sans SC",system-ui,sans-serif'; c.textAlign = al || 'left'; c.fillStyle = col || 'rgba(178,194,196,.95)'; c.fillText(s, x, y); },
      row: function (y, name, col, stops) {
        pen.text(name, 0, y + 11); c.fillStyle = 'rgba(236,230,216,.07)'; c.fillRect(L, y, TW - L - R, 15);
        stops.forEach(function (s) {
          if (!s.line && !s.bus) return; var a = pen.x(s.a), w = pen.x(s.b) - a; c.fillStyle = rgba(col, tau >= s.a ? 1 : 0.42); c.fillRect(a, y, w - 1, 15);
          var n = s.line ? s.line.replace('-', '–') : String(s.bus); c.font = '600 10px "Hanken Grotesk",system-ui,sans-serif'; if (c.measureText(n).width < w - 3) { c.textAlign = 'center'; c.fillStyle = '#10232B'; c.fillText(n, a + w / 2, y + 11); }
        });
      }
    };
    function drawTl() {
      c.setTransform(q, 0, 0, q, 0, 0); c.clearRect(0, 0, TW, TH);
      cfg.timeline(pen, tau);
      var every = pen.small ? cfg.tick * 2 : cfg.tick;
      for (var s = 0; s <= cfg.T; s += every) pen.text(clock(s), clamp(pen.x(s), L, TW - 15), TH - 3, null, s === 0 ? 'left' : 'center', 10.5);
      var x = pen.x(tau); c.strokeStyle = '#ECE6D8'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, cfg.head); c.lineTo(x, TH - 16); c.stroke();
      c.fillStyle = '#ECE6D8'; c.beginPath(); c.arc(x, TH - 18, 5, 0, 7); c.fill();
    }
    function write() {
      var n = cfg.note(tau), key = n.join('|') + clock(Math.floor(tau));
      if (key === noteKey) return; noteKey = key;
      say.innerHTML = both('<b>' + clock(Math.min(tau, cfg.T)) + '</b> ' + n[0], '<b>' + clock(Math.min(tau, cfg.T)) + '</b> ' + n[1]);
      tl.setAttribute('aria-valuenow', tau.toFixed(1)); tl.setAttribute('aria-valuetext', clock(tau) + '. ' + (isZh() ? n[1] : n[0]));
    }
    function label() {
      var s = playing ? both('Pause', '暂停') : tau >= cfg.T ? both('Play again', '重新播放') : both('Play', '播放');
      if (s !== lab) { lab = s; btn.innerHTML = s; }
    }
    function setPlay(on) { if (on && tau >= cfg.T) tau = 0; playing = on; started = true; label(); wake(); }
    function wake() { awake = performance.now() + 1300; if (!looping) { looping = true; last = 0; requestAnimationFrame(loop); } }
    function loop(ts) {
      if (!visible || (reduce && !playing && ts > awake)) { looping = false; return; }
      requestAnimationFrame(loop);
      var dt = last ? Math.min(60, ts - last) : 16; last = ts; t++;
      if (playing) {
        var was = tau; tau = Math.min(cfg.T, tau + dt / cfg.pace);
        if (cfg.strikes) cfg.strikes.forEach(function (s) { if (was <= s.at && tau > s.at) s.lines.forEach(strike); });
        if (tau >= cfg.T) { playing = false; label(); }
      }
      if (api.ghost > 0) api.ghost = Math.max(0, api.ghost - dt / 2600);
      frame(1 - Math.pow(0.9, dt / 16), !reduce || playing);
    }
    function strike(name) {
      var m = mid(name), x = m[0] + (Math.random() - 0.5) * 140, pts = [[x, -8]];
      for (var j = 1; j <= 11; j++) pts.push([x + (m[0] - x) * j / 11 + (j < 11 ? (Math.random() - 0.5) * 24 : 0), -8 + (m[1] + 8) * j / 11]);
      bolts.push({ pts: pts, life: 1 }); if (cfg.old && tau > 1) api.ghost = 1;
    }
    function frame(k, flow) { drawMap(k, flow); drawTl(); write(); }

    btn.addEventListener('click', function () { setPlay(!playing); });
    var drag = false;
    function seek(e) { var r = tl.getBoundingClientRect(); tau = clamp((e.clientX - r.left - L) / (TW - L - R) * cfg.T, 0, cfg.T); playing = false; started = true; label(); wake(); }
    tl.addEventListener('pointerdown', function (e) { drag = true; tl.setPointerCapture(e.pointerId); seek(e); });
    tl.addEventListener('pointermove', function (e) { if (drag) seek(e); });
    ['pointerup', 'pointercancel'].forEach(function (n) { tl.addEventListener(n, function () { drag = false; }); });
    tl.addEventListener('keydown', function (e) {
      var d = { ArrowRight: 0.5, ArrowUp: 0.5, ArrowLeft: -0.5, ArrowDown: -0.5, Home: -99, End: 99 }[e.key]; if (!d) return;
      e.preventDefault(); playing = false; started = true; api.set(tau + d); label(); wake();
    });
    tl.setAttribute('aria-valuemin', 0); tl.setAttribute('aria-valuemax', cfg.T);
    function near(e) {
      var r = map.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, best = 0, bd = 24;
      for (var b = 1; b <= 33; b++) { var p = pt(XY[b]), d = Math.hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; best = b; } }
      if (best !== hover) { hover = best; wake(); }
    }
    map.addEventListener('pointermove', near); map.addEventListener('pointerdown', near);
    map.addEventListener('pointerleave', function () { hover = 0; wake(); });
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
  var TIES = ['8-21', '9-15', '12-22', '18-33', '25-29'];

  /* ---------- Paper 1: zoning and merging ---------- */
  var F1 = document.getElementById('viz-izmm');
  if (F1) (function () {
    var fixed = { '9-10': 4.7, '2-19': 2.7, '3-23': 8.4, '27-28': 8.5 };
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
    var A = [30.7, 12, 3.3, 10.7, 3.5, 7.4, 3.2, 6.7, 6.4, 0], B = [30.7, 19.3, 11.4, 9.3, 7.7, 7.8, 7.9, 8.5, 8.5, 15.2];
    var NOTE = [
      ['Four lines are down. The network falls apart into the main grid and four isolated microgrids.', '四条线路受损，网络解体为主网和四个孤立微电网。'],
      ['Tie lines close and all islands merge into one zone.', '联络线闭合，所有孤岛融合成一个区。'],
      ['Buses 10 to 14 split off and run on their own sources. Crew 2 repairs line 2–19.', '节点 10–14 主动分出，靠自身电源运行。抢修队 2 修复线路 2–19。'],
      ['A new split: 26–27 stand alone, 23–25 join up with 28–32.', '重新分区：26–27 独立运行，23–25 与 28–32 合为一个微电网。'],
      ['26–27 merge back into the main grid. Line 9–10 is repaired.', '26–27 重新并入主网。线路 9–10 修复。'],
      ['The remaining microgrid grows and takes over 33, 18 and 17.', '余下的微电网向外扩展，接管节点 33、18、17。'],
      ['It hands those buses back to the main grid.', '它又把这些节点交还主网。'],
      ['And takes them over once more, as load and sources shift.', '随着负荷与电源变化，再次接管这些节点。'],
      ['It splits in two: 23–25 stand alone, 28–33 merge with 10–18. The last two lines are repaired.', '它一分为二：23–25 独立，28–33 与 10–18 融合。最后两条线路修复。'],
      ['One grid again, and all load is served.', '恢复为一张完整的网，全部负荷恢复供电。']
    ];
    var V = [
      { kind: 'crew', tag: '1', col: CREAM, stops: [{ line: '9-10', a: 2.7, b: 4.7 }, { line: '27-28', a: 6.5, b: 8.5 }] },
      { kind: 'crew', tag: '2', col: CREAM, stops: [{ line: '2-19', a: 1.65, b: 2.7 }, { line: '3-23', a: 5.4, b: 8.4 }] },
      { kind: 'gen', tag: 'G', col: GOLD, stops: [{ bus: 14, a: 2, b: 3 }, { bus: 14, a: 4, b: 5 }, { bus: 14, a: 6, b: 7 }, { bus: 14, a: 8, b: 9 }] },
      { kind: 'bat', tag: 'B', col: BLUE, stops: [{ bus: 14, a: 3, b: 4 }, { bus: 14, a: 5, b: 6 }, { bus: 30, a: 8, b: 9 }] }
    ];
    var step = function (t) { return Math.min(9, t | 0); };
    window.vizIzmm = player(F1, {
      T: 10, tick: 2, pace: 2000, film: true, ties: true, tlHeight: 226, head: 32, sources: [23, 10, 20, 26, 29],
      state: function (t) { return { closed: OPEN[step(t)], cut: LINES.map(function (l) { var f = fixed[l.a + '-' + l.b]; return f && t < f ? 1 : 0; }) }; },
      vehicles: function () { return V; },
      note: function (t) { return NOTE[step(t)]; },
      timeline: function (p, tau) {
        var c = p.c, zh = isZh(), top = 22, bot = 118, y = function (v) { return bot - v / 32 * (bot - top); };
        p.text(zh ? '未供负荷占比' : 'Load not served', 0, 11);
        [0, 15, 30].forEach(function (v) { c.strokeStyle = 'rgba(236,230,216,.13)'; c.lineWidth = 1; c.beginPath(); c.moveTo(p.l, y(v)); c.lineTo(p.w - 12, y(v)); c.stroke(); p.text(v + ' %', p.l - 8, y(v) + 4, null, 'right', 10.5); });
        [[B, 'rgba(163,180,182,.95)', 1.6], [A, '#F0CD86', 2.4]].forEach(function (s) {
          c.strokeStyle = s[1]; c.lineWidth = s[2]; c.lineJoin = 'round'; c.beginPath(); s[0].forEach(function (v, k) { c.lineTo(p.x(k + 0.5), y(v)); }); c.stroke();
          var v = s[0][step(tau)]; c.fillStyle = s[1]; c.beginPath(); c.arc(p.x(step(tau) + 0.5), y(v), 4, 0, 7); c.fill();
        });
        var a = A[step(tau)], b = B[step(tau)], f = function (v) { return Math.round(v) + ' %'; };
        p.text((zh ? '智能分区与合并 ' : 'With zoning and merging ') + f(a), p.w - 12, 11, '#F0CD86', 'right');
        p.text((zh ? '微电网数量固定 ' : 'Fixed number of microgrids ') + f(b), p.w - 12, 26, 'rgba(178,194,196,.95)', 'right');
        var n = p.small ? (zh ? ['抢修队 1', '抢修队 2', '发电车', '储能车'] : ['Crew 1', 'Crew 2', 'Gen.', 'Battery']) : (zh ? ['抢修队 1', '抢修队 2', '移动发电车', '移动储能车'] : ['Repair crew 1', 'Repair crew 2', 'Generator truck', 'Battery truck']);
        V.forEach(function (v, k) { p.row(130 + k * 18, n[k], v.col, v.stops); });
      }
    });
  })();

  /* ---------- Paper 2: rolling recovery ---------- */
  var F2 = document.getElementById('viz-roll');
  if (F2) (function () {
    var HIT = 4, first = ['9-10', '2-19', '3-23', '27-28'], second = ['7-8', '14-15', '31-32'], mode = 'roll';
    var S = function (l, a, b) { return { line: l, a: a, b: b }; }, D = function (a, b) { return { a: a, b: b }; };
    var ORIG = [[S('9-10', 4, 6), S('3-23', 10, 13)], [S('2-19', 1.5, 2.5), S('27-28', 5, 7)]];
    var PLAN = {
      roll: [[S('9-10', 4, 6), S('14-15', 8, 10), S('7-8', 12, 13)], [S('2-19', 1.5, 2.5), S('27-28', 5, 7), S('31-32', 9, 11), S('3-23', 13, 16)]],
      sep: [[S('9-10', 4, 6), S('3-23', 10, 13), D(13.7, 13.8), S('7-8', 15, 16), S('31-32', 17, 19)], [S('2-19', 1.5, 2.5), S('27-28', 5, 7), D(9, 13), S('14-15', 15.5, 17.5)]]
    };
    var SHED = [24, 21, 15.5, 5.5, 58.3, 11.5, 8.7, 9, 4.8, 3.2, 5.7, 0];
    var COL = [GOLD, BLUE];
    function plan(t) { return t < HIT || (mode === 'sep' && t < 13) ? ORIG : PLAN[mode]; }
    function fixedAt(name) { var f = 99; PLAN[mode].forEach(function (s) { s.forEach(function (k) { if (k.line === name) f = k.b; }); }); return f; }
    var api = window.vizRoll = player(F2, {
      T: 19, tick: 4, pace: 1100, film: false, ties: false, routes: true, tlHeight: 178, head: 16, sources: [10, 14, 20, 23, 24, 26, 29], old: null,
      strikes: [{ at: 0, lines: first }, { at: HIT, lines: second }],
      state: function (t) {
        var cut = LINES.map(function (l) {
          var n = l.a + '-' + l.b, f = fixedAt(n);
          if (first.indexOf(n) >= 0) return t < f ? 1 : 0;
          if (second.indexOf(n) >= 0) return t >= HIT && t < f ? (mode === 'sep' && t < 13 ? 2 : 1) : 0;
          return 0;
        });
        return { cut: cut, closed: LINES.map(function (l, k) { return !l.tie && !cut[k]; }) };
      },
      vehicles: function (t) { var s = plan(t); if (mode === 'sep' && t >= 7 && t < 13) s = [ORIG[0], PLAN.sep[1].slice(0, 3)]; return s.map(function (k, j) { return { kind: 'crew', tag: String(j + 1), col: COL[j], stops: k }; }); },
      note: function (t) {
        if (t < 1.5) return ['A typhoon takes out four lines. Two crews leave the depot.', '台风损坏四条线路，两支抢修队从基地出发。'];
        if (t < HIT) return ['First plan: crew 1 takes 9–10, then 3–23. Crew 2 takes 2–19, then 27–28.', '最初方案：抢修队 1 先修 9–10 再修 3–23，抢修队 2 先修 2–19 再修 27–28。'];
        if (mode === 'roll') {
          if (t < 5) return ['Falling trees take out three more lines while both crews are still out. Load not served jumps to about 58 %.', '倒树又损坏三条线路，此时两支队伍都还在外面，未供负荷跃升到约 58 %。'];
          if (t < 8) return ['The model replans from where the crews are now: 3–23 moves from crew 1 to crew 2. Load not served drops to about 12 %.', '模型从队伍当前位置重新规划：3–23 由抢修队 1 改派给抢修队 2，未供负荷降到约 12 %。'];
          if (t < 11) return ['Both crews work through old and new faults in one joint plan.', '两支队伍按同一套方案，交替处理新旧故障。'];
          if (t < 16) return ['All load is served again. The crews finish the last lines.', '全部负荷已恢复供电，队伍继续修完剩余线路。'];
          return ['All seven lines are repaired.', '七条线路全部修复。'];
        }
        if (t < 13) return ['Three more lines fail, but the first job is carried out as planned. The new faults wait.', '又有三条线路受损，但第一场灾害的方案照旧执行，新故障只能等待。'];
        if (t < 19) return ['Only now does the second job start, from the depot.', '直到此时，第二次抢修才从基地开始。'];
        return ['All seven lines are repaired, 45 minutes later than with the rolling plan.', '七条线路全部修复，比滚动方案晚 45 分钟。'];
      },
      timeline: function (p, tau) {
        var c = p.c, zh = isZh(), top = 24, bot = 92, k = tau | 0;
        [[0, zh ? '第一场灾害' : 'First disaster'], [HIT, zh ? '第二场灾害' : 'Second disaster']].forEach(function (d) {
          c.strokeStyle = 'rgba(245,146,94,.8)'; c.lineWidth = 1.2; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(p.x(d[0]), 14); c.lineTo(p.x(d[0]), 142); c.stroke(); c.setLineDash([]);
          if (!(p.small && d[0] === 0)) p.text(d[1], p.x(d[0]) + (d[0] ? 5 : 0), 11, '#F5A67C');
        });
        if (mode === 'roll') {
          p.text(zh ? '未供负荷' : p.small ? 'Not served' : 'Load not served', 0, 60);
          SHED.forEach(function (v, j) { var h = v / 60 * (bot - top), w = p.x(1) - p.x(0); c.fillStyle = j === k ? '#F0CD86' : j < k ? 'rgba(240,205,134,.6)' : 'rgba(240,205,134,.22)'; c.fillRect(p.x(j) + 1.5, bot - h, w - 3, Math.max(h, 1)); if (j === k) p.text(Math.round(v) + ' %', p.x(j) + w / 2 + (v > 50 ? w : 0), v > 50 ? bot - h + 12 : bot - h - 5, '#F0CD86', v > 50 ? 'left' : 'center'); });
        } else {
          p.text(zh ? '新故障' : 'New faults', 0, 60); c.fillStyle = 'rgba(245,146,94,.25)'; c.fillRect(p.x(HIT), 46, p.x(13) - p.x(HIT), 22); c.fillStyle = 'rgba(245,146,94,.6)'; c.fillRect(p.x(HIT), 46, Math.max(0, p.x(clamp(tau, HIT, 13)) - p.x(HIT)), 22);
          p.text(zh ? '等待第一次抢修结束' : p.small ? 'waiting' : 'wait until the first job is done', (p.x(HIT) + p.x(13)) / 2, 61, '#ECE6D8', 'center');
        }
        PLAN[mode].forEach(function (s, j) { p.row(104 + j * 18, (zh ? '抢修队 ' : p.small ? 'Crew ' : 'Repair crew ') + (j + 1), COL[j], tau < HIT ? ORIG[j] : s); });
        var e = mode === 'roll' ? 16 : 19; c.strokeStyle = '#92CC9E'; c.lineWidth = 2; c.beginPath(); c.moveTo(p.x(e), 100); c.lineTo(p.x(e), 142); c.stroke();
        p.text((zh ? '修复完成 ' : 'Repaired ') + clock(e), p.x(e), 92, '#92CC9E', e > 17 ? 'right' : 'center');
      }
    });
    F2.querySelectorAll('[data-plan]').forEach(function (b) {
      b.addEventListener('click', function () {
        mode = b.dataset.plan;
        F2.querySelectorAll('[data-plan]').forEach(function (k) { k.setAttribute('aria-pressed', String(k === b)); });
        api.note(); if (api.tau > HIT || api.tau < 3) api.set(3.2); api.play(true);
      });
    });
  })();
})();
