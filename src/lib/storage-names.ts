// File-name, MIME and size rules shared by the browser and the API routes.

export const MAX_FILE_SIZE_MB = 100;
export const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;

const OCTET_STREAM = 'application/octet-stream';

const MIME_BY_EXTENSION: Record<string, string> = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif',
  webp: 'image/webp', avif: 'image/avif', bmp: 'image/bmp', ico: 'image/x-icon',
  svg: 'image/svg+xml', heic: 'image/heic', heif: 'image/heif', tif: 'image/tiff', tiff: 'image/tiff',
  mp4: 'video/mp4', m4v: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime',
  avi: 'video/x-msvideo', mkv: 'video/x-matroska', ogv: 'video/ogg',
  mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', oga: 'audio/ogg',
  m4a: 'audio/mp4', aac: 'audio/aac', opus: 'audio/opus', flac: 'audio/flac',
  pdf: 'application/pdf',
  txt: 'text/plain', log: 'text/plain', md: 'text/markdown', csv: 'text/csv',
  json: 'application/json', xml: 'application/xml',
  html: 'text/html', htm: 'text/html', css: 'text/css', js: 'text/javascript',
  ts: 'text/plain', tsx: 'text/plain', jsx: 'text/plain', py: 'text/plain',
  java: 'text/plain', c: 'text/plain', h: 'text/plain', cpp: 'text/plain',
  go: 'text/plain', rs: 'text/plain', rb: 'text/plain', php: 'text/plain',
  sh: 'text/plain', yml: 'text/plain', yaml: 'text/plain', toml: 'text/plain', sql: 'text/plain',
  zip: 'application/zip', gz: 'application/gzip', tar: 'application/x-tar',
  rar: 'application/vnd.rar', '7z': 'application/x-7z-compressed',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};

export function getExtension(name?: string): string {
  if (!name) return '';
  const dot = name.lastIndexOf('.');
  return dot >= 0 ? name.slice(dot + 1).toLowerCase() : '';
}

export function mimeFromName(name?: string): string | undefined {
  const ext = getExtension(name);
  return Object.prototype.hasOwnProperty.call(MIME_BY_EXTENSION, ext)
    ? MIME_BY_EXTENSION[ext]
    : undefined;
}

// Browsers report an empty type for .mkv, .heic and friends; fill it in from
// the extension so previews still work. Always returns a header-safe value.
export function resolveMimeType(name: string, type?: unknown): string {
  const given = typeof type === 'string' ? type.split(';')[0].trim().toLowerCase() : '';
  if (given !== OCTET_STREAM && /^[\w!#$&^.+-]+\/[\w!#$&^.+-]+$/.test(given)) return given;
  return mimeFromName(name) ?? OCTET_STREAM;
}

const encoder = new TextEncoder();
const byteLength = (s: string) => encoder.encode(s).length;

function truncateBytes(value: string, maxBytes: number): string {
  let out = '';
  let used = 0;
  // Array.from iterates code points, so surrogate pairs are never split.
  for (const char of Array.from(value)) {
    used += byteLength(char);
    if (used > maxBytes) break;
    out += char;
  }
  return out;
}

// Drop path parts, control characters and lone surrogates, then limit the
// UTF-8 length while keeping the extension.
export function sanitizeFileName(name: string, maxBytes = 200): string {
  const base = String(name ?? '').split(/[\\/]/).pop() ?? '';
  let cleaned = base.replace(/[\x00-\x1f\x7f]|[\uD800-\uDFFF]/gu, '').trim();
  if (!cleaned || cleaned === '.' || cleaned === '..') cleaned = 'file';
  if (byteLength(cleaned) <= maxBytes) return cleaned;

  const dot = cleaned.lastIndexOf('.');
  let ext = dot > 0 ? cleaned.slice(dot) : '';
  if (byteLength(ext) > 32) ext = '';
  const stem = ext ? cleaned.slice(0, dot) : cleaned;
  return truncateBytes(stem, maxBytes - byteLength(ext)) + ext;
}

// `<ms>_<8 hex>-<name>`: the random part stops two same-named files uploaded
// in the same millisecond from overwriting each other.
export function makeStorageName(name: string): string {
  const random = Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) =>
    b.toString(16).padStart(2, '0')
  ).join('');
  return `${Date.now()}_${random}-${sanitizeFileName(name)}`;
}

// Accepts the current format and the older `<ms>-<name>` one.
export function getDisplayName(storageName: string): string {
  const match = /^\d{13,}(?:_[0-9a-f]{8})?-([\s\S]+)$/.exec(storageName);
  return match ? match[1] : storageName;
}

export const streamUrl = (storageName: string) =>
  `/api/stream/${encodeURIComponent(storageName)}`;
