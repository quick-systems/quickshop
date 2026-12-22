import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { load } from './helpers/load.mjs';
import { diskPreviewState, encodePng, parseArgs } from '../scripts/theme-previews.mjs';
import * as manifestLib from '../src/lib/theme-preview-manifest.js';

const plain = (value) => JSON.parse(JSON.stringify(value));
const PNG = encodePng(400, 300, Buffer.alloc(400 * 300 * 3, 120));
const OTHER_PNG = encodePng(400, 300, Buffer.alloc(400 * 300 * 3, 30));
const THEME = { schemaVersion: 2, meta: { name: 'Dusk', version: '1.0.0' }, palettes: [{ id: 'ember', name: 'Ember' }, { id: 'tide', name: 'Tide' }] };
const CSS = '.qs-store .qs-card{border-width:2px}\n';

function manifestFor(slug, themeJson, css, paletteIds, png = PNG) {
  const info = manifestLib.describePng(png);
  const required = manifestLib.requiredPreviewFiles(paletteIds);
  return manifestLib.buildManifest({ slug, paletteIds, sourceHash: manifestLib.themeSourceHash({ themeJson, styleCss: css }), generatedAt: new Date('2026-12-06T00:00:00Z'), renderer: 'quickshop@test', files: new Map(required.map((spec) => [spec.file, info])) });
}

async function themeDir(slug, { manifest = true, css = CSS, files = null } = {}) {
  const root = await mkdtemp(join(tmpdir(), 'qs-previews-'));
  const dir = join(root, slug);
  await mkdir(join(dir, 'previews', 'palettes'), { recursive: true });
  const themeJson = JSON.stringify(THEME);
  await writeFile(join(dir, 'theme.json'), themeJson);
  if (css !== null) await writeFile(join(dir, 'style.css'), css);
  const required = manifestLib.requiredPreviewFiles(['ember', 'tide']);
  for (const spec of files ?? required) await writeFile(join(dir, 'previews', spec.file), PNG);
  if (manifest) await writeFile(join(dir, 'previews', 'manifest.json'), JSON.stringify(manifestFor(slug, themeJson, css, ['ember', 'tide'])));
  return { root, dir, themeJson };
}

test('every theme needs a cover, five scenes on desktop and mobile and one preview per extra palette', () => {
  const files = manifestLib.requiredPreviewFiles(['ember', 'tide']);
  assert.deepEqual(files.map((file) => file.file), ['cover.png', '01.png', '02.png', '03.png', '04.png', '05.png', 'palettes/ember.png', 'palettes/tide.png']);
  assert.deepEqual([...new Set(files.map((file) => file.device))].sort(), ['desktop', 'mobile']);
  assert.equal(files.filter((file) => file.kind === 'screenshot').length, 5);
  assert.equal(files.find((file) => file.file === '05.png').device, 'mobile');
  assert.deepEqual(files.filter((file) => file.kind === 'palette').map((file) => file.palette), ['ember', 'tide']);
  assert.deepEqual(plain(manifestLib.paletteIdsOf({ palettes: [{ id: 'default' }, { id: 'ember' }, { id: 'ember' }, { id: 'BAD id' }, {}] })), ['ember']);
});

test('the source hash follows what changes the look, not formatting', () => {
  const a = manifestLib.themeSourceHash({ themeJson: '{"b":1,"a":{"y":2,"x":1}}', styleCss: 'a{}\r\n' });
  const b = manifestLib.themeSourceHash({ themeJson: '{ "a": { "x": 1, "y": 2 }, "b": 1 }', styleCss: 'a{}\n' });
  assert.equal(a, b);
  assert.notEqual(a, manifestLib.themeSourceHash({ themeJson: '{"b":2,"a":{"y":2,"x":1}}', styleCss: 'a{}\n' }));
  assert.notEqual(a, manifestLib.themeSourceHash({ themeJson: '{"b":1,"a":{"y":2,"x":1}}', styleCss: 'a{color:red}\n' }));
  assert.match(a, /^[0-9a-f]{64}$/);
});

