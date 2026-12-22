import { METHODS, PRAYERS, NAMES, prayerTimes, qibla, dayIn, addDays, makeICS } from './calc.js';
import { AYAT, HADITH, CITIES, GREET } from './data.js';
import { AZKAR, FAST, FAST_AYAH, IFTAR_DUA, RAMADAN } from './azkar.js';
import { FACTS } from './facts.js';

const $ = s => document.querySelector(s);
const KEY = 'namaz';
const S = Object.assign({ place: null, method: 'russia', asr: 2, offsets: {}, before: 10, hijri: 0, goal: 8, days: {}, tas: 0, n: 0, debt: 0, prep: {} }, JSON.parse(localStorage.getItem(KEY) || '{}'));
const save = () => localStorage.setItem(KEY, JSON.stringify(S));
const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
let zikr = null, widgetParts = null, tab = 'today', heading = null, shownDay = null, shownNext = null;

const cfg = () => ({ ...S.place, method: S.method, asr: S.asr, offsets: S.offsets });
const today = () => dayIn(S.place.tz);
const rec = d => S.days[d] || { p: {}, w: 0, d: {} };
const edit = fn => { const d = today(), r = rec(d); fn(r); S.days[d] = r; save(); render(); };
const hm = ms => Number.isFinite(ms) ? new Intl.DateTimeFormat('ru', { timeZone: S.place.tz, hour: '2-digit', minute: '2-digit' }).format(ms) : '—';
const weekday = d => new Date(d + 'T12:00:00Z').getUTCDay();
const pname = (p, d) => p === 'dhuhr' && weekday(d) === 5 ? 'Джума' : NAMES[p];
const plural = (n, a, b, c) => n % 10 === 1 && n % 100 !== 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? b : c;

const HM = ['мухаррама', 'сафара', 'раби аль-авваля', 'раби ас-сани', 'джумада аль-уля', 'джумада ас-сания', 'раджаба', 'шаабана', 'рамадана', 'шавваля', 'зуль-каады', 'зуль-хиджи'];
function hijri(day) {
  const o = {};
  for (const p of new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { timeZone: 'UTC', day: 'numeric', month: 'numeric', year: 'numeric' }).formatToParts(new Date(addDays(day, S.hijri) + 'T12:00:00Z'))) o[p.type] = parseInt(p.value);
  return { d: o.day, m: o.month, text: `${o.day} ${HM[o.month - 1]} ${o.year}` };
}
function fastHint(day) {
  const h = hijri(day), w = weekday(day);
  if ((h.m === 10 && h.d === 1) || (h.m === 12 && h.d >= 10 && h.d <= 13)) return 'Праздничные дни: сегодня не постятся (аль-Бухари, 1990; Муслим, 1141)';
  if (h.m === 9) return 'Рамадан: обязательный пост';
  if (h.m === 12 && h.d === 9) return 'День Арафа: желательный пост (Муслим, 1162)';
  if (h.m === 1 && (h.d === 9 || h.d === 10)) return 'Ашура: желательный пост (Муслим, 1162 и 1134)';
  if (h.d >= 13 && h.d <= 15) return 'Белые дни: желательный пост (ат-Тирмизи, 761)';
  if (w === 1 || w === 4) return 'Понедельник и четверг: пост по сунне (ат-Тирмизи, 745)';
  return '';
}

function greeting(d) {
  const known = RAMADAN.find(x => x.end.slice(0, 4) === d.slice(0, 4)), h = hijri(d);
  const on = (day, m, n) => day ? day === d : h.m === m && h.d === n;
  return [GREET.dates[d.slice(5)], on(known?.start, 9, 1) && GREET.ramadan, on(known && addDays(known.end, 1), 10, 1) && GREET.eid, on(known?.kurban, 12, 10) && GREET.kurban].filter(Boolean).map(g => `<section><div class="list pad greet"><h2>${g.title}</h2><p class="ru">${g.text}</p><p class="dim">${g.from}</p></div></section>`).join('');
}

function timeline() {
  const d = today(), all = [];
  for (const x of [addDays(d, -1), d, addDays(d, 1)]) {
    const t = prayerTimes(x, cfg());
    for (const p of PRAYERS) if (Number.isFinite(t[p])) all.push({ p, d: x, t: t[p] });
  }
  const i = all.findIndex(x => x.t > Date.now());
  return { next: all[i], cur: all[i - 1] };
}

