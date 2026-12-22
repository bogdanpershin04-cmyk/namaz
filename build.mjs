// Календари-подписки на 400 дней вперёд. Запускать раз в год: node build.mjs, затем выложить папку app заново.
import fs from 'fs';
import { makeICS, dayIn } from './app/calc.js';
import { CITIES } from './app/data.js';
fs.mkdirSync('app/cal', { recursive: true });
for (const c of CITIES) for (const asr of [1, 2]) fs.writeFileSync(`app/cal/${c.id}-${asr}.ics`, makeICS(dayIn(c.tz), 400, { ...c, asr }));