test('manifest checks: ready, stale, incomplete, invalid, missing and legacy', () => {
  const themeJson = JSON.stringify(THEME);
  const manifest = manifestFor('dusk', themeJson, CSS, ['ember', 'tide']);
  const sourceHash = manifestLib.themeSourceHash({ themeJson, styleCss: CSS });
  const good = new Map(manifestLib.requiredPreviewFiles(['ember', 'tide']).map((spec) => [spec.file, manifestLib.describePng(PNG)]));
  const check = (overrides = {}) => manifestLib.checkManifest(overrides.manifest === undefined ? manifest : overrides.manifest, { slug: 'dusk', sourceHash: overrides.sourceHash ?? sourceHash, paletteIds: overrides.paletteIds ?? ['ember', 'tide'], files: overrides.files ?? good, hasLegacyPreviews: overrides.legacy ?? false });
  assert.equal(check().status, 'ready');
  assert.equal(check({ sourceHash: 'f'.repeat(64) }).status, 'stale');
  const added = check({ paletteIds: ['ember', 'tide', 'moss'] });
  assert.equal(added.status, 'stale', 'a palette added after the render waits for the next render instead of failing');
  assert.match(added.problems[0].message, /palettes\/moss\.png is rendered with the next previews/);
  const addedOnDisk = new Map(good);
  addedOnDisk.set('palettes/moss.png', manifestLib.describePng(PNG));
  assert.equal(check({ paletteIds: ['ember', 'tide', 'moss'], files: addedOnDisk }).status, 'incomplete', 'an image the renderer did not write is still refused');
  assert.equal(check({ paletteIds: ['ember'] }).status, 'stale', 'a removed palette makes the set out of date');
  assert.equal(check({ paletteIds: ['tide', 'ember'] }).status, 'stale');
  assert.equal(check({ manifest: { ...manifest, palettes: undefined } }).status, 'stale');
  const missingFile = new Map(good);
  missingFile.set('palettes/tide.png', null);
  assert.equal(check({ files: missingFile }).status, 'incomplete');
  const swapped = new Map(good);
  swapped.set('02.png', manifestLib.describePng(OTHER_PNG));
  const broken = check({ files: swapped });
  assert.equal(broken.status, 'invalid');
  assert.match(broken.problems[0].message, /02\.png does not match the manifest/);
  const corrupt = new Map(good);
  corrupt.set('cover.png', manifestLib.describePng(new Uint8Array([1, 2, 3])));
  assert.equal(check({ files: corrupt }).status, 'invalid');
  const empty = new Map(good);
  empty.set('01.png', manifestLib.describePng(new Uint8Array()));
  assert.equal(check({ files: empty }).status, 'invalid');
  assert.equal(check({ manifest: null }).status, 'missing');
  assert.equal(check({ manifest: null, legacy: true }).status, 'legacy');
  assert.equal(check({ manifest: { ...manifest, slug: 'other' } }).status, 'invalid');
  assert.equal(check({ manifest: { ...manifest, files: [...manifest.files, { file: '../../evil.png', sha256: 'a'.repeat(64) }] } }).status, 'invalid');
  assert.equal(manifestLib.parseManifest('{not json'), null);
  assert.equal(manifestLib.parseManifest('x'.repeat(70 * 1024)), null);
  assert.throws(() => manifestLib.buildManifest({ slug: 'dusk', paletteIds: ['ember'], sourceHash, generatedAt: new Date(), files: new Map() }), /missing/);
});

