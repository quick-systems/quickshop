import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { after, test } from 'node:test';

import { jsonRequest, load } from './helpers/load.mjs';
import { bridge, closePrisma, dbSkip, dropUsers, makeShop, makeUser, testPrisma, uid } from './helpers/db.mjs';

const SECRET = 'pipeline-secret-for-tests';
const ORIGIN = 'http://localhost';
const plain = (value) => JSON.parse(JSON.stringify(value));
const sha = (text) => createHash('sha1').update(text).digest('hex');

after(async () => {
  if (!dbSkip) await closePrisma();
});

function fakeRepo(initial) {
  const commits = new Map();
  const trees = new Map();
  const branches = new Map();
  const pulls = new Map();
  const calls = [];
  const state = { checks: 'success', failCreatePull: 0, failMerge: 0, failClose: false, mergeable: true };
  let seq = 0;
  const commit = (files) => {
    const id = sha(`commit-${++seq}-${JSON.stringify(Object.keys(files))}`);
    const tree = sha(`tree-${seq}`);
    trees.set(tree, files);
    commits.set(id, { tree, files });
    return id;
  };
  branches.set('main', commit(initial));
  const err = (code, status) => Object.assign(new Error(`GitHub ${code}`), { code, status });
  const writer = {
    calls,
    state,
    files: (ref = 'main') => commits.get(branches.get(ref)).files,
    async branchHead(branch) {
      calls.push(['branchHead', branch]);
      return branches.get(branch);
    },
    async tree(id) {
      calls.push(['tree', id]);
      const entry = commits.get(id);
      return { sha: entry.tree, truncated: false, tree: Object.keys(entry.files).map((path) => ({ path, type: 'blob', mode: '100644', sha: sha(path) })) };
    },
    async createTree(base, entries) {
      calls.push(['createTree', entries.map((entry) => entry.path)]);
      const files = { ...trees.get(base) };
      for (const entry of entries) if (entry.sha === null) delete files[entry.path];
      const id = sha(`tree-${++seq}`);
      trees.set(id, files);
      return id;
    },
    async createCommit(message, tree) {
      calls.push(['createCommit', message.split('\n')[0]]);
      const id = sha(`commit-${++seq}`);
      commits.set(id, { tree, files: trees.get(tree) });
      return id;
    },
    async createBranch(branch, id) {
      calls.push(['createBranch', branch]);
      if (branches.has(branch)) throw err('unprocessable', 422);
      branches.set(branch, id);
    },
    async moveBranch(branch, id) {
      calls.push(['moveBranch', branch]);
      branches.set(branch, id);
    },
    async deleteBranch(branch) {
      calls.push(['deleteBranch', branch]);
      branches.delete(branch);
    },
    async branchSha(branch) {
      return branches.get(branch) ?? null;
    },
    async openPulls(branch) {
      return [...pulls.values()].filter((pull) => pull.head.ref === branch && pull.state === 'open');
    },
    async createPull({ title, head }) {
      calls.push(['createPull', head]);
      if (state.failCreatePull > 0) {
        state.failCreatePull -= 1;
        throw err('network', 0);
      }
      const number = 40 + pulls.size;
      const pull = { number, title, state: 'open', merged: false, html_url: `https://github.com/quick-systems/quickshop-themes/pull/${number}`, head: { ref: head }, mergeable: true, mergeable_state: 'clean' };
      pulls.set(number, pull);
      return pull;
    },
    async closePull(number) {
      calls.push(['closePull', number]);
      if (state.failClose) throw err('network', 0);
      const pull = pulls.get(number);
      if (pull) pull.state = 'closed';
    },
    async getPull(number) {
      const pull = pulls.get(number);
      if (!pull) throw err('not_found', 404);
      return structuredClone({ ...pull, head: { ...pull.head, sha: branches.get(pull.head.ref) ?? pull.head.sha }, mergeable: state.mergeable });
    },
    async compare(base, head) {
      return { behindBy: 0, aheadBy: 1, base, head };
    },
    async checkRuns() {
      if (state.checks === 'pending') return [{ name: 'validate', status: 'in_progress', conclusion: null }];
      if (state.checks === 'failure') return [{ name: 'validate', status: 'completed', conclusion: 'failure' }];
      return [{ name: 'validate', status: 'completed', conclusion: 'success' }];
    },
    async merge(number, { sha: head }) {
      calls.push(['merge', number]);
      if (state.failMerge > 0) {
        state.failMerge -= 1;
        throw err('not_mergeable', 405);
      }
      const pull = pulls.get(number);
      const id = commit(commits.get(head).files);
      branches.set('main', id);
      pull.state = 'closed';
      pull.merged = true;
      pull.merged_at = '2026-12-06T10:00:00Z';
      pull.merge_commit_sha = id;
      pull.head.sha = head;
      return { merged: true, sha: id };
    },
  };
  return writer;
}