function skyArc(t) {
  const W = 390, start = t.dhuhr - 432e5, X = ms => (ms - start) / 864e5 * W;
  const c = ms => Math.cos((ms - t.dhuhr) / 864e5 * 2 * Math.PI), hz = (c(t.sunrise) + c(t.maghrib)) / 2;
  const Y = ms => 74 - c(ms) * 50, H = 74 - (Number.isFinite(hz) ? hz : 0) * 50;
  let path = '';
  for (let i = 0; i <= 48; i++) path += `${i ? 'L' : 'M'}${X(start + i * 18e5).toFixed(1)} ${Y(start + i * 18e5).toFixed(1)}`;
  const wrap = ms => start + (((ms - start) % 864e5) + 864e5) % 864e5, now = wrap(Date.now());
  const dots = PRAYERS.filter(p => Number.isFinite(t[p])).map(p => `<circle cx="${X(wrap(t[p]))}" cy="${Y(wrap(t[p]))}" r="4" fill="#fff"/>`).join('');
  return `<svg viewBox="0 0 390 136" aria-hidden="true"><path d="${path}" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="1.5"/><rect y="${H}" width="390" height="${136 - H}" fill="#000" fill-opacity=".2"/>${dots}<circle cx="${X(now)}" cy="${Y(now)}" r="18" fill="#f3d9a0" fill-opacity=".25"/><circle cx="${X(now)}" cy="${Y(now)}" r="10" fill="#f3d9a0"/></svg>`;
}

const DEEDS = [['am', 'Утренние азкары'], ['pm', 'Вечерние азкары'], ['quran', 'Чтение Корана'], ['duha', 'Намаз духа'], ['sadaqa', 'Садака или доброе дело'], ['fast', 'Пост']];
const check = (on, attr, label, end = '', cls = '') => `<button class="row ${cls}" aria-pressed="${!!on}" ${attr}><span class="box"></span><span>${label}</span><span class="t num">${end}</span></button>`;

function viewToday() {
  const d = today(), t = prayerTimes(d, cfg()), r = rec(d), { next, cur } = timeline(), h = hijri(d), eve = Date.now() >= t.maghrib ? hijri(addDays(d, 1)) : h, n = Math.floor(Date.parse(d) / 864e5);
  const a = AYAT[n % AYAT.length], s = HADITH[n % HADITH.length], f = FACTS[n % FACTS.length], ram = h.m === 9, now = Date.now();
  shownDay = d; shownNext = next?.t;
  const mood = now < t.fajr || now >= t.isha ? 'night' : now < t.sunrise ? 'fajr' : now < t.asr ? 'day' : now < t.maghrib ? 'asr' : 'maghrib';
  const date = new Intl.DateTimeFormat('ru', { timeZone: S.place.tz, weekday: 'long', day: 'numeric', month: 'long' }).format(now);
  const rows = PRAYERS.map(p => check(r.p[p], `data-p="${p}"`, pname(p, d) + (ram && p === 'maghrib' ? ', ифтар' : ram && p === 'fajr' ? ', конец сухура' : ''), hm(t[p]), cur?.d === d && cur.p === p ? 'now' : '') + (p === 'fajr' ? `<div class="row sub"><span>Восход</span><span class="t num">${hm(t.sunrise)}</span></div>` : '')).join('');
  const week = [-6, -5, -4, -3, -2, -1, 0].map(i => { const x = addDays(d, i), c = PRAYERS.filter(p => rec(x).p[p]).length; return `<div><i style="--p:${c * 20}%"><span>${c}</span></i>${['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'][weekday(x)]}</div>`; }).join('');
  const hint = fastHint(d);
  return `<header class="sky ${mood}">
    <h1 class="name">Намаз для Карима</h1>
    <div class="top"><div>${date}<br>${eve.text}</div><button data-go="settings">${S.place.name}</button></div>
    ${next ? `<div class="next">${pname(next.p, next.d)} через</div><div class="count" id="count"></div><div class="at num">в ${hm(next.t)}</div>` : '<div class="next">Для этого места время не рассчитать: солнце не восходит или не заходит. Узнай время в местной мечети.</div>'}
    ${skyArc(t)}</header>
  ${greeting(d)}
  <section><h2>Намазы сегодня</h2><div class="list">${rows}</div><div class="week" aria-label="Отмечено намазов за неделю">${week}</div></section>
  <section><h2>Аят дня</h2><div class="list pad"><p class="ar" lang="ar">${a.ar}</p><p class="ru">${a.ru}</p><p class="dim">Сура «${a.sura}», ${a.ref}. Передан смысл.</p></div></section>
  <section><h2>Наставление на день</h2><div class="list pad"><p class="ru" style="margin-top:0">${s.text}</p><p class="dim">Хадис по смыслу: ${s.src}</p><p class="act">${s.act}</p></div></section>
  <section><h2>Факт дня</h2><div class="list pad"><p class="ru" style="margin-top:0">${f[0]}</p><p class="dim">${f[1]}</p></div></section>
  <section><h2>Вода</h2><div class="list pad"><p><b class="num">${r.w} из ${S.goal}</b> ${plural(S.goal, 'стакана', 'стаканов', 'стаканов')}, ${(r.w * 250).toLocaleString('ru')} мл</p>
    <div class="glasses" aria-hidden="true">${Array.from({ length: Math.max(S.goal, r.w) }, (_, i) => `<i class="${i < r.w ? 'f' : ''}"></i>`).join('')}</div>
    <div class="btns"><button class="btn" data-w="1">Выпил стакан</button><button class="btn w" data-w="-1" ${r.w ? '' : 'disabled'}>Убрать</button></div>
    <p class="dim act">${r.d.fast ? 'Сегодня пост: пей между ифтаром и сухуром.' : 'Скажи «Бисмиллях», пей сидя и в три приёма, затем скажи «Альхамдулиллях».'}</p></div></section>
  <section><h2>Азкары</h2><div class="btns"><button class="btn" data-z="a">Утренние</button><button class="btn" data-z="p">Вечерние</button></div></section>
  <section><h2>Дела дня</h2><div class="list">${DEEDS.map(([k, l]) => check(r.d[k], `data-d="${k}"`, k === 'fast' && hint ? `${l}<br><span class="dim">${hint}</span>` : l)).join('')}</div></section>`;
}