test('the generator reads the same state from disk as the validator and the server', async () => {
  const ready = await themeDir('dusk');
  try {
    assert.equal((await diskPreviewState(ready.root, 'dusk')).status, 'ready');
    await writeFile(join(ready.dir, 'style.css'), `${CSS}.qs-store .qs-btn{border-radius:0}\n`);
    assert.equal((await diskPreviewState(ready.root, 'dusk')).status, 'stale');
    await writeFile(join(ready.dir, 'style.css'), CSS);
    await writeFile(join(ready.dir, 'previews', '03.png'), OTHER_PNG);
    assert.equal((await diskPreviewState(ready.root, 'dusk')).status, 'invalid');
    await rm(join(ready.dir, 'previews', '03.png'));
    assert.equal((await diskPreviewState(ready.root, 'dusk')).status, 'incomplete');
    await writeFile(join(ready.dir, 'previews', 'manifest.json'), '{broken');
    assert.equal((await diskPreviewState(ready.root, 'dusk')).status, 'invalid');
  } finally {
    await rm(ready.root, { recursive: true, force: true });
  }
  const legacy = await themeDir('old', { manifest: false, files: [{ file: '01.png' }, { file: '02.png' }, { file: '03.png' }] });
  try {
    assert.equal((await diskPreviewState(legacy.root, 'old')).status, 'legacy');
  } finally {
    await rm(legacy.root, { recursive: true, force: true });
  }
  const bare = await themeDir('bare', { manifest: false, files: [] });
  try {
    assert.equal((await diskPreviewState(bare.root, 'bare')).status, 'missing');
  } finally {
    await rm(bare.root, { recursive: true, force: true });
  }
  const options = parseArgs(['--base', 'http://localhost:3000', '--themes', 'themes', '--pipeline', '--force', '--report', 'r.json', '--renderer', 'quickshop@abc']);
  assert.deepEqual([options.pipeline, options.force, options.report, options.renderer], [true, true, 'r.json', 'quickshop@abc']);
  assert.throws(() => parseArgs(['--base', 'http://localhost:3000', '--themes', 'themes', '--force']), /--force needs --pipeline/);
  assert.throws(() => parseArgs(['--base', 'https://quickshop.kotelek.dev', '--themes', 'themes', '--pipeline']), /local quickshop/);
});

function rawRepo(files) {
  return async (url) => {
    const u = new URL(String(url));
    if (u.host !== 'raw.githubusercontent.com') return new Response('no', { status: 500 });
    const body = files[u.pathname];
    return body === undefined ? new Response('missing', { status: 404 }) : new Response(body);
  };
}

function repoFiles(prefix, slug, { manifest = true, palettes = ['ember', 'tide'] } = {}) {
  const themeJson = JSON.stringify(THEME);
  const out = { [`${prefix}/themes/${slug}/theme.json`]: themeJson, [`${prefix}/themes/${slug}/style.css`]: CSS };
  for (const spec of manifestLib.requiredPreviewFiles(palettes)) out[`${prefix}/themes/${slug}/previews/${spec.file}`] = PNG;
  if (manifest) out[`${prefix}/themes/${slug}/previews/manifest.json`] = JSON.stringify(manifestFor(slug, themeJson, CSS, palettes));
  return out;
}

const REPO = 'quick-systems/quickshop-themes';
const HEAD = 'a'.repeat(40);
const MAIN = 'b'.repeat(40);

async function pipelineLib(files) {
  return load('lib/theme-preview-pipeline.js', { globals: { fetch: rawRepo(files) } });
}

test('the server inspects previews on GitHub and returns gallery entries only when they are ready', async () => {
  const lib = await pipelineLib({ ...repoFiles(`/${REPO}/${HEAD}`, 'dusk'), ...repoFiles(`/${REPO}/${HEAD}`, 'plain', { manifest: false }) });
  const inspected = await lib.inspectPreviews(lib.rawFetcher({ repo: REPO, commit: HEAD }), 'dusk');
  assert.equal(inspected.status, 'ready');
  assert.equal(inspected.cover, `https://raw.githubusercontent.com/${REPO}/${HEAD}/themes/dusk/previews/cover.png`);
  assert.deepEqual(plain(inspected.previews.map((item) => [item.scene, item.device])), [['hero', 'desktop'], ['catalog', 'desktop'], ['motd', 'desktop'], ['checkout', 'desktop'], ['mobile', 'mobile']]);
  assert.deepEqual(plain(inspected.paletteCovers.map((item) => item.palette)), ['ember', 'tide']);
  const columns = lib.previewColumns(inspected, new Date('2026-12-06T10:00:00Z'));
  assert.deepEqual([columns.previewStatus, columns.previewError], ['ready', null]);
  const legacy = await lib.inspectPreviews(lib.rawFetcher({ repo: REPO, commit: HEAD }), 'plain');
  assert.deepEqual([legacy.status, legacy.previews.length, legacy.cover], ['legacy', 0, null]);
  const gone = await lib.inspectPreviews(lib.rawFetcher({ repo: REPO, commit: HEAD }), 'nope');
  assert.equal(gone.status, 'missing');
});

