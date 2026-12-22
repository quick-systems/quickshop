import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { createContext, SourceTextModule, SyntheticModule } from 'node:vm';

const SRC = new URL('../../src/', import.meta.url);

const HOST_GLOBALS = {
  Response, Request, Headers, URL, URLSearchParams, Blob, FormData, File, AbortSignal, AbortController,
  TextEncoder, TextDecoder, ReadableStream, setTimeout, clearTimeout, queueMicrotask, structuredClone,
  Buffer, crypto, atob, btoa,
};

async function exists(url) {
  try {
    return (await stat(url)).isFile();
  } catch {
    return false;
  }
}

async function resolveSource(specifier, parent) {
  const base = specifier.startsWith('@/') ? new URL(specifier.slice(2), SRC) : new URL(specifier, parent);
  for (const candidate of [base.href, `${base.href}.js`, `${base.href}.mjs`, `${base.href}/index.js`]) {
    if (await exists(new URL(candidate))) return new URL(candidate);
  }
  return null;
}

const require = createRequire(import.meta.url);
let swc = null;

async function compileJsx(source) {
  if (!swc) {
    swc = require('next/dist/build/swc');
    await swc.loadBindings();
  }
  const out = await swc.transform(source, {
    jsc: { parser: { syntax: 'ecmascript', jsx: true }, target: 'es2022', transform: { react: { runtime: 'automatic' } } },
    module: { type: 'es6' },
  });
  return out.code;
}

export function jsxRuntime() {
  const jsx = (type, props) => ({ type, props });
  return { jsx, jsxs: jsx, Fragment: 'Fragment' };
}

export function nextServer() {
  return {
    NextResponse: {
      json: (body, init) => Response.json(body, init),
      redirect: (url, status = 307) => Response.redirect(url, status),
    },
  };
}

const DEFAULT_MOCKS = {
  'next/headers': { headers: async () => new Headers() },
  // React's per-request cache: a module under test runs once per test, so the plain function stands in.
  react: { cache: (fn) => fn },
  // Next's data cache: a test reads through it, and tag revalidation has nothing to clear.
  'next/cache': { unstable_cache: (fn) => fn, revalidateTag() {}, revalidatePath() {} },
};

export async function load(path, { mocks = {}, env = {}, globals = {}, jsx = false } = {}) {
  const context = createContext({
    ...HOST_GLOBALS,
    console: { error() {}, warn() {}, log() {}, info() {} },
    process: { env: { ...env } },
    fetch: async () => {
      throw new Error('Unexpected network call in a test');
    },
    ...globals,
  });
  context.globalThis = context;
  const cache = new Map();

  const synthetic = (exports) =>
    new SyntheticModule(Object.keys(exports), function () {
      for (const [key, value] of Object.entries(exports)) this.setExport(key, value);
    }, { context });

  async function link(specifier, referencing) {
    const parent = referencing?.identifier ? new URL(referencing.identifier) : SRC;
    if (Object.hasOwn(mocks, specifier) || Object.hasOwn(DEFAULT_MOCKS, specifier)) {
      if (!cache.has(`mock:${specifier}`)) cache.set(`mock:${specifier}`, synthetic(mocks[specifier] ?? DEFAULT_MOCKS[specifier]));
      return cache.get(`mock:${specifier}`);
    }
    if (specifier.startsWith('@/') || specifier.startsWith('.')) {
      const file = await resolveSource(specifier, parent);
      assert.ok(file, `Cannot resolve ${specifier}`);
      if (!cache.has(file.href)) {
        const source = await readFile(file, 'utf8');
        const code = jsx ? await compileJsx(source) : source;
        if (!cache.has(file.href)) cache.set(file.href, new SourceTextModule(code, { context, identifier: file.href }));
      }
      return cache.get(file.href);
    }
    if (specifier.startsWith('node:') || ['fs', 'path', 'crypto', 'net', 'fs/promises', 'tldts'].includes(specifier)) {
      if (!cache.has(specifier)) {
        const host = await import(specifier);
        cache.set(specifier, synthetic({ ...host }));
      }
      return cache.get(specifier);
    }
    throw new Error(`Unexpected dependency: ${specifier}`);
  }

  const file = new URL(path, SRC);
  const source = await readFile(file, 'utf8');
  const loaded = new SourceTextModule(jsx ? await compileJsx(source) : source, { context, identifier: file.href });
  cache.set(file.href, loaded);
  await loaded.link(link);
  await loaded.evaluate();
  return loaded.namespace;
}

export function jsonRequest(url, { method = 'POST', body, headers = {} } = {}) {
  const request = new Request(url, {
    method,
    headers: { 'content-type': 'application/json', ...headers },
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  });
  Object.defineProperty(request, 'nextUrl', { value: new URL(url) });
  return request;
}
