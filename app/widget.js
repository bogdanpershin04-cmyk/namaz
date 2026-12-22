
// Виджеты «Намаз». CFG, AYAT и расчёт времени приложение добавляет выше при копировании.
// Вариант выбирается числом в поле Parameter в настройках виджета. Запусти скрипт, чтобы посмотреть все.
const HOME = [
  ['Карточки', 'cards', 'gray'], ['Карточки, ночь', 'cards', 'night'], ['Карточки, светлые', 'cards', 'light'],
  ['Карточки, изумруд', 'cards', 'emerald'], ['Карточки, небо', 'cards', 'sky'], ['Крупный таймер', 'big', 'night'],
  ['Сетка', 'grid', 'black'], ['Путь солнца', 'arc', 'sky'], ['Аят дня', 'ayah', 'emerald'], ['Полоса времени', 'bar', 'gray'],
];
const LOCK = ['Сетка', 'Таймер', 'Полоса времени', 'Два ближайших'];
const ROUND = ['Название и время', 'Кольцо', 'Значок и время'];

const tz = CFG.tz, now = Date.now(), today = dayIn(tz), ROWS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'], all = [];
for (const d of [addDays(today, -1), today, addDays(today, 1)]) {
  const t = prayerTimes(d, CFG);
  for (const p of ROWS) if (Number.isFinite(t[p])) all.push({ p, d, t: t[p] });
}
const times = prayerTimes(today, CFG), prayers = all.filter(x => x.p !== 'sunrise');
const shown = all.filter(x => x.t <= now).pop(), next = prayers.find(x => x.t > now), prev = prayers.filter(x => x.t <= now).pop();
const later = prayers.filter(x => x.t > now)[1], part = next && prev ? (now - prev.t) / (next.t - prev.t) : 0;
const on = p => shown && shown.p === p;
const hm = ms => Number.isFinite(ms) ? new Intl.DateTimeFormat('ru', { timeZone: tz, hour: '2-digit', minute: '2-digit' }).format(ms) : '—';
const title = x => x.p === 'dhuhr' && new Date(x.d + 'T12:00:00Z').getUTCDay() === 5 ? 'Джума' : NAMES[x.p];
const label = p => title({ p, d: today });
const SHORT = { fajr: 'Фа', sunrise: 'Во', dhuhr: 'Зу', asr: 'Ас', maghrib: 'Ма', isha: 'Иш' };
const ICON = { fajr: 'sun.horizon', sunrise: 'sunrise', dhuhr: 'sun.max', asr: 'sun.min', maghrib: 'sunset', isha: 'moon.stars' };

// Сутки по хиджре начинаются с магриба.
const MONTHS = ['мухаррама', 'сафара', 'раби аль-авваля', 'раби ас-сани', 'джумада аль-уля', 'джумада ас-сания', 'раджаба', 'шаабана', 'рамадана', 'шавваля', 'зуль-каады', 'зуль-хиджи'];
const hijriText = (() => {
  const d = addDays(today, (CFG.hijri || 0) + (now >= times.maghrib ? 1 : 0)), o = {};
  for (const p of new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { timeZone: 'UTC', day: 'numeric', month: 'numeric', year: 'numeric' }).formatToParts(new Date(d + 'T12:00:00Z'))) o[p.type] = parseInt(p.value);
  return `${o.day} ${MONTHS[o.month - 1]} ${o.year}`;
})();

const sky = now < times.fajr || now >= times.isha ? ['#0a1726', '#1d3d56'] : now < times.sunrise ? ['#14283f', '#6b5a72'] : now < times.asr ? ['#175a78', '#2f7585'] : now < times.maghrib ? ['#235468', '#8a6233'] : ['#1f2c4b', '#99513f'];
const THEMES = {
  gray: { bg: ['#323234', '#1f1f21'], ink: '#ffffff', cell: ['#ffffff', 0.09], hi: '#3a82f7', hiInk: '#ffffff', acc: '#6aa5ff' },
  night: { bg: ['#10263a', '#2a626c'], ink: '#ffffff', cell: ['#ffffff', 0.08], hi: '#f3d9a0', hiInk: '#10263a', acc: '#f3d9a0' },
  light: { bg: ['#ffffff', '#e6eeec'], ink: '#13242b', cell: ['#13242b', 0.06], hi: '#1d6670', hiInk: '#ffffff', acc: '#1d6670' },
  emerald: { bg: ['#0c4a3a', '#07291f'], ink: '#ffffff', cell: ['#ffffff', 0.08], hi: '#d9b45b', hiInk: '#07291f', acc: '#e6c878' },
  sky: { bg: sky, ink: '#ffffff', cell: ['#000000', 0.18], hi: '#ffffff', hiInk: '#1b3448', acc: '#f3d9a0' },
  black: { bg: ['#000000', '#000000'], ink: '#ffffff', cell: ['#ffffff', 0], hi: '#000000', hiInk: '#ffffff', acc: '#ffffff', border: true },
};