const REPO_FILES = {
  'themes/aurora/theme.json': '{}',
  'themes/aurora/previews/01.png': 'png',
  'themes/shared-look/theme.json': '{}',
};

async function world() {
  const db = await testPrisma();
  const prisma = bridge(db);
  const owner = await makeUser(db, { name: 'Owner' });
  const other = await makeUser(db, { name: 'Other' });
  const admin = await makeUser(db, { name: 'Admin' });
  await db.adminRole.create({ data: { userId: admin.id, role: 'themes_admin' } });
  const slug = `t${uid('s').slice(-10)}`.toLowerCase().replace(/[^a-z0-9]/g, '');
  const writer = fakeRepo({ ...REPO_FILES, [`themes/${slug}/theme.json`]: '{}', [`themes/${slug}/style.css`]: '', [`themes/${slug}/previews/cover.png`]: 'png', [`themes/${slug}/previews/manifest.json`]: '{}', [`themes/${slug}/previews/palettes/dusk.png`]: 'png' });
  const session = { user: owner };
  const mocks = {
    '@/lib/prisma': { prisma },
    '@/lib/api': {
      requireUser: async () => (session.user ? { user: { id: session.user.id } } : { error: Response.json({ error: true }, { status: 401 }) }),
      ok: (data, init) => Response.json({ error: false, ...data }, init),
      fail: (message, status = 400) => Response.json({ error: true, message }, { status }),
    },
    '@/lib/ratelimit': { rateLimit: async () => ({ ok: true }), tooMany: () => Response.json({}, { status: 429 }) },
    '@/lib/theme-app-writer': { appWriter: () => writer },
    '@/lib/theme-cache': { forgetThemePages: () => {} },
    'next-auth': { getServerSession: async () => (session.user ? { user: { id: session.user.id } } : null) },
    '@/lib/auth': { authOptions: {} },
  };
  const env = { THEME_SYNC_SECRET: SECRET };
  const draftRoute = await load('app/api/theme-drafts/[id]/route.js', { mocks, env });
  const submitRoute = await load('app/api/theme-drafts/[id]/submit/route.js', { mocks, env: { ...env, THEME_SUBMISSIONS_ENABLED: '1' } });
  const requestRoute = await load('app/api/theme-submissions/[id]/deletion/route.js', { mocks, env });
  const adminList = await load('app/api/admin/theme-deletions/route.js', { mocks, env });
  const adminDecide = await load('app/api/admin/theme-deletions/[id]/route.js', { mocks, env });
  const pipeline = await load('app/api/themes/pipeline/route.js', { mocks, env });
  const params = (id) => ({ params: Promise.resolve({ id }) });
  const call = {
    deleteDraft: (id, body = {}) => draftRoute.DELETE(jsonRequest(`${ORIGIN}/api/theme-drafts/${id}`, { method: 'DELETE', body, headers: { origin: ORIGIN } }), params(id)),
    patchDraft: (id, body) => draftRoute.PATCH(jsonRequest(`${ORIGIN}/api/theme-drafts/${id}`, { method: 'PATCH', body, headers: { origin: ORIGIN } }), params(id)),
    submit: (id) => submitRoute.POST(jsonRequest(`${ORIGIN}/api/theme-drafts/${id}/submit`, { body: {}, headers: { origin: ORIGIN } }), params(id)),
    requestDeletion: (id, body = {}) => requestRoute.POST(jsonRequest(`${ORIGIN}/api/theme-submissions/${id}/deletion`, { body, headers: { origin: ORIGIN } }), params(id)),
    list: () => adminList.GET(jsonRequest(`${ORIGIN}/api/admin/theme-deletions`, { method: 'GET' })),
    decide: (id, body) => adminDecide.POST(jsonRequest(`${ORIGIN}/api/admin/theme-deletions/${id}`, { body, headers: { origin: ORIGIN } }), params(id)),
    advance: (pr, secret = SECRET) => pipeline.POST(jsonRequest(`${ORIGIN}/api/themes/pipeline`, { body: { action: 'advance', pr }, headers: { authorization: `Bearer ${secret}` } })),
  };
  const draft = async (ownerId = owner.id, data = {}) => db.themeDraft.create({ data: { ownerId, slug, name: 'Doomed', data: {}, status: 'draft', ...data } });
  const claim = (ownerId = owner.id) => db.themeSlug.create({ data: { slug, ownerId } });
  const submission = (data = {}) => db.themeSubmission.create({ data: { id: uid('sub').replace(/[^a-z0-9]/gi, '').slice(0, 24).toLowerCase(), ownerId: owner.id, slug, version: '1.0.0', snapshot: {}, validation: {}, status: 'in_review', ...data } });
  const cleanup = async () => {
    await db.themeEvent.deleteMany({ where: { themeId: slug } });
    await db.themeDeletionRequest.deleteMany({ where: { slug } });
    await db.theme.deleteMany({ where: { id: slug } });
    await db.themeSubmission.deleteMany({ where: { slug } });
    await db.themeDraft.deleteMany({ where: { slug } });
    await db.themeSlug.deleteMany({ where: { slug } });
    await db.$executeRawUnsafe('ALTER TABLE "quicksystems"."admin_audit_log" DISABLE TRIGGER "admin_audit_log_append_only"');
    await db.adminAuditLog.deleteMany({ where: { targetId: slug } });
    await db.$executeRawUnsafe('ALTER TABLE "quicksystems"."admin_audit_log" ENABLE TRIGGER "admin_audit_log_append_only"');
    await dropUsers(db, [owner.id, other.id, admin.id]);
  };
  return { db, prisma, writer, session, owner, other, admin, slug, call, draft, claim, submission, cleanup };
}

