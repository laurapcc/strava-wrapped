/* CSV de actividades (cualquier idioma habitual) y tracks GPS (GPX, TCX, FIT). */
(function (root) {
  'use strict';

  const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

  function parseCSV(text) {
    const rows = [];
    let row = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
        else cell += c;
      } else if (c === '"') q = true;
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(cell); cell = '';
        if (row.length > 1) rows.push(row);
        row = [];
      } else cell += c;
    }
    row.push(cell);
    if (row.length > 1) rows.push(row);
    return rows;
  }

  function num(s) {
    if (s == null) return 0;
    s = String(s).replace(/[\s\u00a0\u202f]/g, '');
    if (!s) return 0;
    const comma = s.lastIndexOf(','), dot = s.lastIndexOf('.');
    if (comma > -1 && dot > -1) s = comma > dot ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    else if (comma > -1) s = s.replace(',', '.');
    const n = parseFloat(s);
    return Number.isFinite(n) ? n : 0;
  }

  const MONTHS = [
    ['juil', 7], ['juin', 6], ['juny', 6], ['juli', 7], ['juni', 6], ['jan', 1], ['ene', 1], ['gen', 1],
    ['feb', 2], ['fev', 2], ['mar', 3], ['mrz', 3], ['abr', 4], ['apr', 4], ['avr', 4],
    ['may', 5], ['mai', 5], ['mag', 5], ['maig', 5], ['jun', 6], ['giu', 6], ['jul', 7], ['lug', 7],
    ['aug', 8], ['ago', 8], ['aou', 8], ['sep', 9], ['set', 9], ['oct', 10], ['okt', 10], ['ott', 10], ['out', 10],
    ['nov', 11], ['dec', 12], ['dic', 12], ['dez', 12], ['des', 12],
  ];

  // Las fechas del CSV vienen en UTC; devolvemos un Date (que se lee en hora local).
  function parseDate(s) {
    const t = norm(s);
    if (!t) return null;
    let y, mo, d;
    let m = t.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (m) [y, mo, d] = [+m[1], +m[2], +m[3]];
    else if ((m = t.match(/\b(\d{1,2})[\/.](\d{1,2})[\/.](\d{4})/))) [d, mo, y] = [+m[1], +m[2], +m[3]];
    else {
      const words = t.match(/[a-z]{3,}/g) || [];
      for (const w of words) {
        const hit = MONTHS.find(([p]) => w.startsWith(p));
        if (hit) { mo = hit[1]; break; }
      }
      const ym = t.match(/\b(19|20)\d{2}\b/);
      y = ym && +ym[0];
      const dm = t.match(/(?<![\d:])(\d{1,2})(?![\d:])/);
      d = dm && +dm[1];
    }
    if (!y || !mo || !d) return null;
    let h = 0, mi = 0, sec = 0;
    const tm = t.match(/(\d{1,2}):(\d{2})(?::(\d{2}))?/);
    if (tm) {
      [h, mi, sec] = [+tm[1], +tm[2], +(tm[3] || 0)];
      const after = t.slice(tm.index + tm[0].length);
      if (/^\s*p\.?\s*m/.test(after) && h < 12) h += 12;
      if (/^\s*a\.?\s*m/.test(after) && h === 12) h = 0;
    }
    return new Date(Date.UTC(y, mo - 1, d, h, mi, sec));
  }

  // [clave, ocurrencia preferida, posición en el export estándar, alias]
  const COLS = [
    ['id', 0, 0, ['activity id', 'id de actividad', 'id de la actividad']],
    ['date', 0, 1, ['activity date', 'fecha de la actividad', 'fecha de actividad']],
    ['name', 0, 2, ['activity name', 'nombre de la actividad', 'nombre de actividad']],
    ['type', 0, 3, ['activity type', 'tipo de actividad']],
    ['elapsed', 1, 15, ['elapsed time', 'tiempo transcurrido']],
    ['moving', 0, 16, ['moving time', 'tiempo en movimiento']],
    ['distKm', 0, 6, ['distance', 'distancia']],
    ['distM', 1, 17, ['distance', 'distancia']],
    ['maxSpeed', 0, 18, ['max speed', 'velocidad maxima', 'velocidad max.']],
    ['elev', 0, 20, ['elevation gain', 'desnivel positivo', 'desnivel acumulado', 'ascenso total']],
    ['maxHr', 1, 30, ['max heart rate', 'frecuencia cardiaca maxima', 'ritmo cardiaco maximo']],
    ['avgHr', 0, 31, ['average heart rate', 'frecuencia cardiaca promedio', 'frecuencia cardiaca media', 'ritmo cardiaco promedio']],
    ['calories', 0, 34, ['calories', 'calorias']],
    ['gear', 0, 11, ['activity gear', 'equipo de la actividad', 'material de la actividad', 'equipamiento de la actividad']],
    ['filename', 0, 12, ['filename', 'nombre del archivo', 'nombre de archivo']],
    ['commute', 0, 9, ['commute', 'desplazamiento', 'trayecto al trabajo']],
  ];

  function sportOf(raw) {
    const t = norm(raw).replace(/[^a-z]/g, '');
    const has = (re) => re.test(t);
    if (has(/trail/)) return 'trail';
    if (has(/virtualride|bicicletavirtual|ciclismovirtual|rodillo/)) return 'vride';
    if (has(/mountainbike|montana.*bici|bici.*montana|btt|mtb/)) return 'mtb';
    if (has(/ride|bicicleta|ciclismo|pedale|gravel|velo/)) return 'ride';
    if (has(/run|carrera|correr/)) return 'run';
    if (has(/swim|natacion|nadar/)) return 'swim';
    if (has(/hike|senderismo|excursion/)) return 'hike';
    if (has(/walk|caminata|paseo/)) return 'walk';
    if (has(/weight|pesas|fuerza/)) return 'weights';
    if (has(/yoga/)) return 'yoga';
    if (has(/pilates/)) return 'pilates';
    if (has(/snowboard|ski|esqui/)) return 'ski';
    if (has(/padel/)) return 'padel';
    if (has(/tennis|tenis/)) return 'tennis';
    if (has(/soccer|football|futbol/)) return 'football';
    if (has(/climb|escalada/)) return 'climb';
    if (has(/workout|entrenamiento|hiit|crossfit|eliptica|elliptical/)) return 'workout';
    return 'o:' + (raw || 'Otros');
  }

  function parseActivities(text) {
    const rows = parseCSV(text.replace(/^\ufeff/, ''));
    if (rows.length < 2) throw new Error('activities.csv está vacío.');
    const head = rows[0].map(norm);
    const idx = {};
    for (const [key, nth, pos, names] of COLS) {
      const hits = head.map((h, i) => (names.includes(h) ? i : -1)).filter((i) => i >= 0);
      // distM solo existe como segunda aparición de "Distance"
      if (key === 'distM') idx[key] = hits.length > 1 ? hits[1] : hits.length ? -1 : pos;
      else idx[key] = hits.length ? (hits[nth] ?? hits[0]) : pos;
    }
    const out = [];
    let bad = 0;
    for (const r of rows.slice(1)) {
      const g = (k) => (idx[k] >= 0 ? r[idx[k]] ?? '' : '');
      const date = parseDate(g('date'));
      if (!date) { bad++; continue; }
      const sport = sportOf(g('type'));
      let dist = num(g('distM'));
      if (!dist) dist = num(g('distKm')) * (sport === 'swim' && num(g('distKm')) > 100 ? 1 : 1000);
      const elapsed = num(g('elapsed'));
      out.push({
        id: g('id'), date, name: g('name'), sport,
        elapsed, moving: num(g('moving')) || elapsed, dist,
        elev: num(g('elev')), maxSpeed: num(g('maxSpeed')),
        maxHr: num(g('maxHr')), avgHr: num(g('avgHr')), calories: num(g('calories')),
        gear: g('gear').trim(), file: g('filename').trim(),
        commute: /^(true|1|si|yes|verdadero)/.test(norm(g('commute'))),
      });
    }
    if (!out.length) throw new Error('No he podido leer las fechas de activities.csv. Prueba a pedir el export con Strava en inglés o español.');
    out.skipped = bad;
    return out;
  }

  /* ---------- Tracks ---------- */
  // Punto: [lat, lon, segundos, metrosAcumulados]

  const RAD = Math.PI / 180;
  function haversine(a, b, c, d) {
    const x = Math.sin(((c - a) * RAD) / 2), y = Math.sin(((d - b) * RAD) / 2);
    return 12742000 * Math.asin(Math.sqrt(x * x + Math.cos(a * RAD) * Math.cos(c * RAD) * y * y));
  }

  function parseGPX(text) {
    const pts = [];
    const re = /<trkpt\b([^>]*?)(?:\/>|>([\s\S]*?)<\/trkpt>)/g;
    let m, dist = 0;
    while ((m = re.exec(text))) {
      const lat = /\blat="([^"]+)"/.exec(m[1]), lon = /\blon="([^"]+)"/.exec(m[1]);
      if (!lat || !lon) continue;
      const tm = m[2] && /<time>([^<]+)<\/time>/.exec(m[2]);
      const p = [+lat[1], +lon[1], tm ? Date.parse(tm[1]) / 1000 : NaN, 0];
      const prev = pts[pts.length - 1];
      if (prev) dist += haversine(prev[0], prev[1], p[0], p[1]);
      p[3] = dist;
      pts.push(p);
    }
    return pts;
  }

  function parseTCX(text) {
    const pts = [];
    const re = /<Trackpoint>([\s\S]*?)<\/Trackpoint>/g;
    let m, acc = 0;
    while ((m = re.exec(text))) {
      const lat = /<LatitudeDegrees>([^<]+)/.exec(m[1]), lon = /<LongitudeDegrees>([^<]+)/.exec(m[1]);
      if (!lat || !lon) continue;
      const tm = /<Time>([^<]+)/.exec(m[1]), dm = /<DistanceMeters>([^<]+)/.exec(m[1]);
      const p = [+lat[1], +lon[1], tm ? Date.parse(tm[1]) / 1000 : NaN, 0];
      const prev = pts[pts.length - 1];
      if (dm) acc = +dm[1];
      else if (prev) acc += haversine(prev[0], prev[1], p[0], p[1]);
      p[3] = acc;
      pts.push(p);
    }
    return pts;
  }

  function parseFIT(bytes) {
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const pts = [];
    if (bytes.length < 14) return pts;
    let p = bytes[0];
    const end = Math.min(bytes.length, p + v.getUint32(4, true));
    const defs = [];
    let lastTime = 0, acc = 0;
    const SEMI = 180 / 2147483648;
    while (p < end) {
      const h = bytes[p++];
      let local, time = null;
      if (h & 0x80) {
        local = (h >> 5) & 3;
        const off = h & 0x1f;
        time = lastTime + ((off - (lastTime & 0x1f) + 32) & 0x1f);
      } else {
        local = h & 0x0f;
        if (h & 0x40) {
          const little = bytes[p + 1] === 0;
          const global = v.getUint16(p + 2, little);
          const n = bytes[p + 4];
          p += 5;
          const fields = [];
          let size = 0;
          for (let i = 0; i < n; i++, p += 3) { fields.push([bytes[p], size, bytes[p + 1]]); size += bytes[p + 1]; }
          if (h & 0x20) {
            const nd = bytes[p++];
            for (let i = 0; i < nd; i++, p += 3) size += bytes[p + 1];
          }
          defs[local] = { little, global, fields, size };
          continue;
        }
      }
      const def = defs[local];
      if (!def || p + def.size > end) break;
      let lat = null, lon = null, dist = null;
      for (const [num_, off, len] of def.fields) {
        const at = p + off;
        if (num_ === 253 && len === 4) time = v.getUint32(at, def.little);
        else if (def.global !== 20) continue;
        else if ((num_ === 0 || num_ === 1) && len === 4) {
          const x = v.getInt32(at, def.little);
          if (x !== 0x7fffffff) { if (num_ === 0) lat = x * SEMI; else lon = x * SEMI; }
        } else if (num_ === 5 && len === 4) {
          const x = v.getUint32(at, def.little);
          if (x !== 0xffffffff) dist = x / 100;
        }
      }
      p += def.size;
      if (time != null) lastTime = time;
      if (def.global === 20 && lat != null && lon != null) {
        const prev = pts[pts.length - 1];
        if (dist != null) acc = dist;
        else if (prev) acc += haversine(prev[0], prev[1], lat, lon);
        pts.push([lat, lon, time != null ? time + 631065600 : NaN, acc]);
      }
    }
    return pts;
  }

  async function parseTrack(path, bytes) {
    let p = path.toLowerCase();
    if (p.endsWith('.gz')) {
      bytes = await root.Source.inflate(bytes, 'gzip');
      p = p.slice(0, -3);
    }
    if (p.endsWith('.fit')) return parseFIT(bytes);
    const text = new TextDecoder().decode(bytes);
    if (p.endsWith('.gpx')) return parseGPX(text);
    if (p.endsWith('.tcx')) return parseTCX(text);
    return [];
  }

  // Menor tiempo en cubrir `target` metros dentro de la actividad.
  function bestEffort(pts, target) {
    let best = Infinity, i = 0;
    for (let j = 1; j < pts.length; j++) {
      while (i + 1 < j && pts[j][3] - pts[i + 1][3] >= target) i++;
      const d = pts[j][3] - pts[i][3];
      if (d < target) continue;
      const t = (pts[j][2] - pts[i][2]) * (target / d);
      // Descarta saltos de GPS: ritmos por debajo de 2:13 /km
      if (t > 0 && target / t <= 7.5 && t < best) best = t;
    }
    return best;
  }

  function simplify(pts, max) {
    if (pts.length <= max) return pts.map((p) => [p[0], p[1]]);
    const out = [];
    for (let i = 0; i < max; i++) {
      const p = pts[Math.round((i * (pts.length - 1)) / (max - 1))];
      out.push([p[0], p[1]]);
    }
    return out;
  }

  root.Parse = { parseCSV, parseActivities, parseDate, parseTrack, sportOf, bestEffort, simplify, num, norm };
})(typeof window !== 'undefined' ? window : globalThis);