function build(family, number) {
  const lock = family.startsWith('accessory'), small = family === 'small', large = family === 'large' || family.startsWith('extra');
  const pick = list => list[Math.min(Math.max(number || 1, 1), list.length) - 1];
  const [, layout, theme] = pick(HOME), T = THEMES[theme], w = new ListWidget();
  const ink = new Color(lock ? '#ffffff' : T.ink), soft = new Color(lock ? '#ffffff' : T.ink, 0.68), acc = new Color(lock ? '#ffffff' : T.acc);

  const style = (e, font, color, lines) => { e.font = font; e.lineLimit = lines || 1; e.minimumScaleFactor = 0.6; e.textColor = color || ink; return e; };
  const text = (to, s, font, color, lines) => style(to.addText(s), font, color, lines);
  // Таймер занимает всю доступную ширину, поэтому держим его в рамке.
  const timer = (to, size, width) => {
    const box = to.addStack();
    if (width) box.size = new Size(width, 0);
    const e = box.addDate(new Date(next.t));
    e.applyTimerStyle();
    return style(e, Font.boldMonospacedSystemFont(size));
  };
  const icon = (to, name, size, color) => { const s = SFSymbol.named(name); if (!s) return; const e = to.addImage(s.image); e.imageSize = new Size(size, size); e.tintColor = color || ink; };
  const draw = (to, W, H, fn) => { const c = new DrawContext(); c.size = new Size(W, H); c.opaque = false; c.respectScreenScale = true; fn(c); const e = to.addImage(c.getImage()); e.imageSize = new Size(W, H); };
  const line = (c, pts, color, width) => { const p = new Path(); pts.forEach(([x, y], i) => i ? p.addLine(new Point(x, y)) : p.move(new Point(x, y))); c.addPath(p); c.setStrokeColor(color); c.setLineWidth(width); c.strokePath(); };
  const dot = (c, x, y, r, color) => { c.setFillColor(color); c.fillEllipse(new Rect(x - r, y - r, 2 * r, 2 * r)); };
  const bar = (to, W, H) => draw(to, W, H, c => {
    for (const [len, color] of [[W, new Color(lock ? '#ffffff' : T.ink, 0.25)], [H + (W - H) * part, acc]]) {
      const p = new Path();
      p.addRoundedRect(new Rect(0, 0, len, H), H / 2, H / 2);
      c.addPath(p); c.setFillColor(color); c.fillPath();
    }
  });
  const right = (to, s, font, color) => { const r = to.addStack(); r.addSpacer(); text(r, s, font, color); };

  const head = size => {
    const top = w.addStack(), a = top.addStack();
    a.layoutVertically();
    a.size = new Size(150, 0);
    text(a, title(next), Font.mediumSystemFont(14), soft);
    timer(a, size);
    top.addSpacer();
    const b = top.addStack();
    b.layoutVertically();
    b.size = new Size(130, 0);
    right(b, CFG.name, Font.semiboldSystemFont(14));
    right(b, hijriText, Font.systemFont(11), soft);
  };
  const paint = (c, p) => {
    c.cornerRadius = 9;
    c.backgroundColor = on(p) ? new Color(T.hi) : new Color(...T.cell);
    if (T.border && on(p)) { c.borderColor = ink; c.borderWidth = 1.5; }
    return on(p) ? new Color(T.hiInk) : ink;
  };
  const cells = () => {
    const row = w.addStack();
    ROWS.forEach((p, i) => {
      if (i) row.addSpacer(3);
      const c = row.addStack(), col = paint(c, p);
      c.layoutVertically();
      c.size = new Size(46, 62);
      c.setPadding(5, 1, 5, 1);
      const mid = fn => { const l = c.addStack(); l.addSpacer(); fn(l); l.addSpacer(); };
      mid(l => text(l, label(p), Font.mediumSystemFont(10), col));
      c.addSpacer();
      mid(l => icon(l, ICON[p], 16, col));
      c.addSpacer();
      mid(l => text(l, hm(times[p]), Font.semiboldSystemFont(14), col));
    });
  };
  const list = () => ROWS.forEach((p, i) => {
    if (i) w.addSpacer(4);
    const r = w.addStack(), col = paint(r, p);
    r.centerAlignContent();
    r.setPadding(layout === 'cards' ? 6 : 4, 10, layout === 'cards' ? 6 : 4, 10);
    icon(r, ICON[p], 18, col);
    r.addSpacer(10);
    text(r, label(p), Font.mediumSystemFont(16), col);
    r.addSpacer();
    text(r, hm(times[p]), Font.semiboldSystemFont(16), col);
  });
  const grid = (size, W, H) => {
    for (let i = 0; i < 3; i++) {
      const r = w.addStack();
      [ROWS[i], ROWS[i + 3]].forEach((p, k) => {
        if (k) r.addSpacer(4);
        const c = r.addStack();
        c.size = new Size(W, H);
        c.cornerRadius = 5;
        c.centerAlignContent();
        if (on(p)) { c.borderColor = ink; c.borderWidth = 1.5; }
        c.addSpacer();
        text(c, `${SHORT[p]} ${hm(times[p])}`, on(p) ? Font.boldMonospacedSystemFont(size) : Font.mediumMonospacedSystemFont(size));
        c.addSpacer();
      });
    }
  };
  const arc = (W, H) => draw(w, W, H, c => {
    const start = times.dhuhr - 432e5, day = 864e5, wrap = ms => mod(ms - start, day) / day;
    const X = f => 8 + f * (W - 16), Y = f => H / 2 - Math.cos((f - 0.5) * 2 * Math.PI) * (H / 2 - 9), h = Y(wrap(times.sunrise));
    line(c, [[0, h], [W, h]], new Color('#ffffff', 0.3), 1);
    line(c, Array.from({ length: 61 }, (_, i) => [X(i / 60), Y(i / 60)]), new Color('#ffffff', 0.55), 2);
    for (const p of PRAYERS) if (Number.isFinite(times[p])) dot(c, X(wrap(times[p])), Y(wrap(times[p])), 3.5, new Color('#ffffff'));
    const f = wrap(now);
    dot(c, X(f), Y(f), 8.5, new Color('#f3d9a0', 0.35));
    dot(c, X(f), Y(f), 6, new Color('#f3d9a0'));
  });
  const compact = size => { // маленький квадрат
    text(w, CFG.name, Font.systemFont(12), soft);
    w.addSpacer();
    text(w, title(next) + ' через', Font.mediumSystemFont(14));
    timer(w, size);
    text(w, 'в ' + hm(next.t), Font.mediumSystemFont(14), acc);
  };

  if (!lock) {
    const g = new LinearGradient();
    g.colors = T.bg.map(c => new Color(c));
    g.locations = [0, 1];
    w.backgroundGradient = g;
    w.setPadding(12, 14, 12, 14);
  } else w.setPadding(0, 0, 0, 0);

  if (!next) text(w, 'Время не рассчитать', Font.systemFont(13));
  else if (family === 'accessoryInline') text(w, `${title(next)} в ${hm(next.t)}`, Font.systemFont(13));
  else if (family === 'accessoryCircular') {
    const kind = ROUND.indexOf(pick(ROUND)), center = fn => { const l = w.addStack(); l.addSpacer(); fn(l); l.addSpacer(); };
    w.addAccessoryWidgetBackground = true;
    if (kind === 1) center(l => {
      const box = l.addStack(), S = 54, ring = new DrawContext();
      box.size = new Size(S, S);
      box.centerAlignContent();
      ring.size = new Size(S, S); ring.opaque = false; ring.respectScreenScale = true;
      const pts = f => Array.from({ length: 61 }, (_, i) => { const a = (i / 60 * f - 0.25) * 2 * Math.PI; return [S / 2 + 24 * Math.cos(a), S / 2 + 24 * Math.sin(a)]; });
      line(ring, pts(1), new Color('#ffffff', 0.3), 4);
      line(ring, pts(Math.max(part, 0.02)), new Color('#ffffff'), 4);
      box.backgroundImage = ring.getImage();
      box.addSpacer();
      text(box, hm(next.t), Font.boldSystemFont(13));
      box.addSpacer();
    });
    else {
      center(l => kind === 2 ? icon(l, ICON[next.p], 20) : text(l, title(next), Font.mediumSystemFont(11)));
      center(l => text(l, hm(next.t), Font.boldSystemFont(15)));
    }
  } else if (family === 'accessoryRectangular') {
    const kind = LOCK.indexOf(pick(LOCK));
    if (kind === 0) grid(14, 74, 21);
    else if (kind === 3) for (const x of [next, later]) {
      const r = w.addStack();
      r.size = new Size(150, 26);
      r.centerAlignContent();
      icon(r, ICON[x.p], 17);
      r.addSpacer(6);
      text(r, title(x), Font.mediumSystemFont(16));
      r.addSpacer();
      text(r, hm(x.t), Font.boldSystemFont(16));
    }
    else {
      text(w, `${title(next)} в ${hm(next.t)}`, Font.boldSystemFont(15));
      timer(w, kind === 1 ? 24 : 16);
      if (kind === 2) { w.addSpacer(4); bar(w, 148, 6); }
    }
  } else if (layout === 'grid') {
    if (small) grid(11, 58, 27);
    else { head(24); w.addSpacer(); large ? list() : grid(17, 138, 23); }
  } else if (layout === 'ayah') {
    const fit = AYAT.filter(x => !small || x.ru.length <= 70), a = fit[Math.floor(Date.parse(today) / 864e5) % fit.length];
    if (!small) { const r = w.addStack(); text(r, `${title(next)} в ${hm(next.t)}`, Font.semiboldSystemFont(14), acc); r.addSpacer(); text(r, hijriText, Font.systemFont(12), soft); }
    w.addSpacer();
    text(w, a.ru, Font.mediumSystemFont(small ? 12 : 17), ink, small ? 7 : 4);
    w.addSpacer(4);
    text(w, `${a.sura}, ${a.ref}`, Font.systemFont(11), soft);
    w.addSpacer();
    if (small) text(w, `${title(next)} в ${hm(next.t)}`, Font.semiboldSystemFont(12), acc);
    if (large) list();
  } else if (small) {
    if (layout === 'arc') {
      text(w, title(next) + ' в ' + hm(next.t), Font.mediumSystemFont(14));
      timer(w, 22);
      w.addSpacer();
      arc(118, 58);
    } else {
      compact(layout === 'big' ? 27 : 24);
      if (layout === 'bar') { w.addSpacer(6); bar(w, 118, 7); }
    }
  } else {
    if (layout === 'big') {
      const r = w.addStack();
      text(r, title(next) + ' через', Font.mediumSystemFont(17));
      r.addSpacer();
      text(r, CFG.name, Font.systemFont(12), soft);
      w.addSpacer();
      timer(w, 50);
      w.addSpacer();
      const b = w.addStack();
      text(b, 'в ' + hm(next.t), Font.semiboldSystemFont(16), acc);
      b.addSpacer();
      text(b, hijriText, Font.systemFont(12), soft);
    } else head(26);
    w.addSpacer();
    if (layout === 'arc') arc(290, large ? 46 : 66);
    if (layout === 'bar') {
      bar(w, 290, 10);
      w.addSpacer(6);
      const r = w.addStack();
      text(r, `${title(prev)} ${hm(prev.t)}`, Font.systemFont(13), soft);
      r.addSpacer();
      text(r, `${title(next)} ${hm(next.t)}`, Font.semiboldSystemFont(13));
      w.addSpacer();
    }
    if (large) { if (layout !== 'cards') w.addSpacer(8); list(); }
    else if (layout === 'cards') cells();
  }
  // Чтобы полоса, дуга и выделение не отставали.
  w.refreshAfterDate = new Date(Math.min(now + 6e5, ...all.filter(x => x.t > now).map(x => x.t + 2000)));
  return w;
}

if (config.runsInWidget) Script.setWidget(build(config.widgetFamily || 'medium', parseInt(args.widgetParameter)));
else for (;;) {
  const menu = new Alert();
  menu.title = 'Какой виджет показать?';
  menu.message = 'Запомни номер и впиши его в поле Parameter в настройках виджета.';
  HOME.forEach(([n], i) => menu.addAction(`${i + 1}. ${n}`));
  LOCK.forEach((n, i) => menu.addAction(`Экран блокировки ${i + 1}. ${n}`));
  menu.addCancelAction('Закрыть');
  const i = await menu.presentSheet();
  if (i < 0) break;
  if (i < HOME.length) await build('medium', i + 1).presentMedium();
  else await build('accessoryRectangular', i - HOME.length + 1).presentAccessoryRectangular();
}
Script.complete();
