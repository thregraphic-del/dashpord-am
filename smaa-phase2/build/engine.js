// SMAA motion engine — deterministic render(t) for frame-by-frame capture
(function () {
  const K = 1.40, PCX = 540, PCY = 850;
  const PX = PCX - 207 * K, PY = PCY - 434 * K;
  const VW = 390, VH = 664;
  const $ = (id) => document.getElementById(id);
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, u) => a + (b - a) * u;
  const ease = (x) => { x = clamp(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
  const easeOut = (x) => { x = clamp(x); return 1 - Math.pow(1 - x, 3); };
  const ST = window.ST, TL = window.TL, P = window.PLAN;
  const AR = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);

  // ---------- state helpers ----------
  function stInfo(name) {
    let flat = false; if (name.endsWith('!flat')) { flat = true; name = name.slice(0, -5); }
    const s = ST[name]; if (!s) throw new Error('missing state ' + name);
    return { name, s, flat: flat || s.type === 'flat' };
  }
  // build DOM for a shot (base + reveals) into container; cache by key
  function buildLayer(el, shot) {
    const key = shot.key;
    if (el._key === key) return;
    el._key = key; el.innerHTML = '';
    const b = stInfo(shot.s);
    const content = document.createElement('div'); content.className = 'cnt';
    content.style.cssText = 'position:absolute;left:0;top:0;width:390px';
    if (b.flat) {
      const im = new Image(); im.src = b.s.flat; im.className = 'flat'; im.style.cssText = 'position:absolute;left:0;top:0;width:390px;height:664px'; content.appendChild(im);
    } else {
      const im = new Image(); im.src = b.s.content; im.style.cssText = 'position:absolute;left:0;top:0;width:390px'; content.appendChild(im);
    }
    el._reveals = [];
    for (const r of (shot.reveals || [])) {
      const o = stInfo(r.s);
      const box = document.createElement('div');
      box.style.cssText = `position:absolute;overflow:hidden;left:${r.r[0]}px;top:${r.r[1]}px;width:${r.r[2]}px;height:${r.r[3]}px`;
      const im = new Image(); im.src = o.flat ? o.s.flat : o.s.content;
      im.style.cssText = `position:absolute;left:${-r.r[0]}px;top:${-r.r[1]}px;width:390px` + (o.flat ? ';height:664px' : '');
      box.appendChild(im); content.appendChild(box); el._reveals.push({ box, r });
    }
    el.appendChild(content); el._content = content; el._flat = b.flat;
    if (!b.flat) { const ch = new Image(); ch.src = b.s.chrome; ch.style.cssText = 'position:absolute;left:0;top:0;width:390px;height:664px'; el.appendChild(ch); el._chrome = ch; }
    // chrome overlays for reveals on fixed elements (rf: true => region in viewport over chrome)
    el._creveals = [];
    for (const r of (shot.creveals || [])) {
      const o = stInfo(r.s);
      const box = document.createElement('div');
      box.style.cssText = `position:absolute;overflow:hidden;left:${r.r[0]}px;top:${r.r[1]}px;width:${r.r[2]}px;height:${r.r[3]}px`;
      const im = new Image(); im.src = o.flat ? o.s.flat : o.s.chrome;
      im.style.cssText = `position:absolute;left:${-r.r[0]}px;top:${-r.r[1]}px;width:390px;height:664px`;
      box.appendChild(im); el.appendChild(box); el._creveals.push({ box, r });
    }
  }
  function applyReveals(list, t) {
    for (const { box, r } of list) {
      const u = r.d ? clamp((t - r.t) / r.d) : (t >= r.t ? 1 : 0);
      if (r.mode === 'fade') { box.style.opacity = ease(u); box.style.clipPath = 'none'; }
      else { box.style.opacity = u > 0 ? 1 : 0; const hid = r.r[2] * (1 - u); box.style.clipPath = `inset(0 0 0 ${hid}px)`; }
    }
  }
  function drawLayer(el, shot, t, scroll, opacity, tx) {
    if (!shot) { el.style.opacity = 0; return; }
    buildLayer(el, shot);
    el.style.opacity = opacity;
    el.style.transform = `translateX(${tx}px)`;
    el._content.style.transform = el._flat ? 'none' : `translateY(${-scroll}px)`;
    applyReveals(el._reveals, t); applyReveals(el._creveals, t);
  }
  function shotScroll(sh, t) {
    if (sh.scrolls) { // [{t, y, d}]
      let y = sh.sc;
      for (const k of sh.scrolls) { if (t >= k.t) y = lerp(y, k.y, ease((t - k.t) / k.d)); }
      return y;
    }
    return sh.sc;
  }
  function renderShots(t) {
    const S = P.shots; let i = -1;
    for (let k = 0; k < S.length; k++) if (S[k].t <= t) i = k;
    if (i < 0) i = 0;
    const cur = S[i], prev = S[i - 1];
    const u = cur.d ? (t - cur.t) / cur.d : 1;
    const L0 = $('L0'), L1 = $('L1');
    const curScroll = shotScroll(cur, t);
    window.__curScroll = curScroll; window.__curShot = cur;
    if (!prev || u >= 1 || cur.tr === 'cut') { drawLayer(L1, cur, t, curScroll, 1, 0); drawLayer(L0, null); return; }
    const pScroll = shotScroll(prev, t);
    if (cur.tr === 'fade') { drawLayer(L0, prev, t, pScroll, 1, 0); drawLayer(L1, cur, t, curScroll, ease(u), 0); }
    else if (cur.tr === 'slide') { const e = ease(u); drawLayer(L0, prev, t, pScroll, 1 - e * .6, e * 110); drawLayer(L1, cur, t, curScroll, clamp(e * 1.6), (1 - e) * -300); }
    else drawLayer(L1, cur, t, curScroll, 1, 0), drawLayer(L0, null);
  }

  // ---------- overlays ----------
  const ovl = $('ovl');
  const pool = { ring: [], finger: [], ripple: [] };
  function get(kind, idx) {
    let a = pool[kind]; while (a.length <= idx) { const d = document.createElement('div'); d.className = kind; ovl.appendChild(d); a.push(d); }
    return a[idx];
  }
  function hideRest(kind, n) { for (let k = n; k < pool[kind].length; k++) pool[kind][k].style.display = 'none'; }
  function renderOverlays(t) {
    let nr = 0;
    for (const r of P.rings) {
      if (t < r.t0 - .3 || t > r.t1 + .3) continue;
      const a = clamp((t - (r.t0 - .3)) / .3) * (1 - clamp((t - r.t1) / .3));
      const sc = lerp(1.18, 1, easeOut((t - (r.t0 - .3)) / .4));
      const y = r.page ? r.r[1] - window.__curScroll : r.r[1];
      const d = get('ring', nr++); d.style.display = 'block';
      const pad = 6;
      d.style.cssText = `display:block;left:${r.r[0] - pad}px;top:${y - pad}px;width:${r.r[2] + 2 * pad}px;height:${r.r[3] + 2 * pad}px;opacity:${a};transform:scale(${sc});border-radius:${r.rad || 16}px`;
    }
    hideRest('ring', nr);
    let nf = 0, np = 0;
    for (const tp of P.taps) {
      if (t < tp.t - .6 || t > tp.t + .7) continue;
      const y = tp.page ? tp.y - window.__curScroll : tp.y;
      const f = get('finger', nf++);
      const mv = easeOut((t - (tp.t - .6)) / .45);
      const fx = lerp(tp.x + 70, tp.x, mv), fy = lerp(y + 120, y, mv);
      const press = t > tp.t - .06 && t < tp.t + .14 ? .82 : 1;
      const op = clamp((t - (tp.t - .6)) / .2) * (1 - clamp((t - (tp.t + .3)) / .35));
      f.style.cssText = `display:block;left:${fx}px;top:${fy}px;opacity:${op};transform:scale(${press})`;
      if (t >= tp.t && t < tp.t + .65) {
        const q = (t - tp.t) / .65; const rr = lerp(12, 62, easeOut(q));
        const rp = get('ripple', np++);
        rp.style.cssText = `display:block;left:${tp.x - rr}px;top:${y - rr}px;width:${2 * rr}px;height:${2 * rr}px;opacity:${(1 - q) * .9};background:rgba(135,85,243,${.18 * (1 - q)})`;
      }
    }
    hideRest('finger', nf); hideRest('ripple', np);
  }

  // ---------- camera & phone ----------
  function interp(kf, t, keys, def) {
    if (!kf.length) return def;
    let a = kf[0], b = null;
    for (const k of kf) { if (k.t <= t) a = k; else { b = k; break; } }
    if (t < kf[0].t) return Object.assign({}, def, kf[0]);
    if (!b || a === b) return a;
    const u = ease((t - a.t) / (a.d || (b.t - a.t)));
    const o = {}; for (const key of keys) o[key] = lerp(a[key], b[key], (t - a.t) >= (b.t - a.t) ? 1 : ease((t - a.t) / (b.t - a.t)));
    return o;
  }
  function camAt(t) {
    // camera keyframes are "hold until next key then move over d seconds before it"
    const kf = P.cam; let i = -1;
    for (let k = 0; k < kf.length; k++) if (kf[k].t <= t) i = k;
    if (i < 0) return { z: 1, x: 195, y: 332 };
    const cur = kf[i], prev = kf[i - 1] || cur;
    const u = ease((t - cur.t) / (cur.d || .9));
    return { z: lerp(prev.z, cur.z, u), x: lerp(prev.x, cur.x, u), y: lerp(prev.y, cur.y, u) };
  }
  function presence(t) { // phone presence track [{t,o,s,y,d}]
    const kf = P.phone; let i = -1;
    for (let k = 0; k < kf.length; k++) if (kf[k].t <= t) i = k;
    if (i < 0) return { o: 0, s: 1, y: 0 };
    const cur = kf[i], prev = kf[i - 1] || cur; const u = ease((t - cur.t) / (cur.d || .8));
    return { o: lerp(prev.o, cur.o, u), s: lerp(prev.s, cur.s, u), y: lerp(prev.y, cur.y, u) };
  }
  function renderCamera(t) {
    const c = camAt(t), pr = presence(t);
    const Fx = PX + (12 + c.x) * K, Fy = PY + (12 + 47 + c.y) * K;
    const g = clamp((c.z - 1) / .6);
    const Cx = lerp(Fx, 540, g), Cy = lerp(Fy, 870, g);
    $('cam').style.transform = `translate(${Cx}px,${Cy + pr.y}px) scale(${c.z * pr.s}) translate(${-Fx}px,${-Fy}px)`;
    $('cam').style.opacity = pr.o;
    $('phoneWrap').style.transform = `translate(${PX}px,${PY}px) scale(${K})`;
    const damp = 1 / (1 + (c.z - 1) * 3);
    const ry = 7 * Math.sin(t * .31) * damp, rx = 2.5 * Math.sin(t * .23 + 1) * damp;
    $('phone').style.transform = `rotateY(${ry}deg) rotateX(${rx}deg)`;
    $('glare').style.background = `linear-gradient(${115 + ry * 2}deg,rgba(255,255,255,.20) ${0 + ry}%,rgba(255,255,255,0) ${30 + ry}%,rgba(255,255,255,0) 72%,rgba(255,255,255,.06) 100%)`;
    $('shadow').style.opacity = clamp(1.6 - c.z);
  }

  // ---------- text layers ----------
  function sceneAt(t) { let s = TL.scenes[0]; for (const x of TL.scenes) if (x.start <= t) s = x; return s; }
  let lastTitle = null, lastLabel = null, lastSub = null;
  function renderTitle(t) {
    const s = sceneAt(t);
    const show = s.n >= 2 && s.n <= 15;
    const fadeIn = clamp((t - s.start) / .5), fadeOut = 1 - clamp((t - (s.end - .45)) / .45);
    const key = show ? s.n : 'none';
    if (key !== lastTitle) { $('title').innerHTML = show ? `<div class="pill"><span class="num">${AR(s.n - 1)}</span><span>${s.title}</span></div>` : ''; lastTitle = key; }
    $('title').style.opacity = show ? Math.min(fadeIn, fadeOut) : 0;
    $('title').style.transform = `translateY(${(1 - easeOut(fadeIn)) * -30}px)`;
  }
  function renderLabel(t) {
    let L = null; for (const l of P.labels) if (t >= l.t0 - .2 && t <= l.t1 + .25) L = l;
    const key = L ? L.t0 + L.text : null;
    if (key !== lastLabel) { $('label').innerHTML = L ? `<div class="chip">${L.text}</div>` : ''; lastLabel = key; }
    if (L) { const a = clamp((t - (L.t0 - .2)) / .25) * (1 - clamp((t - L.t1) / .25)); $('label').style.opacity = a; $('label').style.transform = `translateY(${(1 - easeOut(a)) * 14}px) scale(${.96 + .04 * a})`; }
  }
  function renderSubs(t) {
    let S = null; for (const c of TL.subs) if (t >= c.s - .05 && t < c.hold_e) S = c;
    const key = S ? S.s : null;
    if (key !== lastSub) {
      $('subs').innerHTML = S ? `<div class="box">${S.words.map(w => w.em ? `<span class="em">${w.t}</span>` : w.t).join(' ')}</div>` : '';
      lastSub = key;
    }
    if (S) { const a = clamp((t - (S.s - .05)) / .15); $('subs').style.opacity = a; }
  }

  // ---------- concept illustrations ----------
  const C = $('concept');
  let conceptBuilt = null;
  function readerSVG(col) {
    return `<svg viewBox="0 0 170 170" width="170" height="170"><defs><linearGradient id="g${col}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${col === 1 ? '#8755F3' : '#C9B1FF'}"/><stop offset="1" stop-color="${col === 1 ? '#6535C7' : '#A87DF6'}"/></linearGradient></defs><circle cx="85" cy="85" r="85" fill="url(#g${col})"/><circle cx="85" cy="66" r="30" fill="#fff" opacity=".95"/><path d="M28 150c8-34 32-50 57-50s49 16 57 50" fill="#fff" opacity=".95"/></svg>`;
  }
  function buildConcept(c) {
    if (conceptBuilt === c) return; conceptBuilt = c;
    [...C.querySelectorAll('.reader,.bk')].forEach(e => e.remove());
    const mk = (cls, html, x, y) => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; d.style.left = x + 'px'; d.style.top = y + 'px'; C.appendChild(d); return d; };
    c._r1 = mk('reader', readerSVG(1) + `<div>${c.n1}</div>`, 600, 640);
    c._r2 = mk('reader', readerSVG(2) + `<div>${c.n2}</div>`, 130, 640);
    c._bA = mk('bk', '', 0, 0); c._bA.style.backgroundImage = 'url(cover_A_crop.jpg)';
    c._bB = mk('bk', '', 0, 0); c._bB.style.backgroundImage = 'url(cover_B_crop.jpg)';
  }
  function arc(p0, p1, h, u) { const x = lerp(p0[0], p1[0], u), y = lerp(p0[1], p1[1], u) - h * 4 * u * (1 - u); return [x, y]; }
  function renderConcept(t) {
    let c = null; for (const x of P.concepts) if (t >= x.t0 - .6 && t <= x.t1 + .6) c = x;
    if (!c) { C.style.opacity = 0; return; }
    buildConcept(c);
    const a = clamp((t - (c.t0 - .6)) / .6) * (1 - clamp((t - c.t1) / .6));
    C.style.opacity = a; C.style.transform = `scale(${.94 + .06 * easeOut(a)})`;
    const A1 = [630, 400], A2 = [160, 400]; // book rest positions above readers
    let ttl = '', sub = '', pa = A1, pb = A2, showB = true, pin = 0;
    if (c.type === 'swap') {
      if (t < c.tb) { ttl = 'التبادل ⇄'; sub = 'ميزة تفرّق سما'; }
      else if (t < c.te) {
        ttl = 'الاستعارة'; sub = 'تاخذ الكتاب… وترجّعه بعد مدة';
        const u = (t - c.tb) / (c.te - c.tb);
        if (u < .45) pa = arc(A1, A2, 120, ease(u / .45)); else if (u < .55) pa = A2; else pa = arc(A2, A1, -120, ease((u - .55) / .45));
        showB = false;
      } else {
        ttl = 'التبادل'; sub = 'كل واحد ياخذ كتاب من الثاني';
        const u = ease((t - c.te - .3) / 2.2); pa = arc(A1, A2, 150, u); pb = arc(A2, A1, -150, u);
      }
    } else if (c.type === 'handover') {
      ttl = 'يوم الموعد'; sub = 'تتقابلون وتسلّمون الكتاب'; pin = 1; showB = false;
      const u = ease((t - c.t0 - 1.0) / 2.0); pa = arc(A1, A2, 110, u);
    }
    C.querySelector('.ttl').textContent = ttl; C.querySelector('.sub').textContent = sub;
    const pinEl = $('pin'); pinEl.textContent = pin ? '📍 ' + c.place : ''; pinEl.style.opacity = pin;
    c._bA.style.transform = `translate(${pa[0]}px,${pa[1]}px) rotate(${(pa[0] - 400) / 40}deg)`;
    c._bB.style.transform = `translate(${pb[0]}px,${pb[1]}px) rotate(${(pb[0] - 400) / 40}deg)`;
    c._bB.style.opacity = showB ? 1 : 0;
  }

  // ---------- intro / end ----------
  function renderIntroEnd(t) {
    const I = P.intro;
    const io = clamp((t - .2) / .8) * (1 - clamp((t - I.out) / .7));
    $('intro').style.opacity = io;
    $('intro').style.transform = `translateY(${-easeOut(clamp((t - I.out) / .8)) * 160}px) scale(${.92 + .08 * easeOut((t - .2) / 1)})`;
    $('intro').querySelector('.logo').style.transform = `scale(${.6 + .4 * easeOut((t - .2) / .9)}) rotate(${(1 - easeOut((t - .2) / .9)) * -8}deg)`;
    const hero = $('hero');
    const ho = clamp((t - I.hero) / .8) * (1 - clamp((t - I.out) / .6));
    hero.style.opacity = ho; hero.style.transform = `translateY(${620 + 12 * Math.sin(t * 1.3)}px) scale(${.9 + .1 * easeOut((t - I.hero) / 1.2)})`;
    const E = P.end;
    const eo = clamp((t - E.t0) / .8);
    $('endcard').style.opacity = eo;
    $('endcard').style.transform = `translateY(${(1 - easeOut(eo)) * 60}px)`;
    const spans = $('endcard').querySelectorAll('.tag span');
    E.words.forEach((wt, k) => { spans[k].style.opacity = clamp((t - wt) / .35); spans[k].style.transform = `translateY(${(1 - easeOut((t - wt) / .5)) * 20}px)`; });
    $('fadeout').style.opacity = clamp((t - (TL.total - .8)) / .8);
    // background blobs drift
    $('b1').style.transform = `translate(${40 * Math.sin(t * .11)}px,${30 * Math.cos(t * .13)}px)`;
    $('b2').style.transform = `translate(${-50 * Math.sin(t * .09)}px,${40 * Math.sin(t * .12)}px)`;
    $('b3').style.transform = `translate(${30 * Math.cos(t * .1)}px,${-30 * Math.sin(t * .08)}px)`;
  }

  window.renderAt = function (t) {
    renderShots(t); renderOverlays(t);
    $('topfade').style.opacity = clamp((camAt(t).z - 1) / .3) * presence(t).o; renderCamera(t); renderTitle(t); renderLabel(t); renderSubs(t); renderConcept(t); renderIntroEnd(t);
  };
  // preload all images
  window.ready = (async () => {
    await document.fonts.ready;
    const srcs = new Set();
    for (const sh of P.shots) { const b = stInfo(sh.s); srcs.add(b.flat ? b.s.flat : b.s.content); if (!b.flat) srcs.add(b.s.chrome); for (const r of [...(sh.reveals || []), ...(sh.creveals || [])]) { const o = stInfo(r.s); srcs.add(o.flat ? o.s.flat : o.s.content); srcs.add(o.s.chrome || o.s.flat); } }
    srcs.add('cover_A_crop.jpg'); srcs.add('cover_B_crop.jpg');
    await Promise.all([...srcs].filter(Boolean).map(s => { const im = new Image(); im.src = s; return im.decode().catch(e => console.error('img', s)); }));
    for (const im of document.images) { try { await im.decode(); } catch (e) {} }
    window.__loaded = srcs.size;
  })();
})();