function memoryPrisma() {
  const tables = { themePreviewRun: [], themeEvent: [], theme: [{ id: 'dusk', previewError: null }] };
  let seq = 0;
  const model = (name) => ({
    create: async ({ data }) => {
      const row = { id: `${name}${++seq}`, createdAt: new Date(), ...structuredClone(data) };
      tables[name].push(row);
      return row;
    },
    update: async ({ where, data }) => Object.assign(tables[name].find((row) => row.id === where.id), structuredClone(data)),
    updateMany: async ({ where, data }) => {
      const hit = tables[name].filter((row) => row.id === where.id);
      for (const row of hit) Object.assign(row, structuredClone(data));
      return { count: hit.length };
    },
  });
  return { tables, prisma: { themePreviewRun: model('themePreviewRun'), themeEvent: model('themeEvent'), theme: model('theme') } };
}

function previewWriter({ files = [{ filename: 'themes/dusk/previews/cover.png', status: 'modified' }], branchSha = HEAD, checks = 'success', behind = 0 } = {}) {
  const calls = [];
  const pulls = new Map();
  return {
    calls,
    pulls,
    branchSha: async () => branchSha,
    branchHead: async () => MAIN,
    compareFiles: async () => ({ files, truncated: false, behindBy: 0, aheadBy: 1 }),
    compare: async () => ({ behindBy: behind, aheadBy: 1 }),
    openPulls: async () => [],
    createPull: async ({ title, head }) => {
      calls.push(['createPull', title]);
      const pull = { number: 77, html_url: 'https://github.com/quick-systems/quickshop-themes/pull/77', head: { ref: head, sha: HEAD }, state: 'open', merged: false, mergeable: true };
      pulls.set(77, pull);
      return pull;
    },
    getPull: async (number) => structuredClone(pulls.get(number)),
    checkRuns: async () => (checks === 'pending' ? [{ name: 'validate', status: 'queued' }] : [{ name: 'validate', status: 'completed', conclusion: checks }]),
    updateBranch: async (number) => calls.push(['updateBranch', number]),
    merge: async (number) => {
      calls.push(['merge', number]);
      Object.assign(pulls.get(number), { state: 'closed', merged: true, merge_commit_sha: 'c'.repeat(40) });
      return { merged: true };
    },
    deleteBranch: async (branch) => calls.push(['deleteBranch', branch]),
  };
}

