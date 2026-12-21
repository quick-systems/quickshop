import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const read = (path) => readFile(new URL(`../src/${path}`, import.meta.url), 'utf8');

test('closing the store viewer returns focus to the control that opened it, even where a click does not focus it (Safari)', async () => {
  const frame = await read('components/home/StoreFrame.js');
  // The click is remembered in the capture phase, before the opener's own handler opens the viewer.
  assert.match(frame, /document\.addEventListener\("click", remember, true\);/);
  assert.match(frame, /event\.target\.closest\("a\[href\], button, \[tabindex\]"\)/);
  // Keyboard focus wins; a click that left focus on the page body falls back to the clicked control.
  assert.match(frame, /const previous = active && active !== document\.body \? active : clickedRef\.current;/);
  assert.match(frame, /if \(previous instanceof HTMLElement\) previous\.focus\(\);/);
});
