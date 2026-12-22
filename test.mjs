import {prayerTimes,qibla} from './app/calc.js';import fs from 'fs';
const ref=JSON.parse(fs.readFileSync('ref/aladhan.json'));
const C={msk:[55.7558,37.6173,'Europe/Moscow','russia'],kzn:[55.7961,49.1064,'Europe/Moscow','russia'],groz:[43.3178,45.6949,'Europe/Moscow','russia'],ist:[41.0082,28.9784,'Europe/Istanbul','mwl'],mak:[21.4225,39.8262,'Asia/Riyadh','makkah']};
let worst=0,n=0;
for(const k in ref){const c=C[k.slice(0,-10)],d=k.slice(-10).split('-').reverse().join('-');const t=prayerTimes(d,{lat:c[0],lng:c[1],method:c[3],asr:2});
for(const p of ['Fajr','Sunrise','Dhuhr','Asr','Maghrib','Isha']){const s=new Intl.DateTimeFormat('en-GB',{timeZone:c[2],hour:'2-digit',minute:'2-digit'}).format(t[p.toLowerCase()]);const f=x=>+x.slice(0,2)*60+ +x.slice(3);const e=f(s)-f(ref[k][p]);n++;worst=Math.max(worst,Math.abs(e));if(Math.abs(e)>1)console.log(k,p,s,ref[k][p])}}
console.log('checked',n,'max diff min',worst,'qibla msk',qibla(55.7558,37.6173));
