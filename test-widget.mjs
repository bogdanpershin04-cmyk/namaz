// Рисует все варианты виджета в HTML с заглушками Scriptable: node test-widget.mjs out.html ["2026-12-22T15:50:00+05:00"]
import fs from 'fs';
const { AYAT } = await import('./app/data.js');
const CFG = { name: 'Павлодар', lat: 52.315556, lng: 76.956389, tz: 'Asia/Almaty', method: 'kz', asr: 2, offsets: {}, hijri: 0 };
const NOW = Date.parse(process.argv[3] || '2026-12-22T15:50:00+05:00');
const code = `const CFG=${JSON.stringify(CFG)};\nconst AYAT=${JSON.stringify(AYAT.filter(a => a.ru.length <= 110))};\n` + fs.readFileSync('app/calc.js', 'utf8').replace(/^export /gm, '') + fs.readFileSync('app/widget.js', 'utf8');
const strict = (o, props = []) => new Proxy(o, { get: (t, k) => { if (k in t || typeof k === 'symbol' || k === 'then') return t[k]; if (props.includes(k)) return undefined; throw Error('нет в API: ' + String(k)); }, set: (t, k, v) => { if (!props.includes(k)) throw Error('нет свойства: ' + String(k)); if (v === undefined) throw Error('пусто: ' + k); t[k] = v; return true; } });
class Color { constructor(h, a = 1) { if (!/^#[0-9a-f]{6}$/i.test(h)) throw Error('цвет ' + h); this.c = h + Math.round(a * 255).toString(16).padStart(2, '0'); } }
class Size { constructor(w, h) { this.width = w; this.height = h; } }
class Point { constructor(x, y) { if (!Number.isFinite(x + y)) throw Error('точка'); this.x = x; this.y = y; } }
class Rect { constructor(x, y, w, h) { if (!Number.isFinite(x + y + w + h)) throw Error('рамка'); Object.assign(this, { x, y, w, h }); } }
const Font = strict(Object.fromEntries(Object.entries({ systemFont: [400], mediumSystemFont: [500], semiboldSystemFont: [600], boldSystemFont: [700], mediumMonospacedSystemFont: [500, 1], boldMonospacedSystemFont: [700, 1] }).map(([k, [w, m]]) => [k, s => `font:${w} ${s}px/1.19 ${m ? 'ui-monospace,Menlo' : 'system-ui'};`])));
function Path() { const p = []; return strict({ p, move: a => p.push('M' + a.x + ' ' + a.y), addLine: a => p.push('L' + a.x + ' ' + a.y), addRoundedRect: (r, a) => p.push(`M${r.x + a} ${r.y}h${r.w - 2 * a}a${a} ${a} 0 0 1 0 ${r.h}h${2 * a - r.w}a${a} ${a} 0 0 1 0 ${-r.h}z`) }); }
function DrawContext() {
  let s = '', path, sc, lw, fc;
  const o = strict({ setStrokeColor: c => { sc = c.c; }, setLineWidth: x => { lw = x; }, setFillColor: c => { fc = c.c; }, addPath: p => { path = p.p.join(''); }, strokePath: () => { s += `<path d="${path}" fill="none" stroke="${sc}" stroke-width="${lw}"/>`; }, fillPath: () => { s += `<path d="${path}" fill="${fc}"/>`; }, fillEllipse: r => { s += `<ellipse cx="${r.x + r.w / 2}" cy="${r.y + r.h / 2}" rx="${r.w / 2}" ry="${r.h / 2}" fill="${fc}"/>`; }, getImage: () => ({ svg: s, w: o.size.width, h: o.size.height }) }, ['size', 'opaque', 'respectScreenScale']);
  return o;
}
const SYM = { 'sun.horizon': '◒', sunrise: '△', 'sun.max': '☀', 'sun.min': '☼', sunset: '▽', 'moon.stars': '☾' };
const SFSymbol = { named: n => { if (!SYM[n]) throw Error('значок ' + n); return { image: { sym: SYM[n] } }; } };
const TP = ['font', 'lineLimit', 'minimumScaleFactor', 'textColor'];
const svg = i => `<svg viewBox="0 0 ${i.w} ${i.h}" style="width:${i.w}px;height:${i.h}px;display:block;flex:none">${i.svg}</svg>`;
function Stack(root) {
  const kids = []; let col = root, pad = '0', center = false;
  const o = strict({
    addText: s => { if (typeof s !== 'string' || /undefined|NaN/.test(s)) throw Error('текст ' + s); const e = strict({ s }, TP); kids.push(() => `<div class="t" style="${e.font}color:${e.textColor?.c};-webkit-line-clamp:${e.lineLimit}">${s}</div>`); return e; },
    addDate: d => { const e = strict({ applyTimerStyle() {} }, TP), n = Math.round((d - NOW) / 1000), z = x => String(x).padStart(2, '0'); if (!(n > 0)) throw Error('таймер'); kids.push(() => `<div class="t" style="flex:1;${e.font}color:${e.textColor?.c}">${Math.floor(n / 3600)}:${z(Math.floor(n / 60) % 60)}:${z(n % 60)}</div>`); return e; },
    addImage: i => { if (!i) throw Error('картинка'); const e = strict({}, ['imageSize', 'tintColor']); kids.push(() => i.svg ? svg(i) : `<div style="width:${e.imageSize.width}px;height:${e.imageSize.height}px;font-size:${e.imageSize.height}px;line-height:1;text-align:center;color:${e.tintColor.c}">${i.sym}</div>`); return e; },
    addSpacer: n => { kids.push(() => n ? `<div style="flex:none;width:${n}px;height:${n}px"></div>` : '<div style="flex:1"></div>'); },
    addStack: () => { const k = Stack(false); kids.push(() => k.html()); return k; },
    layoutVertically: () => { col = true; }, centerAlignContent: () => { center = true; },
    setPadding: (t, l, b, r) => { pad = `${t}px ${r}px ${b}px ${l}px`; },
    html: extra => `<div class="${root ? 'w' : 's'}" style="flex-direction:${col ? 'column' : 'row'};padding:${pad};${center ? 'align-items:center;' : ''}${o.size?.width > 0 ? `width:${o.size.width}px;flex:none;` : ''}${o.size?.height > 0 ? `height:${o.size.height}px;` : ''}border-radius:${o.cornerRadius || 0}px;${o.backgroundColor ? `background:${o.backgroundColor.c};` : ''}${o.borderWidth ? `box-shadow:inset 0 0 0 ${o.borderWidth}px ${o.borderColor.c};` : ''}${o.backgroundGradient ? `background:linear-gradient(${o.backgroundGradient.colors.map(c => c.c)});` : ''}${extra || ''}">${o.backgroundImage ? `<div style="position:absolute;margin-left:0">${svg(o.backgroundImage)}</div>` : ''}${kids.map(k => k()).join('')}</div>`,
  }, ['size', 'cornerRadius', 'backgroundColor', 'backgroundGradient', 'backgroundImage', 'borderColor', 'borderWidth', 'refreshAfterDate', 'addAccessoryWidgetBackground']);
  return o;
}
function ListWidget() { return Stack(true); }
class FakeDate extends Date { constructor(...a) { a.length ? super(...a) : super(NOW); } static now() { return NOW; } }
const Async = (async () => {}).constructor;
async function run(family, param) {
  let out;
  await new Async('Date', 'config', 'args', 'ListWidget', 'Color', 'Font', 'LinearGradient', 'Size', 'Point', 'Rect', 'Path', 'DrawContext', 'SFSymbol', 'Script', 'Alert', code)(FakeDate, { widgetFamily: family, runsInWidget: true }, { widgetParameter: param }, ListWidget, Color, Font, class {}, Size, Point, Rect, Path, DrawContext, SFSymbol, { setWidget: w => { out = w; }, complete() {} }, class {});
  if (!(out.refreshAfterDate > NOW)) throw Error('обновление');
  return out;
}
const box = { small: [148, 148], medium: [321, 148], large: [321, 324], accessoryRectangular: [157, 68], accessoryCircular: [68, 68], accessoryInline: [200, 24] };
const fig = async (f, n, cap) => { const [W, H] = box[f], c = f === 'accessoryCircular'; return `<figure>${(await run(f, n)).html(`width:${W}px;height:${H}px;${f[0] === 'a' ? (c ? 'border-radius:50%;background:#ffffff26;' : '') : 'border-radius:22px;'}`)}<figcaption>${cap}</figcaption></figure>`; };
const names = ['Карточки', 'Ночь', 'Светлые', 'Изумруд', 'Небо', 'Крупный таймер', 'Сетка', 'Путь солнца', 'Аят дня', 'Полоса времени'];
let h = `<!doctype html><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;padding:22px;width:1090px;background:#55665c;color:#fff;font:600 15px system-ui}section{display:flex;flex-wrap:wrap;gap:18px;margin-bottom:22px}figure{margin:0}figcaption{margin-top:6px}h2{margin:0 0 12px;font-size:21px}.w,.s{display:flex;position:relative;min-width:0}.w{overflow:hidden;justify-content:center}.w>.s{width:auto}.t{display:-webkit-box;-webkit-box-orient:vertical;overflow:hidden;min-width:0;word-break:break-word}</style><h2>Экран «Домой», средний</h2><section>`;
for (let i = 1; i <= 10; i++) h += await fig('medium', String(i), `${i}. ${names[i - 1]}`);
h += '</section><h2>Маленький</h2><section>';
for (let i = 1; i <= 10; i++) h += await fig('small', String(i), i);
h += '</section><h2>Экран блокировки</h2><section>';
for (let i = 1; i <= 4; i++) h += await fig('accessoryRectangular', String(i), i);
for (let i = 1; i <= 3; i++) h += await fig('accessoryCircular', String(i), 'круглый ' + i);
h += await fig('accessoryInline', null, 'строка');
h += '</section>';
let big = '<h2>Большой</h2><section>';
for (let i = 1; i <= 10; i++) big += await fig('large', String(i), i);
if (process.argv[2]) { fs.writeFileSync(process.argv[2], h); fs.writeFileSync(process.argv[2].replace('.html', '-large.html'), h.slice(0, h.indexOf('<h2>')) + big + '</section>'); }
console.log('варианты отрисованы');
