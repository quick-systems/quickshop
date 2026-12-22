import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

// /app/new/basic?game=..&name=..&currency=.. used to create the shop as soon as the page loaded, so a link on another
// site could add a shop to a signed-in seller's account. The shop is now created only from the seller's own click.
test('the legacy create-shop link asks the seller before it creates anything', async () => {
  const source = await readFile(new URL('../src/app/app/new/[type]/WelcomePage.js', import.meta.url), 'utf8');
  assert.match(source, /const \[confirmed, setConfirmed\] = useState\(false\)/);
  const effect = source.slice(source.indexOf('useEffect(() => {'), source.indexOf('legalFetch("/api/shops"'));
  assert.match(effect, /if \(gameParam && nameParam && currencyParam && !confirmed\) return;/, 'no POST before the seller confirms');
  assert.match(source, /onClick=\{\(\) => setConfirmed\(true\)\}/);
  assert.equal((source.match(/setConfirmed\(true\)/g) ?? []).length, 1, 'only the button confirms');
});
