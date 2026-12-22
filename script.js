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
    const codeEl = intro.querySelector('.intro__code');
    // o código da própria hero, com cores de editor
    const T = (text, c = '') => [text, c];
    const code = [
      T('<', 't'), T('section', 't'), T(' class', 'a'), T('=', ''), T('"hero"', 's'), T('>', 't'), T('\n'),
      T('  <', 't'), T('h1', 't'), T(' class', 'a'), T('=', ''), T('"title"', 's'), T('>', 't'), T('\n'),
      T('    '), T('Guilherme', 'k sel'), T('\n'),
      T('    <', 't'), T('em', 't'), T('>', 't'), T('Web Designer', 'k sel'), T('</', 't'), T('em', 't'), T('>', 't'), T('\n'),
      T('  </', 't'), T('h1', 't'), T('>', 't'), T('\n'),
      T('</', 't'), T('section', 't'), T('>', 't'), T('\n\n'),
      T('.title', 't'), T(' {\n'),
      T('  font', 'p'), T(': '), T('300 210px "Newsreader"', 'v'), T(';\n'),
      T('  letter-spacing', 'p'), T(': '), T('-0.035em', 'v'), T(';\n'),
      T('}'),
    ];
    const total = code.reduce((n, [t]) => n + t.length, 0);
    const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const paint = (n) => {
      let out = '', left = n;
      for (const [t, c] of code) {
        if (left <= 0) break;
        const part = t.slice(0, left); left -= part.length;
        // o texto é desenhado por CSS (::before) — é decorativo, não conteúdo de leitura
        out += `<span class="${c || 'n'}" data-t="${esc(part).replace(/"/g, '&quot;')}"></span>`;
      }
      codeEl.innerHTML = out + '<span class="caret"></span>';
    };
    paint(0);

    // espera as fontes (no máx. 0,5 s) para não "piscar"
    await Promise.race([document.fonts ? document.fonts.ready : Promise.resolve(), wait(500)]);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    intro.classList.add('is-on');
    await wait(350);

    // digitação (ritmo levemente irregular, como alguém digitando rápido)
    const DUR = 1650, t0 = performance.now();
    await new Promise((done) => {
      let last = -1;
      const tick = (now) => {
        const t = Math.min(1, (now - t0) / DUR);
        const n = Math.round(total * (t < 1 ? t + Math.sin(t * 40) * .006 : 1));
        if (n !== last) { paint(Math.max(0, Math.min(total, n))); last = n; }
        t < 1 ? requestAnimationFrame(tick) : done();
      };
      requestAnimationFrame(tick);
    });

    // seleciona "Guilherme" e "Web Designer" no código
    await wait(220);
    intro.classList.add('is-select');
    await wait(480);

    // as palavras saem do código, crescem e voam até o título da hero
    const masks = [...intro.querySelectorAll('.intro__mask')];
    const sels = [...codeEl.querySelectorAll('.sel')];
    const title = document.querySelector('.hero__title');
    const targets = title ? [title.querySelector('.word'), title.querySelector('.hero__role .word')] : [];
    const plan = masks.map((m, i) => {
      const ch = m.querySelector('.intro__ch'), tok = sels[i], to = targets[i];
      if (!ch || !tok || !to) return null;
      const M = m.getBoundingClientRect(), L = ch.getBoundingClientRect(), Tk = tok.getBoundingClientRect(), B = to.getBoundingClientRect();
      const sc = parseFloat(getComputedStyle(tok).fontSize) / parseFloat(getComputedStyle(ch).fontSize);
      const ox = L.left - M.left, oy = L.top - M.top;
      return {
        m,
        from: `translate3d(${Tk.left - (M.left + ox * sc)}px, ${(Tk.top + Tk.height / 2) - (M.top + (oy + L.height / 2) * sc)}px, 0) scale(${sc})`,
        to: `translate3d(${B.left - L.left}px, ${B.bottom - L.bottom}px, 0) scale(1)`,
      };
    });
    plan.forEach((pl) => { if (pl) pl.m.style.transform = pl.from; });
    intro.classList.add('is-out');
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    await wait(120);
    intro.classList.add('is-fly');
    plan.forEach((pl) => { if (pl) pl.m.style.transform = pl.to; });
    await wait(1150);

    // pouso: o título da hero aparece pronto por baixo e a abertura se desfaz
    root.classList.add('intro-handoff');
    root.classList.remove('is-intro');
    intro.classList.add('is-done');
    startSite();
    await wait(80);
    intro.remove();
    await wait(400);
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
     Movimento com a rolagem (leve e estável):
     - cada seção anima UMA vez ao aparecer (classes .reveal / .is-in);
     - ligados à rolagem só o parallax do nome da hero e das imagens,
       e a inclinação da faixa de serviços.
  ------------------------------------------------------------------ */
  const fx = { skew: 0 };
  if (!reduceMotion) {
    root.classList.add('fx');
    const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);

    // títulos de seção: palavras sobem de dentro da linha quando a seção aparece
    document.querySelectorAll('.sec-head .label, .sec-head__right .body').forEach((el) => {
      let k = 0;
      const walk = (node) => [...node.childNodes].forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
            const m = document.createElement('span'); m.className = 'mw-mask';
            const w = document.createElement('span'); w.className = 'mw'; w.textContent = part; w.style.setProperty('--wi', k++);
            m.appendChild(w); frag.appendChild(m);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) walk(n);
      });
      walk(el);
    });

    const heroEl = document.querySelector('.stage > .hero');
    const heroTitle = heroEl && heroEl.querySelector('.hero__title');
    const heroSides = heroEl ? [...heroEl.querySelectorAll('.hero__left, .hero__right')] : [];
    const heads = [...document.querySelectorAll('.phead, .whead, .ahead')].map((el) => ({ el, title: el.querySelector('.title-lg, .display') }));
    const pics = [...document.querySelectorAll('.card__img img, .about__portrait img, .lead-img .wimg img, .fig .wimg img, .next__figure .wimg img')];
    let lastY = -1, vel = 0, running = false;

    const render = () => {
      const y = scrollY, vh = innerHeight;
      // hero: o nome sobe mais devagar que a página e esmaece
      if (heroEl) {
        const h = heroEl.offsetHeight, p = clamp(y / h);
        if (p <= 0) {
          heroTitle.style.transform = heroTitle.style.opacity = '';
          heroSides.forEach((s) => { s.style.transform = s.style.opacity = s.style.transition = ''; });
        } else {
          heroTitle.style.transform = `translate3d(0, ${p * h * .38}px, 0) scale(${1 - p * .05})`;
          heroTitle.style.opacity = String(clamp(1 - p * 1.25));
          heroSides.forEach((s) => { s.style.transition = 'none'; s.style.transform = `translate3d(0, ${p * h * .22}px, 0)`; s.style.opacity = String(clamp(1 - p * 1.8)); });
        }
      }
      // cabeçalhos das páginas internas: mesmo parallax suave do título
      heads.forEach(({ el, title }) => {
        if (!title) return;
        const h = el.offsetHeight + el.offsetTop, p = clamp(y / h);
        title.style.transform = p > 0 ? `translate3d(0, ${p * h * .3}px, 0)` : '';
        title.style.opacity = p > 0 ? String(clamp(1 - p * 1.3)) : '';
      });
      // imagens: leve profundidade enquanto passam pela tela
      pics.forEach((img) => {
        const r = img.parentElement.getBoundingClientRect();
        if (r.bottom < -100 || r.top > vh + 100) return;
        const t = clamp((vh - r.top) / (vh + r.height));
        img.style.transform = `translate3d(0, ${(t - .5) * -36}px, 0) scale(1.08)`;
      });
      // faixa de serviços inclina conforme a velocidade da rolagem
      if (lastY >= 0) vel = vel * .8 + (y - lastY) * .2;
      lastY = y;
      fx.skew = clamp(vel * .3, -10, 10);
    };
    const loop = () => {
      render();
      if (Math.abs(vel) > .05) requestAnimationFrame(loop); else { running = false; vel = 0; fx.skew = 0; }
    };
    addEventListener('scroll', () => { if (!running) { running = true; requestAnimationFrame(loop); } }, { passive: true });
    addEventListener('resize', render);
    render();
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
     Briefing: valida, envia para o Wix Formulários (quando configurado)
     e, se não houver Wix ou ele falhar, abre o WhatsApp com tudo preenchido
  ------------------------------------------------------------------ */
  const bform = document.getElementById('briefing');
  if (bform) {
    const msg = bform.querySelector('.bform__msg');
    const btn = bform.querySelector('button[type="submit"]');
    const done = document.querySelector('.bform-done');
    const LABELS = {
      nome: 'Nome', email: 'E-mail', whatsapp: 'WhatsApp', empresa: 'Empresa', tipo_projeto: 'Tipo de projeto', segmento: 'Segmento',
      paginas: 'Páginas', objetivo: 'Objetivo', materiais: 'Já tem', site_atual: 'Site atual', referencias: 'Referências',
      prazo: 'Prazo', investimento: 'Investimento', descricao: 'Descrição', origem: 'Como me encontrou',
    };
    const collect = () => {
      const fd = new FormData(bform), out = {};
      Object.keys(LABELS).forEach((k) => {
        const v = fd.getAll(k).map((x) => String(x).trim()).filter(Boolean);
        if (v.length) out[k] = v.join(', ');
      });
      return out;
    };
    const required = ['nome', 'email', 'whatsapp', 'tipo_projeto', 'objetivo', 'descricao'];
    const fieldOf = (name) => (bform.querySelector(`[name="${name}"]`) || {}).closest && bform.querySelector(`[name="${name}"]`).closest('.field');
    const validate = (data) => {
      let first = null;
      bform.querySelectorAll('.field.is-invalid').forEach((f) => f.classList.remove('is-invalid'));
      required.forEach((k) => {
        let bad = !data[k];
        if (k === 'email' && data[k]) bad = !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data[k]);
        if (k === 'whatsapp' && data[k]) bad = data[k].replace(/\D/g, '').length < 10;
        if (bad) { const f = fieldOf(k); if (f) { f.classList.add('is-invalid'); first = first || f; } }
      });
      return first;
    };
    bform.addEventListener('input', (e) => { const f = e.target.closest('.field'); if (f) f.classList.remove('is-invalid'); });
    const viaWhatsApp = (data) => {
      const lines = ['*Briefing de projeto* (enviado pelo portfólio)', ''].concat(
        Object.keys(LABELS).filter((k) => data[k]).map((k) => `*${LABELS[k]}:* ${data[k]}`));
      const url = `https://wa.me/${bform.dataset.wa}?text=${encodeURIComponent(lines.join('\n'))}`;
      const w = window.open(url, '_blank');        // sem 'noopener' aqui: com ele o navegador sempre devolve null
      if (w) { try { w.opener = null; } catch (e) {} } else location.href = url;   // bloqueador de pop-up: abre na mesma aba
    };
    const finish = (text) => {
      msg.textContent = '';
      bform.hidden = true;
      if (done) {
        if (text) done.querySelector('.bform-done__text').textContent = text;
        done.hidden = false;
        done.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
      }
    };
    bform.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (bform.querySelector('[name="site_url"]').value) return;            // robô de spam
      const data = collect();
      const bad = validate(data);
      if (bad) {
        msg.classList.remove('is-ok');
        msg.textContent = 'Preencha os campos marcados para eu entender seu projeto.';
        bad.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
        const el = bad.querySelector('input, textarea'); if (el) el.focus({ preventScroll: true });
        return;
      }
      const endpoint = bform.dataset.endpoint;
      if (!endpoint) { viaWhatsApp(data); finish('Abri seu WhatsApp com o briefing já preenchido — é só tocar em enviar. Te respondo em breve.'); return; }
      btn.disabled = true; msg.classList.add('is-ok'); msg.textContent = 'Enviando…';
      try {
        const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 12000);
        const r = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data), signal: ctrl.signal });
        clearTimeout(t);
        if (!r.ok) throw new Error('status ' + r.status);
        finish();
      } catch (err) {
        viaWhatsApp(data);
        finish('Não consegui registrar pelo site agora, então abri seu WhatsApp com o briefing preenchido — é só enviar.');
      } finally { btn.disabled = false; }
    });
  }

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