test('a workflow report opens a previews-only pull request, refuses anything else and records failures', async () => {
  const lib = await pipelineLib(repoFiles(`/${REPO}/${HEAD}`, 'dusk'));
  const parse = (body) => lib.parseReport({ branch: 'previews/run-12-1', headSha: HEAD, runUrl: 'https://github.com/quick-systems/quickshop-themes/actions/runs/12', renderOk: true, validateOk: true, themes: [{ slug: 'dusk', status: 'ready', changed: true, sourceHash: 'd'.repeat(64) }], ...body });
  assert.equal(lib.parseReport({ branch: 'main', headSha: HEAD }).error, 'Invalid branch');
  assert.equal(lib.parseReport({ branch: 'previews/run-1-1', headSha: 'nope' }).error, 'Invalid head sha');
  assert.equal(parse({ runUrl: 'https://evil.example/x' }).report.runUrl, null);

  for (const [files, message] of [
    [[{ filename: '.github/workflows/sync.yml', status: 'modified' }], /outside the previews/],
    [[{ filename: 'themes/dusk/style.css', status: 'modified' }], /outside the previews/],
    [[{ filename: 'themes/aurora/previews/01.png', status: 'modified' }], /outside the previews/],
  ]) {
    const db = memoryPrisma();
    const writer = previewWriter({ files });
    const result = await lib.acceptReport({ prisma: db.prisma, report: parse({}).report, writer, repo: REPO });
    assert.equal(result.ok, false);
    assert.match(result.message, message);
    assert.equal(writer.calls.filter(([name]) => name === 'createPull').length, 0);
    assert.equal(db.tables.themePreviewRun[0].status, 'failed');
  }
  const moved = await lib.acceptReport({ prisma: memoryPrisma().prisma, report: parse({}).report, writer: previewWriter({ branchSha: 'e'.repeat(40) }), repo: REPO });
  assert.match(moved.message, /does not point at the reported commit/);

  const stale = await pipelineLib({ ...repoFiles(`/${REPO}/${HEAD}`, 'dusk'), [`/${REPO}/${HEAD}/themes/dusk/style.css`]: `${CSS}a{}` });
  const notReady = await stale.acceptReport({ prisma: memoryPrisma().prisma, report: parse({}).report, writer: previewWriter(), repo: REPO });
  assert.match(notReady.message, /older version/);

  const db = memoryPrisma();
  const writer = previewWriter();
  const opened = await lib.acceptReport({ prisma: db.prisma, report: parse({}).report, writer, repo: REPO });
  assert.equal(opened.status, 201);
  assert.deepEqual([opened.run.status, opened.run.prNumber], ['pr_open', 77]);
  assert.deepEqual(plain(db.tables.themeEvent.map((event) => event.action)), ['preview_pr_opened']);

  const failed = memoryPrisma();
  const report = lib.parseReport({ branch: null, renderOk: false, validateOk: true, runUrl: 'https://github.com/quick-systems/quickshop-themes/actions/runs/13', themes: [{ slug: 'dusk', status: 'failed', error: 'theme is invalid: tokens.colors.bg' }] }).report;
  const recorded = await lib.acceptReport({ prisma: failed.prisma, report, writer: null, repo: REPO });
  assert.equal(recorded.run.status, 'failed');
  assert.equal(failed.tables.theme[0].previewError, 'theme is invalid: tokens.colors.bg');
  assert.deepEqual(plain(failed.tables.themeEvent.map((event) => event.action)), ['preview_failed']);
  const noop = await lib.acceptReport({ prisma: memoryPrisma().prisma, report: lib.parseReport({ branch: null, renderOk: true, validateOk: true, themes: [{ slug: 'dusk', status: 'ready', changed: false }] }).report, writer: null, repo: REPO });
  assert.equal(noop.run.status, 'noop');
});

