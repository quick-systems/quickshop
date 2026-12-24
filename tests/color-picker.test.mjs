import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

import { load } from './helpers/load.mjs';

const color = await load('lib/color.js');
const picker = await load('lib/color-picker.js');
const plain = (value) => JSON.parse(JSON.stringify(value));

test('colors parse from HEX, RGB, HSL and names, with alpha', () => {
  assert.deepEqual(plain(color.parseColor('#b66dff')), { r: 182, g: 109, b: 255, a: 1 });
  assert.deepEqual(plain(color.parseColor('#fff')), { r: 255, g: 255, b: 255, a: 1 });
  assert.deepEqual(plain(color.parseColor('#11223380')), { r: 17, g: 34, b: 51, a: 0.502 });
  assert.deepEqual(plain(color.parseColor('rgb(10, 20, 30)')), { r: 10, g: 20, b: 30, a: 1 });
  assert.deepEqual(plain(color.parseColor('rgba(10 20 30 / 50%)')), { r: 10, g: 20, b: 30, a: 0.5 });
  assert.deepEqual(plain(color.parseColor('hsl(0, 100%, 50%)')), { r: 255, g: 0, b: 0, a: 1 });
  assert.deepEqual(plain(color.parseColor('hsla(120, 100%, 25%, 0.25)')), { r: 0, g: 128, b: 0, a: 0.25 });
  assert.deepEqual(plain(color.parseColor('transparent')), { r: 0, g: 0, b: 0, a: 0 });
  for (const bad of ['', 'red;}body{', '#12', '#ggg', 'rgb(1,2)', 'url(x)', 'expression(alert(1))', 'hsl(1,2,3)', '#1234567', null, 42, 'x'.repeat(65)]) {
    assert.equal(color.parseColor(bad), null, String(bad));
  }
});

test('conversions round trip and formatting keeps the requested format', () => {
  for (const hex of ['#000000', '#ffffff', '#b66dff', '#123456', '#ff8800']) {
    const rgb = color.parseColor(hex);
    assert.equal(color.toHex(color.hsvToRgb(color.rgbToHsv(rgb))), hex);
    assert.equal(color.toHex(color.hslToRgb(color.rgbToHsl(rgb))).length, 7);
  }
  const c = { r: 182, g: 109, b: 255, a: 0.5 };
  assert.equal(color.formatColor(c, 'hex'), '#b66dff80');
  assert.equal(color.formatColor(c, 'hex', { alpha: false }), '#b66dff');
  assert.equal(color.formatColor(c, 'rgb'), 'rgba(182, 109, 255, 0.5)');
  assert.match(color.formatColor(c, 'hsl'), /^hsla\(270, 100%, 71%, 0\.5\)$/);
  assert.equal(color.colorFormat(' RGB(1,2,3)'), 'rgb');
  assert.equal(color.colorFormat('hsl(1, 2%, 3%)'), 'hsl');
  assert.equal(color.colorFormat('#fff'), 'hex');
  assert.equal(color.strictHex('#B66DFF'), '#b66dff');
  assert.equal(color.strictHex('#b66dff80'), null);
  assert.equal(color.strictHex('#b66dff80', { alpha: true }), '#b66dff80');
  assert.equal(color.strictHex('red'), null);
});

test('contrast follows WCAG and accounts for transparency', () => {
  assert.equal(color.contrast('#ffffff', '#000000'), 21);
  assert.equal(color.contrast('#000000', '#000000'), 1);
  assert.ok(color.contrast('#ffffff', '#b66dff') < 4.5);
  assert.equal(color.readableOn('#ffffff'), '#111111');
  assert.equal(color.readableOn('#0d0a12'), '#ffffff');
  assert.equal(color.contrast('nope', '#000'), null);
});