const TAS = [['سُبْحَانَ اللَّهِ', 'СубханАллах', 'Пречист Аллах', 33], ['الْحَمْدُ لِلَّهِ', 'Альхамдулиллях', 'Хвала Аллаху', 33], ['اللَّهُ أَكْبَرُ', 'Аллаху акбар', 'Аллах велик', 33], [AZKAR.find(a => a.id === 'tawhid').ar, 'Ля иляха илляллаху вахдаху ля шарика лях…', 'Нет божества, кроме одного Аллаха, у Него нет сотоварища. Ему власть и хвала, и Он всемогущ.', 1]];
const ZIKR = [['t', 'Тасбих'], ['a', 'Утро'], ['p', 'Вечер']];
const seg = () => `<div class="seg">${ZIKR.map(([k, l]) => `<button data-z="${k}" aria-pressed="${zikr === k}">${l}</button>`).join('')}</div>`;
const azLeft = (r, w) => AZKAR.filter(a => a.when.includes(w) && ((r.az || {})[w + a.id] || 0) < a.n).length;
function viewZikr() {
  zikr ||= 't';
  if (zikr === 't') return viewTasbih();
  const r = rec(today()), list = AZKAR.filter(a => a.when.includes(zikr)), left = azLeft(r, zikr);
  return `<section class="page"><h1>${zikr === 'a' ? 'Утренние' : 'Вечерние'} азкары</h1>${seg()}<p class="dim">${left ? `Осталось: ${left} из ${list.length}` : 'Все прочитаны'}. ${zikr === 'a' ? 'Читают после фаджра.' : 'Читают после асра.'}</p></section>
  ${list.map(a => { const n = (r.az || {})[zikr + a.id] || 0, ok = n >= a.n; return `<section><div class="list pad"><p class="ar" lang="ar">${a.ar.replace(/\n/g, '<br><br>')}</p><p class="ru">${a.ru}</p>${a.lat ? `<details><summary>Произношение латиницей</summary><p>${a.lat}</p></details>` : ''}<p class="dim">${a.src}</p><button class="btn full ${ok ? 'w' : ''}" data-az="${a.id}" ${ok ? 'disabled' : ''}>${ok ? 'Прочитано' : a.n === 1 ? 'Прочитал' : `${n} из ${a.n}`}</button></div></section>`; }).join('')}
  <section><button class="btn w full" id="azreset">Начать заново</button><p class="dim" style="margin:14px 0">Арабский текст: «Хисн аль-Муслим» и сборники хадисов. Русский текст передаёт смысл.</p></section>`;
}

