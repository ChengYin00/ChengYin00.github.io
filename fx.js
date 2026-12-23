/* © 2026 Cheng Yin. All rights reserved.
   Live parts of the homepage: 1) the room (air, heat and comfort behind the whole page),
   2) the distribution network in the Research section, 3) scroll cues. */
(function () {
  'use strict';
  var root = document.documentElement;
  var $ = function (s) { return document.querySelector(s); };
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  function both(en, zh) { return '<span class="en">' + en + '</span><span class="zh" lang="zh-CN">' + zh + '</span>'; }

  /* ---------- 1. The room ----------
     A coarse air simulation (stable-fluids type: buoyancy, projection, advection) with heat.
     T is the distance from the comfort setpoint in kelvin. A controller conditions only the
     zone around the pointer; the share shown on the page is its effort divided by the effort
     of holding the whole room at the setpoint. */
  var hero = $('#top'), cv = $('#field'), h1 = $('.hero h1'), shareEl = $('#share');
  var LOSS = 0.004, W = 0, H = 0, cell = 14, C = 0, R = 0, N = 0, S = 0;
  var T, T2, U, V, U2, V2, P, D, amb;
  var t = 0, season = -1, share = 0, front = null, iters = 12;
  var ptr = { x: 0, y: 0, tx: 0, ty: 0, vx: 0, vy: 0, last: -1e9 };
  var parts = null, NP = 0, gl = null, G = {}, dpr = 1, dim = 1;

  function makeGrid() {
    W = innerWidth; H = innerHeight;
    cell = Math.max(10, Math.sqrt(W * H / 6200));
    C = Math.ceil(W / cell) + 2; R = Math.ceil(H / cell) + 2; N = C * R; S = Math.sqrt(N);
    var f = function () { return new Float32Array(N); };
    T = f(); T2 = f(); U = f(); V = f(); U2 = f(); V2 = f(); P = f(); D = f(); amb = f();
    ambient(true); T.set(amb);
    NP = reduce ? 0 : W < 700 ? 420 : 1100;
    parts = new Float32Array(NP * 3);
    for (var i = 0; i < NP; i++) spawn(i, true);
    if (ptr.last < 0) { ptr.x = ptr.tx = W * 0.16; ptr.y = ptr.ty = H * 0.42; }
  }
  function spawn(i, any) {
    parts[i * 3] = 1 + Math.random() * (C - 3);
    parts[i * 3 + 1] = 1 + Math.random() * (R - 3);
    parts[i * 3 + 2] = any ? Math.random() * 260 : 260;
  }

  /* Uneven surroundings, plus the front that sweeps out from a click when the season turns. */
  function ambient(all) {
    var fx = 0, fy = 0, r2 = 0;
    if (front) { fx = front.x / cell; fy = front.y / cell; r2 = front.r; }
    var a = t * 0.0021, b = t * 0.0017;
    for (var y = 0; y < R; y++) {
      var sy = Math.sin(y / R * 5.2 + b), cy = Math.cos(y / R * 3.1 - a);
      for (var x = 0; x < C; x++) {
        var m = 3.05 + 0.95 * Math.sin(x / C * 5.6 + a + sy) * cy;
        var s = season;
        if (front && !all) { var dx = x - fx, dy = y - fy; s *= clamp((r2 - Math.sqrt(dx * dx + dy * dy)) / 3, -1, 1); }
        amb[y * C + x] = s * m;
      }
    }
  }

  function edges(q) {
    var x, y;
    for (x = 0; x < C; x++) { q[x] = q[C + x]; q[(R - 1) * C + x] = q[(R - 2) * C + x]; }
    for (y = 0; y < R; y++) { q[y * C] = q[y * C + 1]; q[y * C + C - 1] = q[y * C + C - 2]; }
  }

  function step() {
    t++;
    var x, y, i, k;
    /* Until someone moves the pointer, an occupant wanders through the room. */
    var idle = performance.now() - ptr.last > (ptr.touch ? 3500 : 1e12) || ptr.last < 0;
    if (idle) {
      var w = t * 0.0075;
      ptr.tx = W * (0.5 - 0.36 * Math.cos(w)); ptr.ty = H * (0.44 + 0.17 * Math.sin(w * 1.7));
    }
    var ox = ptr.x, oy = ptr.y, ease = idle ? 0.05 : 0.22;
    ptr.x += (ptr.tx - ptr.x) * ease; ptr.y += (ptr.ty - ptr.y) * ease;
    ptr.vx = clamp((ptr.x - ox) / cell, -1.6, 1.6); ptr.vy = clamp((ptr.y - oy) / cell, -1.6, 1.6);
    if (front) { front.r += 0.9 + front.r * 0.012; if (front.r > C + R) front = null; }
    if (front || t % 4 === 0) ambient(false);

    var px = ptr.x / cell, py = ptr.y / cell, rz = S * 0.105, rz2 = rz * rz, used = 0, whole = 0;
    for (y = 1; y < R - 1; y++) {
      var draft = 0.0011 * Math.sin(y / R * 9 + t * 0.004);
      for (x = 1; x < C - 1; x++) {
        i = y * C + x;
        var dx = x - px, dy = y - py, g = Math.exp(-(dx * dx + dy * dy) / rz2), T0 = T[i], A = amb[i];
        var u = -0.085 * g * T0;
        used += Math.abs(u); whole += Math.abs(A) * LOSS;
        var q = T0 + 0.1 * (T[i - 1] + T[i + 1] + T[i - C] + T[i + C] - 4 * T0) + u + LOSS * (A - T0);
        var push = g * 0.10, fu = 0, fv = 0;
        if (front) {
          var ex = x - front.x / cell, ey = y - front.y / cell, d = Math.sqrt(ex * ex + ey * ey) + 0.01, z = d - front.r;
          if (z < 3 && z > -9) { q += 0.16 * (A - q); fu = 0.055 * ex / d; fv = 0.055 * ey / d; }
        }
        T2[i] = q;
        U[i] = (U[i] + ptr.vx * push + draft + fu) * 0.987;
        V[i] = (V[i] + ptr.vy * push - 0.0042 * (T0 - A) + fv + 0.0008 * Math.sin(x / C * 11 - t * 0.003)) * 0.987;
      }
    }
    edges(T2);
    /* Projection: make the air incompressible. Walls stop the normal flow. */
    for (x = 0; x < C; x++) { V[x] = V[C + x] = 0; V[(R - 1) * C + x] = V[(R - 2) * C + x] = 0; }
    for (y = 0; y < R; y++) { U[y * C] = U[y * C + 1] = 0; U[y * C + C - 1] = U[y * C + C - 2] = 0; }
    for (y = 1; y < R - 1; y++) for (x = 1; x < C - 1; x++) { i = y * C + x; D[i] = 0.5 * (U[i + 1] - U[i - 1] + V[i + C] - V[i - C]); }
    for (k = 0; k < iters; k++) {
      for (y = 1; y < R - 1; y++) for (x = 1; x < C - 1; x++) {
        i = y * C + x; P[i] += 1.5 * ((P[i - 1] + P[i + 1] + P[i - C] + P[i + C] - D[i]) * 0.25 - P[i]);
      }
      edges(P);
    }
    for (y = 1; y < R - 1; y++) for (x = 1; x < C - 1; x++) {
      i = y * C + x; U[i] -= 0.5 * (P[i + 1] - P[i - 1]); V[i] -= 0.5 * (P[i + C] - P[i - C]);
    }
    /* Advection: look back along the flow. */
    for (y = 1; y < R - 1; y++) for (x = 1; x < C - 1; x++) {
      i = y * C + x;
      var bx = clamp(x - U[i], 0.5, C - 1.5), by = clamp(y - V[i], 0.5, R - 1.5);
      var x0 = bx | 0, y0 = by | 0, sx = bx - x0, ty = by - y0, j = y0 * C + x0;
      var a = (1 - sx) * (1 - ty), b = sx * (1 - ty), c = (1 - sx) * ty, e = sx * ty;
      T[i] = a * T2[j] + b * T2[j + 1] + c * T2[j + C] + e * T2[j + C + 1];
      U2[i] = a * U[j] + b * U[j + 1] + c * U[j + C] + e * U[j + C + 1];
      V2[i] = a * V[j] + b * V[j + 1] + c * V[j + C] + e * V[j + C + 1];
    }
    edges(T);
    var tmp = U; U = U2; U2 = tmp; tmp = V; V = V2; V2 = tmp;
    share += (used / whole - share) * 0.05;

    for (i = 0; i < NP; i++) {
      var X = parts[i * 3], Y = parts[i * 3 + 1], m = (Y | 0) * C + (X | 0);
      parts[i * 3] = X + U[m] * 1.5; parts[i * 3 + 1] = Y + V[m] * 1.5;
      if (--parts[i * 3 + 2] < 0 || X < 1 || Y < 1 || X > C - 2 || Y > R - 2) spawn(i);
    }
  }

  var FIELD_FS = '#version 300 es\nprecision highp float;uniform sampler2D uT;uniform vec2 uRes,uGrid,uPtr;uniform vec4 uFront;uniform float uCell,uDpr,uDim,uHero;out vec4 o;' +
    'vec4 w4(float v){vec4 n=vec4(1.,2.,3.,4.)-v;vec4 s=n*n*n;float x=s.x,y=s.y-4.*s.x,z=s.z-4.*s.y+6.*s.x;return vec4(x,y,z,6.-x-y-z)/6.;}' +
    'float F(vec2 g){g+=.5;vec2 q=g-.5,f=fract(q);q-=f;vec4 a=w4(f.x),b=w4(f.y);vec4 c=q.xxyy+vec2(-.5,1.5).xyxy;vec4 s=vec4(a.xz+a.yw,b.xz+b.yw);' +
    'vec4 k=(c+vec4(a.yw,b.yw)/s)/uGrid.xxyy;float m=s.x/(s.x+s.y),n=s.z/(s.z+s.w);' +
    'return mix(mix(texture(uT,k.yw).r,texture(uT,k.xw).r,m),mix(texture(uT,k.yz).r,texture(uT,k.xz).r,m),n);}' +
    'void main(){vec2 p=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uDpr,g=p/uCell;float t=F(g),e=.6;' +
    'vec2 gr=vec2(F(g+vec2(e,0.))-F(g-vec2(e,0.)),F(g+vec2(0.,e))-F(g-vec2(0.,e)))/(2.*e);' +
    'vec3 bg=vec3(.063,.137,.169),cool=vec3(.455,.733,.824),warm=vec3(.902,.627,.431),gold=vec3(.94,.80,.52);' +
    'float cold=smoothstep(.3,4.,-t),hot=smoothstep(.3,4.,t),comf=exp(-t*t*.55);' +
    'vec3 c=bg;c=mix(c,vec3(.035,.150,.235),cold);c=mix(c,vec3(.270,.115,.085),hot);c+=vec3(.27,.20,.085)*comf;' +
    'vec3 n=normalize(vec3(-gr*1.7,1.));float li=dot(n,normalize(vec3(-.45,-.6,.66)));c*=.72+.42*li;' +
    'c+=gold*pow(max(li,0.),26.)*.10;' +
    'float k=t*2.,w=max(length(gr)*2./uCell/uDpr,1e-5),d=abs(fract(k-.5)-.5)/w,ok=smoothstep(.0012,.006,w*uDpr);' +
    'float ln=(1.-smoothstep(.45*uDpr,1.25*uDpr,d))*ok,ha=exp(-d/(5.*uDpr))*ok*.16;' +
    'vec3 lc=mix(mix(cool,warm,step(0.,t)),gold,comf);c+=lc*(ln*(.34+.13*min(abs(t),4.))+ha);' +
    'if(uFront.z>0.){float r=length(p-uFront.xy)-uFront.z;c+=(uFront.w<0.?cool:warm)*(exp(-r*r/90.)*.75+exp(-abs(r)/60.)*.16);}' +
    'float side=mix(1.,mix(.5,1.,smoothstep(.05,.62,p.x/uRes.x*uDpr)),uHero);c=mix(bg,c,uDim*side);' +
    'c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;o=vec4(c,1.);}';
  var LINE_VS = '#version 300 es\nin vec2 a;in vec2 b;uniform vec2 uSize;out vec2 v;void main(){v=b;gl_Position=vec4(a.x/uSize.x*2.-1.,1.-a.y/uSize.y*2.,0.,1.);}';
  var LINE_FS = '#version 300 es\nprecision mediump float;in vec2 v;out vec4 o;void main(){vec3 c=mix(vec3(.62,.86,.95),vec3(1.,.74,.52),step(0.,v.x));c=mix(c,vec3(1.,.90,.66),exp(-v.x*v.x*.5));o=vec4(c*v.y,v.y);}';

  function program(vs, fs) {
    var p = gl.createProgram();
    [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(function (d) {
      var s = gl.createShader(d[0]); gl.shaderSource(s, d[1]); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    });
    gl.linkProgram(p); return p;
  }
  function initGL() {
    gl = cv.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
    if (!gl) return;
    G = {};
    G.f = program('#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID%2,gl_VertexID/2)*4.-1.;gl_Position=vec4(p,0.,1.);}', FIELD_FS);
    G.l = program(LINE_VS, LINE_FS);
    G.u = {};
    ['uT', 'uRes', 'uGrid', 'uPtr', 'uFront', 'uCell', 'uDpr', 'uDim', 'uHero'].forEach(function (n) { G.u[n] = gl.getUniformLocation(G.f, n); });
    G.size = gl.getUniformLocation(G.l, 'uSize');
    G.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, G.tex);
    [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]
      .forEach(function (q) { gl.texParameteri(gl.TEXTURE_2D, q[0], q[1]); });
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    G.empty = gl.createVertexArray(); G.vao = gl.createVertexArray(); G.buf = gl.createBuffer();
    gl.bindVertexArray(G.vao); gl.bindBuffer(gl.ARRAY_BUFFER, G.buf);
    var a = gl.getAttribLocation(G.l, 'a'), b = gl.getAttribLocation(G.l, 'b');
    gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(b); gl.vertexAttribPointer(b, 2, gl.FLOAT, false, 16, 8);
  }

  /* The name, seen as if by a thermal camera: each letter takes the temperature of the air behind it. */
  var nameCv = null, nameMask = null, small = document.createElement('canvas'), nd = null, pad = 0;
  function initName() {
    if (!nameCv) {
      nameCv = document.createElement('canvas'); nameCv.setAttribute('aria-hidden', 'true');
      h1.appendChild(nameCv); nameMask = document.createElement('canvas');
    }
    var cs = getComputedStyle(h1), fs = parseFloat(cs.fontSize), w = h1.offsetWidth, h = h1.offsetHeight;
    pad = Math.ceil(fs * 0.25);
    var q = Math.min(devicePixelRatio || 1, 2);
    [nameCv, nameMask].forEach(function (c) { c.width = (w + 2 * pad) * q; c.height = (h + 2 * pad) * q; });
    nameCv.style.cssText = 'left:' + -pad + 'px;top:' + -pad + 'px;width:' + (w + 2 * pad) + 'px;height:' + (h + 2 * pad) + 'px';
    var m = nameMask.getContext('2d'); m.setTransform(q, 0, 0, q, 0, 0);
    m.font = cs.fontWeight + ' ' + fs + 'px ' + cs.fontFamily;
    if ('letterSpacing' in m) m.letterSpacing = cs.letterSpacing;
    var b = m.measureText('Cheng Yin'), up = b.fontBoundingBoxAscent, dn = b.fontBoundingBoxDescent;
    m.fillText('Cheng Yin', pad, pad + (h - up - dn) / 2 + up);
    nd = null; h1.classList.add('live');
  }
  function drawName() {
    if (!nameCv) return;
    var r = h1.getBoundingClientRect();
    if (r.bottom < -40 || r.top > H + 40) return;
    var x0 = Math.floor((r.left - pad) / cell) - 1, y0 = Math.floor((r.top - pad) / cell) - 1;
    var nx = Math.ceil((r.width + 2 * pad) / cell) + 4, ny = Math.ceil((r.height + 2 * pad) / cell) + 4;
    if (!nd || small.width !== nx || small.height !== ny) { small.width = nx; small.height = ny; nd = small.getContext('2d').createImageData(nx, ny); }
    for (var y = 0; y < ny; y++) for (var x = 0; x < nx; x++) {
      var v = T[clamp(y + y0, 0, R - 1) * C + clamp(x + x0, 0, C - 1)], k = 1 - Math.exp(-v * v * 0.28), o = (y * nx + x) * 4;
      /* comfort: bright gold; cold: ice blue; hot: ember */
      var e = v < 0 ? [104, 178, 206] : [226, 122, 84];
      nd.data[o] = 250 + (e[0] - 250) * k; nd.data[o + 1] = 222 + (e[1] - 222) * k; nd.data[o + 2] = 158 + (e[2] - 158) * k; nd.data[o + 3] = 255;
    }
    small.getContext('2d').putImageData(nd, 0, 0);
    var q = Math.min(devicePixelRatio || 1, 2), c = nameCv.getContext('2d');
    c.setTransform(q, 0, 0, q, 0, 0); c.globalCompositeOperation = 'copy'; c.imageSmoothingQuality = 'high';
    c.drawImage(small, x0 * cell - cell / 2 - (r.left - pad), y0 * cell - cell / 2 - (r.top - pad), nx * cell, ny * cell);
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'destination-in'; c.drawImage(nameMask, 0, 0);
  }

  var shown = -1, verts = null;
  function draw() {
    var hb = hero.getBoundingClientRect().bottom;
    dim = 0.3 + 0.7 * clamp((hb - H * 0.12) / (H * 0.5), 0, 1) * (W < 900 ? 0.5 : 1);
    var s = Math.round(clamp(share, 0, 1) * 100);
    if (s !== shown) { shown = s; shareEl.textContent = s; }
    drawName();
    if (!gl) return;
    gl.viewport(0, 0, cv.width, cv.height);
    gl.disable(gl.BLEND); gl.useProgram(G.f); gl.bindVertexArray(G.empty);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, C, R, 0, gl.RED, gl.FLOAT, T);
    var u = G.u;
    gl.uniform1i(u.uT, 0); gl.uniform2f(u.uRes, cv.width, cv.height); gl.uniform2f(u.uGrid, C, R); gl.uniform2f(u.uPtr, ptr.x, ptr.y);
    gl.uniform4f(u.uFront, front ? front.x : 0, front ? front.y : 0, front ? front.r * cell : 0, season);
    gl.uniform1f(u.uCell, cell); gl.uniform1f(u.uDpr, dpr); gl.uniform1f(u.uDim, dim); gl.uniform1f(u.uHero, W > 900 ? 1 : 0.35);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!NP) return;
    if (!verts || verts.length !== NP * 8) verts = new Float32Array(NP * 8);
    for (var i = 0; i < NP; i++) {
      var X = parts[i * 3], Y = parts[i * 3 + 1], L = parts[i * 3 + 2], m = (Y | 0) * C + (X | 0), vx = U[m], vy = V[m];
      var sp = Math.sqrt(vx * vx + vy * vy), len = 18, sx = X * cell / W, quiet = W > 900 ? 0.22 + 0.78 * clamp((sx - 0.5) * 6, 0, 1) * (sx > 0.64 && sx < 0.9 && Y > R * 0.5 ? 0.45 : 1) : 0.4, al = Math.min(1, L / 40, (260 - L) / 40) * clamp(sp * 6, 0.05, 0.75) * quiet * dim * dim, o = i * 8;
      verts[o] = (X - vx * len) * cell; verts[o + 1] = (Y - vy * len) * cell; verts[o + 2] = T[m]; verts[o + 3] = 0;
      verts[o + 4] = X * cell + 0.8; verts[o + 5] = Y * cell + 0.8; verts[o + 6] = T[m]; verts[o + 7] = al;
    }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(G.l); gl.bindVertexArray(G.vao); gl.bindBuffer(gl.ARRAY_BUFFER, G.buf);
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.DYNAMIC_DRAW); gl.uniform2f(G.size, W, H);
    gl.drawArrays(gl.LINES, 0, NP * 2);
  }

  function size() {
    makeGrid();
    dpr = Math.min(devicePixelRatio || 1, W > 1600 ? 1.25 : 1.5);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    initName();
    if (reduce) { ptr.x = ptr.tx = W * 0.72; ptr.y = ptr.ty = H * 0.45; ptr.last = 1; for (var k = 0; k < 220; k++) step(); }
    draw();
  }

  var btn = $('#season');
  function seasonLabel() {
    btn.innerHTML = season < 0 ? both('Switch to summer', '切换到夏天') : both('Switch to winter', '切换到冬天');
    $('#season-en').textContent = season < 0 ? 'winter' : 'summer';
    $('#season-zh').textContent = season < 0 ? '供暖' : '制冷';
  }
  function turn(x, y) {
    if (front && front.r < 12) return;
    season = -season; front = { x: x, y: y, r: 1 };
    seasonLabel(); wake();
  }

  try { initGL(); } catch (e) { gl = null; }
  if (gl) root.classList.add('fx');
  cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); gl = null; root.classList.remove('fx'); });
  cv.addEventListener('webglcontextrestored', function () { try { initGL(); root.classList.add('fx'); } catch (e) { gl = null; } });
  size(); seasonLabel();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { initName(); drawName(); });

  var last = 0, acc = 0, cost = 0, until = 0, looping = false;
  function wake() {
    until = performance.now() + (front ? 5000 : 2500);
    if (!looping) { looping = true; last = 0; requestAnimationFrame(loop); }
  }
  function loop(ts) {
    if (reduce && ts > until) { looping = false; return; }
    requestAnimationFrame(loop);
    if (document.hidden) { last = 0; return; }
    acc += last ? Math.min(40, ts - last) : 17; last = ts;
    if (acc < 16) return;
    var a = performance.now(), n = 0;
    while (acc >= 16 && n < 2) { step(); acc -= 16.6; n++; }
    draw();
    /* On a slow machine, solve the pressure less exactly instead of dropping frames. */
    cost += (performance.now() - a - cost) * 0.05;
    if (cost > 11 && iters > 4) { iters -= 2; cost = 6; }
  }
  addEventListener('pointermove', function (e) {
    if (ptr.last < 0) { ptr.x = e.clientX; ptr.y = e.clientY; }
    ptr.tx = e.clientX; ptr.ty = e.clientY; ptr.last = performance.now(); ptr.touch = e.pointerType !== 'mouse';
    if (reduce) wake();
  }, { passive: true });
  hero.addEventListener('click', function (e) {
    if (e.target.closest('a,button') || String(getSelection())) return;
    turn(e.clientX, e.clientY);
  });
  btn.addEventListener('click', function () { var r = btn.getBoundingClientRect(); turn(r.left + r.width / 2, r.top + r.height / 2); });
  if (!reduce) wake();
  var rt = 0;
  addEventListener('resize', function () {
    clearTimeout(rt);
    /* Phones resize the viewport when the address bar hides; ignore that. */
    rt = setTimeout(function () { if (innerWidth !== W || Math.abs(innerHeight - H) > 130) size(); }, 160);
  });
  var sy = scrollY;
  addEventListener('scroll', function () {
    var d = (scrollY - sy) / cell; sy = scrollY;
    if (!reduce) for (var i = 0; i < NP; i++) parts[i * 3 + 1] = clamp(parts[i * 3 + 1] - d * 0.25, 0, R - 1);
    else draw();
  }, { passive: true });

  /* ---------- 2. The network ----------
     IEEE 33-bus test feeder. Rules only, no optimization: close a tie switch if it brings
     supply back without forming a loop; what stays cut off runs as microgrids around local
     sources, each able to carry a limited number of buses. */
  var gcv = $('#grid');
  if (gcv) (function () {
    var g = gcv.getContext('2d'), msg = $('#grid-msg'), bStorm = $('#storm'), bCrew = $('#crew');
    var XY = [[0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [5, 2], [6, 2], [7, 2], [8, 2], [9, 2], [10, 2], [11, 2], [12, 2], [13, 2], [14, 2], [15, 2], [16, 2], [17, 2],
      [2, .7], [4.2, .7], [6.6, .7], [9.2, .7], [2.6, 3.4], [3.6, 4.5], [5.6, 4.5], [5.9, 3.4], [7.1, 3.4], [8.3, 3.4], [9.6, 3.4], [11, 3.4], [12.4, 3.4], [13.9, 3.4], [15.5, 3.4]];
    var L = [], i;
    for (i = 1; i < 18; i++) L.push([i, i + 1]);
    [[2, 19], [19, 20], [20, 21], [21, 22], [3, 23], [23, 24], [24, 25], [6, 26], [26, 27], [27, 28], [28, 29], [29, 30], [30, 31], [31, 32], [32, 33]].forEach(function (l) { L.push(l); });
    var TIE = L.length;
    [[8, 21], [9, 15], [12, 22], [18, 33], [25, 29]].forEach(function (l) { L.push(l); });
    var DG = [14, 22, 25, 31], CAP = 5;
    var lines = L.map(function (l, k) { return { a: l[0] - 1, b: l[1] - 1, tie: k >= TIE, cut: false, on: k < TIE, flow: 0, dir: 1, lit: 0, sw: k < TIE ? 1 : 0, ph: Math.random() }; });
    var bus = XY.map(function () { return { type: 1, lit: 0 }; });
    var pos = [], GW = 0, GH = 0, hover = -1, bolts = [], crew = null, timers = [], visible = false, seen = false, tall = false;
    var GOLD = [240, 205, 134], COOL = [116, 187, 210], DARK = [92, 116, 124];

    function layout() {
      var w = gcv.clientWidth, q = Math.min(devicePixelRatio || 1, 2);
      tall = w < 560;
      GW = w; GH = tall ? 560 : Math.round(clamp(w * 0.44, 270, 340));
      gcv.style.height = GH + 'px'; gcv.width = GW * q; gcv.height = GH * q; g.setTransform(q, 0, 0, q, 0, 0);
      var mx = 26, my = 24;
      pos = XY.map(function (p) {
        var u = p[0] / 17, v = (p[1] - 0.7) / 3.8;
        return tall ? [mx + (1 - v) * (GW - 2 * mx), my + u * (GH - 2 * my)] : [mx + u * (GW - 2 * mx), my + v * (GH - 2 * my)];
      });
      lines.forEach(function (l) {
        var A = pos[l.a], B = pos[l.b], c = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
        /* The 9 to 15 tie runs beside the main feeder. */
        if (l.a === 8 && l.b === 14) { if (tall) c[0] -= 44; else c[1] += 44; l.bend = true; }
        l.pts = [];
        for (var k = 0; k <= 16; k++) { var s = k / 16, m = 1 - s; l.pts.push([m * m * A[0] + 2 * m * s * c[0] + s * s * B[0], m * m * A[1] + 2 * m * s * c[1] + s * s * B[1]]); }
        l.len = Math.hypot(A[0] - B[0], A[1] - B[1]); l.mid = l.pts[8];
      });
    }

    function solve(level) {
      var p = bus.map(function (_, k) { return k; });
      var find = function (k) { while (p[k] !== k) k = p[k] = p[p[k]]; return k; };
      var join = function (l) { p[find(l.a)] = find(l.b); };
      var hasDG = function (c) { return DG.some(function (d) { return find(d - 1) === c; }); };
      lines.forEach(function (l) { l.on = !l.cut && (!l.tie || (level === 0 && l.on)); if (l.on) join(l); });
      var again = level > 0;
      while (again) {
        again = false;
        lines.forEach(function (l) {
          if (!l.tie || l.cut || l.on) return;
          var a = find(l.a), b = find(l.b), s = find(0);
          if (a !== b && (a === s || b === s)) { l.on = true; join(l); again = true; }
        });
      }
      if (level > 1) lines.forEach(function (l) {
        if (!l.tie || l.cut || l.on) return;
        var a = find(l.a), b = find(l.b), s = find(0);
        if (a !== b && a !== s && b !== s && (hasDG(a) || hasDG(b))) { l.on = true; join(l); }
      });
      /* Serve buses outward from each source, then add up the flow back to it. */
      var par = [], order = [], s0 = find(0), room = {};
      bus.forEach(function (b) { b.type = 0; });
      bus[0].type = 1; order.push(0);
      if (level > 1) DG.forEach(function (d) {
        var c = find(d - 1); if (c === s0) return;
        room[c] = (room[c] || 0) + CAP; bus[d - 1].type = 2; order.push(d - 1);
      });
      Object.keys(room).forEach(function (c) { DG.forEach(function (d) { if (find(d - 1) === +c) room[c]--; }); });
      for (var h = 0; h < order.length; h++) {
        var n = order[h];
        lines.forEach(function (l, k) {
          if (!l.on || (l.a !== n && l.b !== n)) return;
          var m = l.a === n ? l.b : l.a, c = find(n);
          if (bus[m].type) return;
          if (bus[n].type === 2) { if (room[c] <= 0) return; room[c]--; }
          bus[m].type = bus[n].type; par[m] = [n, k]; order.push(m);
        });
      }
      var load = bus.map(function (b) { return b.type ? 1 : 0; });
      lines.forEach(function (l) { l.flow = 0; });
      for (h = order.length - 1; h >= 0; h--) {
        var q = par[order[h]]; if (!q) continue;
        load[q[0]] += load[order[h]]; lines[q[1]].flow = load[order[h]]; lines[q[1]].dir = lines[q[1]].a === q[0] ? 1 : -1;
      }
      return Object.keys(room).length;
    }

    function report(micro) {
      var n = bus.filter(function (b) { return b.type; }).length, cut = lines.filter(function (l) { return l.cut; }).length;
      var sw = lines.filter(function (l) { return l.tie && l.on; }).length;
      var s = function (k, w) { return k + ' ' + w + (k === 1 ? '' : w === 'switch' ? 'es' : 's'); };
      msg.innerHTML = cut ? both(n + ' of 33 buses supplied. ' + s(cut, 'line') + ' down, ' + s(sw, 'tie switch').replace('switchs', 'switches') + ' closed, ' + s(micro, 'microgrid') + ' running.',
        '33 个节点中 ' + n + ' 个有电。' + cut + ' 条线路断开，' + sw + ' 个联络开关闭合，' + micro + ' 个微电网运行。')
        : both('All 33 buses supplied. Click any line to cut it.', '33 个节点全部有电。点击任意线路将其切断。');
      bCrew.disabled = !cut || !!crew;
    }
    function update() {
      timers.forEach(clearTimeout); timers = [];
      if (reduce) { report(solve(2)); paint(1); return; }
      solve(0);
      timers.push(setTimeout(function () { solve(1); }, 420), setTimeout(function () { report(solve(2)); }, 900));
    }
    function toggle(k, bolt) {
      var l = lines[k]; l.cut = !l.cut;
      if (l.cut && bolt && !reduce) {
        var x = l.mid[0] + (Math.random() - 0.5) * 120, y = -10, pts = [[x, y]], n = 11;
        for (var j = 1; j <= n; j++) pts.push([x + (l.mid[0] - x) * j / n + (j < n ? (Math.random() - 0.5) * 26 : 0), y + (l.mid[1] - y) * j / n]);
        bolts.push({ pts: pts, life: 1 });
      }
      update();
    }
    function storm() {
      var up = lines.map(function (_, k) { return k; }).filter(function (k) { return !lines[k].cut && (k > 1 || Math.random() < 0.3); });
      bStorm.disabled = true;
      for (var j = 0; j < 6 && up.length; j++) (function (k, wait) {
        setTimeout(function () { if (!lines[k].cut) toggle(k, true); }, reduce ? 0 : wait);
      })(up.splice(Math.random() * up.length | 0, 1)[0], j * 210);
      setTimeout(function () { bStorm.disabled = false; }, 1700);
    }
    function sendCrew() {
      if (reduce) { lines.forEach(function (l) { l.cut = false; }); update(); return; }
      crew = { x: pos[0][0], y: pos[0][1], work: 0, trail: [] }; bCrew.disabled = true; run();
    }
    function moveCrew(dt) {
      var best = null, bd = 1e9;
      lines.forEach(function (l) { if (l.cut) { var d = Math.hypot(l.mid[0] - crew.x, l.mid[1] - crew.y); if (d < bd) { bd = d; best = l; } } });
      if (!best) { crew = null; report(0); return; }
      if (bd < 3) {
        crew.work += dt / 650;
        if (crew.work >= 1) { crew.work = 0; best.cut = false; best.heal = 1; update(); }
      } else {
        var m = Math.min(bd, dt * 0.3); crew.work = 0;
        crew.x += (best.mid[0] - crew.x) / bd * m; crew.y += (best.mid[1] - crew.y) / bd * m;
      }
      crew.trail.push([crew.x, crew.y]); if (crew.trail.length > 26) crew.trail.shift();
    }

    function rgba(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
    function path(pts, s0, s1) {
      g.beginPath(); var n = pts.length - 1;
      for (var k = 0; k <= n; k++) { var s = k / n; if (s < s0 || s > s1) continue; g.lineTo(pts[k][0], pts[k][1]); }
      g.stroke();
    }
    function at(pts, s) { var n = pts.length - 1, f = clamp(s, 0, 1) * n, k = Math.min(n - 1, f | 0); f -= k; return [pts[k][0] + (pts[k + 1][0] - pts[k][0]) * f, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * f]; }
    function paint(k) {
      g.clearRect(0, 0, GW, GH); g.lineCap = 'round'; g.lineJoin = 'round';
      lines.forEach(function (l, j) {
        var ty = l.flow ? bus[l.a].type : 0, col = ty === 2 ? COOL : ty ? GOLD : DARK;
        l.lit += ((l.flow ? 1 : 0) - l.lit) * k; l.sw += ((l.on ? 1 : 0) - l.sw) * k; if (l.heal) l.heal = Math.max(0, l.heal - 0.02);
        if (j === hover) { g.strokeStyle = rgba([236, 230, 216], 0.22); g.lineWidth = 14; path(l.pts, 0, 1); }
        if (l.cut) {
          g.strokeStyle = 'rgba(230,140,96,.55)'; g.lineWidth = 1.5; g.setLineDash([3, 5]); path(l.pts, 0, 0.32); path(l.pts, 0.68, 1); g.setLineDash([]);
          g.strokeStyle = '#F09A6A'; g.lineWidth = 2.2; var x = l.mid[0], y = l.mid[1], e = 4.5;
          g.beginPath(); g.moveTo(x - e, y - e); g.lineTo(x + e, y + e); g.moveTo(x + e, y - e); g.lineTo(x - e, y + e); g.stroke();
          return;
        }
        if (l.tie && l.sw < 0.96) { g.strokeStyle = rgba(DARK, 0.75); g.lineWidth = 1.2; g.setLineDash([2, 5]); path(l.pts, 0, 1); g.setLineDash([]); if (l.sw < 0.05) return; }
        var w = 1.2 + l.lit * (0.6 + Math.sqrt(l.flow) * 0.55), r = l.tie ? l.sw : 1;
        if (l.lit > 0.05) { g.strokeStyle = rgba(col, 0.13 * l.lit); g.lineWidth = w + 7; path(l.pts, 0, r); }
        g.strokeStyle = rgba(col, 0.4 + 0.35 * l.lit); g.lineWidth = w; path(l.pts, 0, r);
        if (l.heal) { g.strokeStyle = rgba([255, 244, 214], l.heal); g.lineWidth = w + 3; path(l.pts, 0, 1); }
        if (l.flow && !reduce) {
          var n = Math.max(1, Math.round(l.len / 20)), v = 0.35 + 0.16 * Math.sqrt(l.flow);
          l.ph = (l.ph + v * 0.055 * (20 / l.len) * 4) % 1;
          g.fillStyle = rgba([255, 246, 222], 0.95 * l.lit);
          for (var m = 0; m < n; m++) { var s = ((m + l.ph * n) / n) % 1, pt = at(l.pts, l.dir > 0 ? s : 1 - s); g.beginPath(); g.arc(pt[0], pt[1], 1.5, 0, 7); g.fill(); }
        }
      });
      bus.forEach(function (b, j) {
        b.lit += ((b.type ? 1 : 0) - b.lit) * k;
        var p = pos[j], col = b.type === 2 ? COOL : b.type ? GOLD : DARK, dg = DG.indexOf(j + 1) >= 0;
        if (b.lit > 0.05) { var gr = g.createRadialGradient(p[0], p[1], 0, p[0], p[1], 17); gr.addColorStop(0, rgba(col, 0.42 * b.lit)); gr.addColorStop(1, rgba(col, 0)); g.fillStyle = gr; g.fillRect(p[0] - 17, p[1] - 17, 34, 34); }
        g.fillStyle = b.lit > 0.4 ? rgba(col, 1) : '#10232B'; g.strokeStyle = rgba(col, 1); g.lineWidth = 1.5;
        g.beginPath();
        if (j === 0) g.rect(p[0] - 7, p[1] - 7, 14, 14); else g.arc(p[0], p[1], 4, 0, 7);
        g.fill(); g.stroke();
        if (dg) { g.strokeStyle = rgba(COOL, 0.95); g.beginPath(); g.arc(p[0], p[1], 8.5, 0, 7); g.stroke(); }
      });
      bolts = bolts.filter(function (b) {
        g.strokeStyle = 'rgba(255,240,214,' + b.life + ')'; g.shadowColor = '#F0B27A'; g.shadowBlur = 16; g.lineWidth = 1 + 2 * b.life;
        path(b.pts, 0, 1); g.shadowBlur = 0; b.life -= 0.045; return b.life > 0;
      });
      if (crew) {
        crew.trail.forEach(function (p, j) { g.fillStyle = 'rgba(236,230,216,' + j / 90 + ')'; g.beginPath(); g.arc(p[0], p[1], 2.5, 0, 7); g.fill(); });
        g.fillStyle = '#ECE6D8'; g.beginPath(); g.arc(crew.x, crew.y, 5.5, 0, 7); g.fill();
        if (crew.work) { g.strokeStyle = '#ECE6D8'; g.lineWidth = 2.5; g.beginPath(); g.arc(crew.x, crew.y, 12, -1.57, -1.57 + 6.283 * crew.work); g.stroke(); }
      }
    }
    var on = false, lt = 0;
    function run() { if (!on && visible && !reduce) { on = true; lt = 0; requestAnimationFrame(frame); } }
    function frame(ts) {
      if (!visible) { on = false; return; }
      requestAnimationFrame(frame);
      var dt = lt ? Math.min(50, ts - lt) : 16; lt = ts;
      if (crew) moveCrew(dt);
      paint(0.13);
    }
    function pick(e) {
      var r = gcv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, best = -1, bd = e.pointerType === 'touch' ? 24 : 15;
      lines.forEach(function (l, k) {
        l.pts.forEach(function (p, j) { if (j < 2 || j > 14) return; var d = Math.hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; best = k; } });
      });
      return best;
    }
    gcv.addEventListener('pointermove', function (e) { hover = e.pointerType === 'touch' ? -1 : pick(e); gcv.style.cursor = hover < 0 ? '' : 'pointer'; if (reduce) paint(1); });
    gcv.addEventListener('pointerleave', function () { hover = -1; if (reduce) paint(1); });
    gcv.addEventListener('click', function (e) { seen = true; var k = pick(e); if (k >= 0) toggle(k, true); });
    bStorm.addEventListener('click', function () { seen = true; storm(); });
    bCrew.addEventListener('click', sendCrew);
    layout(); report(solve(2)); paint(1);
    new ResizeObserver(function () { if (Math.abs(gcv.clientWidth - GW) > 1) { layout(); paint(1); } }).observe(gcv);
    new IntersectionObserver(function (es) {
      visible = es[es.length - 1].isIntersecting; run();
    }).observe(gcv);
    /* The first time it is in full view, one strike shows what the picture does. */
    if (!reduce) new IntersectionObserver(function (es, o) {
      if (!es[es.length - 1].isIntersecting) return;
      o.disconnect(); setTimeout(function () { if (!seen) toggle(6, true); }, 900);
    }, { threshold: 0.8 }).observe(gcv);
  })();

  /* ---------- 3. Scroll cues ---------- */
  var pathEl = $('#path .route'), bar = $('#progress'), links = {}, stages = [].slice.call(document.querySelectorAll('#path .stage'));
  document.querySelectorAll('.top nav a').forEach(function (a) { links[a.getAttribute('href').slice(1)] = a; });
  function cue() {
    var max = root.scrollHeight - innerHeight, line = innerHeight * 0.62, cur = '';
    bar.style.transform = 'scaleX(' + (max > 0 ? clamp(scrollY / max, 0, 1) : 0) + ')';
    if (pathEl) {
      var r = pathEl.getBoundingClientRect();
      pathEl.style.setProperty('--p', reduce ? 1 : clamp((line - r.top) / r.height, 0, 1));
      stages.forEach(function (s) { s.classList.toggle('lit', reduce || s.getBoundingClientRect().top + 14 < line); });
    }
    Object.keys(links).forEach(function (id) { if (document.getElementById(id).getBoundingClientRect().top < innerHeight * 0.4) cur = id; });
    if (max > 0 && scrollY > max - 4) cur = 'contact';
    Object.keys(links).forEach(function (id) { if (id === cur) links[id].setAttribute('aria-current', 'true'); else links[id].removeAttribute('aria-current'); });
  }
  var queued = false;
  function queue() { if (!queued) { queued = true; requestAnimationFrame(function () { queued = false; cue(); }); } }
  addEventListener('scroll', queue, { passive: true }); addEventListener('resize', queue); cue();
})();