const body = async (res) => res.json();

test('an author deletes a draft that never reached GitHub: gone at once and the slug is free', { skip: dbSkip }, async () => {
  const w = await world();
  try {
    await w.claim();
    const draft = await w.draft();
    w.session.user = w.other;
    assert.equal((await w.call.deleteDraft(draft.id)).status, 404);
    w.session.user = w.owner;
    const res = await w.call.deleteDraft(draft.id);
    assert.equal(res.status, 200);
    assert.deepEqual(plain(await body(res)), { error: false, deleted: true, outcome: 'deleted', request: null, closedPulls: [], slugReleased: true });
    assert.equal(await w.db.themeDraft.count({ where: { slug: w.slug } }), 0);
    assert.equal(await w.db.themeSlug.count({ where: { slug: w.slug } }), 0);
    assert.equal(w.writer.calls.length, 0);
    await w.db.themeSlug.create({ data: { slug: w.slug, ownerId: w.other.id } });
    assert.equal(await w.db.themeSlug.count({ where: { slug: w.slug, ownerId: w.other.id } }), 1);
  } finally {
    await w.cleanup();
  }
});

test('deleting a draft with an open pull request closes it first, or changes nothing when GitHub fails', { skip: dbSkip }, async () => {
  const w = await world();
  try {
    await w.claim();
    const draft = await w.draft(undefined, { status: 'in_review' });
    const pr = await w.writer.createPull({ title: 'Theme submission', head: 'theme/doomed' });
    const sub = await w.submission({ draftId: draft.id, prNumber: pr.number, prState: 'open' });
    w.writer.state.failClose = true;
    const failed = await w.call.deleteDraft(draft.id);
    assert.equal(failed.status, 502);
    assert.equal((await w.db.themeSubmission.findUnique({ where: { id: sub.id } })).status, 'in_review');
    assert.equal(await w.db.themeDraft.count({ where: { id: draft.id } }), 1);
    assert.equal(await w.db.themeSlug.count({ where: { slug: w.slug } }), 1);

    w.writer.state.failClose = false;
    const res = await w.call.deleteDraft(draft.id, { reason: 'Changed my mind' });
    assert.equal(res.status, 200);
    const out = await body(res);
    assert.deepEqual(plain(out.closedPulls), [pr.number]);
    assert.equal(out.slugReleased, true);
    const after = await w.db.themeSubmission.findUnique({ where: { id: sub.id } });
    assert.deepEqual([after.status, after.prState], ['withdrawn', 'closed']);
    assert.equal(await w.db.themeDraft.count({ where: { id: draft.id } }), 0);
    assert.equal(await w.db.themeSlug.count({ where: { slug: w.slug } }), 0);
  } finally {
    await w.cleanup();
  }
});

