import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { test } from 'node:test';

import { load } from './helpers/load.mjs';

const SRC = new URL('../src/', import.meta.url);

async function sources(dir = SRC) {
  const files = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const url = new URL(`${entry.name}${entry.isDirectory() ? '/' : ''}`, dir);
    if (entry.isDirectory()) files.push(...(await sources(url)));
    else if (/\.(js|jsx)$/.test(entry.name)) files.push(url);
  }
  return files;
}

function popupCalls(source) {
  const calls = [];
  let at = source.indexOf('showPopup(');
  while (at !== -1) {
    let depth = 0;
    let end = at + 'showPopup'.length;
    for (; end < source.length; end++) {
      if (source[end] === '(') depth++;
      else if (source[end] === ')' && --depth === 0) break;
    }
    calls.push(source.slice(at, end + 1));
    at = source.indexOf('showPopup(', end);
  }
  return calls;
}

function htmlArguments(call) {
  const body = call.slice('showPopup('.length, -1);
  const args = [];
  const stack = [];
  let start = 0;
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    const top = stack[stack.length - 1];
    if (top === '`' || top === "'" || top === '"') {
      if (ch === '\\') i++;
      else if (ch === top) stack.pop();
      else if (top === '`' && ch === '$' && body[i + 1] === '{') {
        stack.push('}');
        i++;
      }
      continue;
    }
    if (ch === '`' || ch === "'" || ch === '"') stack.push(ch);
    else if (ch === '(' || ch === '[' || ch === '{') stack.push({ '(': ')', '[': ']', '{': '}' }[ch]);
    else if (ch === top) stack.pop();
    else if (ch === ',' && stack.length === 0) {
      args.push(body.slice(start, i));
      start = i + 1;
    }
  }
  args.push(body.slice(start));
  return args.slice(0, 2).join(',');
}

function interpolations(text) {
  const found = [];
  let at = text.indexOf('${');
  while (at !== -1) {
    let depth = 0;
    let end = at + 1;
    for (; end < text.length; end++) {
      if (text[end] === '{') depth++;
      else if (text[end] === '}' && --depth === 0) break;
    }
    found.push(text.slice(at + 2, end).trim());
    at = text.indexOf('${', end);
  }
  return found;
}

test('every value interpolated into popup HTML is escaped', async () => {
  const offenders = [];
  let checked = 0;
  for (const file of await sources()) {
    const source = await readFile(file, 'utf8');
    for (const call of popupCalls(source)) {
      for (const expr of interpolations(htmlArguments(call))) {
        checked++;
        if (!/^escapeHtml\(.*\)$/s.test(expr)) offenders.push(`${file.pathname.split('/src/')[1]}: ${expr}`);
      }
    }
  }
  assert.ok(checked > 0);
  assert.deepEqual(offenders, []);
});

test('the team page renders the member name in the remove dialog as text, never as HTML', async () => {
  const source = await readFile(new URL('app/app/shop/[id]/team/page.js', SRC), 'utf8');
  assert.match(source, /t\("\{name\} loses access to this shop straight away\.", \{ name: <b className="text-white">\{confirm\?\.member\?\.name \|\| confirm\?\.member\?\.email\}<\/b> \}\)/);
  assert.equal(source.includes('showPopup('), false);
  assert.equal(source.includes('dangerouslySetInnerHTML'), false);
});

test('a popup shows its texts as text: only <b> marks up, whatever a caller forgot to escape', async () => {
  const { popupParts } = await load('lib/popup-text.js');
  const { escapeHtml } = await load('lib/utils.js');
  const plain = (value) => JSON.parse(JSON.stringify(popupParts(value)));
  const payload = '<img src=x onerror=alert(1)>';
  assert.deepEqual(plain(`Remove ${payload}?`), [{ text: `Remove ${payload}?`, bold: false }]);
  assert.deepEqual(plain(`<b>${escapeHtml(`Tom & "Jerry's" ${payload}`)}</b> will be removed.`), [
    { text: `Tom & "Jerry's" ${payload}`, bold: true },
    { text: ' will be removed.', bold: false },
  ]);
  assert.deepEqual(plain(escapeHtml('&lt;')), [{ text: '&lt;', bold: false }], 'entities are decoded once');
  assert.deepEqual(plain(null), []);

  const source = await readFile(new URL('components/PopUpContext.js', SRC), 'utf8');
  assert.equal(source.includes('dangerouslySetInnerHTML'), false);
});