function ramadan() {
  const d = today(), known = RAMADAN.find(x => x.end >= d);
  if (known) return known;
  // Дальше утверждённого календаря считаем по Умм аль-Кура.
  let a = d;
  while (hijri(a).m === 9) a = addDays(a, -1);
  while (hijri(a).m !== 9) a = addDays(a, 1);
  let b = a;
  while (hijri(addDays(b, 1)).m === 9) b = addDays(b, 1);
  return { start: a, end: b, calc: true };
}
const span = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const dm = d => new Intl.DateTimeFormat('ru', { timeZone: 'UTC', day: 'numeric', month: 'long' }).format(new Date(d + 'T12:00:00Z'));
const dur = ms => `${Math.floor(ms / 36e5)} ч ${Math.floor(ms / 6e4) % 60} мин`;
function viewFast() {
  const d = today(), m = ramadan(), t = prayerTimes(d, cfg()), t2 = prayerTimes(addDays(d, 1), cfg()), now = Date.now();
  const wait = span(d, m.start), len = span(m.start, m.end) + 1, inside = wait <= 0, prep = S.prep[m.start] || {};
  const fasting = now >= t.fajr && now < t.maghrib, end = now < t.fajr ? t.fajr : fasting ? t.maghrib : t2.fajr;
  shownDay = d; shownNext = end;
  const items = (list, box) => `<div class="list">${list.map((x, i) => box ? check(prep[i], `data-prep="${i}"`, `${x.t}<br><span class="dim">${x.s}</span>`) : `<div class="row"><span>${x.t}<br><span class="dim">${x.s}</span></span></div>`).join('')}</div>`;
  const days = Array.from({ length: len }, (_, i) => addDays(m.start, i));
  const during = `<section><h2>Во время поста</h2>${items(FAST.during)}</section>`, before = `<section><h2>Что сделать до Рамадана</h2>${items(FAST.before, true)}</section>`;
  return `<header class="sky night" style="padding-bottom:22px"><h1 class="name">Пост</h1>
    <div class="next">${inside ? 'Рамадан, день' : 'До Рамадана'}</div><div class="count">${inside ? `${1 - wait} из ${len}` : `${wait} ${plural(wait, 'день', 'дня', 'дней')}`}</div>
    <div class="at">${dm(m.start)} – ${dm(m.end)} ${m.end.slice(0, 4)}${m.qadr ? `<br>Ночь предопределения: на ${dm(addDays(m.qadr, 1))}` : ''}<br>Праздник (Ораза айт): ${dm(addDays(m.end, 1))}</div>
    <p style="margin-top:10px;font-size:15px">${m.calc ? 'Предварительно, по календарю Умм аль-Кура.' : 'По календарю ДУМ Казахстана.'} Дата может сдвинуться на день, жди объявления муфтията.</p></header>
  <section><h2>Окно поста сегодня</h2><div class="list">
    <div class="row ${fasting ? '' : 'now'}"><span>Окно закрывается<br><span class="dim">конец сухура, начало поста</span></span><span class="t num">${hm(now >= t.maghrib ? t2.fajr : t.fajr)}</span></div>
    <div class="row ${fasting ? 'now' : ''}"><span>Окно открывается<br><span class="dim">ифтар, можно есть и пить</span></span><span class="t num">${hm(t.maghrib)}</span></div>
    <div class="row"><span>${fasting ? 'Окно откроется через' : 'Окно закроется через'}</span><b class="t num" id="count"></b></div></div>
    <p class="dim" style="margin-top:10px">Пост сегодня длится ${dur(t.maghrib - t.fajr)}. Начало считаем по фаджру, это самая ранняя граница. Сверь с таблицей своей мечети. Коран, 2:187.</p></section>
  ${inside ? during : before}
  <section><h2>Долг по постам</h2><div class="list"><div class="field"><span>Осталось восполнить</span>${step('debt', S.debt)}</div></div></section>
  <section><h2>Дуа для ифтара</h2><div class="list pad"><p class="ar" lang="ar">${IFTAR_DUA}</p><p class="ru">Жажда ушла, жилы наполнились влагой, и награда утверждена, если пожелает Аллах.</p><p class="dim">Абу Дауд, 2357</p></div></section>
  <section><h2>Аят о посте</h2><div class="list pad"><p class="ar" lang="ar">${FAST_AYAH}</p><p class="ru">О верующие! Вам предписан пост, как он был предписан тем, кто жил до вас, чтобы вы стали богобоязненными.</p><p class="dim">Коран, 2:183. Передан смысл.</p></div></section>
  ${inside ? '' : during}
  <section><h2>После Рамадана</h2>${items(FAST.after)}</section>
  <section><h2>Расписание Рамадана</h2><details class="list pad"><summary>${len} дней, ${S.place.name}</summary><table><tr><th>День</th><th>Сухур до</th><th>Ифтар</th></tr>${days.map((x, i) => { const y = prayerTimes(x, cfg()); return `<tr${x === d ? ' class="now"' : ''}><td>${i + 1}. ${dm(x)}</td><td>${hm(y.fajr)}</td><td>${hm(y.maghrib)}</td></tr>`; }).join('')}</table></details>
  <p class="dim" style="margin:14px 0">Хадисы и аяты переданы по смыслу. Если есть болезнь или сомнения, спроси врача и имама.</p></section>`;
}