test('a preview pull request merges only after validate, catches up with main, and then publishes waiting submissions', async () => {
  const lib = await pipelineLib({});
  const run = { id: 'run1', prNumber: 77, branch: 'previews/run-12-1', slugs: ['dusk'], headSha: HEAD, sourceHashes: { dusk: 'f'.repeat(64) } };
  const setup = (options, head = HEAD) => {
    const writer = previewWriter(options);
    writer.pulls.set(77, { number: 77, head: { ref: run.branch, sha: head }, state: 'open', merged: false, mergeable: true });
    const db = memoryPrisma();
    db.tables.themePreviewRun.push({ ...run, status: 'pr_open' });
    return { writer, db };
  };
  let t = setup({ checks: 'pending' });
  assert.equal((await lib.advancePreviewRun({ prisma: t.db.prisma, run, writer: t.writer })).waiting, 'checks');
  t = setup({ checks: 'failure' });
  assert.equal((await lib.advancePreviewRun({ prisma: t.db.prisma, run, writer: t.writer })).status, 409);
  assert.equal(t.db.tables.themePreviewRun[0].status, 'failed');
  t = setup({ behind: 2 });
  assert.equal((await lib.advancePreviewRun({ prisma: t.db.prisma, run, writer: t.writer })).waiting, 'update_branch');
  assert.deepEqual(t.writer.calls, [['updateBranch', 77]]);
  t = setup({});
  const published = [];
  const done = await lib.advancePreviewRun({ prisma: t.db.prisma, run, writer: t.writer, publishPending: async (slugs) => (published.push(...slugs), slugs.map((slug) => ({ slug, status: 'published' }))) });
  assert.equal(done.merged, true);
  assert.deepEqual(published, ['dusk']);
  assert.equal(t.db.tables.themePreviewRun[0].status, 'merged');
  assert.deepEqual(t.writer.calls.map(([name]) => name), ['merge', 'deleteBranch']);

  // A head that moved after the report (update-branch, or a push to the preview branch) is checked again
  // before the squash lands: only this run's previews and the catalog may change.
  const MOVED = 'd'.repeat(40);
  for (const files of [
    [{ filename: 'themes/dusk/previews/cover.png', status: 'modified' }, { filename: 'themes/aurora/theme.json', status: 'modified' }],
    [{ filename: 'themes/aurora/previews/01.png', status: 'modified' }],
    [{ filename: 'scripts/validate.mjs', status: 'modified' }],
  ]) {
    t = setup({ files }, MOVED);
    const refused = await lib.advancePreviewRun({ prisma: t.db.prisma, run, writer: t.writer });
    assert.equal(refused.status, 409);
    assert.match(refused.message, /outside the previews/);
    assert.deepEqual(t.writer.calls, []);
    assert.equal(t.db.tables.themePreviewRun[0].status, 'failed');
  }
  t = setup({ files: [{ filename: 'themes/dusk/previews/cover.png', status: 'modified' }, { filename: 'THEMES.md', status: 'modified' }] }, MOVED);
  assert.equal((await lib.advancePreviewRun({ prisma: t.db.prisma, run, writer: t.writer })).merged, true);
  assert.deepEqual(t.writer.calls.map(([name]) => name), ['merge', 'deleteBranch']);
});

test('the catalogue lists a theme only when it has usable previews; shops keep using it either way', async () => {
  const pub = await load('lib/theme-public.js');
  const row = (extra) => ({ id: 'x', status: 'published', visibility: 'public', data: {}, ...extra });
  assert.equal(pub.isListed(row({ previewStatus: 'ready' })), true);
  assert.equal(pub.isListed(row({ previewStatus: 'stale' })), true);
  assert.equal(pub.isListed(row({ previewStatus: 'legacy' })), true);
  assert.equal(pub.isListed(row({ previewStatus: null })), true);
  assert.equal(pub.isListed(row({ previewStatus: 'missing' })), false);
  assert.equal(pub.isListed(row({ previewStatus: 'incomplete' })), false);
  assert.equal(pub.isListed(row({ previewStatus: 'invalid', data: { previews: [{ url: 'x' }] } })), true);
  assert.equal(pub.isOffered(row({ previewStatus: 'missing' })), true);
});

