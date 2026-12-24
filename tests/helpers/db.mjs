import { createHash, randomBytes } from 'node:crypto';

import { isLocalDatabase } from '../../src/lib/db-config.js';

const url = process.env.QUICKSHOP_TEST_DATABASE_URL || '';

function localUrl(value) {
  try {
    return Boolean(value) && isLocalDatabase(new URL(value), {});
  } catch {
    return false;
  }
}

export const dbSkip = localUrl(url) ? false : 'set QUICKSHOP_TEST_DATABASE_URL to a local scratch database to run this test';

let client = null;

export async function testPrisma() {
  if (dbSkip) throw new Error(dbSkip);
  if (!client) {
    const { PrismaClient } = await import('@prisma/client');
    const { PrismaPg } = await import('@prisma/adapter-pg');
    client = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  }
  return client;
}

export async function closePrisma() {
  if (client) await client.$disconnect();
  client = null;
}

function isPlain(value) {
  const proto = Object.getPrototypeOf(value);
  return proto === null || Object.getPrototypeOf(proto) === null;
}

export function toHost(value) {
  if (value === null || typeof value !== 'object') return value;
  if (Object.prototype.toString.call(value) === '[object Date]' && !(value instanceof Date)) return new Date(value.getTime());
  if (Array.isArray(value)) {
    const out = value.map(toHost);
    if (Object.hasOwn(value, 'raw')) out.raw = [...value.raw];
    return out;
  }
  if (!isPlain(value)) return value;
  const out = {};
  for (const [key, item] of Object.entries(value)) out[key] = toHost(item);
  return out;
}

export function bridge(target) {
  return new Proxy(target, {
    get(object, prop) {
      const value = object[prop];
      if (typeof value === 'function') {
        return (...args) => {
          if (prop === '$transaction' && typeof args[0] === 'function') {
            return object.$transaction((tx) => args[0](bridge(tx)), toHost(args[1]));
          }
          // A list of queries: the queries themselves must reach Prisma, not copies of them.
          if (prop === '$transaction') return object.$transaction([...args[0]], toHost(args[1]));
          return value.apply(object, args.map(toHost));
        };
      }
      if (value && typeof value === 'object' && prop !== 'fields') return bridge(value);
      return value;
    },
  });
}

export function uid(prefix) {
  return `${prefix}_t${randomBytes(7).toString('hex')}`;
}

export async function makeUser(prisma, data = {}) {
  const id = uid('user');
  return prisma.user.create({ data: { id, email: `${id}@example.test`, ...data } });
}

export async function makeShop(prisma, ownerId, data = {}) {
  return prisma.shop.create({ data: { id: uid('shop'), ownerId, name: 'Test shop', currency: 'USD', ...data } });
}

export async function makeKey(prisma, userId, { shopId = null } = {}) {
  const value = randomBytes(32).toString('hex');
  const keyHash = createHash('sha256').update(value).digest('hex');
  const row = await prisma.credential.create({ data: { id: uid('cred'), userId, shopId, keyHash, keyPrefix: value.slice(0, 8) } });
  return { ...row, value };
}

export async function hasPlaintextKeyColumn(prisma) {
  const rows = await prisma.$queryRaw`SELECT 1 FROM information_schema.columns WHERE table_schema = 'quicksystems' AND table_name = 'credentials' AND column_name = 'value'`;
  return rows.length > 0;
}

export async function makeLegacyKey(prisma, userId) {
  const id = uid('cred');
  const value = randomBytes(32).toString('hex');
  if (await hasPlaintextKeyColumn(prisma)) {
    await prisma.$executeRaw`INSERT INTO "quicksystems"."credentials" ("id", "userId", "value") VALUES (${id}, ${userId}, ${value})`;
  } else {
    const keyHash = createHash('sha256').update(value).digest('hex');
    await prisma.$executeRaw`INSERT INTO "quicksystems"."credentials" ("id", "userId", "keyHash", "keyPrefix") VALUES (${id}, ${userId}, ${keyHash}, ${value.slice(0, 8)})`;
  }
  return { id, userId, value };
}

export async function makeOrder(prisma, shopId, data = {}) {
  return prisma.order.create({
    data: { id: uid('order'), shopId, productName: 'Rank', price: 5, currency: 'USD', nickname: 'Steve', ...data },
  });
}

export async function dropUsers(prisma, ids) {
  if (!ids.length) return;
  await prisma.$transaction(async (tx) => {
    const [{ guarded }] = await tx.$queryRaw`SELECT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'users_block_delete' AND tgrelid = '"quicksystems"."users"'::regclass) AS "guarded"`;
    if (guarded) await tx.$executeRawUnsafe('ALTER TABLE "quicksystems"."users" DISABLE TRIGGER "users_block_delete"');
    await tx.user.deleteMany({ where: { id: { in: ids } } });
    if (guarded) await tx.$executeRawUnsafe('ALTER TABLE "quicksystems"."users" ENABLE TRIGGER "users_block_delete"');
  });
}
