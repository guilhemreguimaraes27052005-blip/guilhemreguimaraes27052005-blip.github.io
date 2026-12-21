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
     Hero → próxima seção: o nome explode em milhares de partículas
     (ligado à rolagem: voltando a rolagem, as partículas se remontam)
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
    let parts = null, dpr = 1, vw = 0, vh = 0, pending = false, shown = false;

    const rand = (a, b) => a + Math.random() * (b - a);
    const size = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      vw = innerWidth; vh = innerHeight;
      cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr);
    };

    // desenha cada letra num canvas de rascunho e transforma os pixels em partículas
    const build = () => {
      const tr = heroTitle.getBoundingClientRect();
      const ox = tr.left + scrollX, oy = tr.top + scrollY;
      const PAD = 60;
      const w = Math.ceil(tr.width + PAD * 2), h = Math.ceil(tr.height + PAD * 2);
      const oc = document.createElement('canvas');
      oc.width = w; oc.height = h;
      const o = oc.getContext('2d');
      o.fillStyle = '#fff';
      o.textBaseline = 'alphabetic';
      heroTitle.querySelectorAll('.char').forEach((ch) => {
        const cs = getComputedStyle(ch);
        o.font = `${cs.fontStyle} 300 ${cs.fontSize} ${cs.fontFamily}`;
        const m = o.measureText(ch.textContent);
        const A = m.fontBoundingBoxAscent, D = m.fontBoundingBoxDescent;
        // posição real da letra (sem as animações), relativa ao título
        let x = 0, y = 0, el = ch;
        while (el && el !== heroTitle) { x += el.offsetLeft; y += el.offsetTop; el = el.offsetParent; }
        const top = y + (ch.offsetHeight - (A + D)) / 2 + A;
        o.fillText(ch.textContent, x + PAD, top + PAD);
      });
      const data = o.getImageData(0, 0, w, h).data;
      const step = tr.width > 700 ? 3 : 2;
      const cxm = w / 2, cym = h / 2;
      const list = [];
      for (let y = 0; y < h; y += step) {
        for (let x = 0; x < w; x += step) {
          if (data[(y * w + x) * 4 + 3] < 120) continue;
          const dx = x - cxm, dy = y - cym;
          const ang = Math.atan2(dy, dx) + rand(-.55, .55);
          const dist = rand(260, 1100) * (tr.width > 700 ? 1 : .6);
          const r = Math.hypot(dx / w, dy / h);                 // 0 no centro → ~0.7 nas pontas
          list.push({
            x: ox - PAD + x, y: oy - PAD + y,
            vx: Math.cos(ang) * dist, vy: Math.sin(ang) * dist - rand(80, 420),
            s: step * rand(.7, 1.45), spin: rand(-1, 1),
            d: Math.min(.32, r * .38 + rand(0, .1)),           // explode do centro para fora
            wob: rand(0, Math.PI * 2),
          });
        }
      }
      parts = list;
    };

    const ease = (t) => 1 - Math.pow(1 - t, 3);
    const render = () => {
      pending = false;
      const p = Math.max(0, Math.min(1, scrollY / (heroEl.offsetHeight * .55)));
      if (p <= 0.001) {
        if (shown) { cx.clearRect(0, 0, cv.width, cv.height); cv.style.opacity = '0'; heroTitle.style.opacity = ''; sides.forEach((s) => (s.style.opacity = '')); shown = false; }
        return;
      }
      if (!parts) build();
      if (!shown) { cv.style.opacity = '1'; shown = true; }
      heroTitle.style.opacity = String(Math.max(0, 1 - p / .06));   // o texto some suavemente enquanto as partículas assumem
      sides.forEach((s) => (s.style.opacity = String(Math.max(0, 1 - p * 2.2))));
      cx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cx.clearRect(0, 0, vw, vh);
      cx.fillStyle = '#e8e5de';
      const fadeIn = Math.min(1, p / .04);
      const sy = scrollY, sx = scrollX;
      for (let i = 0; i < parts.length; i++) {
        const t = parts[i];
        const q = Math.max(0, Math.min(1, (p - t.d) / (1 - t.d)));
        const e = ease(q);
        const a = (1 - Math.pow(q, 1.3)) * fadeIn;
        if (a <= 0.01) continue;
        const x = t.x + t.vx * e + Math.sin(t.wob + q * 7) * 24 * q - sx;
        const y = t.y + t.vy * e + 260 * q * q - sy;           // leve gravidade no fim
        if (y < -20 || y > vh + 20 || x < -20 || x > vw + 20) continue;
        const sz = t.s * (1 - .45 * q);
        cx.globalAlpha = a;
        if (q > 0.02 && t.spin > .4) {                          // alguns pedaços giram
          cx.save(); cx.translate(x, y); cx.rotate(t.spin * q * 6); cx.fillRect(-sz / 2, -sz / 2, sz, sz * 1.6); cx.restore();
        } else {
          cx.fillRect(x, y, sz, sz);
        }
      }
      cx.globalAlpha = 1;
    };
    const queue = () => { if (!pending) { pending = true; requestAnimationFrame(render); } };
    size();
    addEventListener('scroll', queue, { passive: true });
    let rt;
    addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { size(); parts = null; queue(); }, 150); });
    if (document.fonts) document.fonts.ready.then(() => { parts = null; queue(); });
    queue();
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
