import { createReadStream } from 'fs';
import { join } from 'path';
import { stat } from 'fs/promises';

// Only these hosts may be proxied. Without an allowlist this endpoint is an
// open SSRF: it would fetch any URL (including internal services) server-side.
const ALLOWED_HOSTS = new Set(['cdn.discordapp.com', 'media.discordapp.net']);
try {
  if (process.env.R2_PUBLIC_URL) ALLOWED_HOSTS.add(new URL(process.env.R2_PUBLIC_URL).host);
} catch {
  // R2_PUBLIC_URL not set or malformed: just skip it.
}

function isAllowed(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' && ALLOWED_HOSTS.has(parsed.host);
  } catch {
    return false;
  }
}

export async function GET(req) {
  const { searchParams } = new URL(req.url, `http://${req.headers.get('host')}`);
  const url = searchParams.get('url');

  if (!url) {
    return serveLocalFallback();
  }

  const target = decodeURIComponent(url);
  if (!isAllowed(target)) {
    return serveLocalFallback();
  }

  try {
    const response = await fetch(target);

    if (!response.ok || !response.body) {
      return serveLocalFallback();
    }

    const readableStream = response.body;

    return new Response(readableStream, {
      headers: {
        'Content-Type': response.headers.get('Content-Type') || 'image/png',
      },
    });
  } catch (error) {
    return serveLocalFallback();
  }
}

async function serveLocalFallback() {
  const filePath = join(process.cwd(), 'public', 'logo-2.png');

  try {
    await stat(filePath); // sprawdza czy plik istnieje
    const fileStream = createReadStream(filePath);

    return new Response(fileStream, {
      headers: {
        'Content-Type': 'image/png',
      },
    });
  } catch (error) {
    return new Response('Fallback image not found.', { status: 404 });
  }
}
