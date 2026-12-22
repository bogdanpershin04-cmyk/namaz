import { AZKAR, FAST, RAMADAN } from './app/azkar.js';
const bad = AZKAR.filter(a => !a.src || !a.ru || !/^[\u0600-\u06ff\s،:.*\u06dd]+$/.test(a.ar) || !(a.n > 0));
if (bad.length) { console.log(bad.map(b => [b.id, b.ar.replace(/[\u0600-\u06ff\s]/g, '')])); process.exit(1); }
console.log('утро', AZKAR.filter(a => a.when.includes('a')).length, 'вечер', AZKAR.filter(a => a.when.includes('p')).length, 'без источника', Object.values(FAST).flat().filter(x => !x.s).length, RAMADAN);
