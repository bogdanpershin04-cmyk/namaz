// Сверка с расписанием ДУМ Казахстана для Аксу, ханафитский аср.
import fs from 'fs';
import { prayerTimes } from './app/calc.js';
const f = x => +x.slice(0, 2) * 60 + +x.slice(3, 5);
let worst = 0, n = 0;
for (const y of [2026, 2027]) for (const r of JSON.parse(fs.readFileSync(`ref/dumk-aksu-${y}.json`)).result) {
  const t = prayerTimes(r.Date, { lat: 52.03789, lng: 76.920582, method: 'kz', asr: 2 });
  for (const p of ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']) { n++; worst = Math.max(worst, Math.abs(f(r[p]) - f(new Date(t[p] + 5 * 36e5).toISOString().slice(11, 16)))); }
}
console.log('проверено', n, 'макс. разница, мин', worst);
if (worst > 1) process.exit(1);
