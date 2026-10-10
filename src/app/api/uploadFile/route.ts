import { NextRequest, NextResponse } from 'next/server';
import { uploadFileToB2, sanitizeFileName } from '@/lib/backblaze';

export const maxDuration = 60;

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return NextResponse.json(
        { error: 'No file provided' },
        { status: 400 }
      );
    }

    // Reject empty files early — storage backends refuse them and the
    // error would otherwise surface as a generic failure.
    if (file.size === 0) {
      return NextResponse.json(
        { error: `"${file.name}" is empty and cannot be uploaded.` },
        { status: 400 }
      );
    }

    // Validate file size (max 100MB)
    const maxSize = 100 * 1024 * 1024; // 100MB
    if (file.size > maxSize) {
      const sizeMB = (file.size / 1024 / 1024).toFixed(1);
      return NextResponse.json(
        { error: `"${file.name}" is ${sizeMB} MB. Files must be 100 MB or smaller.` },
        { status: 413 }
      );
    }

    // All file types are allowed. Fall back to a generic type when the
    // browser does not report one (common for .mkv, .heic, .psd, …).
    const fileName = sanitizeFileName(file.name);
    const fileType = file.type || 'application/octet-stream';

    // Convert file to buffer
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Upload to Backblaze B2
    const result = await uploadFileToB2(
      buffer,
      fileName,
      fileType
    );

    return NextResponse.json({
      id: result.fileId,
      name: result.originalName || fileName, // Use original filename for display
      storageName: result.fileName, // B2 storage name (for deletion)
      url: result.url,
      size: result.size,
      type: fileType,
      success: true,
    });

  } catch (error) {
    console.error('Upload error:', error);

    const details = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json(
      {
        error: 'Failed to upload file',
        details,
      },
      { status: 500 }
    );
  }
}

// Optional: Handle file deletion
export async function DELETE(request: NextRequest) {
  try {
    const { fileId, fileName } = await request.json();

    if (!fileId || !fileName) {
      return NextResponse.json(
        { error: 'File ID and name are required' },
        { status: 400 }
      );
    }

    // Note: You might want to add authentication/authorization here
    // to ensure only authorized users can delete files

    const { deleteFileFromB2 } = await import('@/lib/backblaze');
    await deleteFileFromB2(fileId, fileName);

    return NextResponse.json({ success: true });

  } catch (error) {
    console.error('Delete error:', error);
    
    return NextResponse.json(
      { 
        error: 'Failed to delete file',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}
