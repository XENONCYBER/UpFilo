// Browser-side uploads: straight to Backblaze B2 with a presigned URL, falling
// back to the /api/uploadFile proxy when direct upload cannot work.
import {
  MAX_FILE_SIZE_BYTES,
  MAX_FILE_SIZE_MB,
  getExtension,
  resolveMimeType,
} from './storage-names';

export { MAX_FILE_SIZE_BYTES, MAX_FILE_SIZE_MB };

export interface UploadedFile {
  id: string;
  name: string;
  size: number;
  type: string;
  url: string;
}

export interface UploadProgress {
  file: File;
  progress: number;
  status: 'pending' | 'uploading' | 'completed' | 'error';
  error?: string;
}

export interface UploadFailure {
  file: File;
  error: string;
}

export interface UploadResult {
  uploaded: UploadedFile[];
  failed: UploadFailure[];
}

const CONCURRENCY = 3;
const MAX_ATTEMPTS = 3;
// Give up on a request that reports no progress for this long.
const STALL_TIMEOUT_MS = 120_000;

// Remembered for the page session once direct upload is known not to work.
let preferProxy = false;

class UploadError extends Error {
  constructor(message: string, readonly retryable = false) {
    super(message);
  }
}

const isRetryableStatus = (status: number) =>
  status === 408 || status === 429 || status >= 500;

const cancelled = (file: File) => new UploadError(`Upload of "${file.name}" was cancelled.`);

const networkError = (file: File) =>
  new UploadError(
    `"${file.name}" could not be uploaded: the connection failed. Check your network and try again.`,
    true
  );

function parseJson(text: string): Record<string, any> {
  try {
    const value = JSON.parse(text);
    return value && typeof value === 'object' ? value : {};
  } catch {
    return {};
  }
}

function httpError(file: File, status: number, serverMessage?: string): UploadError {
  if (status === 413) {
    const size = (file.size / 1024 / 1024).toFixed(1);
    return new UploadError(
      `"${file.name}" (${size} MB) is over this server's upload limit. ` +
        'Whoever runs it can allow bigger files by turning on direct uploads (see "Upload storage setup" in the README).'
    );
  }
  const reason = serverMessage || `the server answered ${status}`;
  const fix = isRetryableStatus(status)
    ? 'Try again in a moment.'
    : 'Try again, and tell your administrator if it keeps failing.';
  return new UploadError(
    `"${file.name}" could not be uploaded: ${reason.replace(/\.$/, '')}. ${fix}`,
    isRetryableStatus(status)
  );
}

interface XhrResult {
  status: number; // 0 means a network-level failure
  text: string;
  sentBytes: boolean;
}

function sendXhr(
  method: string,
  url: string,
  body: XMLHttpRequestBodyInit,
  headers: Record<string, string>,
  onPercent: (percent: number) => void,
  signal: AbortSignal | undefined,
  file: File
): Promise<XhrResult> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(cancelled(file));

    const xhr = new XMLHttpRequest();
    let sentBytes = false;
    let stalled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const arm = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        stalled = true;
        xhr.abort();
      }, STALL_TIMEOUT_MS);
    };
    const abort = () => xhr.abort();
    const finish = () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', abort);
    };

    xhr.open(method, url);
    for (const [key, value] of Object.entries(headers)) xhr.setRequestHeader(key, value);
    xhr.upload.onprogress = (event) => {
      arm();
      if (event.loaded > 0) sentBytes = true;
      if (event.lengthComputable && event.total > 0) {
        onPercent(Math.min(99, Math.round((event.loaded / event.total) * 100)));
      }
    };
    xhr.onload = () => {
      finish();
      resolve({ status: xhr.status, text: xhr.responseText, sentBytes });
    };
    xhr.onerror = () => {
      finish();
      resolve({ status: 0, text: '', sentBytes });
    };
    xhr.onabort = () => {
      finish();
      reject(stalled ? networkError(file) : cancelled(file));
    };
    signal?.addEventListener('abort', abort);
    arm();
    xhr.send(body);
  });
}