test('picker model: pointer mapping, keyboard steps, output format, alpha', () => {
  const rect = { left: 10, top: 20, width: 200, height: 100 };
  assert.deepEqual(plain(picker.pointToSv(rect, 10, 20)), { s: 0, v: 100 });
  assert.deepEqual(plain(picker.pointToSv(rect, 210, 120)), { s: 100, v: 0 });
  assert.deepEqual(plain(picker.pointToSv(rect, 500, -50)), { s: 100, v: 100 });
  assert.equal(picker.pointToRatio(rect, 110), 0.5);

  const start = { h: 200, s: 50, v: 50, a: 1 };
  assert.equal(picker.keyStep(start, 'sv', 'ArrowRight').s, 51);
  assert.equal(picker.keyStep(start, 'sv', 'ArrowUp', { shift: true }).v, 60);
  assert.equal(picker.keyStep({ ...start, s: 100 }, 'sv', 'ArrowRight').s, 100);
  assert.equal(picker.keyStep(start, 'hue', 'ArrowLeft', { shift: true }).h, 190);
  assert.equal(picker.keyStep(start, 'hue', 'Home').h, 0);
  assert.equal(picker.keyStep(start, 'hue', 'End').h, 359);
  assert.equal(picker.keyStep(start, 'alpha', 'ArrowLeft').a, 0.99);
  assert.equal(picker.keyStep({ ...start, a: 0.05 }, 'alpha', 'PageDown').a, 0);
  assert.equal(picker.keyStep(start, 'sv', 'Enter'), null);

  const hsva = picker.hsvaFrom('#ff0000');
  assert.equal(picker.outputColor(hsva), '#ff0000');
  assert.equal(picker.outputColor({ ...hsva, a: 0.5 }), '#ff0000');
  assert.equal(picker.outputColor({ ...hsva, a: 0.5 }, { alpha: true }), '#ff000080');
  assert.equal(picker.outputColor(hsva, { format: 'rgb' }), 'rgb(255, 0, 0)');
  assert.equal(picker.outputColor(hsva, { format: 'hsl' }), 'hsl(0, 100%, 50%)');
  assert.ok(picker.sameColor('#ff0000', 'rgb(255,0,0)'));
  assert.ok(!picker.sameColor('#ff0000', '#ff0001'));
});

test('typed values commit only when valid and never keep alpha on opaque fields', () => {
  assert.deepEqual(plain(picker.commitText('nope', { alpha: false })), { error: 'Enter a valid color' });
  assert.deepEqual(plain(picker.commitText('#11223380', { alpha: false })), { value: '#112233' });
  assert.deepEqual(plain(picker.commitText('#11223380', { alpha: true })), { value: '#11223380' });
  assert.deepEqual(plain(picker.commitText('rgb(1, 2, 3)', { format: 'hex', alpha: false })), { value: '#010203' });
  assert.deepEqual(plain(picker.commitText('hsl(0, 100%, 50%)', { alpha: false })), { value: 'hsl(0, 100%, 50%)' });
});

test('recent colors are deduplicated, capped, persisted per editor and survive broken storage', () => {
  let list = [];
  for (const value of ['#111111', '#222222', '#111111', 'rgb(17,17,17)', 'bad', '#333333']) list = picker.pushRecent(list, value);
  assert.deepEqual(plain(list), ['#333333', '#111111', '#222222']);
  for (let i = 0; i < 20; i++) list = picker.pushRecent(list, `#0000${i.toString(16).padStart(2, '0')}`);
  assert.equal(list.length, picker.RECENT_LIMIT);
  const store = new Map();
  const storage = { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) };
  assert.equal(picker.writeRecent(storage, 'popup', ['#abcdef', 'junk']), true);
  assert.deepEqual(plain(picker.readRecent(storage, 'popup')), ['#abcdef']);
  assert.deepEqual(plain(picker.readRecent(storage, 'bot')), []);
  const broken = { getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('denied'); } };
  assert.deepEqual(plain(picker.readRecent(broken, 'x')), []);
  assert.equal(picker.writeRecent(broken, 'x', ['#fff']), false);
  store.set('qs-recent-colors:bad', '{not json');
  assert.deepEqual(plain(picker.readRecent(storage, 'bad')), []);
});

test('the picker component is accessible, keyboard and touch ready, and replaces the native color input', async () => {
  const source = await readFile(new URL('../src/components/ui/ColorPicker.js', import.meta.url), 'utf8');
  for (const pattern of [/role="slider"/, /aria-valuetext/, /onKeyDown=\{keys\("sv"\)\}/, /onKeyDown=\{keys\("hue"\)\}/, /touch-none/, /setPointerCapture/, /aria-haspopup="dialog"/, /aria-expanded=\{open\}/, /createPortal/, /Escape/, /navigator\.clipboard\.writeText/, /Reset/, /aria-live="polite"/, /pointerdown/]) {
    assert.match(source, pattern, String(pattern));
  }
  assert.doesNotMatch(source, /type="color"/);
  // Every label goes through t(): no attribute or line of text is written out in English.
  assert.match(source, /import \{ useT \} from "@\/components\/i18n\/I18nProvider";/);
  assert.doesNotMatch(source, /(?:aria-label|aria-valuetext|title)=(?:"|\{`)/);
  assert.doesNotMatch(source, />\s*[A-Z][A-Za-z ]+\s*<\//);
  const controls = await readFile(new URL('../src/components/theme-editor/Controls.js', import.meta.url), 'utf8');
  assert.doesNotMatch(controls, /type="color"/);
  assert.match(controls, /<ColorPicker/);
});
