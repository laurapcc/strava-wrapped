/* Datos inventados para probar la web sin un export. Generador determinista. */
(function (root) {
  'use strict';

  function build(year) {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    const activities = [];
    const files = new Map();
    const names = { run: ['Rodaje suave', 'Series en el parque', 'Tirada larga'], ride: ['Vuelta por la sierra', 'Pedaleo al atardecer'], swim: ['Largos en la pisci'], hike: ['Ruta de montaña'], weights: ['Fuerza'] };
    let id = 1;
    for (const y of [year - 1, year]) {
      const end = y === year ? new Date(y, 11, 10) : new Date(y, 11, 31);
      for (let day = new Date(y, 0, 2); day <= end; day.setDate(day.getDate() + 1)) {
        if (rnd() > (y === year ? 0.52 : 0.4)) continue;
        const r = rnd();
        const sport = r < 0.55 ? 'run' : r < 0.75 ? 'ride' : r < 0.83 ? 'swim' : r < 0.9 ? 'hike' : 'weights';
        const dist = sport === 'run' ? 4000 + rnd() ** 2 * 17000 : sport === 'ride' ? 18000 + rnd() * 70000 : sport === 'swim' ? 1000 + rnd() * 1800 : sport === 'hike' ? 7000 + rnd() * 12000 : 0;
        const speed = { run: 3.05, ride: 6.6, swim: 0.75, hike: 1.2 }[sport] || 1;
        const moving = dist ? dist / (speed * (0.9 + rnd() * 0.25)) : 2400 + rnd() * 1800;
        const date = new Date(y, day.getMonth(), day.getDate(), rnd() < 0.6 ? 7 + Math.floor(rnd() * 2) : 17 + Math.floor(rnd() * 5), Math.floor(rnd() * 60));
        const file = sport === 'weights' || sport === 'swim' ? '' : `activities/${id}.gpx`;
        activities.push({
          id: String(id), date, sport, name: names[sport][Math.floor(rnd() * names[sport].length)],
          moving, elapsed: moving * 1.08, dist, file, commute: false,
          elev: sport === 'hike' ? 300 + rnd() * 700 : sport === 'ride' ? rnd() * 900 : sport === 'run' ? rnd() * 180 : 0,
          calories: moving * 0.17, maxSpeed: speed * 1.4, avgHr: 148, maxHr: 165 + Math.floor(rnd() * 24),
          gear: sport === 'run' ? (day.getMonth() < 6 ? 'Zapatillas azules' : 'Zapatillas naranjas') : sport === 'ride' ? 'La flaca' : '',
        });
        if (file && y === year) {
          const gpx = gpxLoop(rnd, dist, moving, date);
          files.set(file, async () => new TextEncoder().encode(gpx));
        }
        id++;
      }
    }
    return { activities, files, name: 'Demo' };
  }

  // Bucle irregular alrededor de un punto inventado
  function gpxLoop(rnd, dist, moving, date) {
    const lat0 = 40.415 + (rnd() - 0.5) * 0.012, lon0 = -3.684 + (rnd() - 0.5) * 0.012;
    const R = dist / (2 * Math.PI) / 111000;
    const a = rnd() * 6.28, k1 = 2 + Math.floor(rnd() * 3), k2 = 5 + Math.floor(rnd() * 4);
    const n = 300;
    let out = '<gpx><trk><trkseg>';
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * 2 * Math.PI;
      const r = R * (1 + 0.3 * Math.sin(k1 * t + a) + 0.1 * Math.sin(k2 * t));
      const lat = lat0 + r * Math.sin(t + a) - R * Math.sin(a);
      const lon = lon0 + (r * Math.cos(t + a) - R * Math.cos(a)) * 1.3;
      out += `<trkpt lat="${lat.toFixed(6)}" lon="${lon.toFixed(6)}"><time>${new Date(+date + (moving * 1000 * i) / n).toISOString()}</time></trkpt>`;
    }
    return out + '</trkseg></trk></gpx>';
  }

  root.Demo = { build };
})(window);