function viewTasbih() {
  const done = S.tas >= TAS.length, x = TAS[Math.min(S.tas, 3)];
  return `<section class="page"><h1>Тасбих</h1>${seg()}<p class="dim">После намаза: 33, 33, 33 и ещё один раз, всего сто (Муслим, 597)</p>
    <p class="ar" lang="ar" style="text-align:center;font-size:36px;margin-top:18px">${done ? '' : x[0]}</p>
    <p style="text-align:center"><b>${done ? 'Готово, все сто' : x[1]}</b><br><span class="dim">${done ? 'Нажми на круг, чтобы начать снова' : x[2]}</span></p>
    <button class="tap" id="tap" style="--p:${done ? 100 : S.n / x[3] * 100}%" aria-label="Посчитать"><span><b>${done ? 100 : S.n}</b><span class="dim">${done ? '' : 'из ' + x[3]}</span></span></button>
    <button class="btn w full" id="tasreset">Начать заново</button></section>`;
}

function viewQibla() {
  const q = qibla(S.place.lat, S.place.lng), rot = heading ?? 0, diff = Math.abs(((q.bearing - rot + 540) % 360) - 180), ok = heading !== null && diff < 5;
  return `<section class="page"><h1>Кибла</h1><p class="dim">${S.place.name}: ${Math.round(q.bearing)}° от севера, до Каабы ${q.km.toLocaleString('ru')} км</p>
    <div class="dial ${ok ? 'ok' : ''}"><svg viewBox="-100 -100 200 200" role="img" aria-label="Направление на киблу ${Math.round(q.bearing)} градусов">
      <g transform="rotate(${-rot})" fill="var(--dim)" font-size="13" text-anchor="middle">${[['С', 0], ['В', 90], ['Ю', 180], ['З', 270]].map(([l, a]) => `<text y="-80" transform="rotate(${a})">${l}</text>`).join('')}
      <g transform="rotate(${q.bearing})"><path d="M0-62L13 14 0 5-13 14z" fill="var(--acc)"/><rect x="-8" y="-122" width="16" height="16" fill="var(--ink)"/><path d="M-8-117H8" stroke="#d9a441" stroke-width="2.5"/></g></g></svg></div>
    <p style="text-align:center">${heading === null ? 'Включи компас и положи телефон ровно' : ok ? '<b>Ты смотришь на киблу</b>' : 'Поворачивайся, пока стрелка не укажет вверх'}</p>
    ${heading === null ? '<button class="btn full" id="compass">Включить компас</button><p class="dim" id="cmsg" style="margin-top:10px"></p>' : '<p class="dim" style="margin-top:10px;text-align:center">Держи телефон подальше от металла и магнитов.</p>'}</section>`;
}

