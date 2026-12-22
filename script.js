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
    root.classList.remove('intro-handoff');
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
      track.style.transform = `translate3d(${x}px,0,0) skewX(${-fx.skew}deg)`;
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
     Coreografia de rolagem: cada seção "monta" na tela conforme a rolagem
     (caixas, linhas, imagens e letras). Ligada à rolagem, com inércia.
  ------------------------------------------------------------------ */
  const fx = { skew: 0 };
  if (!reduceMotion && 'requestAnimationFrame' in window) {
    root.classList.add('fx');
    const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
    const easeOut = (t) => 1 - Math.pow(1 - t, 3);
    const easeIO = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const seed = (i) => { const x = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return x - Math.floor(x); };
    let vh = innerHeight, small = innerWidth < 810, cur = scrollY, lastCur = cur, running = false, items = [];

    const vwN = () => innerWidth;
    const it0 = (v) => !!(v && v.querySelector('source[src]'));
    const docTop = (el) => { let t = 0; while (el) { t += el.offsetTop; el = el.offsetParent; } return t; };
    // quebra o texto em palavras dentro de máscaras (para subir "de dentro" da linha)
    const maskWords = (el) => {
      if (!el || el.dataset.fxSplit) return [];
      el.dataset.fxSplit = '1';
      const out = [];
      const walk = (node) => {
        [...node.childNodes].forEach((n) => {
          if (n.nodeType === 3) {
            const frag = document.createDocumentFragment();
            n.textContent.split(/(\s+)/).forEach((part) => {
              if (!part) return;
              if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
              const m = document.createElement('span'); m.className = 'mw-mask';
              const w = document.createElement('span'); w.className = 'mw'; w.textContent = part;
              m.appendChild(w); frag.appendChild(m); out.push(w);
            });
            n.replaceWith(frag);
          } else if (n.nodeType === 1 && !n.classList.contains('icon')) walk(n);
        });
      };
      walk(el);
      return out;
    };
    // palavras soltas (para o texto que "acende" palavra por palavra)
    const splitWords = (el) => {
      const out = [];
      const walk = (node) => {
        [...node.childNodes].forEach((n) => {
          if (n.nodeType === 3) {
            const frag = document.createDocumentFragment();
            n.textContent.split(/(\s+)/).forEach((part) => {
              if (!part) return;
              if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
              const w = document.createElement('span'); w.className = 'w'; w.textContent = part;
              frag.appendChild(w); out.push(w);
            });
            n.replaceWith(frag);
          } else if (n.nodeType === 1) walk(n);
        });
      };
      walk(el);
      return out;
    };

    const handled = new Set();
    const build = () => {
      vh = innerHeight; small = innerWidth < 810;
      items = [];
      const add = (el, kind, extra = {}) => { if (!el) return; handled.add(el); items.push({ el, kind, top: docTop(el), h: el.offsetHeight, last: -1, ...extra }); };

      // HERO (home): nome se dispersa em profundidade, a hero recua como um cartão
      const hero = document.querySelector('.stage > .hero');
      if (hero) {
        const chars = [...hero.querySelectorAll('.hero__title .char')];
        const line2 = new Set(hero.querySelectorAll('.hero__role .char'));
        const idx = new Map();
        [chars.filter((c) => !line2.has(c)), chars.filter((c) => line2.has(c))].forEach((arr) => {
          const mid = (arr.length - 1) / 2;
          arr.forEach((c, i) => idx.set(c, { off: i - mid }));
        });
        const video = hero.querySelector('.hero__video');
        add(hero, 'hero', {
          chars, line2, idx, sides: [...hero.querySelectorAll('.hero__left, .hero__right')],
          reel: hero.querySelector('.hero__reel'), video, label: hero.querySelector('.hero__reel-label'),
          runway: document.querySelector('.hero-runway'), loaded: it0(video),
          poster: hero.querySelector('.hero__poster'),
          // Safari pode deixar vídeo recortado preto: lá fica só a imagem
          noVideo: /^((?!chrome|chromium|android|crios|fxios|edg).)*safari/i.test(navigator.userAgent),
        });
      }
      // cabeçalhos das outras páginas: título se dispersa ao sair
      document.querySelectorAll('.phead, .whead, .ahead').forEach((el) => add(el, 'head', { chars: [...el.querySelectorAll('.split .char')], sides: [...el.querySelectorAll('.phead__side, .whead__side, .metaline')] }));

      // títulos de seção: palavras sobem da máscara e a linha se desenha
      document.querySelectorAll('.sec-head').forEach((el) => {
        const words = el._fxWords || (el._fxWords = [...maskWords(el.querySelector('.label')), ...maskWords(el.querySelector('.sec-head__right .body'))]);
        add(el, 'sechead', { words, rule: el.querySelector('.sec-head__rule') });
      });

      // cards: entram em 3D como páginas se abrindo; imagem revela e ganha parallax
      document.querySelectorAll('.grid__cell').forEach((cell) => {
        const row = cell.parentElement;
        add(cell, 'cell', {
          left: cell === row.firstElementChild,
          row, firstInRow: cell === row.firstElementChild,
          box: cell.querySelector('.card__img'), img: cell.querySelector('.card__img img'), meta: cell.querySelector('.card__meta'),
        });
      });

      // faixa de serviços: inclina com a velocidade (ver marquee)
      // SOBRE: foto revela de baixo para cima, texto acende palavra por palavra, etapas em cascata
      const portrait = document.querySelector('.about__portrait');
      if (portrait) add(portrait, 'portrait', { img: portrait.querySelector('img'), cap: document.querySelector('.about__figure figcaption') });
      const lead = document.querySelector('.about .lead');
      if (lead) add(lead, 'lead', { words: lead._fxWords || (lead._fxWords = splitWords(lead)) });
      document.querySelectorAll('.steps__label').forEach((el) => add(el, 'rise'));
      document.querySelectorAll('.step').forEach((el, i) => add(el, 'step', { i, line: el.querySelector('.step__line') }));

      // RODAPÉ: letras vêm de longe e se juntam; botão surge
      document.querySelectorAll('.cta').forEach((el) => add(el, 'cta', {
        chars: [...el.querySelectorAll('.split .char')], kicker: el.querySelector('.kicker'), btn: el.querySelector('.btn'),
      }));
      document.querySelectorAll('.col').forEach((el, i) => add(el, 'col', { i }));

      // imagens grandes das páginas de projeto: moldura abre + zoom de profundidade
      document.querySelectorAll('.lead-img .wimg, .showcase__frame, .fig .wimg, .next__figure .wimg').forEach((el) => add(el, 'media', { img: el.querySelector('img, video') }));

      // tudo o mais que antes só "aparecia": sobe suave com a rolagem
      document.querySelectorAll('.reveal').forEach((el) => {
        if (handled.has(el) || el.closest('.grid__cell') || el.classList.contains('lead') || el.classList.contains('step')) return;
        if (el.matches('.sec-head, .steps__label, .about__figure')) return;
        add(el, 'rise');
      });
      document.querySelectorAll('.about__figure').forEach((el) => { el.style.opacity = '1'; });
      items.forEach((it) => (it.last = -1));
    };

    // progresso de entrada: topo do elemento indo de "a" a "b" (fração da altura da tela)
    const enter = (it, a = 1, b = .55) => clamp((vh * a - (it.top - cur)) / (vh * (a - b)));
    const through = (it) => clamp((cur + vh - it.top) / (vh + it.h));

    const render = () => {
      const k = small ? .55 : 1;
      for (const it of items) {
        const el = it.el;
        // ignora o que está longe da tela
        if (it.kind !== 'hero' && it.kind !== 'head' && (it.top - cur > vh * 1.3 || it.top + it.h - cur < -vh * .6)) continue;
        switch (it.kind) {
          case 'hero': {
            // fase 1 (pista): o nome se abre e o vídeo de um projeto cresce do centro até a hero inteira
            // fase 2: a seção de projetos sobe por cima e a hero recua levemente
            const run = it.runway ? it.runway.offsetHeight : it.h;
            const p = clamp(cur / run), p2 = clamp((cur - run) / (it.h * .9));
            const key = p + p2 * 3;
            if (Math.abs(key - it.last) < .0003) break; it.last = key;
            if (p <= .0005) {
              el.style.transform = el.style.opacity = '';
              it.chars.forEach((c) => { c.style.transform = c.style.opacity = c.style.transition = ''; });
              it.sides.forEach((s) => { s.style.transform = s.style.opacity = s.style.transition = ''; });
              if (it.reel) it.reel.style.clipPath = '';
              if (it.video && !it.video.paused) it.video.pause();
              break;
            }
            // imagem do projeto sempre por trás (nunca fica tela preta);
            // o vídeo só aparece por cima quando realmente começa a tocar
            if (it.poster && !it.poster.src) it.poster.src = it.poster.dataset.src;
            if (it.video && !it.noVideo) {
              if (!it.loaded) {
                it.loaded = true;
                const src = it.video.querySelector('source[data-src]');
                it.video.addEventListener('playing', () => it.video.classList.add('is-playing'));
                if (src) { src.src = src.dataset.src; src.removeAttribute('data-src'); it.video.load(); }
              }
              if (p2 < 1 && it.video.paused) it.video.play().catch(() => {});
              if (p2 >= 1 && !it.video.paused) it.video.pause();
            }
            // nome: as linhas se afastam e as letras se espaçam
            const o = easeIO(clamp(p / .7));
            it.chars.forEach((c, i) => {
              const line = it.line2.has(c) ? 1 : -1;
              const idx = it.idx.get(c);
              c.style.transition = 'none';
              c.style.transform = `translate3d(${line * o * vwN() * .42 + idx.off * o * 22 * k}px, 0, 0)`;
              c.style.opacity = String(clamp(1 - clamp((p - .55) / .35)));
            });
            it.sides.forEach((s, i) => {
              s.style.transition = 'none';
              s.style.transform = `translate3d(${(i ? 1 : -1) * o * 120 * k}px, 0, 0)`;
              s.style.opacity = String(clamp(1 - p * 3));
            });
            // tela do vídeo: nasce no centro, vira um cartão e depois ocupa tudo
            if (it.reel) {
              const s1 = easeIO(clamp(p / .5)), s2 = easeIO(clamp((p - .45) / .55));
              const iy = 50 - s1 * 28 - s2 * 22, ix = 50 - s1 * 22 - s2 * 28;
              const rad = 22 * (1 - s2);
              it.reel.style.clipPath = `inset(${iy}% ${ix}% ${iy}% ${ix}% round ${rad}px)`;
              const z = `scale(${1.35 - .35 * easeOut(p)})`;
              if (it.video) it.video.style.transform = z;
              if (it.poster) it.poster.style.transform = z;
              if (it.label) {
                const l = easeOut(clamp((p - .78) / .22));
                it.label.style.opacity = String(l);
                it.label.style.transform = `translate3d(0, ${(1 - l) * 20}px, 0)`;
                it.label.style.pointerEvents = l > .9 ? 'auto' : 'none';
                it.label.tabIndex = l > .9 ? 0 : -1;
              }
            }
            // a hero recua quando os projetos sobem por cima
            el.style.transform = p2 > 0 ? `scale(${1 - easeOut(p2) * .07})` : '';
            el.style.opacity = p2 > 0 ? String(1 - easeOut(p2) * .6) : '';
            break;
          }
          case 'head': {
            const p = clamp(cur / Math.max(1, it.h + it.top - 100));
            if (Math.abs(p - it.last) < .0005) break; it.last = p;
            const n = it.chars.length, mid = (n - 1) / 2;
            it.chars.forEach((c, i) => {
              if (p <= .0005) { c.style.transform = c.style.opacity = c.style.filter = c.style.transition = ''; return; }
              const cc = (i - mid) / Math.max(1, mid), r = seed(i + 7);
              const q = easeIO(clamp(p * 1.3 - r * .25));
              c.style.transition = 'none';
              c.style.transform = `translate3d(${cc * q * 160 * k}px, ${-q * (60 + r * 200) * k}px, 0) rotate(${cc * q * 18}deg)`;
              c.style.opacity = String(clamp(1 - q * 1.2));
              if (!small) c.style.filter = `blur(${q * 7}px)`;
            });
            it.sides.forEach((s, i) => { s.style.opacity = p <= .0005 ? '' : String(clamp(1 - p * 2)); });
            break;
          }
          case 'sechead': {
            const q = enter(it, .98, .62);
            if (Math.abs(q - it.last) < .0005) break; it.last = q;
            it.words.forEach((w, i) => { const t = easeOut(clamp(q * 1.5 - i * .12)); w.style.transform = `translate3d(0, ${(1 - t) * 110}%, 0) rotate(${(1 - t) * 6}deg)`; });
            if (it.rule) it.rule.style.setProperty('--l', easeOut(q).toFixed(4));
            break;
          }
          case 'cell': {
            const q = enter(it, 1.05, .3), e = easeOut(q), r = through(it);
            const key = q + r * 7;
            if (Math.abs(key - it.last) < .0005) break; it.last = key;
            const inv = 1 - e;
            el.style.transformOrigin = it.left ? 'left center' : 'right center';
            el.style.transform = inv < .001 ? '' : `translate3d(0, ${inv * 170 * k}px, 0) rotateY(${inv * (it.left ? 24 : -24)}deg) rotateX(${inv * 12}deg) scale(${.88 + .12 * e})`;
            el.style.opacity = String(clamp(q * 1.6));
            if (it.box) it.box.style.clipPath = inv < .001 ? '' : `inset(${inv * 16}% ${inv * 12}% ${inv * 16}% ${inv * 12}% round ${inv * 18}px)`;
            if (it.img) it.img.style.transform = `translate3d(0, ${(r - .5) * -60 * k}px, 0) scale(${1.12 + inv * .3})`;
            if (it.meta) { const m = easeOut(clamp(q * 1.4 - .35)); it.meta.style.transform = `translate3d(0, ${(1 - m) * 28}px, 0)`; it.meta.style.opacity = String(m); }
            el.style.setProperty('--l', e.toFixed(4));
            if (it.firstInRow) it.row.style.setProperty('--l', e.toFixed(4));
            break;
          }
          case 'portrait': {
            const q = enter(it, 1, .35), e = easeOut(q), r = through(it);
            const key = q + r * 7; if (Math.abs(key - it.last) < .0005) break; it.last = key;
            el.style.clipPath = e > .999 ? '' : `inset(${(1 - e) * 100}% 0 0 0)`;
            if (it.img) it.img.style.transform = `translate3d(0, ${(r - .5) * -50 * k}px, 0) scale(${1.15 + (1 - e) * .35})`;
            if (it.cap) it.cap.style.opacity = String(clamp(q * 2 - 1));
            break;
          }
          case 'lead': {
            const q = enter(it, .92, .25);
            if (Math.abs(q - it.last) < .0005) break; it.last = q;
            const n = it.words.length;
            it.words.forEach((w, i) => { w.style.opacity = String(.13 + .87 * clamp((q * (n + 5) - i) / 5)); });
            break;
          }
          case 'step': {
            const q = enter(it, 1, .6), e = easeOut(clamp(q * 1.2 - (it.i % 2) * .12));
            if (Math.abs(e - it.last) < .0005) break; it.last = e;
            el.style.transform = `translate3d(0, ${(1 - e) * 70}px, 0)`;
            el.style.opacity = String(clamp(e * 1.4));
            if (it.line) it.line.style.transform = `scaleX(${easeIO(clamp(q * 1.3 - .2))})`;
            break;
          }
          case 'cta': {
            const q = enter(it, 1, .3), e = easeOut(q);
            if (Math.abs(q - it.last) < .0005) break; it.last = q;
            const n = it.chars.length, mid = (n - 1) / 2, inv = 1 - e;
            it.chars.forEach((c, i) => {
              const cc = (i - mid) / mid, r = seed(i + 31);
              const t = 1 - easeOut(clamp(q * 1.3 - r * .3));
              c.style.transform = t < .001 ? '' : `translate3d(${cc * t * 420 * k}px, ${(r - .5) * t * 260 * k}px, 0) rotate(${-cc * t * 45}deg) scale(${1 + t * .6})`;
              c.style.opacity = String(clamp(1 - t * 1.1));
              if (!small) c.style.filter = t < .001 ? '' : `blur(${t * 10}px)`;
            });
            if (it.kicker) { it.kicker.style.opacity = String(clamp(q * 1.8)); it.kicker.style.transform = `translate3d(0, ${inv * 30}px, 0)`; }
            if (it.btn) { const b = easeOut(clamp(q * 1.5 - .45)); it.btn.style.opacity = String(b); it.btn.style.transform = `translate3d(0, ${(1 - b) * 30}px, 0) scale(${.8 + .2 * b})`; }
            break;
          }
          case 'col': {
            const q = enter(it, 1.02, .75), e = easeOut(clamp(q * 1.3 - it.i * .1));
            if (Math.abs(e - it.last) < .0005) break; it.last = e;
            el.style.transform = `translate3d(0, ${(1 - e) * 50}px, 0)`; el.style.opacity = String(e);
            break;
          }
          case 'media': {
            const q = enter(it, 1.05, .45), e = easeOut(q), r = through(it);
            const key = q + r * 7; if (Math.abs(key - it.last) < .0005) break; it.last = key;
            el.style.clipPath = e > .999 ? '' : `inset(${(1 - e) * 12}% ${(1 - e) * 8}% ${(1 - e) * 12}% ${(1 - e) * 8}% round ${(1 - e) * 16}px)`;
            if (it.img) it.img.style.transform = `translate3d(0, ${(r - .5) * -40 * k}px, 0) scale(${1.08 + (1 - e) * .25})`;
            break;
          }
          case 'rise': {
            const q = enter(it, 1, .65), e = easeOut(q);
            if (Math.abs(e - it.last) < .0005) break; it.last = e;
            el.style.transform = e > .999 ? '' : `translate3d(0, ${(1 - e) * 70}px, 0)`;
            el.style.opacity = String(clamp(e * 1.3));
            break;
          }
        }
      }
    };

    // inércia: o valor de rolagem usado nas animações persegue o real suavemente
    let lastT = performance.now();
    const loop = (now) => {
      const dt = Math.min(.05, (now - lastT) / 1000); lastT = now;
      const target = scrollY;
      cur += (target - cur) * (1 - Math.exp(-dt * 11));
      if (Math.abs(target - cur) < .1) cur = target;
      fx.skew = clamp((cur - lastCur) * (small ? .25 : .35), -12, 12);
      lastCur = cur;
      render();
      if (cur !== target || Math.abs(fx.skew) > .05) requestAnimationFrame(loop); else { running = false; fx.skew = 0; }
    };
    const kick = () => { if (!running) { running = true; lastT = performance.now(); requestAnimationFrame(loop); } };
    build(); render();
    addEventListener('scroll', kick, { passive: true });
    let rt;
    const rebuild = () => { clearTimeout(rt); rt = setTimeout(() => { build(); render(); }, 150); };
    addEventListener('resize', rebuild);
    addEventListener('load', rebuild);
    if (document.fonts) document.fonts.ready.then(rebuild);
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
