import assert from 'node:assert/strict';
import { test } from 'node:test';

import { load } from './helpers/load.mjs';

const csv = await load('lib/csv.js');

test('fields are quoted the RFC 4180 way only when they need it', () => {
  assert.equal(csv.csvCell('plain'), 'plain');
  assert.equal(csv.csvCell('a,b'), '"a,b"');
  assert.equal(csv.csvCell('say "hi"'), '"say ""hi"""');
  assert.equal(csv.csvCell('two\nlines'), '"two\nlines"');
  assert.equal(csv.csvCell('cr\rhere'), '"cr\rhere"');
  assert.equal(csv.csvCell(null), '');
  assert.equal(csv.csvCell(undefined), '');
  assert.equal(csv.csvCell(12.5), '12.5');
  assert.equal(csv.csvCell(Number.NaN), '');
  assert.equal(csv.csvCell(true), 'yes');
  assert.equal(csv.csvCell(new Date('2026-12-01T10:00:00Z')), '2026-12-01T10:00:00.000Z');
  assert.equal(csv.csvCell('zażółć'), 'zażółć');
});

test('text that a spreadsheet would run as a formula starts with an apostrophe', () => {
  for (const evil of ['=HYPERLINK("http://x","y")', '+1+1', '-2+3', '@SUM(A1)', '\tcmd', '\rcmd']) {
    const cell = csv.csvCell(evil);
    const inner = cell.startsWith('"') ? cell.slice(1, -1).replace(/""/g, '"') : cell;
    assert.equal(inner, `'${evil}`, evil);
  }
  assert.equal(csv.csvCell('=1,2'), `"'=1,2"`);
  // A number the code wrote is data, not a formula.
  assert.equal(csv.csvCell(-5), '-5');
  assert.equal(csv.csvCell('a=b'), 'a=b');
});

test('a document starts with a UTF-8 byte order mark and ends rows with CRLF', () => {
  const doc = csv.csvDocument(['a', 'b'], [[1, 'x,y'], ['=bad', null]]);
  assert.equal(doc.charCodeAt(0), 0xfeff);
  assert.equal(doc, `${csv.CSV_BOM}a,b\r\n1,"x,y"\r\n'=bad,\r\n`);
  assert.equal(new TextEncoder().encode(doc).slice(0, 3).join(','), '239,187,191');
});

test('file names are safe in a Content-Disposition header', () => {
  assert.equal(csv.safeFilename('Mój "sklep"/zamówienia 2026'), 'Moj-sklep-zamowienia-2026.csv');
  assert.equal(csv.safeFilename('', 'json'), 'export.json');
  assert.equal(csv.safeFilename('../../etc/passwd'), 'etc-passwd.csv');
});

test('a download is private and never cached', async () => {
  const res = csv.downloadResponse('x', { filename: 'a.csv' });
  assert.equal(res.headers.get('content-type'), 'text/csv; charset=utf-8');
  assert.equal(res.headers.get('content-disposition'), 'attachment; filename="a.csv"');
  assert.match(res.headers.get('cache-control'), /no-store/);
  assert.equal(await res.text(), 'x');
});
