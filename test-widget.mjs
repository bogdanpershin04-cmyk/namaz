// Запускает виджет с заглушками Scriptable во всех размерах и печатает содержимое.
import fs from 'fs';
const CFG = { name: 'Аксу (Павлодар)', lat: 52.03789, lng: 76.920582, tz: 'Asia/Almaty', method: 'kz', asr: 2, offsets: {} };
const code = `const CFG=${JSON.stringify(CFG)};\n` + fs.readFileSync('app/calc.js', 'utf8').replace(/^export /gm, '') + fs.readFileSync('app/widget.js', 'utf8');
const strict = (o, props) => new Proxy(o, { get: (t, k) => { if (k in t || typeof k === 'symbol' || k === 'then') return t[k]; throw Error('нет в API: ' + String(k)); }, set: (t, k, v) => { if (!props.includes(k)) throw Error('нет свойства: ' + String(k)); t[k] = v; return true; } });
const T = ['font', 'lineLimit', 'minimumScaleFactor', 'textColor'], none = () => {};
const stack = (out, d) => strict({
  addText: s => { if (typeof s !== 'string' || /undefined|NaN/.test(s)) throw Error('текст ' + s); out.push(' '.repeat(d) + s); return strict({ centerAlignText: none }, T); },
  addDate: x => { out.push(' '.repeat(d) + 'таймер до ' + x.toISOString()); return strict({ applyTimerStyle: none }, T); },
  addSpacer: none, setPadding: none, layoutVertically: none, addStack: () => stack(out, d + 2),
  presentMedium: async () => out.push('(просмотр)'),
}, ['size', 'cornerRadius', 'backgroundColor', 'backgroundGradient', 'refreshAfterDate', 'addAccessoryWidgetBackground']);
const Font = strict(Object.fromEntries(['systemFont', 'boldSystemFont', 'mediumSystemFont', 'semiboldSystemFont', 'mediumMonospacedSystemFont', 'boldMonospacedSystemFont'].map(k => [k, none])), []);
function Color() {} Color.white = none;
for (const f of ['small', 'medium', 'large', 'accessoryRectangular', 'accessoryInline', 'accessoryCircular', null]) {
  const out = []; let set = false;
  const Async = (async () => {}).constructor;
  await new Async('config', 'ListWidget', 'Color', 'Font', 'LinearGradient', 'Size', 'Script', code)({ widgetFamily: f, runsInWidget: !!f }, function () { return stack(out, 0); }, Color, Font, class {}, class {}, { setWidget: () => { set = true; }, complete: none });
  if (set !== !!f) throw Error('setWidget');
  console.log('== ' + f + '\n' + out.join('\n'));
}
