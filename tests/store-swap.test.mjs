import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const read = (path) => readFile(new URL(`../src/${path}`, import.meta.url), 'utf8');

test('switching the hero store keeps the store on screen drawn until the next one has opened over it', async () => {
  const stage = await read('components/home/StoreStage.js');
  // Each frame is born with its entrance, so adding the next frame never changes the class of the one on screen
  // (which restarted its animation and blanked it on phones).
  assert.match(stage, /\{ id: 0, src, ready: false, enter: "qs-frame-fade" \}/);
  assert.match(stage, /enter: list\.some\(\(frame\) => frame\.ready\) \? "qs-frame-reveal" : "qs-frame-fade"/);
  assert.match(stage, /className=\{`absolute inset-0 \$\{frame\.ready \? frame\.enter : "invisible"\}`\}/);
  assert.doesNotMatch(stage, /index === 0 && frames\.length === 1/);
});

test('the editor demo keeps its store until the next theme, palette or reset has loaded', async () => {
  const studio = await read('components/home/Studio.js');
  assert.match(studio, /const frames = \[shown && shown\.id !== frameId \? shown : null, \{ id: frameId, src \}\]\.filter\(Boolean\);/);
  assert.match(studio, /className=\{current && loadedId !== frame\.id \? "invisible" : "qs-frame-fade"\}/);
  // A late load of a frame the visitor already moved past neither drives the editor nor replaces the store on screen.
  assert.match(studio, /if \(frame\.id !== latest\.current\.frameId\) return;/);
  assert.match(studio, /if \(latest\.current\.frameId === frame\.id\) setShown\(frame\);/);
});

test('a color dragged in the editor demo scrolls the store to its part once, not on every step', async () => {
  const studio = await read('components/home/Studio.js');
  assert.match(studio, /if \(lastFocus\.current\.key !== key\) focusOn\(store\.current, key\);/);
});

test('phones get the frame curtain without a filter over the live store', async () => {
  const css = await read('components/home/home.css');
  const touch = css.slice(css.indexOf('@keyframes qsFrameRevealTouch'));
  assert.match(touch, /@media \(pointer: coarse\) \{\s*\.qs-frame-reveal \{\s*animation-name: qsFrameRevealTouch;/);
  assert.doesNotMatch(touch.slice(0, touch.indexOf('@media')), /filter/);
});

test('the Look save button keeps one width while its label changes', async () => {
  const look = await read('app/app/shop/[id]/look/page.js');
  // Every label is measured, so the widest one sizes the button in Polish too ("Zapisywanie...").
  assert.match(look, /\{\[t\("Save changes"\), t\("Saving\.\.\."\), t\("Saved"\)\]\.map\(\(label\) => \(\s*<span key=\{label\} className="invisible col-start-1 row-start-1" aria-hidden="true">/);
});