const cityOptions = () => `<option value="">${S.place && !S.place.id ? S.place.name : 'Выбери город'}</option>` + CITIES.map(c => `<option value="${c.id}" ${S.place?.id === c.id ? 'selected' : ''}>${c.name}</option>`).join('');
const step = (k, v) => `<div class="step"><button data-s="${k}" data-v="-1" aria-label="Меньше">−</button><b class="num">${v}</b><button data-s="${k}" data-v="1" aria-label="Больше">+</button></div>`;
const signed = n => n > 0 ? '+' + n : n < 0 ? '−' + -n : '0';
// Готовая подписка есть для городов из списка со стандартными настройками.
const feed = () => S.place.id && S.place.method === S.method && S.before === 10 && !Object.values(S.offsets).some(Boolean) ? `cal/${S.place.id}-${S.asr}.ics` : null;

function viewSettings() {
  const f = feed(), opt = (o, v) => Object.entries(o).map(([k, l]) => `<option value="${k}" ${String(v) === k ? 'selected' : ''}>${l}</option>`).join('');
  return `<section class="page"><h1>Настройки</h1></section>
  ${standalone ? '' : '<section><div class="list pad"><h2>Добавь на экран «Домой»</h2><p>В Safari нажми «Поделиться», затем «На экран „Домой“». Открывай с новой иконки: отметки хранятся отдельно от Safari.</p></div></section>'}
  <section><h2>Напоминания о намазе</h2><div class="list pad"><p>Приходят через Календарь iPhone: за ${S.before} минут и в само время намаза, даже когда приложение закрыто.</p>
    ${f ? `<a class="btn full" href="webcal://${location.host}${location.pathname.replace(/[^/]*$/, '')}${f}">Подписаться на календарь</a><p class="dim act">Нажми «Подписаться». Если появится «Удалить напоминания», оставь выключенным. Сменил город или мазхаб: удали старый календарь и подпишись снова.</p>`
      : '<button class="btn full" id="ics">Добавить на 60 дней</button><p class="dim act">Открой файл и добавь все события в отдельный новый календарь: так его легко удалить целиком. Через 60 дней повтори.</p>'}
  </div></section>
  <section><h2>Виджет</h2><div class="list pad"><p>10 виджетов на экран «Домой» и 7 на экран блокировки. Работают через бесплатное приложение Scriptable.</p>
    <img src="widgets.png" loading="lazy" alt="Все варианты виджетов с номерами" style="width:100%;border-radius:12px;margin-top:12px">
    <p class="dim">Примерный вид. На iPhone значки и шрифт немного другие.</p>
    <a class="btn w full" href="https://apps.apple.com/app/scriptable/id1405459188">1. Установить Scriptable</a>
    <button class="btn full" id="wcopy">2. Скопировать виджет</button>
    <p class="act">3. В Scriptable нажми «+», вставь скопированное и назови скрипт «Намаз».</p>
    <p style="margin-top:8px">4. На экране «Домой» удерживай пустое место, добавь виджет Scriptable нужного размера.</p>
    <p style="margin-top:8px">5. Удерживай сам виджет, открой его настройки и в поле Script выбери «Намаз», а в поле Parameter впиши номер варианта. Без номера будет первый.</p>
    <p class="dim act">Сменил город или настройки расчёта: скопируй виджет заново и замени текст скрипта.</p></div></section>
  <section><h2>Место и расчёт</h2><div class="list">
    <div class="field"><label for="city">Город</label><select id="city">${cityOptions()}</select></div>
    <button class="row" id="geo">Определить по геопозиции<span class="t dim" id="gmsg"></span></button>
    <div class="field"><label for="method">Метод</label><select id="method">${opt(Object.fromEntries(Object.entries(METHODS).map(([k, m]) => [k, m.name])), S.method)}</select></div>
    <div class="field"><label for="asr">Аср</label><select id="asr">${opt({ 2: 'Ханафитский', 1: 'Шафиитский, маликитский, ханбалитский' }, S.asr)}</select></div>
    <div class="field"><label for="before">Напомнить за</label><select id="before">${opt({ 5: '5 минут', 10: '10 минут', 15: '15 минут', 20: '20 минут', 30: '30 минут' }, S.before)}</select></div>
  </div></section>
  <section><h2>Поправка, минуты</h2><p class="dim" style="margin-bottom:10px">Сверь время с расписанием своей мечети и подгони, если отличается.</p><div class="list">${PRAYERS.map(p => `<div class="field"><span>${NAMES[p]}</span>${step('o:' + p, signed(S.offsets[p] || 0))}</div>`).join('')}</div></section>
  <section><h2>Остальное</h2><div class="list"><div class="field"><span>Цель, стаканов</span>${step('goal', S.goal)}</div><div class="field"><span>Дата хиджры, дни</span>${step('hijri', signed(S.hijri))}</div></div>
  <p class="dim" style="margin:14px 0">Арабский текст аятов: tanzil.net. Аяты и хадисы на русском переданы по смыслу. По вопросам религии обращайся к имаму. Все отметки и геопозиция остаются на телефоне.</p></section>`;
}

