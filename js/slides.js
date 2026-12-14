/* Cada diapositiva: { colors, html, ms?, enter?(el), confetti? } */
(function (root) {
  'use strict';

  const MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  const DAYS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const nf = (n, d = 0) => n.toLocaleString('es-ES', { maximumFractionDigits: d, minimumFractionDigits: d, useGrouping: 'always' });
  const km = (m) => nf(m / 1000, m < 100000 ? 1 : 0);
  const dur = (s) => {
    const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60);
    return h ? `${h} h ${m} min` : `${m} min`;
  };
  const clock = (s) => {
    s = Math.round(s);
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = String(s % 60).padStart(2, '0');
    return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`;
  };
  const date = (d) => d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
  const plural = (n, one, many) => `${nf(n)} ${n === 1 ? one : many}`;

  const d = (t) => `style="--d:${t}"`;
  const count = (v, unit = '', dec = 0) => `<div class="big in" ${d(0.25)}><span data-count="${v}" data-dec="${dec}">0</span>${unit ? `<small>${unit}</small>` : ''}</div>`;
  const card = (label, value, note, t) => `<div class="card in" ${d(t)}><span>${label}</span><b>${value}</b><span title="${esc(note)}">${esc(note)}</span></div>`;

  function intro(s, name) {
    return {
      colors: ['#1a0b14', '#ff5a1f', '#8a2be2'], ms: 5000,
      html: `<p class="kicker in" ${d(0)}>${name ? esc(name) + ', esto es' : 'Esto es'}</p>
        <div class="big pop" ${d(0.3)}>${s.year}</div>
        <h2 class="in" ${d(0.8)}>Tu año en movimiento</h2>
        <p class="sub in" ${d(1.3)}>${plural(s.count, 'actividad', 'actividades')} que merecen un repaso. Toca para avanzar →</p>`,
    };
  }

  function heatmap(s) {
    const first = new Date(s.year, 0, 1);
    const offset = (first.getDay() + 6) % 7;
    const max = Math.max(...s.calendar.values(), 1);
    let cells = '<i class="off"></i>'.repeat(offset);
    for (let day = new Date(first), i = 0; day.getFullYear() === s.year; day.setDate(day.getDate() + 1), i++) {
      const t = s.calendar.get(root.Stats.dayKey(day)) || 0;
      const a = t ? 0.35 + 0.65 * Math.sqrt(t / max) : 0;
      cells += `<i style="${a ? `background:rgba(255,255,255,${a.toFixed(2)});` : ''}animation-delay:${(0.6 + i * 0.004).toFixed(2)}s" title="${date(day)}${t ? ' · ' + dur(t) : ''}"></i>`;
    }
    return {
      colors: ['#06201c', '#0fb58a', '#1463ff'],
      html: `<p class="kicker in">Días activos</p>${count(s.days)}
        <p class="sub in" ${d(0.7)}>Te moviste <b>1 de cada ${nf(Math.max(1, 365 / s.days), 1)} días</b> del año.</p>
        <div class="heat">${cells}</div>`,
    };
  }

  function time(s) {
    const h = s.time / 3600;
    return {
      colors: ['#1d0830', '#b14cff', '#ff3d81'],
      html: `<p class="kicker in">Tiempo en movimiento</p>${count(h, 'horas', h < 10 ? 1 : 0)}
        <p class="sub in" ${d(0.8)}>Son <b>${nf(h / 24, 1)} días enteros</b> sin parar.</p>
        <div class="cards">
          ${card('Te habría dado para ver', nf(h / 2), 'películas 🍿', 1.2)}
          ${card('De media, por actividad', dur(s.time / s.count), 'de puro movimiento', 1.4)}
        </div>`,
    };
  }

  function distance(s) {
    const k = s.dist / 1000;
    const trips = [[600, 'Madrid → Málaga'], [1270, 'Madrid → París'], [1900, 'Madrid → Berlín (casi)'], [5800, 'Madrid → Nueva York'], [10800, 'Madrid → Tokio'], [40075, 'la vuelta al mundo']];
    const next = trips.find(([v]) => v > k) || trips[trips.length - 1];
    const pct = Math.min(100, (k / next[0]) * 100);
    return {
      colors: ['#05122e', '#1e7bff', '#00d4c8'],
      html: `<p class="kicker in">Distancia total</p>${count(k, 'km', k < 100 ? 1 : 0)}
        <svg class="mountain" viewBox="0 0 320 90" aria-hidden="true">
          <path d="M10 70 C60 -10 110 100 165 45 S270 10 310 40" fill="none" stroke="#ffffff33" stroke-width="3" stroke-dasharray="2 7" stroke-linecap="round"/>
          <path class="draw" ${d(0.6)} pathLength="1" d="M10 70 C60 -10 110 100 165 45 S270 10 310 40" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" style="--d:.6;stroke-dasharray:${(pct / 100).toFixed(3)} 1;stroke-dashoffset:${(pct / 100).toFixed(3)}"/>
          <text x="310" y="24" text-anchor="end" font-size="18">🏁</text>
        </svg>
        <p class="sub in" ${d(1)}>Llevas el <b>${nf(pct)}%</b> de ${next[1]}.</p>
        <div class="cards">
          ${card('En maratones', nf(k / 42.195, 1), 'seguidos, sin avituallamiento', 1.4)}
          ${card('En campos de fútbol', nf(s.dist / 105), 'de portería a portería', 1.6)}
        </div>`,
    };
  }

  function elevation(s) {
    const e = s.elev;
    return {
      colors: ['#14100a', '#ff9d1f', '#e2365b'],
      html: `<p class="kicker in">Desnivel positivo</p>${count(e, 'm')}
        <svg class="mountain" viewBox="0 0 320 130" aria-hidden="true">
          <path class="in" ${d(1.6)} d="M0 128L70 60 100 84 175 12 235 82 262 62 320 128Z" fill="#ffffff22"/>
          <path class="draw" ${d(0.4)} pathLength="1" d="M0 128L70 60 100 84 175 12 235 82 262 62 320 128" fill="none" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>
          <text class="pop" ${d(2.5)} x="168" y="14" font-size="20">🚩</text>
        </svg>
        <p class="sub in" ${d(1)}>Has subido <b>${nf(e / 8849, 2)} veces el Everest</b>, o ${nf(e / 330)} veces la Torre Eiffel.</p>`,
    };
  }

  function calories(s) {
    return {
      colors: ['#26060a', '#ff2d2d', '#ffb01f'],
      html: `<div class="emoji pop">🔥</div><p class="kicker in">Energía quemada</p>${count(s.calories, 'kcal')}
        <div class="cards">
          ${card('Equivale a', nf(s.calories / 800), 'pizzas 🍕', 1)}
          ${card('O bien a', nf(s.calories / 250), 'napolitanas de chocolate 🥐', 1.2)}
        </div>
        <p class="sub in" ${d(1.6)}>Solo cuenta las actividades en las que Strava registró calorías.</p>`,
    };
  }

  function sports(s) {
    const top = s.sports[0];
    const [name, emoji] = root.Stats.sport(top.key);
    const max = top.time || 1;
    const rows = s.sports.slice(0, 5).map((x, i) => {
      const [n, e] = root.Stats.sport(x.key);
      return `<div class="in" ${d(0.8 + i * 0.15)}><div class="bar-label"><span>${e} ${esc(n)}</span><em>${dur(x.time)} · ${plural(x.count, 'vez', 'veces')}${x.dist > 500 ? ' · ' + km(x.dist) + ' km' : ''}</em></div>
        <div class="bar"><i style="--w:${Math.max(2, (x.time / max) * 100)}%;--d:${1 + i * 0.15}"></i></div></div>`;
    }).join('');
    return {
      colors: ['#0b1430', '#4d5bff', '#ff5a1f'], ms: 8000,
      html: `<div class="emoji pop">${emoji}</div><p class="kicker in">Tu deporte del año</p>
        <h2 class="in" ${d(0.3)}>${esc(name)}</h2>
        <p class="sub in" ${d(0.5)}>El <b>${nf((top.time / (s.time || 1)) * 100)}%</b> de tu tiempo activo.</p>
        <div class="bars">${rows}</div>`,
    };
  }

  function months(s) {
    const max = Math.max(...s.months.map((m) => m.time), 1);
    const best = s.months.findIndex((m) => m.time === max);
    const cols = s.months.map((m, i) => `<div class="col ${i === best ? 'top' : ''}" data-tip="${MONTHS[i].slice(0, 3)}: ${dur(m.time)}">
      ${i === best ? `<u class="in" ${d(1.6)}>${nf(m.time / 3600)} h</u>` : ''}<i style="--h:${(m.time / max) * 85}%;--d:${0.5 + i * 0.07}"></i></div>`).join('');
    const b = s.months[best];
    return {
      colors: ['#1f0a1c', '#ff3d81', '#ff9d1f'], ms: 8000,
      html: `<p class="kicker in">Mes a mes (horas)</p><h2 class="in" ${d(0.2)}>${MONTHS[best]} fue tu mes</h2>
        <p class="sub in" ${d(0.5)}>${plural(b.count, 'actividad', 'actividades')}, <b>${dur(b.time)}</b> y ${km(b.dist)} km.</p>
        <div class="cols">${cols}</div>
        <div class="axis">${MONTHS.map((m) => `<span>${m[0]}</span>`).join('')}</div>`,
    };
  }

  function routine(s) {
    const max = Math.max(...s.hours, 1);
    const peak = s.hours.indexOf(max);
    const favDay = s.weekdays.indexOf(Math.max(...s.weekdays));
    const pt = (r, a) => `${(100 + r * Math.sin(a)).toFixed(1)} ${(100 - r * Math.cos(a)).toFixed(1)}`;
    const wedges = s.hours.map((v, h) => {
      const a0 = (h / 24) * 2 * Math.PI + 0.02, a1 = ((h + 1) / 24) * 2 * Math.PI - 0.02;
      const r = 26 + (v / max) * 58;
      return `<path d="M${pt(24, a0)}L${pt(r, a0)}A${r} ${r} 0 0 1 ${pt(r, a1)}L${pt(24, a1)}Z" fill="#fff" fill-opacity="${v ? (h === peak ? 1 : 0.55) : 0.12}" style="animation-delay:${(0.5 + h * 0.05).toFixed(2)}s"><title>${h}:00 · ${v}</title></path>`;
    }).join('');
    return {
      colors: ['#03161f', '#00b3d6', '#6a3dff'], ms: 8000,
      html: `<p class="kicker in">Tu rutina</p><h2 class="in" ${d(0.2)}>Tu hora: las ${peak}:00</h2>
        <svg class="clock" viewBox="0 0 200 200"><circle cx="100" cy="100" r="84" fill="#ffffff0d" stroke="#ffffff26"/><circle cx="100" cy="100" r="54" fill="none" stroke="#ffffff1a"/>${wedges}
          <text x="100" y="8" text-anchor="middle">0 h</text><text x="194" y="103">6</text><text x="100" y="198" text-anchor="middle">12</text><text x="0" y="103">18</text></svg>
        <p class="sub in" ${d(1.6)}>Y tu día favorito es el <b>${DAYS[favDay]}</b>, con ${plural(s.weekdays[favDay], 'actividad', 'actividades')}.</p>`,
    };
  }

  function streak(s) {
    const end = new Date(s.streak.end * 86400000);
    const start = new Date((s.streak.end - s.streak.len + 1) * 86400000);
    const utc = (x) => x.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', timeZone: 'UTC' });
    const w = s.bestWeek;
    return {
      colors: ['#210d02', '#ff6a00', '#ffd21f'],
      html: `<div class="emoji pop">⚡</div><p class="kicker in">Tu mejor racha</p>${count(s.streak.len, s.streak.len === 1 ? 'día' : 'días')}
        <p class="sub in" ${d(0.8)}>${s.streak.len > 1 ? `Sin fallar del <b>${utc(start)}</b> al <b>${utc(end)}</b>.` : `El ${utc(end)}.`}</p>
        <div class="cards">
          ${card('Semanas seguidas activo', nf(s.weekStreak), 'al menos una actividad por semana', 1.2)}
          ${card('Tu semana más grande', dur(w.time), `${plural(w.count, 'actividad', 'actividades')} · semana del ${utc(new Date(w.start * 86400000))}`, 1.4)}
        </div>`,
    };
  }

  function records(s) {
    const items = [];
    const add = (a, label, value) => a && items.push([label, value, `${a.name} · ${date(a.date)}`]);
    add(s.longestDist, '📏 La más larga', s.longestDist && km(s.longestDist.dist) + ' km');
    add(s.longestTime, '⏱️ La más duradera', s.longestTime && dur(s.longestTime.moving));
    add(s.biggestClimb, '🏔️ La más empinada', s.biggestClimb && '+' + nf(s.biggestClimb.elev) + ' m');
    add(s.maxHr, '❤️ Pulso máximo', s.maxHr && nf(s.maxHr.maxHr) + ' ppm');
    if (!items.length) return null;
    return {
      colors: ['#120a24', '#8a2be2', '#1e7bff'], ms: 8000,
      html: `<div class="emoji pop">🏆</div><p class="kicker in">Salón de la fama</p><h2 class="in" ${d(0.2)}>Tus récords</h2>
        <div class="cards">${items.map(([l, v, n], i) => card(l, v, n, 0.6 + i * 0.3)).join('')}</div>`,
    };
  }

  function efforts(s) {
    if (!s.efforts?.length) return null;
    return {
      colors: ['#041b0d', '#19c463', '#00b3d6'], ms: 8000,
      html: `<div class="emoji pop">🚀</div><p class="kicker in">Calculado desde tus GPS</p><h2 class="in" ${d(0.2)}>Tus marcas del año</h2>
        <div class="cards">${s.efforts.map((e, i) => card(e.label, clock(e.time), `${date(e.activity.date)} · ${clock(e.time / ({ '1 km': 1, '5 km': 5, '10 km': 10, 'Media maratón': 21.0975, 'Maratón': 42.195 })[e.label])} /km`, 0.6 + i * 0.25)).join('')}</div>`,
    };
  }

  // Proyección equirectangular ajustada a una caja w×h
  function project(routes, w, h, pad) {
    const all = routes.flatMap((r) => r.pts);
    const lats = all.map((p) => p[0]), lons = all.map((p) => p[1]);
    const minLa = lats.reduce((a, b) => Math.min(a, b)), maxLa = lats.reduce((a, b) => Math.max(a, b));
    const minLo = lons.reduce((a, b) => Math.min(a, b)), maxLo = lons.reduce((a, b) => Math.max(a, b));
    const k = Math.cos((((minLa + maxLa) / 2) * Math.PI) / 180);
    const dx = (maxLo - minLo) * k || 1e-6, dy = maxLa - minLa || 1e-6;
    const sc = Math.min((w - 2 * pad) / dx, (h - 2 * pad) / dy);
    const ox = (w - dx * sc) / 2, oy = (h - dy * sc) / 2;
    return (p) => [ox + (p[1] - minLo) * k * sc, oy + (maxLa - p[0]) * sc];
  }
  const pathOf = (pts, f) => 'M' + pts.map((p) => f(p).map((v) => v.toFixed(1)).join(' ')).join('L');

  function collection(s) {
    if (!s.routes?.length) return null;
    const step = Math.max(1, s.routes.length / 30);
    const pick = [];
    for (let i = 0; i < s.routes.length && pick.length < 30; i += step) pick.push(s.routes[Math.floor(i)]);
    const icons = pick.map((r, i) => `<svg viewBox="0 0 100 100"><title>${esc(r.activity.name)} · ${date(r.activity.date)}</title><path class="draw" pathLength="1" style="--d:${(0.4 + i * 0.07).toFixed(2)}" d="${pathOf(r.pts, project([r], 100, 100, 6))}"/></svg>`).join('');
    return {
      colors: ['#0c0c0f', '#ff5a1f', '#ff2d92'], ms: 9000,
      html: `<p class="kicker in">Tu colección</p><h2 class="in" ${d(0.2)}>${plural(s.routes.length, 'ruta dibujada', 'rutas dibujadas')}</h2><div class="routes">${icons}</div>`,
    };
  }

  // Todas las rutas de tu zona principal superpuestas
  function territory(s) {
    if (!s.routes?.length) return null;
    const cells = new Map();
    for (const r of s.routes) {
      const key = `${Math.round(r.pts[0][0] * 4)},${Math.round(r.pts[0][1] * 4)}`;
      (cells.get(key) || cells.set(key, []).get(key)).push(r);
    }
    const home = [...cells.values()].sort((a, b) => b.length - a.length)[0];
    return {
      colors: ['#030a14', '#1463ff', '#00d4c8'], ms: 10000,
      html: `<p class="kicker in">Tu territorio</p><h2 class="in" ${d(0.2)}>Las calles que son tuyas</h2>
        <canvas class="map" aria-label="Mapa de tus rutas superpuestas"></canvas>
        <p class="sub in" ${d(0.6)}><b>${plural(home.length, 'salida', 'salidas')}</b> en tu zona habitual${cells.size > 1 ? `, y exploraste <b>${plural(cells.size - 1, 'zona más', 'zonas más')}</b>` : ''}.</p>`,
      enter(el, alive) {
        const c = el.querySelector('canvas');
        const dpr = window.devicePixelRatio || 1;
        const w = c.clientWidth, h = c.clientHeight;
        c.width = w * dpr; c.height = h * dpr;
        const g = c.getContext('2d');
        g.scale(dpr, dpr);
        const f = project(home, w, h, 8);
        const lines = home.map((r) => r.pts.map(f));
        g.strokeStyle = 'rgba(255,255,255,.35)';
        g.lineWidth = 1.5; g.lineJoin = 'round'; g.lineCap = 'round';
        const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
        let done = 0;
        const t0 = performance.now();
        const frame = (now) => {
          if (!alive()) return;
          // El primer timestamp de rAF puede ser anterior a t0
          const t = still ? 1 : Math.min(1, Math.max(0, (now - t0) / 6000));
          const upto = t * lines.length;
          // Dibuja solo el tramo nuevo desde el fotograma anterior
          for (let i = Math.floor(done); i < Math.ceil(upto); i++) {
            const l = lines[i], n = l.length - 1;
            const a = Math.floor(Math.max(0, done - i) * n), b = Math.floor(Math.min(1, upto - i) * n);
            if (b <= a) continue;
            g.beginPath();
            g.moveTo(...l[a]);
            for (let j = a + 1; j <= b; j++) g.lineTo(...l[j]);
            g.stroke();
          }
          done = upto;
          if (t < 1) requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
      },
    };
  }

  function gear(s) {
    if (!s.gear.length) return null;
    const max = s.gear[0].time || 1;
    return {
      colors: ['#101418', '#5b7c99', '#19c463'],
      html: `<div class="emoji pop">👟</div><p class="kicker in">Fiel compañero</p><h2 class="in" ${d(0.2)}>${esc(s.gear[0].name)}</h2>
        <div class="bars">${s.gear.slice(0, 4).map((g, i) => `<div class="in" ${d(0.6 + i * 0.2)}><div class="bar-label"><span>${esc(g.name)}</span><em>${km(g.dist)} km · ${plural(g.count, 'salida', 'salidas')}</em></div><div class="bar"><i style="--w:${Math.max(2, (g.time / max) * 100)}%;--d:${0.8 + i * 0.2}"></i></div></div>`).join('')}</div>`,
    };
  }

  function versus(s) {
    const p = s.prev;
    if (!p) return null;
    const rows = [['Actividades', s.count, p.count, (v) => nf(v)], ['Horas', s.time, p.time, (v) => nf(v / 3600)],
      ['Distancia', s.dist, p.dist, (v) => km(v) + ' km'], ['Desnivel', s.elev, p.elev, (v) => nf(v) + ' m']].filter((r) => r[2] > 0);
    const up = s.time >= p.time;
    return {
      colors: up ? ['#061a12', '#19c463', '#ffd21f'] : ['#141026', '#6a3dff', '#00b3d6'], ms: 8000,
      html: `<div class="emoji pop">${up ? '📈' : '🛋️'}</div><p class="kicker in">${s.year} contra ${s.year - 1}${p.partial ? ' (a las mismas fechas)' : ''}</p>
        <h2 class="in" ${d(0.2)}>${up ? 'Has subido el listón' : 'Un año más tranquilo'}</h2>
        <div class="cards">${rows.map(([l, a, b, f], i) => {
          const pct = (a / b - 1) * 100;
          return card(l, `${pct >= 0 ? '▲' : '▼'} ${nf(Math.abs(pct))}%`, `${f(b)} → ${f(a)}`, 0.6 + i * 0.2);
        }).join('')}</div>`,
    };
  }

  function personality(s) {
    const p = s.persona;
    return {
      colors: ['#1a0526', '#ff2d92', '#ffb01f'], confetti: true,
      html: `<p class="kicker in">Tu perfil deportivo es…</p><div class="emoji pop" ${d(1.2)} style="--d:1.2;font-size:110px">${p.emoji}</div>
        <h2 class="in" ${d(1.7)}>${p.title}</h2><p class="sub in" ${d(2.2)}>${p.text}</p>`,
    };
  }

  function drawShare(s, name) {
    const c = document.createElement('canvas');
    c.width = 1080; c.height = 1920;
    const g = c.getContext('2d');
    const bg = g.createLinearGradient(0, 0, 1080, 1920);
    bg.addColorStop(0, '#ff5a1f'); bg.addColorStop(0.55, '#8a1c7c'); bg.addColorStop(1, '#14101c');
    g.fillStyle = bg; g.fillRect(0, 0, 1080, 1920);
    const font = (px, w = 900) => `${w} ${px}px -apple-system, "Segoe UI", Roboto, sans-serif`;
    const text = (t, x, y, px, w, color = '#fff', max = 920) => { g.font = font(px, w); g.fillStyle = color; g.fillText(t, x, y, max); };
    text(name ? `El año de ${name}` : 'Mi año en movimiento', 80, 150, 46, 700, '#ffffffcc');
    text(String(s.year), 70, 380, 250);

    if (s.routes?.length) {
      const hero = s.routes.reduce((a, b) => (b.activity.dist > a.activity.dist ? b : a));
      const f = project([hero], 920, 500, 20);
      g.save(); g.translate(80, 430);
      g.strokeStyle = '#fff'; g.lineWidth = 9; g.lineJoin = 'round'; g.lineCap = 'round';
      g.stroke(new Path2D(pathOf(hero.pts, f)));
      g.restore();
    } else {
      g.font = font(330); g.textAlign = 'center';
      g.fillText(root.Stats.sport(s.sports[0].key)[1], 540, 790); g.textAlign = 'left';
    }

    const [sn] = root.Stats.sport(s.sports[0].key);
    const stats = [['Actividades', nf(s.count)], ['Días activos', nf(s.days)], ['Distancia', `${km(s.dist)} km`], ['Tiempo', `${nf(s.time / 3600)} h`],
      ['Desnivel', `${nf(s.elev)} m`], ['Mejor racha', plural(s.streak.len, 'día', 'días')], ['Deporte top', sn], ['Perfil', s.persona.title]];
    stats.forEach(([l, v], i) => {
      const x = 80 + (i % 2) * 480, y = 1070 + Math.floor(i / 2) * 200;
      text(l.toUpperCase(), x, y, 30, 700, '#ffffffaa', 440);
      text(v, x, y + 80, 68, 900, '#fff', 440);
    });
    return c;
  }

  function summary(s, name) {
    return {
      colors: ['#14101c', '#ff5a1f', '#8a1c7c'], confetti: true, ms: 0,
      html: `<p class="kicker in">Tu ${s.year} en una imagen</p><img class="share pop" ${d(0.3)} alt="Resumen de tu año">
        <a class="btn in" ${d(0.8)} download="mi-${s.year}.png">Descargar imagen</a>`,
      enter(el) {
        const url = drawShare(s, name).toDataURL('image/png');
        const img = el.querySelector('img');
        img.src = url;
        // Que quepa sin scroll en pantallas bajas
        img.style.width = `min(330px, 80vw, ${Math.round((window.innerHeight - 230) * 0.5625)}px)`;
        el.querySelector('a').href = url;
      },
    };
  }

  function build(s, name) {
    return [
      intro(s, name), heatmap(s), time(s),
      s.dist > 0 ? distance(s) : null,
      s.elev > 0 ? elevation(s) : null,
      s.calories > 0 ? calories(s) : null,
      sports(s), months(s), routine(s), streak(s), records(s), efforts(s), collection(s), territory(s),
      gear(s), versus(s), personality(s), summary(s, name),
    ].filter(Boolean);
  }

  root.Slides = { build };
})(window);
