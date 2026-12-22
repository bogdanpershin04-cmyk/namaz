// Расчёт времени намаза, киблы и календаря. Работает и в браузере, и в Node.
const D = Math.PI / 180, sin = x => Math.sin(x * D), cos = x => Math.cos(x * D);
const acos = x => Math.acos(x) / D, asin = x => Math.asin(x) / D, atan2 = (y, x) => Math.atan2(y, x) / D;
const mod = (a, n) => ((a % n) + n) % n;

export const METHODS = {
  russia: { name: 'ДУМ РФ (16° / 15°)', fajr: 16, isha: 15 },
  kz: { name: 'ДУМ Казахстана (15° / 15°)', fajr: 15, isha: 15, adj: { sunrise: -5, dhuhr: 5, asr: 5, maghrib: 5 } },
  mwl: { name: 'Всемирная исламская лига (18° / 17°)', fajr: 18, isha: 17 },
  makkah: { name: 'Умм аль-Кура, Мекка (18,5° / 90 мин)', fajr: 18.5, ishaMin: 90 },
  egypt: { name: 'Египет (19,5° / 17,5°)', fajr: 19.5, isha: 17.5 },
  karachi: { name: 'Карачи (18° / 18°)', fajr: 18, isha: 18 },
  isna: { name: 'Северная Америка, ISNA (15° / 15°)', fajr: 15, isha: 15 },
};
export const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
export const NAMES = { fajr: 'Фаджр', sunrise: 'Восход', dhuhr: 'Зухр', asr: 'Аср', maghrib: 'Магриб', isha: 'Иша' };

function sun(ms) {
  const d = ms / 864e5 + 2440587.5 - 2451545;
  const g = 357.529 + 0.98560028 * d, q = 280.459 + 0.98564736 * d;
  const L = q + 1.915 * sin(g) + 0.02 * sin(2 * g), e = 23.439 - 0.00000036 * d;
  const ra = mod(atan2(cos(e) * sin(L), cos(L)), 360) / 15;
  return { dec: asin(sin(e) * sin(L)), eqt: mod(q / 15 - ra + 12, 24) - 12 };
}

// day = 'YYYY-MM-DD'. Возвращает метки времени в мс, NaN — если солнце не заходит или не восходит.
export function prayerTimes(day, { lat, lng, method = 'russia', asr = 2, offsets = {} }) {
  const m = METHODS[method], base = Date.parse(day + 'T00:00:00Z'), H = 36e5;
  const noon = t => base + (12 - lng / 15 - sun(t).eqt) * H;
  const solve = (altitude, dir) => {
    let t = noon(base + (12 - lng / 15) * H);
    for (let i = 0; i < 6; i++) {
      const { dec } = sun(t);
      const c = (sin(altitude(dec)) - sin(lat) * sin(dec)) / (cos(lat) * cos(dec));
      t = noon(t) + dir * acos(c) / 15 * H;
    }
    return t;
  };
  const r = {
    dhuhr: noon(noon(base + 12 * H)),
    sunrise: solve(() => -0.833, -1),
    maghrib: solve(() => -0.833, 1),
    asr: solve(dec => 90 - Math.atan(asr + Math.tan(Math.abs(lat - dec) * D)) / D, 1),
    fajr: solve(() => -m.fajr, -1),
  };
  // На высоких широтах летом ночь не темнеет полностью: ограничиваем долей ночи (угол / 60).
  const night = 24 * H - (r.maghrib - r.sunrise);
  const f = r.sunrise - night * m.fajr / 60;
  if (!(r.fajr >= f)) r.fajr = f;
  if (m.ishaMin) r.isha = r.maghrib + m.ishaMin * 6e4;
  else {
    r.isha = solve(() => -m.isha, 1);
    const s = r.maghrib + night * m.isha / 60;
    if (!(r.isha <= s)) r.isha = s;
  }
  for (const k in r) r[k] = Math.round(r[k] / 6e4) * 6e4 + ((offsets[k] || 0) + (m.adj?.[k] || 0)) * 6e4;
  return r;
}

export function qibla(lat, lng) {
  const kLat = 21.4225, kLng = 39.8262, d = kLng - lng;
  const a = sin((kLat - lat) / 2) ** 2 + cos(lat) * cos(kLat) * sin(d / 2) ** 2;
  return {
    bearing: mod(atan2(sin(d), cos(lat) * Math.tan(kLat * D) - sin(lat) * cos(d)), 360),
    km: Math.round(12742 * Math.asin(Math.sqrt(a))),
  };
}

export const dayIn = (tz, ms = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(ms);
export const addDays = (day, n) => new Date(Date.parse(day + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);

export function makeICS(from, days, cfg, before = 10) {
  const z = ms => new Date(ms).toISOString().replace(/[-:]|\.\d+/g, '');
  const out = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Namaz//RU', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Намаз'];
  for (let i = 0; i < days; i++) {
    const day = addDays(from, i), t = prayerTimes(day, cfg);
    const friday = new Date(day + 'T12:00:00Z').getUTCDay() === 5;
    for (const p of PRAYERS) {
      if (!Number.isFinite(t[p])) continue;
      const n = p === 'dhuhr' && friday ? 'Джума' : NAMES[p];
      out.push('BEGIN:VEVENT', `UID:${day}-${p}@namaz`, `DTSTAMP:${z(Date.parse(from + 'T00:00:00Z'))}`, `DTSTART:${z(t[p])}`, 'DURATION:PT10M', `SUMMARY:${n}`, 'TRANSP:TRANSPARENT');
      for (const b of before ? [before, 0] : [0]) out.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${b ? `Через ${b} мин ${n}` : n}`, b ? `TRIGGER:-PT${b}M` : 'TRIGGER:PT0S', 'END:VALARM');
      out.push('END:VEVENT');
    }
  }
  return out.concat('END:VCALENDAR', '').join('\r\n');
}
