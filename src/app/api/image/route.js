import { createReadStream } from 'fs';
import { join } from 'path';
import { stat } from 'fs/promises';

import { r2PublicHost } from '@/lib/r2';
import { fetchImage } from '@/lib/remote-image';

const DISCORD_HOSTS = ['cdn.discordapp.com', 'media.discordapp.net'];

const SAFE_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'none'; sandbox",
  'Cross-Origin-Resource-Policy': 'same-origin',
};

function allowedHosts() {
  const hosts = new Set(DISCORD_HOSTS);
  const r2 = r2PublicHost();
  if (r2) hosts.add(r2);
  return hosts;
}

export async function GET(req) {
  const { searchParams } = new URL(req.url, `http://${req.headers.get('host')}`);
  const url = searchParams.get('url');

  if (!url) {
    return serveLocalFallback();
  }

  let target;
  try {
    target = decodeURIComponent(url);
  } catch {
    return serveLocalFallback();
  }

  const image = await fetchImage(target, { hosts: allowedHosts() });
  if (!image) {
    return serveLocalFallback();
  }

  return new Response(image.bytes, {
    headers: {
      ...SAFE_HEADERS,
      'Content-Type': image.contentType,
      'Content-Length': String(image.bytes.byteLength),
      'Cache-Control': 'public, max-age=3600',
    },
  });
}

async function serveLocalFallback() {
  const filePath = join(process.cwd(), 'public', 'logo-2.png');

  try {
    await stat(filePath); // sprawdza czy plik istnieje
    const fileStream = createReadStream(filePath);

    return new Response(fileStream, {
      headers: {
        ...SAFE_HEADERS,
        'Content-Type': 'image/png',
      },
    });
  } catch (error) {
    return new Response('Fallback image not found.', { status: 404, headers: SAFE_HEADERS });
  }
}
