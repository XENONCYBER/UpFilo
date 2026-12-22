import { NextRequest, NextResponse } from 'next/server';
import { StorageError, fetchFromB2 } from '@/lib/backblaze';
import { getDisplayName, mimeFromName } from '@/lib/storage-names';

const fail = (status: number, error: string) =>
  NextResponse.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } });

// Decode the raw path segment ourselves, exactly once, so names containing "%"
// do not depend on how the framework decodes route params.
function readStorageName(request: NextRequest): string | null {
  const segment = request.nextUrl.pathname.replace(/\/+$/, '').split('/').pop() ?? '';
  try {
    const name = decodeURIComponent(segment);
    // encodeURIComponent throws on lone surrogates.
    encodeURIComponent(name);
    return !name || name === '.' || name === '..' || /[\\/]/.test(name) ? null : name;
  } catch {
    return null;
  }
}

// RFC 6266 / 5987: an ASCII fallback plus the exact UTF-8 name.
function contentDisposition(kind: 'inline' | 'attachment', name: string): string {
  const ascii = name.replace(/[^\x20-\x7e]|["\\]/g, '_');
  const encoded = encodeURIComponent(name).replace(/['()*]/g, (c) =>
    `%${c.charCodeAt(0).toString(16).toUpperCase()}`
  );
  return `${kind}; filename="${ascii}"; filename*=UTF-8''${encoded}`;
}

function describeContent(name: string, upstreamType: string | null) {
  let type = mimeFromName(name) ?? upstreamType?.split(';')[0].trim().toLowerCase() ?? '';
  if (!type) type = 'application/octet-stream';

  // Never let an uploaded page run on our origin.
  if (type === 'text/html' || type === 'application/xhtml+xml') {
    return { type: 'application/octet-stream', inline: false };
  }
  if (type === 'application/xml' || type === 'text/xml') type = 'text/plain';

  const inline =
    /^(image|video|audio|text)\//.test(type) ||
    type === 'application/pdf' ||
    type === 'application/json';
  return { type, inline };
}

async function serve(request: NextRequest) {
  const storageName = readStorageName(request);
  if (!storageName) return fail(404, 'File not found');

  const forwarded = new Headers();
  const range = request.headers.get('range');
  if (range) forwarded.set('Range', range);

  let upstream: Response;
  try {
    upstream = await fetchFromB2(storageName, {
      method: request.method,
      headers: forwarded,
      signal: request.signal,
    });
  } catch (error) {
    console.error('Stream error:', error);
    const notConfigured = error instanceof StorageError && error.code === 'STORAGE_NOT_CONFIGURED';
    return fail(notConfigured ? 503 : 502, 'File storage is unavailable');
  }

  const { status } = upstream;
  if (![200, 206, 304, 416].includes(status)) {
    await upstream.body?.cancel();
    if (status === 404 || status === 400) return fail(404, 'File not found');
    return fail(status === 429 || status === 503 ? 503 : 502, 'File storage is unavailable');
  }

  const headers = new Headers({
    'Accept-Ranges': 'bytes',
    'X-Content-Type-Options': 'nosniff',
    // Storage names are unique, so a file never changes.
    'Cache-Control': status === 416 ? 'no-store' : 'public, max-age=31536000, immutable',
  });
  const fileId = upstream.headers.get('x-bz-file-id');
  const etag = upstream.headers.get('etag') ?? (fileId ? `"${fileId}"` : null);
  if (etag) headers.set('ETag', etag);
  const contentRange = upstream.headers.get('content-range');
  if (contentRange) headers.set('Content-Range', contentRange);

  const ifNoneMatch = request.headers.get('if-none-match');
  const unchanged =
    !!etag && !!ifNoneMatch && ifNoneMatch.split(',').some((tag) => tag.trim().replace(/^W\//, '') === etag);
  if (status === 304 || unchanged) {
    await upstream.body?.cancel();
    return new Response(null, { status: 304, headers });
  }
  if (status === 416) {
    await upstream.body?.cancel();
    return new Response(null, { status, headers });
  }

  const displayName = getDisplayName(storageName);
  const { type, inline } = describeContent(displayName, upstream.headers.get('content-type'));
  const download = request.nextUrl.searchParams.get('download') === '1';
  headers.set('Content-Type', type);
  headers.set(
    'Content-Disposition',
    contentDisposition(download || !inline ? 'attachment' : 'inline', displayName)
  );
  if (type === 'image/svg+xml') headers.set('Content-Security-Policy', 'sandbox');
  const length = upstream.headers.get('content-length');
  if (length) headers.set('Content-Length', length);

  return new Response(upstream.body, { status, headers });
}

export const GET = serve;
export const HEAD = serve;
