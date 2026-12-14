/* Carga de archivos y reproductor de historias. */
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const DEFAULT_MS = 7000;

  let data = null; // { activities, files, name }
  let slides = [], index = 0, elapsed = 0, paused = false, last = 0, token = 0;
  const cache = new Map();

  const status = (t) => { $('#status').textContent = t; };

  /* ---------- Carga ---------- */

  async function load(makeEntries) {
    try {
      status('Abriendo tu export…');
      const files = Source.rebase(await makeEntries());
      const text = new TextDecoder().decode(await files.get('activities.csv')());
      const activities = Parse.parseActivities(text);
      let name = '';
      if (files.has('profile.csv')) {
        const rows = Parse.parseCSV(new TextDecoder().decode(await files.get('profile.csv')()));
        const i = (rows[0] || []).map(Parse.norm).findIndex((h) => h === 'first name' || h === 'nombre');
        if (i >= 0 && rows[1]) name = rows[1][i].trim();
      }
      data = { activities, files, name };
      await start();
    } catch (e) {
      console.error(e);
      status('⚠️ ' + e.message);
    }
  }

  const fromList = (list) => {
    list = [...list];
    if (!list.length) return;
    if (list.length === 1 && /\.zip$/i.test(list[0].name)) return load(() => Source.readZip(list[0]));
    if (list.length === 1 && /\.csv$/i.test(list[0].name)) return load(async () => Source.fromFiles([{ path: 'activities.csv', file: list[0] }]));
    return load(async () => Source.fromFiles(list.map((f) => ({ path: f.webkitRelativePath || f.name, file: f }))));
  };

  // Recorre una carpeta arrastrada
  async function walk(entry, prefix, out) {
    if (entry.isFile) {
      const file = await new Promise((ok, ko) => entry.file(ok, ko));
      out.push({ path: prefix + entry.name, file });
      return;
    }
    const reader = entry.createReader();
    for (;;) {
      const batch = await new Promise((ok, ko) => reader.readEntries(ok, ko));
      if (!batch.length) break;
      for (const e of batch) await walk(e, prefix + entry.name + '/', out);
    }
  }

  for (const input of [$('#file'), $('#folder')]) {
    input.addEventListener('change', () => { fromList(input.files); input.value = ''; });
  }
  $('#drop').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('#file').click(); } });
  for (const type of ['dragenter', 'dragover']) addEventListener(type, (e) => { e.preventDefault(); $('#drop').classList.add('over'); });
  addEventListener('dragleave', (e) => { if (!e.relatedTarget) $('#drop').classList.remove('over'); });
  addEventListener('drop', (e) => {
    e.preventDefault();
    $('#drop').classList.remove('over');
    if (!$('#story').hidden) return;
    const entry = e.dataTransfer.items[0]?.webkitGetAsEntry?.();
    if (entry?.isDirectory) {
      load(async () => { const out = []; await walk(entry, '', out); return Source.fromFiles(out); });
    } else fromList(e.dataTransfer.files);
  });
  $('#demo').addEventListener('click', () => {
    data = Demo.build(new Date().getFullYear());
    start();
  });

  /* ---------- Historia ---------- */

  async function start() {
    cache.clear();
    const years = Stats.years(data.activities);
    $('#year').innerHTML = years.map((y) => `<option>${y}</option>`).join('');
    // En enero interesa el año que acaba de terminar
    const now = new Date();
    const wanted = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
    await show(years.includes(wanted) ? wanted : years[0]);
  }

  async function show(year) {
    $('#year').value = year;
    let s = cache.get(year);
    if (!s) {
      slides = [];
      s = Stats.compute(data.activities, year);
      await Stats.tracks(data.files, s, (i, n) => status(`Dibujando tus rutas… ${i} de ${n}`));
      cache.set(year, s);
    }
    status(s.failedTracks ? `No se pudieron leer ${s.failedTracks} archivos GPS.` : '');
    slides = Slides.build(s, data.name);
    $('#home').hidden = true;
    $('#story').hidden = false;
    $('#progress').innerHTML = slides.map((_, i) => `<button aria-label="Ir a la diapositiva ${i + 1}" data-i="${i}"><span><b></b></span></button>`).join('');
    go(0);
  }

  function go(i) {
    if (i < 0 || i >= slides.length) return;
    index = i; elapsed = 0;
    const mine = ++token;
    const slide = slides[i];
    const story = $('#story');
    slide.colors.forEach((c, n) => story.style.setProperty('--c' + n, c));
    const el = document.createElement('div');
    el.className = 'slide';
    el.innerHTML = slide.html;
    $('#stage').replaceChildren(el);
    $('#stage').scrollTop = 0;
    slide.enter?.(el, () => mine === token);
    countUp(el, () => mine === token);
    stopConfetti();
    if (slide.confetti) setTimeout(() => { if (mine === token) confetti(); }, 1200);
    document.querySelectorAll('#progress b').forEach((b, n) => { b.style.width = n < i || (n === i && slide.ms === 0) ? '100%' : '0'; });
    $('#prev').disabled = i === 0;
    $('#next').disabled = i === slides.length - 1;
  }

  function countUp(el, alive) {
    for (const node of el.querySelectorAll('[data-count]')) {
      const to = +node.dataset.count, dec = +node.dataset.dec;
      const fmt = (v) => v.toLocaleString('es-ES', { minimumFractionDigits: dec, maximumFractionDigits: dec, useGrouping: 'always' });
      const t0 = performance.now() + 250;
      const step = (now) => {
        const t = Math.min(1, Math.max(0, (now - t0) / 1600));
        node.textContent = fmt(to * (1 - (1 - t) ** 4));
        if (t < 1 && alive()) requestAnimationFrame(step);
      };
      // Valor final garantizado aunque la pestaña esté en segundo plano
      setTimeout(() => { node.textContent = fmt(to); }, 2000);
      requestAnimationFrame(step);
    }
  }

  function tick(now) {
    const dt = Math.min(100, now - (last || now));
    last = now;
    const slide = slides[index];
    if (slide && !paused && !$('#story').hidden && slide.ms !== 0) {
      const ms = slide.ms || DEFAULT_MS;
      elapsed += dt;
      const bar = document.querySelectorAll('#progress b')[index];
      if (bar) bar.style.width = Math.min(100, (elapsed / ms) * 100) + '%';
      if (elapsed >= ms) go(index + 1);
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  function setPaused(p) {
    paused = p;
    $('#pause').textContent = p ? '▶' : '❚❚';
    $('#pause').setAttribute('aria-label', p ? 'Reanudar' : 'Pausar');
  }
  function close() {
    token++;
    stopConfetti();
    slides = [];
    $('#story').hidden = true;
    $('#home').hidden = false;
    status('');
    setPaused(false);
  }

  $('#next').addEventListener('click', () => go(index + 1));
  $('#prev').addEventListener('click', () => go(index - 1));
  $('#pause').addEventListener('click', () => setPaused(!paused));
  $('#close').addEventListener('click', close);
  $('#year').addEventListener('change', (e) => { e.target.blur(); show(+e.target.value); });
  $('#progress').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) go(+b.dataset.i); });
  $('#stage').addEventListener('click', (e) => {
    if (e.target.closest('a, button, .heat, .cols, .routes')) return;
    go(index + (e.clientX < innerWidth / 3 ? -1 : 1));
  });
  addEventListener('keydown', (e) => {
    if ($('#story').hidden || e.target.tagName === 'SELECT') return;
    if (e.key === 'ArrowRight') go(index + 1);
    else if (e.key === 'ArrowLeft') go(index - 1);
    else if (e.key === 'Escape') close();
    else if (e.key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); setPaused(!paused); }
  });

  /* ---------- Confeti ---------- */

  let confettiRun = 0;
  function stopConfetti() {
    confettiRun++;
    const c = $('#confetti');
    c.getContext('2d').clearRect(0, 0, c.width, c.height);
  }
  function confetti() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const mine = ++confettiRun;
    const c = $('#confetti'), g = c.getContext('2d');
    c.width = c.clientWidth; c.height = c.clientHeight;
    const colors = ['#ff5a1f', '#ffd21f', '#19c463', '#1e7bff', '#ff2d92', '#fff'];
    const bits = Array.from({ length: 160 }, (_, i) => ({
      x: c.width / 2, y: c.height * 0.4, vx: (Math.random() - 0.5) * 16, vy: -Math.random() * 14 - 3,
      r: Math.random() * 6, color: colors[i % colors.length], size: 5 + Math.random() * 6,
    }));
    let frames = 0;
    (function frame() {
      if (mine !== confettiRun) return;
      g.clearRect(0, 0, c.width, c.height);
      for (const b of bits) {
        b.vy += 0.28; b.vx *= 0.99; b.x += b.vx; b.y += b.vy; b.r += 0.2;
        g.save(); g.translate(b.x, b.y); g.rotate(b.r);
        g.fillStyle = b.color; g.fillRect(-b.size / 2, -b.size / 4, b.size, b.size / 2);
        g.restore();
      }
      if (++frames < 200) requestAnimationFrame(frame); else g.clearRect(0, 0, c.width, c.height);
    })();
  }
})();
