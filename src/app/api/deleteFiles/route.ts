import { NextRequest, NextResponse } from 'next/server';
import { deleteFilesByName } from '@/lib/backblaze';

export const maxDuration = 60;

const MAX_URLS = 500;

// Only our own relative stream URLs name a deletable file.
function toStorageName(url: unknown): string | null {
  if (typeof url !== 'string') return null;
  const match = /^\/api\/stream\/([^/?#]+)$/.exec(url);
  if (!match) return null;
  try {
    const name = decodeURIComponent(match[1]);
    return /[\\/]/.test(name) || name === '.' || name === '..' ? null : name;
  } catch {
    return null;
  }
}

// Called after deleting messages, channels or workspaces to free storage.
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const fileUrls: unknown = body?.fileUrls;

  if (!Array.isArray(fileUrls)) {
    return NextResponse.json({ error: 'fileUrls array is required' }, { status: 400 });
  }
  if (fileUrls.length > MAX_URLS) {
    return NextResponse.json({ error: `At most ${MAX_URLS} files per request` }, { status: 400 });
  }

  const names = new Set<string>();
  let invalid = 0;
  for (const url of fileUrls) {
    const name = toStorageName(url);
    if (name) names.add(name);
    else invalid++;
  }
  if (invalid > 0 && names.size === 0) {
    return NextResponse.json({ error: 'No valid file URLs' }, { status: 400 });
  }

  const { deleted, failed } = await deleteFilesByName(Array.from(names));
  return NextResponse.json({ success: true, deleted, failed: failed + invalid });
}