test('the preview workflow renders in isolation, cannot loop, reports to quickshop and the editor preview stays a draft', async () => {
  const repo = new URL('../../quickshop-themes/', import.meta.url);
  let workflow;
  try {
    workflow = await readFile(new URL('.github/workflows/previews.yml', repo), 'utf8');
  } catch {
    return;
  }
  for (const pattern of [/paths: \["themes\/\*\*", "!themes\/\*\/previews\/\*\*"\]/, /repository_dispatch:\s*\n\s*types: \[regenerate-previews\]/, /workflow_dispatch:/, /group: theme-previews/, /persist-credentials: false/, /repository: quick-systems\/quickshop/, /--pipeline/, /git status --porcelain --untracked-files=all -- 'themes\/\*\/previews\/\*'/, /git add -- 'themes\/\*\/previews\/\*'/, /changed files outside themes\/\*\/previews/, /previews\/run-\$\{GITHUB_RUN_ID\}/, /action: "previews_report"/, /PLAYWRIGHT_VERSION: "1\.64\.1"/, /timeout-minutes: 45/]) {
    assert.match(workflow, pattern, String(pattern));
  }
  assert.doesNotMatch(workflow, /pull_request_target|\$\{\{ github\.event\.client_payload\.slug \}\}"?\s*$/m);
  const sync = await readFile(new URL('.github/workflows/sync.yml', repo), 'utf8');
  assert.match(sync, /advance:\s*\n\s*needs: validate/);
  assert.match(sync, /head\.repo\.full_name == github\.repository/);
  assert.match(sync, /startsWith\(github\.head_ref, 'previews\/'\) \|\| startsWith\(github\.head_ref, 'delete\/'\)/);
  for (const name of ['theme-previews', 'theme-preview-manifest']) {
    const source = (await readFile(new URL(`../src/lib/${name}.js`, import.meta.url), 'utf8')).replace(/from "\.\/(theme-[a-z-]+)\.js"/g, 'from "./$1.mjs"');
    assert.equal(await readFile(new URL(`.github/scripts/vendor/${name}.mjs`, repo), 'utf8'), source, name);
  }
  const editor = await readFile(new URL('../src/app/app/themes/editor/[id]/page.js', import.meta.url), 'utf8');
  for (const pattern of [/aria-label=\{t\("Preview palette"\)\}/, /Preview matches your draft/, /Official store screenshots are rendered after the theme is merged and published/, />\s*\{t\("Refresh"\)\}\s*</]) assert.match(editor, pattern);
});

test('a branch may also refresh README.md and THEMES.md, and may carry only the catalog after a theme is removed', async () => {
  const lib = await pipelineLib(repoFiles(`/${REPO}/${HEAD}`, 'dusk'));
  const report = (themes) => lib.parseReport({ branch: 'previews/run-21-1', headSha: HEAD, runUrl: 'https://github.com/quick-systems/quickshop-themes/actions/runs/21', renderOk: true, validateOk: true, themes }).report;
  const both = previewWriter({ files: [{ filename: 'themes/dusk/previews/cover.png', status: 'modified' }, { filename: 'README.md', status: 'modified' }, { filename: 'THEMES.md', status: 'added' }] });
  const opened = await lib.acceptReport({ prisma: memoryPrisma().prisma, report: report([{ slug: 'dusk', status: 'ready', changed: true, sourceHash: 'd'.repeat(64) }]), writer: both, repo: REPO });
  assert.equal(opened.status, 201);
  assert.match(both.calls.find(([name]) => name === 'createPull')[1], /^Update theme previews: dusk/);

  const docs = previewWriter({ files: [{ filename: 'README.md', status: 'modified' }, { filename: 'THEMES.md', status: 'modified' }] });
  const catalogOnly = await lib.acceptReport({ prisma: memoryPrisma().prisma, report: report([]), writer: docs, repo: REPO });
  assert.equal(catalogOnly.status, 201);
  assert.equal(docs.calls.find(([name]) => name === 'createPull')[1], 'Update the theme catalog');

  for (const files of [
    [{ filename: 'README.md', status: 'removed' }],
    [{ filename: 'README.md', status: 'renamed', previous: 'SPEC.md' }],
    [{ filename: 'docs/README.md', status: 'added' }],
    [{ filename: 'README.md', status: 'modified' }, { filename: 'SPEC.md', status: 'modified' }],
  ]) {
    const writer = previewWriter({ files });
    const result = await lib.acceptReport({ prisma: memoryPrisma().prisma, report: report([]), writer, repo: REPO });
    assert.equal(result.ok, false, JSON.stringify(files));
    assert.equal(writer.calls.filter(([name]) => name === 'createPull').length, 0);
  }
  const repo = new URL('../../quickshop-themes/', import.meta.url);
  let workflow;
  try {
    workflow = await readFile(new URL('.github/workflows/previews.yml', repo), 'utf8');
  } catch {
    return;
  }
  for (const pattern of [/node \.github\/scripts\/catalog\.mjs/, /'themes\/\*\/previews\/\*' README\.md THEMES\.md/, /grep -vE ' \(README\|THEMES\)\\\.md\$'/]) assert.match(workflow, pattern);
});
