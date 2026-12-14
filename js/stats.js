/* Todas las cuentas del año. */
(function (root) {
  'use strict';

  const SPORTS = {
    run: ['Carrera', '🏃'], trail: ['Trail', '⛰️'], ride: ['Bici', '🚴'], vride: ['Bici virtual', '🖥️'],
    mtb: ['MTB', '🚵'], swim: ['Natación', '🏊'], walk: ['Caminata', '🚶'], hike: ['Senderismo', '🥾'],
    weights: ['Pesas', '🏋️'], yoga: ['Yoga', '🧘'], pilates: ['Pilates', '🤸'], ski: ['Nieve', '⛷️'],
    padel: ['Pádel', '🎾'], tennis: ['Tenis', '🎾'], football: ['Fútbol', '⚽'], climb: ['Escalada', '🧗'],
    workout: ['Entrenamiento', '💪'],
  };
  const sport = (k) => SPORTS[k] || [k.replace(/^o:/, ''), '✨'];

  const EFFORTS = [[1000, '1 km'], [5000, '5 km'], [10000, '10 km'], [21097.5, 'Media maratón'], [42195, 'Maratón']];

  const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const dayNum = (d) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
  const sum = (list, f) => list.reduce((s, x) => s + f(x), 0);
  const maxBy = (list, f) => list.reduce((b, x) => (f(x) > (b ? f(b) : 0) ? x : b), null);

  function longestRun(sortedNums) {
    let best = 0, len = 0, end = null, prev = null;
    for (const n of sortedNums) {
      len = prev != null && n === prev + 1 ? len + 1 : 1;
      if (len > best) { best = len; end = n; }
      prev = n;
    }
    return { len: best, end };
  }

  function totals(list) {
    return {
      count: list.length,
      dist: sum(list, (a) => a.dist),
      time: sum(list, (a) => a.moving),
      elev: sum(list, (a) => a.elev),
      calories: sum(list, (a) => a.calories),
      days: new Set(list.map((a) => dayKey(a.date))).size,
    };
  }

  const years = (all) => [...new Set(all.map((a) => a.date.getFullYear()))].sort((a, b) => b - a);

  function compute(all, year) {
    const list = all.filter((a) => a.date.getFullYear() === year).sort((a, b) => a.date - b.date);
    const s = { year, list, ...totals(list) };

    const bySport = new Map();
    for (const a of list) {
      const x = bySport.get(a.sport) || { key: a.sport, count: 0, time: 0, dist: 0 };
      x.count++; x.time += a.moving; x.dist += a.dist;
      bySport.set(a.sport, x);
    }
    s.sports = [...bySport.values()].sort((a, b) => b.time - a.time || b.count - a.count);

    s.months = Array.from({ length: 12 }, () => ({ count: 0, time: 0, dist: 0 }));
    s.weekdays = Array(7).fill(0); // lunes = 0
    s.hours = Array(24).fill(0);
    s.calendar = new Map();
    for (const a of list) {
      const m = s.months[a.date.getMonth()];
      m.count++; m.time += a.moving; m.dist += a.dist;
      s.weekdays[(a.date.getDay() + 6) % 7]++;
      s.hours[a.date.getHours()]++;
      const k = dayKey(a.date);
      s.calendar.set(k, (s.calendar.get(k) || 0) + a.moving);
    }

    const days = [...new Set(list.map((a) => dayNum(a.date)))].sort((a, b) => a - b);
    s.streak = longestRun(days);
    // Semanas de lunes a domingo (el día 0 de epoch fue jueves)
    const weeks = [...new Set(days.map((d) => Math.floor((d + 3) / 7)))];
    s.weekStreak = longestRun(weeks).len;

    const weekMap = new Map();
    for (const a of list) {
      const w = Math.floor((dayNum(a.date) + 3) / 7);
      const x = weekMap.get(w) || { time: 0, dist: 0, count: 0, start: w * 7 - 3 };
      x.time += a.moving; x.dist += a.dist; x.count++;
      weekMap.set(w, x);
    }
    s.bestWeek = maxBy([...weekMap.values()], (w) => w.time);

    s.longestDist = maxBy(list, (a) => a.dist);
    s.longestTime = maxBy(list, (a) => a.moving);
    s.biggestClimb = maxBy(list, (a) => a.elev);
    s.maxHr = maxBy(list, (a) => a.maxHr);
    s.commutes = list.filter((a) => a.commute);

    const gear = new Map();
    for (const a of list) {
      if (!a.gear) continue;
      const g = gear.get(a.gear) || { name: a.gear, count: 0, dist: 0, time: 0 };
      g.count++; g.dist += a.dist; g.time += a.moving;
      gear.set(a.gear, g);
    }
    s.gear = [...gear.values()].sort((a, b) => b.time - a.time);

    // Comparación con el año anterior hasta la misma fecha que la última actividad de este.
    const last = list[list.length - 1];
    if (last) {
      const cut = `${String(last.date.getMonth() + 1).padStart(2, '0')}-${String(last.date.getDate()).padStart(2, '0')}`;
      const partial = year === new Date().getFullYear();
      const prev = all.filter((a) => a.date.getFullYear() === year - 1 && (!partial || dayKey(a.date).slice(5) <= cut));
      s.prev = prev.length ? { ...totals(prev), partial } : null;
    }
    s.persona = persona(s);
    return s;
  }

  function persona(s) {
    const n = s.count || 1;
    const hours = (a, b) => s.hours.slice(a, b).reduce((x, y) => x + y, 0) / n;
    const weekend = (s.weekdays[5] + s.weekdays[6]) / n;
    const varied = s.sports.filter((x) => x.count / n >= 0.12).length;
    const options = [
      [hours(4, 9) / 0.35, '🌅', 'Alondra del asfalto', `El ${Math.round(hours(4, 9) * 100)}% de tus actividades empezaron antes de las 9. Cuando el resto apaga la alarma, tú ya has terminado.`],
      [(hours(20, 24) + hours(0, 4)) / 0.25, '🦉', 'Búho incansable', `El ${Math.round((hours(20, 24) + hours(0, 4)) * 100)}% de tus salidas fueron de noche. Las farolas te saludan por tu nombre.`],
      [weekend / 0.5, '🎉', 'Guerrero de finde', `El ${Math.round(weekend * 100)}% de tu actividad cayó en sábado o domingo. Lunes a viernes: carga. Finde: descarga.`],
      [varied / 3, '🎨', 'Todoterreno', `Has repartido el año entre ${varied} deportes principales. El aburrimiento no te alcanza.`],
      [s.days / 200, '🔥', 'Máquina de constancia', `${s.days} días activos. Lo tuyo ya no es motivación, es costumbre.`],
      [hours(11, 17) / 0.55, '☀️', 'Motor solar', `El ${Math.round(hours(11, 17) * 100)}% de tus actividades fueron a pleno día. Funcionas con luz.`],
    ].sort((a, b) => b[0] - a[0]);
    const [score, emoji, title, text] = options[0];
    if (score < 0.8) return { emoji: '🧭', title: 'Espíritu libre', text: 'Sales cuando te apetece, a la hora que sea y sin patrón. También es un arte.' };
    return { emoji, title, text };
  }

  // Recorre los archivos GPS del año: rutas para dibujar y mejores marcas.
  async function tracks(source, s, onProgress) {
    const routes = [];
    const best = new Map();
    let failed = 0;
    const withFile = s.list.filter((a) => a.file && source.has(a.file));
    for (let i = 0; i < withFile.length; i++) {
      const a = withFile[i];
      try {
        const pts = await root.Parse.parseTrack(a.file, await source.get(a.file)());
        if (pts.length > 1) {
          routes.push({ activity: a, pts: root.Parse.simplify(pts, 160) });
          if (a.sport === 'run' || a.sport === 'trail') {
            const timed = pts.filter((p) => Number.isFinite(p[2]));
            for (const [m, label] of EFFORTS) {
              if (!timed.length || timed[timed.length - 1][3] < m) continue;
              const t = root.Parse.bestEffort(timed, m);
              if (t < (best.get(label)?.time ?? Infinity)) best.set(label, { label, time: t, activity: a });
            }
          }
        }
      } catch (e) { failed++; }
      if (onProgress && (i % 5 === 0 || i === withFile.length - 1)) {
        onProgress(i + 1, withFile.length);
        await new Promise((r) => setTimeout(r));
      }
    }
    s.routes = routes;
    s.efforts = EFFORTS.map(([, l]) => best.get(l)).filter(Boolean);
    s.failedTracks = failed;
    return s;
  }

  root.Stats = { compute, tracks, years, sport, dayKey, dayNum };
})(typeof window !== 'undefined' ? window : globalThis);