const TABS = { today: ['Сегодня', '<circle cx="12" cy="12" r="4.5"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>', viewToday], fast: ['Пост', '<path d="M19 14.5A8 8 0 1 1 10 4a6.5 6.5 0 0 0 9 10.5z"/><path d="M17 4v4M15 6h4"/>', viewFast], tasbih: ['Зикр', '<circle cx="12" cy="10" r="7" stroke-dasharray="2.6 1.8"/><path d="M12 17v5M10 22h4"/>', viewZikr], qibla: ['Кибла', '<circle cx="12" cy="12" r="9.5"/><path d="M15.8 8.2l-2.2 5.4-5.4 2.2 2.2-5.4z"/>', viewQibla], settings: ['Настройки', '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>', viewSettings] };

function render() {
  $('#tabs').innerHTML = Object.entries(TABS).map(([k, [l, i]]) => `<button data-go="${k}" ${k === tab ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${i}</svg>${l}</button>`).join('');
  if (!S.place) {
    const d = $('#setup');
    d.innerHTML = `<h1>Ассаляму алейкум, Карим</h1><p>Укажи, где ты, чтобы рассчитать время намаза.</p><button class="btn full" id="geo" style="margin-top:18px">Определить по геопозиции</button><select id="city" aria-label="Город">${cityOptions()}</select><p class="dim" id="gmsg">Геопозиция остаётся на телефоне.</p>`;
    if (!d.open) d.showModal();
    return;
  }
  if ($('#setup').open) $('#setup').close();
  $('#view').innerHTML = TABS[tab][2]();
  tick();
}
function tick() {
  if (!S.place || (tab !== 'today' && tab !== 'fast')) return;
  if (today() !== shownDay || Date.now() >= shownNext) return render();
  const el = $('#count');
  if (!el) return;
  const s = Math.ceil((shownNext - Date.now()) / 1000), z = n => String(n).padStart(2, '0');
  el.textContent = `${Math.floor(s / 3600)}:${z(Math.floor(s / 60) % 60)}:${z(s % 60)}`;
}

function setPlace(p) { S.place = p; if (p.method) S.method = p.method; save(); render(); }
// Рядом с городом из списка берём сам город: для него есть готовый календарь.
function placeAt(lat, lng) {
  const km = c => Math.hypot(c.lat - lat, (c.lng - lng) * Math.cos(lat * Math.PI / 180)) * 111;
  const near = CITIES.reduce((a, b) => km(b) < km(a) ? b : a);
  return km(near) < 25 ? near : { name: 'Моё место', lat, lng, tz: Intl.DateTimeFormat().resolvedOptions().timeZone, method: km(near) < 500 ? near.method : 'mwl' };
}
function locate() {
  $('#gmsg').textContent = 'Определяю…';
  navigator.geolocation.getCurrentPosition(
    p => setPlace(placeAt(p.coords.latitude, p.coords.longitude)),
    () => { $('#gmsg').textContent = 'Нет доступа. Выбери город.'; }, { timeout: 15000, maximumAge: 6e5 });
}
async function shareICS() {
  const file = new File([makeICS(today(), 60, cfg(), S.before)], 'namaz.ics', { type: 'text/calendar' });
  if (standalone && navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file] }).catch(() => {});
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: 'namaz.ics' });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
}
// Текст загружаем заранее: Safari разрешает копировать только сразу после нажатия.
const loadWidget = () => Promise.all(['calc.js', 'widget.js'].map(f => fetch(f).then(r => { if (!r.ok) throw r.status; return r.text(); }))).then(p => { widgetParts = p; }, () => {});
async function copyWidget(b) {
  if (!widgetParts) { loadWidget(); b.textContent = 'Нет сети, нажми ещё раз'; return; }
  const { name, lat, lng, tz, method, asr, offsets } = cfg();
  try {
    await navigator.clipboard.writeText(`const CFG = ${JSON.stringify({ name, lat, lng, tz, method, asr, offsets, hijri: S.hijri })};\nconst AYAT = ${JSON.stringify(AYAT.filter(a => a.ru.length <= 110).map(({ ref, sura, ru }) => ({ ref, sura, ru })))};\n` + widgetParts[0].replace(/^export /gm, '') + widgetParts[1]);
    b.textContent = 'Скопировано';
  } catch { b.textContent = 'Не удалось скопировать'; }
}
async function compass() {
  const msg = t => { if ($('#cmsg')) $('#cmsg').textContent = t; }, E = window.DeviceOrientationEvent;
  try {
    if (E?.requestPermission && await E.requestPermission() !== 'granted') return msg('Нет доступа к датчикам. Закрой приложение, открой снова и разреши.');
  } catch { return msg('Не удалось включить компас.'); }
  let last = 0;
  addEventListener('deviceorientation', e => {
    if (!Number.isFinite(e.webkitCompassHeading) || Date.now() - last < 60) return;
    last = Date.now(); heading = e.webkitCompassHeading;
    if (tab === 'qibla') render();
  });
  setTimeout(() => heading === null && msg('Компас не отвечает. Ориентируйся по градусам от севера.'), 2500);
}

