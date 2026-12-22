import { NextRequest, NextResponse } from 'next/server';
import { StorageError, createPresignedUpload } from '@/lib/backblaze';
import {
  MAX_FILE_SIZE_BYTES,
  MAX_FILE_SIZE_MB,
  makeStorageName,
  resolveMimeType,
  sanitizeFileName,
  streamUrl,
} from '@/lib/storage-names';

const fail = (status: number, error: string, code?: string) =>
  NextResponse.json({ error, code }, { status, headers: { 'Cache-Control': 'no-store' } });

// Hands the browser a presigned URL so file bytes never pass through this
// server (Vercel rejects request bodies over 4.5 MB).
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const { name, type, size } = body ?? {};

  if (typeof name !== 'string' || !name.trim()) return fail(400, 'A file name is required.');
  if (!Number.isInteger(size) || size < 0) return fail(400, 'A file size is required.');
  if (size === 0) return fail(400, `"${name}" is empty and cannot be uploaded.`);
  if (size > MAX_FILE_SIZE_BYTES) {
    return fail(413, `"${name}" is too large. Files must be ${MAX_FILE_SIZE_MB} MB or smaller.`);
  }

  const safeName = sanitizeFileName(name);
  const contentType = resolveMimeType(safeName, type);
  const storageName = makeStorageName(safeName);

  try {
    const uploadUrl = await createPresignedUpload(storageName, contentType);
    return NextResponse.json(
      {
        uploadUrl,
        headers: { 'Content-Type': contentType },
        storageName,
        name: safeName,
        type: contentType,
        size,
        url: streamUrl(storageName),
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    if (error instanceof StorageError && error.code === 'DIRECT_UPLOAD_UNAVAILABLE') {
      return fail(503, error.message, error.code);
    }
    console.error('Presign error:', error);
    return fail(502, 'File storage is not responding');
  }
}