test('a published theme needs a request: hidden, locked, decided by a themes_admin, and a reject restores it untouched', { skip: dbSkip }, async () => {
  const w = await world();
  try {
    await w.claim();
    const draft = await w.draft(undefined, { status: 'draft' });
    const sub = await w.submission({ draftId: draft.id, status: 'published', prState: 'merged' });
    await w.db.theme.create({ data: { id: w.slug, name: 'Doomed', data: {}, source: 'submission', submissionId: sub.id, status: 'published', visibility: 'public', previewStatus: 'ready' } });

    w.session.user = w.other;
    assert.equal((await w.call.requestDeletion(sub.id)).status, 404);
    w.session.user = w.owner;
    const first = await w.call.requestDeletion(sub.id, { reason: 'No longer maintained' });
    assert.equal(first.status, 202);
    const request = (await body(first)).request;
    assert.deepEqual([request.status, request.stage, request.reason], ['pending', 'requested', 'No longer maintained']);
    const again = await w.call.deleteDraft(draft.id);
    assert.equal((await body(again)).request.id, request.id);
    assert.equal(await w.db.themeDeletionRequest.count({ where: { slug: w.slug } }), 1);
    assert.equal((await w.db.theme.findUnique({ where: { id: w.slug } })).visibility, 'hidden');
    assert.equal((await w.call.patchDraft(draft.id, { name: 'Edited' })).status, 409);
    assert.equal((await w.call.submit(draft.id)).status, 409);

    w.session.user = w.owner;
    assert.equal((await w.call.decide(request.id, { action: 'approve' })).status, 403);
    w.session.user = w.admin;
    const listed = await body(await w.call.list());
    const row = listed.requests.find((item) => item.id === request.id);
    assert.deepEqual([row.slug, row.author.id, row.theme.status, row.reason], [w.slug, w.owner.id, 'published', 'No longer maintained']);
    assert.equal((await w.call.decide(request.id, { action: 'reject' })).status, 400);
    const rejected = await w.call.decide(request.id, { action: 'reject', note: 'Shops still rely on it' });
    assert.equal(rejected.status, 200);
    assert.equal((await w.db.themeDeletionRequest.findUnique({ where: { id: request.id } })).status, 'rejected');
    const theme = await w.db.theme.findUnique({ where: { id: w.slug } });
    assert.deepEqual([theme.status, theme.visibility], ['published', 'public']);
    assert.equal(await w.db.themeSlug.count({ where: { slug: w.slug } }), 1);
    assert.equal(w.writer.calls.filter(([name]) => !['branchHead'].includes(name)).length, 0);
    const audit = await w.db.adminAuditLog.findMany({ where: { targetId: w.slug } });
    assert.ok(audit.some((entry) => entry.action === 'theme_deletion_rejected' && entry.actorId === w.admin.id));
    w.session.user = w.owner;
    assert.notEqual((await w.call.patchDraft(draft.id, { name: 'Edited' })).status, 409);
  } finally {
    await w.cleanup();
  }
});

