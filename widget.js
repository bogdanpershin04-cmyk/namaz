
// Виджет. CFG и расчёт времени приложение добавляет выше при копировании.
const tz = CFG.tz, now = Date.now(), today = dayIn(tz), all = [];
for (const d of [addDays(today, -1), today, addDays(today, 1)]) {
  const t = prayerTimes(d, CFG);
  for (const p of PRAYERS) if (Number.isFinite(t[p])) all.push({ p, d, t: t[p] });
}
const at = all.findIndex(x => x.t > now), next = all[at], cur = all[at - 1];
const hm = ms => Number.isFinite(ms) ? new Intl.DateTimeFormat('ru', { timeZone: tz, hour: '2-digit', minute: '2-digit' }).format(ms) : '—';
const title = x => x.p === 'dhuhr' && new Date(x.d + 'T12:00:00Z').getUTCDay() === 5 ? 'Джума' : NAMES[x.p];
const family = config.widgetFamily || 'medium', lock = family.startsWith('accessory');
const white = Color.white(), soft = new Color('#ffffff', 0.72), gold = new Color('#f3d9a0');

const w = new ListWidget();
const text = (to, s, font, color) => { const e = to.addText(s); e.font = font; e.lineLimit = 1; e.minimumScaleFactor = 0.6; if (!lock) e.textColor = color || white; return e; };
const timer = (to, font) => { const e = to.addDate(new Date(next.t)); e.applyTimerStyle(); e.font = font; e.lineLimit = 1; e.minimumScaleFactor = 0.6; if (!lock) e.textColor = white; return e; };

if (!lock) {
  const g = new LinearGradient();
  g.colors = [new Color('#10263a'), new Color('#2a626c')];
  g.locations = [0, 1];
  w.backgroundGradient = g;
  w.setPadding(14, 14, 14, 14);
}

if (!next) text(w, 'Время не рассчитать', Font.systemFont(13));
else if (family === 'accessoryInline') text(w, `${title(next)} в ${hm(next.t)}`, Font.systemFont(13));
else if (family === 'accessoryCircular') {
  w.addAccessoryWidgetBackground = true;
  text(w, title(next), Font.systemFont(11)).centerAlignText();
  text(w, hm(next.t), Font.boldSystemFont(15)).centerAlignText();
} else if (family === 'accessoryRectangular') {
  text(w, `${title(next)} в ${hm(next.t)}`, Font.boldSystemFont(16));
  timer(w, Font.mediumMonospacedSystemFont(18));
} else if (family === 'small') {
  text(w, CFG.name, Font.systemFont(12), soft);
  w.addSpacer();
  text(w, title(next) + ' через', Font.mediumSystemFont(15));
  timer(w, Font.boldMonospacedSystemFont(26));
  w.addSpacer(2);
  text(w, 'в ' + hm(next.t), Font.systemFont(15), gold);
} else {
  const top = w.addStack();
  text(top, title(next) + ' через', Font.mediumSystemFont(15));
  top.addSpacer();
  text(top, CFG.name, Font.systemFont(12), soft);
  timer(w, Font.boldMonospacedSystemFont(30));
  w.addSpacer();
  const t = prayerTimes(today, CFG), rows = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
  const on = p => cur && cur.d === today && cur.p === p;
  const name = p => p === 'sunrise' ? NAMES[p] : title({ p, d: today });
  if (family === 'medium') {
    const row = w.addStack();
    rows.forEach((p, i) => {
      if (i) row.addSpacer(3);
      const c = row.addStack();
      c.layoutVertically();
      c.size = new Size(46, 40);
      c.cornerRadius = 9;
      c.setPadding(4, 2, 4, 2);
      if (on(p)) c.backgroundColor = new Color('#ffffff', 0.2);
      for (const [s, f, col] of [[name(p), Font.systemFont(11), soft], [hm(t[p]), Font.semiboldSystemFont(14), on(p) ? gold : white]]) {
        const line = c.addStack();
        line.addSpacer();
        text(line, s, f, col);
        line.addSpacer();
      }
    });
  } else {
    for (const p of rows) {
      const r = w.addStack();
      r.cornerRadius = 9;
      r.setPadding(7, 10, 7, 10);
      if (on(p)) r.backgroundColor = new Color('#ffffff', 0.2);
      text(r, name(p), Font.mediumSystemFont(17), p === 'sunrise' ? soft : white);
      r.addSpacer();
      text(r, hm(t[p]), Font.semiboldSystemFont(17), on(p) ? gold : white);
    }
  }
}

w.refreshAfterDate = new Date(Math.min(next ? next.t + 5000 : Infinity, now + 36e5));
if (config.runsInWidget) Script.setWidget(w);
else await w.presentMedium();
Script.complete();
