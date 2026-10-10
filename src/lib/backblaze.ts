import B2 from 'backblaze-b2';

// Initialize B2 client
const b2 = new B2({
  applicationKeyId: process.env.B2_APPLICATION_KEY_ID!,
  applicationKey: process.env.B2_APPLICATION_KEY!,
});

let isAuthorized = false;
let uploadUrl: string | null = null;
let uploadAuthToken: string | null = null;

// Authorize B2 (auth token is cached; upload URLs are NOT — B2 can
// reject a reused URL after a failed attempt, so we fetch a fresh one
// for every file in uploadFileToB2 below).
export async function authorizeB2() {
  if (!isAuthorized) {
    await b2.authorize();
    isAuthorized = true;
  }

  return { uploadUrl, uploadAuthToken };
}

// Fetch a fresh upload URL for a single file upload.
async function getFreshUploadUrl() {
  if (!isAuthorized) {
    await b2.authorize();
    isAuthorized = true;
  }
  const response = await b2.getUploadUrl({
    bucketId: process.env.B2_BUCKET_ID!,
  });
  return {
    uploadUrl: response.data.uploadUrl as string,
    uploadAuthToken: response.data.authorizationToken as string,
  };
}

// Remove characters that cause trouble in B2 file names or URLs:
// control characters and DEL. Everything else (spaces, unicode,
// parentheses) is fine.
export function sanitizeFileName(name: string): string {
  const base = name.split("/").pop()?.split("\\").pop() ?? name;
  const cleaned = base.replace(/[\x00-\x1f\x7f]/g, "").trim();
  const fallback = cleaned || "file";
  // B2 caps names at 1024 bytes; keep it well under that.
  return fallback.slice(0, 200);
}

// Upload file to B2
export async function uploadFileToB2(
  file: Buffer,
  fileName: string,
  contentType: string
): Promise<{
  fileId: string;
  fileName: string;
  url: string;
  size: number;
  originalName: string;
}> {
  try {
    const safeName = sanitizeFileName(fileName);
    const safeType = contentType || "application/octet-stream";

    // Generate unique filename to avoid conflicts in B2 storage
    const timestamp = Date.now();
    const uniqueFileName = `${timestamp}-${safeName}`;

    // Upload file with a fresh URL; retry once with a fresh auth + URL
    // if the first attempt fails (stale credentials are the most common
    // cause of intermittent "failed to upload" errors).
    let lastError: unknown = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const { uploadUrl: url, uploadAuthToken: token } =
          await getFreshUploadUrl();

        if (!url || !token) {
          throw new Error("Failed to get upload authorization");
        }

        const response = await b2.uploadFile({
          uploadUrl: url,
          uploadAuthToken: token,
          fileName: uniqueFileName,
          data: file,
          contentLength: file.length,
          mime: safeType,
          info: {
            "Original-Name": encodeURIComponent(safeName),
          },
        });

        // Get download URL
        const downloadUrl = await getFileDownloadUrl(response.data.fileName);

        return {
          fileId: response.data.fileId,
          fileName: response.data.fileName, // B2 storage name (with timestamp)
          url: downloadUrl,
          size: file.length,
          originalName: safeName, // Original filename for display
        };
      } catch (attemptError) {
        lastError = attemptError;
        // Force a full re-authorization before retrying.
        isAuthorized = false;
      }
    }

    throw lastError instanceof Error
      ? lastError
      : new Error("Upload failed after retry");
  } catch (error) {
    console.error("B2 upload error:", error);

    // Reset authorization on error
    isAuthorized = false;
    uploadUrl = null;
    uploadAuthToken = null;

    throw new Error(`Failed to upload file to B2: ${error}`);
  }
}

// Get download URL for a file
export async function getFileDownloadUrl(fileName: string): Promise<string> {
  try {
    // Use our internal streaming API route for serving files
    // This handles the B2 authorization and streaming internally
    const downloadUrl = `/api/stream/${encodeURIComponent(fileName)}`;
    
    return downloadUrl;
  } catch (error) {
    console.error('Error getting download URL:', error);
    throw new Error(`Failed to get download URL: ${error}`);
  }
}

// Delete file from B2
export async function deleteFileFromB2(fileId: string, fileName: string): Promise<void> {
  try {
    await authorizeB2();
    
    await b2.deleteFileVersion({
      fileId,
      fileName,
    });
  } catch (error) {
    console.error('B2 delete error:', error);
    throw new Error(`Failed to delete file from B2: ${error}`);
  }
}

// Delete file by filename only (finds file first, then deletes)
export async function deleteFileByName(fileName: string): Promise<boolean> {
  try {
    await authorizeB2();
    
    // List files to find the one with matching name
    const response = await b2.listFileNames({
      bucketId: process.env.B2_BUCKET_ID!,
      maxFileCount: 1,
      startFileName: fileName,
      delimiter: '',
      prefix: fileName,
    });
    
    const files = response.data.files;
    if (files.length === 0) {
      console.log(`File not found in B2: ${fileName}`);
      return false;
    }
    
    const file = files[0];
    if (file.fileName === fileName) {
      await b2.deleteFileVersion({
        fileId: file.fileId,
        fileName: file.fileName,
      });
      console.log(`Deleted file from B2: ${fileName}`);
      return true;
    }
    
    return false;
  } catch (error) {
    console.error('B2 delete by name error:', error);
    return false;
  }
}

// Delete multiple files by their URLs (extracts filename from URL)
export async function deleteFilesByUrls(urls: string[]): Promise<{ deleted: number; failed: number }> {
  let deleted = 0;
  let failed = 0;
  
  for (const url of urls) {
    try {
      // Extract filename from URL like /api/stream/filename
      const fileName = decodeURIComponent(url.split('/api/stream/')[1] || '');
      if (fileName) {
        const success = await deleteFileByName(fileName);
        if (success) {
          deleted++;
        } else {
          failed++;
        }
      }
    } catch (error) {
      console.error(`Failed to delete file from URL ${url}:`, error);
      failed++;
    }
  }
  
  return { deleted, failed };
}

// List files in bucket (optional utility)
export async function listFiles(maxFileCount = 100) {
  try {
    await authorizeB2();
    
    const response = await b2.listFileNames({
      bucketId: process.env.B2_BUCKET_ID!,
      maxFileCount,
      startFileName: '',
      delimiter: '',
      prefix: '',
    });
    
    return response.data.files;
  } catch (error) {
    console.error('B2 list files error:', error);
    throw new Error(`Failed to list files: ${error}`);
  }
}

export default b2;