test('an approved deletion removes the theme from GitHub through a validated pull request, then the store, the database and the slug', { skip: dbSkip }, async () => {
  const w = await world();
  try {
    await w.claim();
    const draft = await w.draft();
    const sub = await w.submission({ draftId: draft.id, status: 'published', prState: 'merged' });
    await w.db.theme.create({ data: { id: w.slug, name: 'Doomed', data: {}, source: 'submission', submissionId: sub.id, status: 'published', visibility: 'public' } });
    const shop = await makeShop(w.db, w.other.id, { theme: w.slug, themePalette: 'dusk' });
    const { request } = await body(await w.call.requestDeletion(sub.id));

    w.session.user = w.admin;
    w.writer.state.checks = 'pending';
    const approved = await w.call.decide(request.id, { action: 'approve', note: 'ok' });
    assert.equal(approved.status, 202);
    let row = await w.db.themeDeletionRequest.findUnique({ where: { id: request.id } });
    assert.deepEqual([row.status, row.stage], ['running', 'pr_open']);
    const removed = w.writer.calls.find(([name]) => name === 'createTree')[1].sort();
    assert.deepEqual(removed, [`themes/${w.slug}/previews/cover.png`, `themes/${w.slug}/previews/manifest.json`, `themes/${w.slug}/previews/palettes/dusk.png`, `themes/${w.slug}/style.css`, `themes/${w.slug}/theme.json`].sort());
    assert.equal(await w.db.themeSlug.count({ where: { slug: w.slug } }), 1);

    assert.equal((await w.call.advance(row.prNumber, 'wrong')).status, 401);
    let res = await w.call.advance(row.prNumber);
    assert.equal(res.status, 200);
    row = await w.db.themeDeletionRequest.findUnique({ where: { id: request.id } });
    assert.equal(row.stage, 'pr_open');
    assert.equal(w.writer.calls.filter(([name]) => name === 'merge').length, 0);

    w.writer.state.checks = 'success';
    res = await w.call.advance(row.prNumber);
    assert.equal(res.status, 200);
    row = await w.db.themeDeletionRequest.findUnique({ where: { id: request.id } });
    assert.deepEqual([row.status, row.stage, row.shopsReset], ['completed', 'done', 1]);
    assert.ok(row.mergeCommitSha);
    const repoFiles = Object.keys(w.writer.files());
    assert.ok(!repoFiles.some((path) => path.startsWith(`themes/${w.slug}/`)));
    for (const path of Object.keys(REPO_FILES)) assert.ok(repoFiles.includes(path), path);
    assert.equal(await w.db.theme.count({ where: { id: w.slug } }), 0);
    assert.equal(await w.db.themeSlug.count({ where: { slug: w.slug } }), 0);
    assert.equal(await w.db.themeDraft.count({ where: { slug: w.slug } }), 0);
    assert.equal((await w.db.themeSubmission.findUnique({ where: { id: sub.id } })).status, 'withdrawn');
    const after = await w.db.shop.findUnique({ where: { id: shop.id } });
    assert.deepEqual([after.theme, after.themePalette], [null, null]);
    assert.ok(w.writer.calls.some(([name, branch]) => name === 'deleteBranch' && branch === row.branch));
    const audit = await w.db.adminAuditLog.findMany({ where: { targetId: w.slug } });
    assert.ok(audit.some((entry) => entry.action === 'theme_deletion_approved'));
    assert.ok(audit.some((entry) => entry.action === 'theme_deletion_completed' && entry.detail.slugReleased === true));
    await w.db.shop.delete({ where: { id: shop.id } });
  } finally {
    await w.cleanup();
  }
});