type Attempt = (
  file: File,
  onPercent: (percent: number) => void,
  signal?: AbortSignal
) => Promise<UploadedFile>;

const uploadViaProxy: Attempt = async (file, onPercent, signal) => {
  const form = new FormData();
  form.append('file', file);
  const result = await sendXhr('POST', '/api/uploadFile', form, {}, onPercent, signal, file);
  if (result.status === 0) throw networkError(file);

  // The server answered, so the network is fine and the fallback is justified.
  // A 413 means this route cannot take large files: try direct again next time.
  preferProxy = result.status !== 413;

  const body = parseJson(result.text);
  if (result.status < 200 || result.status >= 300) {
    throw httpError(file, result.status, body.error);
  }
  if (!body.url) throw httpError(file, 502, 'the server sent an invalid reply');
  return { id: body.id, name: body.name, size: body.size, type: body.type, url: body.url };
};

const uploadOnce: Attempt = async (file, onPercent, signal) => {
  if (preferProxy) return uploadViaProxy(file, onPercent, signal);

  let response: Response;
  try {
    response = await fetch('/api/uploadUrl', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: file.name,
        type: resolveMimeType(file.name, file.type),
        size: file.size,
      }),
      signal,
    });
  } catch {
    throw signal?.aborted ? cancelled(file) : networkError(file);
  }
  const ticket = parseJson(await response.text().catch(() => ''));

  if (ticket.code === 'DIRECT_UPLOAD_UNAVAILABLE' || response.status === 404) {
    preferProxy = true;
    return uploadViaProxy(file, onPercent, signal);
  }
  if (!response.ok) throw httpError(file, response.status, ticket.error);
  if (!ticket.uploadUrl) throw httpError(file, 502, 'the server sent an invalid reply');

  const result = await sendXhr(
    'PUT',
    ticket.uploadUrl,
    file,
    ticket.headers ?? {},
    onPercent,
    signal,
    file
  );
  if (result.status === 0) {
    // Nothing was sent: most likely the bucket has no CORS rule for this site.
    if (!result.sentBytes) return uploadViaProxy(file, onPercent, signal);
    throw networkError(file);
  }
  if (result.status < 200 || result.status >= 300) {
    throw httpError(file, result.status, `storage rejected the upload (${result.status})`);
  }
  return {
    id: ticket.storageName,
    name: ticket.name,
    size: ticket.size,
    type: ticket.type,
    url: ticket.url,
  };
};

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal?.addEventListener('abort', done);
  });
}

async function uploadWithRetry(
  file: File,
  onPercent: (percent: number) => void,
  signal?: AbortSignal
): Promise<UploadedFile> {
  if (file.size === 0) {
    throw new UploadError(`"${file.name}" is empty. Choose a file that has some content.`);
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new UploadError(
      `"${file.name}" is ${(file.size / 1024 / 1024).toFixed(1)} MB. Files must be ${MAX_FILE_SIZE_MB} MB or smaller; compress or split it.`
    );
  }
  for (let attempt = 1; ; attempt++) {
    if (signal?.aborted) throw cancelled(file);
    try {
      return await uploadOnce(file, onPercent, signal);
    } catch (error) {
      if (!(error instanceof UploadError) || !error.retryable || attempt >= MAX_ATTEMPTS) {
        throw error;
      }
      onPercent(0);
      await sleep(500 * 2 ** (attempt - 1) + Math.random() * 250, signal);
    }
  }
}

