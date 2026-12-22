import { NextRequest, NextResponse } from 'next/server';
import { StorageError, uploadFileToB2 } from '@/lib/backblaze';
import {
  MAX_FILE_SIZE_BYTES,
  MAX_FILE_SIZE_MB,
  resolveMimeType,
  sanitizeFileName,
} from '@/lib/storage-names';

export const maxDuration = 60;

const fail = (status: number, error: string) => NextResponse.json({ error }, { status });

// Fallback for when the browser cannot upload straight to storage. On Vercel
// only request bodies up to 4.5 MB reach this route.
export async function POST(request: NextRequest) {
  const formData = await request.formData().catch(() => null);
  const file = formData?.get('file');

  if (!file || typeof file === 'string') return fail(400, 'No file provided');
  if (file.size === 0) return fail(400, `"${file.name}" is empty and cannot be uploaded.`);
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return fail(413, `"${file.name}" is too large. Files must be ${MAX_FILE_SIZE_MB} MB or smaller.`);
  }

  try {
    const name = sanitizeFileName(file.name);
    const type = resolveMimeType(name, file.type);
    const result = await uploadFileToB2(Buffer.from(await file.arrayBuffer()), name, type);

    return NextResponse.json({
      id: result.fileId,
      name: result.originalName,
      storageName: result.fileName,
      url: result.url,
      size: result.size,
      type,
      success: true,
    });
  } catch (error) {
    console.error('Upload error:', error);
    if (error instanceof StorageError && error.code === 'STORAGE_NOT_CONFIGURED') {
      return fail(503, error.message);
    }
    return fail(502, 'File storage rejected the upload');
  }
}