test('GitHub failures stop the deletion with the slug reserved, retries are idempotent and parallel approvals run once', { skip: dbSkip }, async () => {
  const w = await world();
  try {
    await w.claim();
    const sub = await w.submission({ status: 'published', prState: 'merged' });
    await w.db.theme.create({ data: { id: w.slug, name: 'Doomed', data: {}, source: 'submission', submissionId: sub.id, status: 'published', visibility: 'public' } });
    const { request } = await body(await w.call.requestDeletion(sub.id));
    w.session.user = w.admin;

    w.writer.state.failCreatePull = 1;
    const [a, b] = await Promise.all([w.call.decide(request.id, { action: 'approve' }), w.call.decide(request.id, { action: 'approve' })]);
    assert.deepEqual([a.status, b.status].sort(), [409, 502]);
    let row = await w.db.themeDeletionRequest.findUnique({ where: { id: request.id } });
    assert.deepEqual([row.status, row.stage, row.attempts], ['failed', 'requested', 1]);
    assert.match(row.error, /GitHub/);
    assert.equal(await w.db.themeSlug.count({ where: { slug: w.slug } }), 1);
    assert.equal(await w.db.theme.count({ where: { id: w.slug } }), 1);

    w.writer.state.failMerge = 1;
    const reopened = await w.call.decide(request.id, { action: 'retry' });
    assert.equal(reopened.status, 202);
    row = await w.db.themeDeletionRequest.findUnique({ where: { id: request.id } });
    assert.deepEqual([row.status, row.stage], ['running', 'pr_open']);
    const retried = await w.call.decide(request.id, { action: 'retry' });
    assert.equal(retried.status, 502);
    row = await w.db.themeDeletionRequest.findUnique({ where: { id: request.id } });
    assert.deepEqual([row.status, row.stage], ['failed', 'pr_open']);
    assert.equal(w.writer.calls.filter(([name]) => name === 'createPull').length, 2);
    assert.equal(w.writer.calls.filter(([name]) => name === 'createBranch').length, 1);

    const done = await w.call.decide(request.id, { action: 'retry' });
    assert.equal(done.status, 200);
    row = await w.db.themeDeletionRequest.findUnique({ where: { id: request.id } });
    assert.equal(row.status, 'completed');
    assert.equal(w.writer.calls.filter(([name]) => name === 'createPull').length, 2);
    assert.equal((await w.call.decide(request.id, { action: 'retry' })).status, 409);
    assert.equal(await w.db.themeSlug.count({ where: { slug: w.slug } }), 0);
  } finally {
    await w.cleanup();
  }
});

test('only one deletion can be open per slug, even when two requests race', { skip: dbSkip }, async () => {
  const w = await world();
  try {
    const lib = await load('lib/theme-deletion.js', { mocks: { '@/lib/prisma': { prisma: w.prisma } } });
    const results = await Promise.all([0, 1, 2].map(() => lib.createDeletionRequest(w.prisma, { slug: w.slug, kind: 'submission', requesterId: w.owner.id })));
    assert.equal(new Set(results.map((result) => result.request.id)).size, 1);
    assert.equal(results.filter((result) => result.created).length, 1);
    assert.equal(await w.db.themeDeletionRequest.count({ where: { slug: w.slug } }), 1);
    assert.equal(lib.cleanReason('x'.repeat(501)), undefined);
    assert.equal(lib.cleanReason('  fine  '), 'fine');
    assert.equal(lib.deletionBranch('abc', 'cmabcdefgh12345678'), 'delete/abc-12345678');
  } finally {
    await w.cleanup();
  }
});