// Never rejects because of one file: failures are listed in `failed`.
export const uploadFiles = async (
  files: File[],
  onProgress?: (p: UploadProgress[]) => void,
  options?: { signal?: AbortSignal }
): Promise<UploadResult> => {
  const state: UploadProgress[] = files.map((file) => ({ file, progress: 0, status: 'pending' }));
  const results: (UploadedFile | undefined)[] = new Array(files.length);
  const emit = () => onProgress?.(state.map((item) => ({ ...item })));
  const update = (index: number, patch: Partial<UploadProgress>) => {
    state[index] = { ...state[index], ...patch };
    emit();
  };
  emit();

  let next = 0;
  const worker = async () => {
    while (next < files.length) {
      const index = next++;
      const file = files[index];
      try {
        update(index, { status: 'uploading' });
        results[index] = await uploadWithRetry(
          file,
          (progress) => update(index, { progress }),
          options?.signal
        );
        update(index, { status: 'completed', progress: 100 });
      } catch (error) {
        const message =
          error instanceof UploadError
            ? error.message
            : `"${file.name}" could not be uploaded. Try again.`;
        update(index, { status: 'error', error: message });
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, files.length) }, worker));

  return {
    uploaded: results.filter((file): file is UploadedFile => file !== undefined),
    failed: state
      .filter((item) => item.status === 'error')
      .map((item) => ({ file: item.file, error: item.error! })),
  };
};

export const formatFileSize = (bytes: number): string => {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log2(bytes) / 10));
  const value = bytes / 1024 ** i;
  // One decimal is enough, and only while it still says something.
  return `${value < 10 ? Math.round(value * 10) / 10 : Math.round(value)} ${units[i]}`;
};

export const isImageFile = (type?: string): boolean => !!type?.startsWith('image/');

export const isVideoFile = (type?: string): boolean => !!type?.startsWith('video/');

export const isAudioFile = (type?: string): boolean => !!type?.startsWith('audio/');

export const isPDFFile = (type?: string, name?: string): boolean =>
  type === 'application/pdf' || getExtension(name) === 'pdf';

export const isTextFile = (type?: string, name?: string): boolean => {
  if (type?.startsWith('text/')) return true;
  if (type === 'application/json' || type === 'application/xml') return true;
  return ['txt', 'md', 'json', 'xml', 'csv'].includes(getExtension(name));
};

export type FileKind = 'image' | 'video' | 'audio' | 'pdf' | 'text' | 'archive' | 'code' | 'file';

const CODE_EXTENSIONS = new Set(
  'js jsx mjs cjs ts tsx py java c h cpp hpp cs go rs rb php swift kt sh ps1 sql html htm css scss json xml yml yaml toml'.split(' ')
);
const ARCHIVE_EXTENSIONS = new Set('zip rar 7z tar gz tgz bz2 xz'.split(' '));
const ARCHIVE_TYPE = /^application\/(zip|gzip|x-tar|vnd\.rar|x-rar-compressed|x-7z-compressed|x-zip-compressed|x-bzip2?|x-xz)$/;

export const getFileKind = (type?: string, name?: string): FileKind => {
  const ext = getExtension(name);
  // Windows reports TypeScript sources as MPEG transport streams.
  if ((ext === 'ts' || ext === 'tsx') && type === 'video/mp2t') return 'code';
  const mime = resolveMimeType(name ?? '', type);
  if (isImageFile(mime)) return 'image';
  if (isVideoFile(mime)) return 'video';
  if (isAudioFile(mime)) return 'audio';
  if (mime === 'application/pdf') return 'pdf';
  if (ARCHIVE_EXTENSIONS.has(ext) || ARCHIVE_TYPE.test(mime)) return 'archive';
  if (CODE_EXTENSIONS.has(ext) || mime === 'application/json' || mime === 'application/xml') return 'code';
  if (mime.startsWith('text/')) return 'text';
  return 'file';
};

export const validateFileSize = (file: File, maxSizeMB = MAX_FILE_SIZE_MB): boolean =>
  file.size <= maxSizeMB * 1024 * 1024;

// All file types are allowed unless an explicit allowlist is passed; browsers
// often report an empty or unusual type for .mkv, .mov, .heic or .psd.
export const validateFileType = (file: File, allowedTypes?: string[]): boolean => {
  if (!allowedTypes || !file.type) return true;
  return allowedTypes.includes(file.type);
};
