(() => {
  const root = document.documentElement;

  /* ------------------------------------------------------------------
     Abrindo direto do disco (file://): links de pasta apontam para index.html
  ------------------------------------------------------------------ */
  if (location.protocol === 'file:') {
    document.querySelectorAll('a[href]').forEach((a) => {
      const href = a.getAttribute('href');
      if (/^(?:[a-z]+:|#|\/\/)/i.test(href)) return;
      const [path, hash] = href.split('#');
      if (path === '' ) return;
      if (path.endsWith('/') || path === '.' ) a.setAttribute('href', (path === '.' ? './' : path) + 'index.html' + (hash ? '#' + hash : ''));
    });
  }
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ------------------------------------------------------------------
     Abertura: letras do hero + textos laterais
  ------------------------------------------------------------------ */
  const startSite = () => {
    root.classList.add('is-loaded');
    document.querySelectorAll('.split[data-split="mount"]').forEach((el) => el.classList.add('is-in'));
  };

  /* ------------------------------------------------------------------
     Abertura animada (só na home, ao entrar no site)
     contador + barra · mockups passando · nome subindo letra a letra ·
     cortina subindo e revelando a página
  ------------------------------------------------------------------ */
  const intro = document.getElementById('intro');
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const runIntro = async () => {
    const count = intro.querySelector('.intro__count');
    const bar = intro.querySelector('.intro__bar');
    const strips = [...count.querySelectorAll('.odo__strip')];
    // mockups desenhados num canvas (não contam como "maior elemento" no PageSpeed)
    const canvas = intro.querySelector('.intro__canvas');
    const ctx = canvas.getContext('2d');
    const dpr = 1;   // resolução 1x basta para mockups que passam rápido e deixa a abertura leve
    const fit = () => { const r = canvas.getBoundingClientRect(); canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr); };
    fit();
    const imgs = canvas.dataset.srcs.split(',').map((src) => { const im = new Image(); im.decoding = 'async'; im.src = src; return im; });
    let shown = 0, shownAt = performance.now(), lastDraw = 0;
    const draw = (now) => {
      const im = imgs[shown];
      if (!im.complete || !im.naturalWidth) return;
      if (now - lastDraw < 32) return;   // ~30 quadros/s no zoom
      lastDraw = now;
      const W = canvas.width, H = canvas.height;
      const z = 1 + .12 * Math.pow(1 - Math.min(1, (now - shownAt) / 900), 3);   // leve zoom-out a cada troca
      const s = Math.max(W / im.naturalWidth, H / im.naturalHeight) * z;
      const w = im.naturalWidth * s, h = im.naturalHeight * s;
      ctx.drawImage(im, (W - w) / 2, (H - h) / 2, w, h);
    };
    // espera as fontes (no máx. 1s) para o nome não "piscar"
    await Promise.race([document.fonts ? document.fonts.ready : Promise.resolve(), wait(500)]);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    intro.classList.add('is-on');

    const DUR = 2000, t0 = performance.now();
    const ease = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    let lastSwap = t0 + 350;
    await new Promise((done) => {
      const tick = (now) => {
        const t = Math.min(1, (now - t0) / DUR);
        const v = Math.round(ease(t) * 100);
        const digits = String(v).padStart(3, '0');
        if (digits !== count.dataset.v) {
          count.dataset.v = digits;
          strips.forEach((el, i) => el.style.setProperty('--d', digits[i]));
        }
        bar.style.setProperty('--p', ease(t));
        if (now - lastSwap > 170 && t < .95) {
          const next = (shown + 1) % imgs.length;
          if (imgs[next].complete) { shown = next; shownAt = now; }
          lastSwap = now;
        }
        draw(now);
        t < 1 ? requestAnimationFrame(tick) : done();
      };
      requestAnimationFrame(tick);
    });

    await wait(150);
    // mockups crescem e se dissolvem; contador e rótulos somem
    intro.classList.add('is-out');
    await wait(260);

    // o nome voa até a posição exata do título da hero (cada linha para a sua linha)
    const masks = [...intro.querySelectorAll('.intro__mask')];
    const title = document.querySelector('.hero__title');
    const targets = title ? [title.querySelector('.word'), title.querySelector('.hero__role .word')] : [];
    masks.forEach((m, i) => {
      const from = m.querySelector('.intro__ch');
      const to = targets[i];
      if (!from || !to) return;
      const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
      m.style.setProperty('--dx', `${b.left - a.left}px`);
      m.style.setProperty('--dy', `${b.bottom - a.bottom}px`);
    });
    intro.classList.add('is-fly');
    await wait(1080);

    // pouso: o título da hero aparece pronto por baixo e a abertura se desfaz
    root.classList.add('intro-handoff');
    root.classList.remove('is-intro');
    startSite();
    intro.classList.add('is-fade');
    await wait(420);
    intro.remove();
  };

  if (intro && root.classList.contains('has-intro')) {
    runIntro().catch(() => { intro.remove(); root.classList.remove('is-intro'); startSite(); });
  } else {
    if (intro) intro.remove();
    requestAnimationFrame(() => requestAnimationFrame(startSite));
  }

  /* ------------------------------------------------------------------
     Faixa de serviços: anda sozinha e acelera / inverte com a rolagem
  ------------------------------------------------------------------ */
  const track = document.querySelector('.marquee__track');
  if (track && !reduceMotion) {
    const group = track.children[0];
    let x = 0, dir = -1, boost = 0, lastY = scrollY, lastT = performance.now(), visible = true, running = false;
    const BASE = 55; // px por segundo
    const step = (now) => {
      const dt = Math.min(.05, (now - lastT) / 1000); lastT = now;
      const dy = scrollY - lastY; lastY = scrollY;
      if (dy) { dir = dy > 0 ? -1 : 1; boost = Math.min(900, boost + Math.abs(dy) * 6); }
      boost *= .92;
      const w = group.offsetWidth;
      x += dir * (BASE + boost) * dt;
      if (x <= -w) x += w;
      if (x > 0) x -= w;
      track.style.transform = `translate3d(${x}px,0,0)`;
      if (visible) requestAnimationFrame(step); else running = false;
    };
    const go = () => { if (!running) { running = true; lastT = performance.now(); lastY = scrollY; requestAnimationFrame(step); } };
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) go(); }).observe(track);
    }
    go();
  }

  /* ------------------------------------------------------------------
     Revelação ao rolar (uma vez)
  ------------------------------------------------------------------ */
  const observe = (selector, threshold) => {
    const els = document.querySelectorAll(selector);
    if (!('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('is-in'));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    }, { threshold });
    els.forEach((el) => io.observe(el));
  };
  observe('.reveal', 0.15);
  observe('.split[data-split="view"]', 0.3);

  /* ------------------------------------------------------------------
     Hero → resto do site: o nome explode, os pedaços caem pela página
     e se acumulam em cima dos cards, imagens, títulos e textos.
  ------------------------------------------------------------------ */
  const heroTitle = document.querySelector('.hero__title');
  const heroEl = document.querySelector('.hero');
  if (heroTitle && heroEl && !reduceMotion && 'getContext' in document.createElement('canvas')) {
    const cv = document.createElement('canvas');
    cv.className = 'shatter';
    cv.setAttribute('aria-hidden', 'true');
    document.body.appendChild(cv);
    const cx = cv.getContext('2d');
    const sides = heroEl.querySelectorAll('.hero__left, .hero__right');
    const COLOR = '#e8e5de';
    const rand = (a, b) => a + Math.random() * (b - a);
    let dpr = 1, vw = 0, vh = 0, small = false;
    let exploded = false, running = false, pending = false;
    let grains = [];            // pedaços em movimento (coordenadas do documento)
    let landed = [];            // pedaços pousados {s, c, h, sz, jx}
    let surfaces = [];          // superfícies onde a areia acumula
    let lastSurvey = 0;

    const size = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      vw = innerWidth; vh = innerHeight; small = vw < 810;
      cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr);
    };

    /* ---------- superfícies: topo de imagens, cards, botões e de cada linha de texto ---------- */
    // caixas com borda/imagem visível (a areia pousa na linha de cima) e linhas de texto (pousa em cima das letras)
    const BOX = '.sec-head, .card__img, .marquee, .about__portrait, .btn, .bar, .step__line, .cols';
    const TEXT = '.sec-head .label, .sec-head .body, .card__title, .card__meta .body, .lead, .steps__label, .step__title, .step__text, .cta .kicker, .cta .display-2, .col .mono, .col__text, .col__list a, .about__figure figcaption';
    const visible = (el) => {
      const r = el.closest('.reveal, .split');
      return !r || r.classList.contains('is-in');
    };
    const lineRects = (el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      const rows = [];
      for (const r of range.getClientRects()) {
        if (r.width < 2 || r.height < 2) continue;
        const row = rows.find((q) => Math.abs(q.top - r.top) < r.height * .5);
        if (row) { row.left = Math.min(row.left, r.left); row.right = Math.max(row.right, r.right); row.top = Math.min(row.top, r.top); row.h = Math.max(row.h, r.height); }
        else rows.push({ left: r.left, right: r.right, top: r.top, h: r.height });
      }
      return rows.map((q) => ({ left: q.left, top: q.top + q.h * .1, width: q.right - q.left }));   // .2: aproxima do topo das letras
    };
    const survey = () => {
      const sy = scrollY, sx = scrollX, keyed = new Map(surfaces.map((s) => [s.key, s]));
      const next = [];
      const add = (key, r, catchP) => {
        if (r.width < 6) return;
        const bin = small ? 2.5 : 3;
        let s = keyed.get(key);
        const n = Math.max(1, Math.ceil(r.width / bin));
        if (!s || s.cols.length !== n) s = { key, cols: new Float32Array(n), sm: new Float32Array(n), bin, noise: Float32Array.from({ length: n }, () => Math.random()), dirty: true };
        s.l = r.left + sx; s.t = r.top + sy; s.w = r.width; s.p = catchP;
        next.push(s);
      };
      document.querySelectorAll(BOX).forEach((el, i) => { if (visible(el)) add('b' + i, el.getBoundingClientRect(), .3); });
      document.querySelectorAll(TEXT).forEach((el, i) => { if (visible(el)) lineRects(el).forEach((r, k) => add(`t${i}.${k}`, r, .42)); });
      // chão: fim da página (pega tudo que sobrou)
      const page = document.querySelector('.page').getBoundingClientRect();
      add('floor', { left: page.left + 22, top: page.bottom - (small ? 12 : 22), width: page.width - 44 }, 1);
      next.sort((a, b) => a.t - b.t);
      // descarta pilhas de superfícies que deixaram de existir
      const alive = new Set(next);
      if (landed.length) landed = landed.filter((g) => alive.has(g.s));
      surfaces = next;
      lastSurvey = performance.now();
    };

    /* ---------- explosão: as letras viram pedaços com velocidade ---------- */
    const explode = () => {
      const tr = heroTitle.getBoundingClientRect();
      const ox = tr.left + scrollX, oy = tr.top + scrollY;
      const PAD = 60;
      const w = Math.ceil(tr.width + PAD * 2), h = Math.ceil(tr.height + PAD * 2);
      const oc = document.createElement('canvas');
      oc.width = w; oc.height = h;
      const o = oc.getContext('2d');
      o.fillStyle = '#fff';
      heroTitle.querySelectorAll('.char').forEach((ch) => {
        const cs = getComputedStyle(ch);
        o.font = `${cs.fontStyle} 300 ${cs.fontSize} ${cs.fontFamily}`;
        const m = o.measureText(ch.textContent);
        const A = m.fontBoundingBoxAscent, D = m.fontBoundingBoxDescent;
        let x = 0, y = 0, el = ch;
        while (el && el !== heroTitle) { x += el.offsetLeft; y += el.offsetTop; el = el.offsetParent; }
        o.fillText(ch.textContent, x + PAD, y + (ch.offsetHeight - (A + D)) / 2 + A + PAD);
      });
      const data = o.getImageData(0, 0, w, h).data;
      const step = tr.width > 700 ? 3 : 2;
      const pts = [];
      for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) if (data[(y * w + x) * 4 + 3] > 120) pts.push([x, y]);
      const keep = small ? 1800 : 4200;                  // pedaços que vão cair e acumular
      const cxm = w / 2, cym = h / 2, k = Math.min(1, keep / pts.length), scale = small ? .55 : 1;
      for (const [x, y] of pts) {
        const ang = Math.atan2(y - cym, x - cxm) + rand(-.6, .6);
        const sp = rand(120, 820) * scale;
        grains.push({
          x: ox - PAD + x, y: oy - PAD + y,
          vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - rand(150, 520) * scale,
          sz: step * rand(.75, 1.3), wob: rand(0, 6.28), vt: rand(230, 520),
          life: Math.random() < k ? Infinity : rand(.5, 1.4),   // o resto vira poeira e some no ar
          age: 0, spin: rand(-1, 1),
        });
      }
      heroTitle.style.transition = 'opacity .12s';
      heroTitle.style.opacity = '0';
      exploded = true;
      survey();
      start();
    };

    /* ---------- física: gravidade, balanço, pouso e deslizamento ---------- */
    const MAX_LANDED = () => (small ? 3000 : 9000);
    const land = (g, s) => {
      let c = Math.floor((g.x - s.l) / s.bin);
      const n = s.cols.length, sz = g.sz;
      const REPOSE = sz * .8;                             // inclinação máxima do monte (como areia)
      for (let k = 0; k < 60; k++) {                      // escorrega para o vizinho mais baixo
        const here = s.cols[c];
        if ((c === 0 || c === n - 1) && here > REPOSE * 2 && Math.random() < .6) return false;   // cai pela borda
        const L = c > 0 ? s.cols[c - 1] : 1e9, R = c < n - 1 ? s.cols[c + 1] : 1e9;
        const goL = here - L > REPOSE, goR = here - R > REPOSE;
        if (goL && goR) c += Math.random() < .5 ? -1 : 1;
        else if (goL) c--; else if (goR) c++; else break;
      }
      const hh = s.cols[c];
      s.cols[c] += sz * 1.25;                              // cada pedaço vale um punhado de areia
      if (c > 0) s.cols[c - 1] += sz * .6;
      if (c < n - 1) s.cols[c + 1] += sz * .6;
      if (c > 1) s.cols[c - 2] += sz * .2;
      if (c < n - 2) s.cols[c + 2] += sz * .2;
      s.dirty = true;
      landed.push({ s, c, h: hh, sz, jx: rand(-s.bin * .6, s.bin * .6) });
      return true;
    };
    const findLower = (y) => { let lo = 0, hi = surfaces.length; while (lo < hi) { const m = (lo + hi) >> 1; if (surfaces[m].t < y) lo = m + 1; else hi = m; } return lo; };

    let last = 0;
    const tick = (now) => {
      const dt = Math.min(.033, (now - last) / 1000 || .016); last = now;
      if (now - lastSurvey > 700) survey();
      const G = 1500, full = landed.length >= MAX_LANDED();
      const out = [];
      for (const g of grains) {
        g.age += dt;
        if (g.age > g.life) continue;
        g.vy = Math.min(g.vt, g.vy + G * dt);
        g.vx *= 1 - 1.6 * dt;
        const nx = g.x + (g.vx + Math.sin(g.age * 2.6 + g.wob) * 38) * dt;
        const ny = g.y + g.vy * dt;
        let done = false;
        if (g.vy > 0 && g.life === Infinity) {
          for (let i = findLower(g.y - 60); i < surfaces.length; i++) {
            const s = surfaces[i];
            if (s.t > ny + 60) break;
            if (nx < s.l || nx > s.l + s.w) continue;
            const c = Math.floor((nx - s.l) / s.bin), top = s.t - s.cols[c];
            if (g.y <= top && ny >= top) {
              if (g.passed === s) continue;
              g.passed = s;
              if (Math.random() > s.p) continue;      // parte atravessa e segue caindo
              g.x = nx;
              if (full) { done = true; break; }
              if (land(g, s)) { done = true; break; }
              g.vx = (c < s.cols.length / 2 ? -1 : 1) * rand(40, 90); // escorregou pela borda
            }
          }
        }
        if (done) continue;
        g.x = nx; g.y = ny;
        if (g.y > document.documentElement.scrollHeight + 40) continue;
        out.push(g);
      }
      grains = out;
      draw();
      if (grains.length) requestAnimationFrame(tick); else { running = false; survey(); draw(); }
    };
    const start = () => { if (!running) { running = true; last = performance.now(); requestAnimationFrame(tick); } };

    const draw = () => {
      const sy = scrollY, sx = scrollX;
      cx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cx.clearRect(0, 0, vw, vh);
      cx.fillStyle = COLOR;
      // montes de areia: silhueta suave + grãos soltos na borda
      for (const s of surfaces) {
        const top = s.t - sy;
        if (top < -60 || top - 80 > vh) continue;
        const n = s.cols.length;
        if (s.dirty) {                                    // suaviza o perfil do monte
          const a = s.sm; a.set(s.cols);
          for (let pass = 0; pass < 2; pass++) for (let i = 1; i < n - 1; i++) a[i] = (a[i - 1] + a[i] * 2 + a[i + 1]) / 4;
          s.dirty = false;
          s.has = a.some((v) => v > .3);
        }
        if (!s.has) continue;
        const x0 = s.l - sx, a = s.sm;
        cx.globalAlpha = .9;
        cx.beginPath();
        cx.moveTo(x0, top);
        for (let i = 0; i < n; i++) cx.lineTo(x0 + (i + .5) * s.bin, top - a[i]);
        cx.lineTo(x0 + s.w, top);
        cx.closePath();
        cx.fill();
        cx.globalAlpha = .75;
        for (let i = 0; i < n; i += 2) {                  // textura de grãos no topo
          if (a[i] < .6) continue;
          const nz = s.noise[i];
          const gs = 1.2 + nz * 1.8;
          cx.fillRect(x0 + i * s.bin + nz * 2, top - a[i] - gs * .5 + nz, gs, gs);
        }
      }
      for (const g of grains) {
        const x = g.x - sx, y = g.y - sy;
        if (y < -10 || y > vh + 10 || x < -10 || x > vw + 10) continue;
        cx.globalAlpha = g.life === Infinity ? 1 : Math.max(0, 1 - g.age / g.life);
        if (g.spin > .45 && g.age < 2.5) {
          cx.save(); cx.translate(x, y); cx.rotate(g.spin * g.age * 5); cx.fillRect(-g.sz / 2, -g.sz / 2, g.sz, g.sz * 1.7); cx.restore();
        } else cx.fillRect(x, y, g.sz, g.sz);
      }
      cx.globalAlpha = 1;
    };

    /* ---------- rolagem: dispara a explosão; no topo o nome se remonta ---------- */
    const onScroll = () => {
      pending = false;
      const p = Math.max(0, Math.min(1, scrollY / (heroEl.offsetHeight * .5)));
      sides.forEach((el) => (el.style.opacity = p > 0 ? String(Math.max(0, 1 - p * 2.2)) : ''));
      if (!exploded && scrollY > 30 && root.classList.contains('is-loaded')) explode();
      else if (exploded && scrollY < 4) {
        exploded = false;
        heroTitle.style.transition = 'opacity .8s';
        heroTitle.style.opacity = '';
      }
      if (!running) draw();
    };
    size();
    cv.style.opacity = '1';
    addEventListener('scroll', () => { if (!pending) { pending = true; requestAnimationFrame(onScroll); } }, { passive: true });
    let rt;
    addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { size(); landed = []; surfaces = []; survey(); draw(); }, 200); });
  }

  /* ------------------------------------------------------------------
     Vídeos dos projetos: carregam e tocam só quando aparecem na tela
  ------------------------------------------------------------------ */
  const videos = document.querySelectorAll('.showcase__video');
  if (videos.length && 'IntersectionObserver' in window) {
    const vio = new IntersectionObserver((entries) => {
      entries.forEach(({ target: v, isIntersecting }) => {
        if (isIntersecting) {
          const s = v.querySelector('source[data-src]');
          if (s) { s.src = s.dataset.src; s.removeAttribute('data-src'); v.load(); }
          if (!reduceMotion) v.play().catch(() => {});
        } else if (!v.paused) v.pause();
      });
    }, { threshold: 0.25 });
    videos.forEach((v) => vio.observe(v));
  }

  /* ------------------------------------------------------------------
     Menu mobile
  ------------------------------------------------------------------ */
  const nav = document.getElementById('nav');
  const toggle = nav.querySelector('.nav__toggle');
  const CLOSED = 62;
  const mqPhone = window.matchMedia('(max-width: 809.98px)');

  const setMenu = (open) => {
    nav.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    nav.style.height = open ? nav.scrollHeight + 'px' : CLOSED + 'px';
  };
  toggle.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));
  nav.querySelectorAll('.nav__links a').forEach((a) => a.addEventListener('click', () => {
    if (mqPhone.matches) setMenu(false);
  }));
  mqPhone.addEventListener('change', () => {
    nav.classList.remove('is-open');
    toggle.setAttribute('aria-expanded', 'false');
    nav.style.height = '';
  });

  /* ------------------------------------------------------------------
     Image Trail (rastro de imagens seguindo o mouse no hero)
     imageWidth 100 · spacing 60 · lifetime .9s · max 9 · tilt 6
  ------------------------------------------------------------------ */
  const trail = document.getElementById('trail');
  if (!trail || reduceMotion) return;

  const IMAGES = Array.from({ length: 9 }, (_, i) => `assets/trail/trail-${i + 1}.jpg`);
  const SPACING = 60, LIFETIME = 900, MAX = 9, TILT = 6;

  // Mola (stiffness 380, damping 30, mass .6) convertida em easing linear()
  const springEasing = (() => {
    const k = 380, c = 30, m = 0.6, dt = 1 / 600;
    let x = 0, v = 0, t = 0;
    const pts = [];
    while (t < 2) {
      const a = (-k * (x - 1) - c * v) / m;
      v += a * dt; x += v * dt; t += dt;
      pts.push([t, x]);
      if (Math.abs(x - 1) < 0.0005 && Math.abs(v) < 0.01) break;
    }
    const dur = t;
    const step = Math.max(1, Math.floor(pts.length / 40));
    const stops = ['0'];
    for (let i = step; i < pts.length; i += step) stops.push(`${pts[i][1].toFixed(4)} ${(pts[i][0] / dur * 100).toFixed(2)}%`);
    stops.push('1');
    const easing = `linear(${stops.join(', ')})`;
    const ok = typeof CSS !== 'undefined' && CSS.supports && CSS.supports('transition-timing-function', easing);
    return { easing: ok ? easing : 'cubic-bezier(.2, .9, .3, 1)', duration: dur * 1000 };
  })();

  // Pré-carrega as imagens
  IMAGES.forEach((src) => { const im = new Image(); im.src = src; });

  let last = null, count = 0;
  const live = [];

  const removeItem = (item) => {
    const i = live.indexOf(item);
    if (i === -1) return;
    live.splice(i, 1);
    clearTimeout(item.timer);
    const anim = item.el.animate(
      [
        { opacity: getComputedStyle(item.el).opacity, transform: item.el.style.transform },
        { opacity: 0, transform: `translate(-50%, -50%) scale(.85) rotate(${item.rot}deg)` }
      ],
      { duration: 350, easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'forwards' }
    );
    anim.onfinish = () => item.el.remove();
  };

  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const r = trail.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    if (x < 0 || y < 0 || x > r.width || y > r.height) { last = null; return; }
    if (last && Math.hypot(x - last.x, y - last.y) < SPACING) return;
    last = { x, y };

    const id = count++;
    const rot = (Math.random() * 2 - 1) * TILT;
    const el = document.createElement('div');
    el.className = 'trail__item';
    el.style.left = x + 'px';
    el.style.top = y + 'px';
    el.style.transform = `translate(-50%, -50%) scale(1) rotate(${rot}deg)`;
    const img = document.createElement('img');
    img.src = IMAGES[id % IMAGES.length];
    img.alt = '';
    img.draggable = false;
    el.appendChild(img);
    trail.appendChild(el);

    el.animate(
      [
        { opacity: 0, transform: `translate(-50%, -50%) scale(.6) rotate(${rot * 1.8}deg)` },
        { opacity: 1, transform: `translate(-50%, -50%) scale(1) rotate(${rot}deg)` }
      ],
      { duration: springEasing.duration, easing: springEasing.easing }
    );

    const item = { el, rot };
    item.timer = setTimeout(() => removeItem(item), LIFETIME);
    live.push(item);
    while (live.length > MAX) removeItem(live[0]);
  }, { passive: true });
})();