document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if (d.go) { tab = d.go; render(); scrollTo(0, 0); }
  else if (d.p) edit(r => { r.p[d.p] = !r.p[d.p]; });
  else if (d.d) edit(r => { r.d[d.d] = !r.d[d.d]; });
  else if (d.w) edit(r => { r.w = Math.max(0, r.w + +d.w); });
  else if (d.s) {
    const v = +d.v, [k, p] = d.s.split(':');
    if (k === 'o') S.offsets[p] = Math.max(-60, Math.min(60, (S.offsets[p] || 0) + v));
    else if (k === 'debt') S.debt = Math.max(0, S.debt + v);
    else if (k === 'goal') S.goal = Math.max(1, Math.min(20, S.goal + v));
    else S.hijri = Math.max(-2, Math.min(2, S.hijri + v));
    save(); render();
  }
  else if (d.z) { const same = tab === 'tasbih'; zikr = d.z; tab = 'tasbih'; render(); if (!same || zikr !== 't') scrollTo(0, 0); }
  else if (d.az) edit(r => {
    const w = zikr, a = AZKAR.find(x => x.id === d.az && x.when.includes(w)), k = w + a.id;
    r.az ||= {};
    r.az[k] = Math.min(a.n, (r.az[k] || 0) + 1);
    if (!azLeft(r, w)) r.d[w === 'a' ? 'am' : 'pm'] = true;
  });
  else if (b.id === 'azreset') edit(r => { for (const k in r.az || {}) if (k[0] === zikr) delete r.az[k]; });
  else if (d.prep) { const k = ramadan().start, p = S.prep[k] ||= {}; p[d.prep] = !p[d.prep]; save(); render(); }
  else if (b.id === 'tap') {
    if (S.tas >= TAS.length) S.tas = S.n = 0;
    else if (++S.n >= TAS[S.tas][3]) { S.tas++; S.n = 0; }
    save(); render();
  }
  else if (b.id === 'tasreset') { S.tas = S.n = 0; save(); render(); }
  else if (b.id === 'geo') locate();
  else if (b.id === 'ics') shareICS();
  else if (b.id === 'compass') compass();
  else if (b.id === 'wcopy') copyWidget(b);
});
document.addEventListener('change', e => {
  const { id, value } = e.target;
  if (id === 'city' && value) return setPlace(CITIES.find(c => c.id === value));
  if (id === 'method') S.method = value;
  else if (id === 'asr' || id === 'before') S[id] = +value;
  else return;
  save(); render();
});
$('#setup').addEventListener('cancel', e => e.preventDefault());
document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
// Первая версия ставила российский метод вне России: один раз исправляем сохранённое место.
if (S.place && S.v !== 2) {
  const old = S.place.method || 'russia', p = S.place.id ? CITIES.find(c => c.id === S.place.id) : placeAt(S.place.lat, S.place.lng);
  if (S.method === old) S.method = p.method;
  S.place = p;
}
S.v = 2;
save();
setInterval(tick, 1000);
render();
loadWidget();
navigator.serviceWorker?.register('sw.js');
