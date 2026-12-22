// Server-only Backblaze B2 access.
import { createHash, createHmac } from 'node:crypto';
import B2 from 'backblaze-b2';
import { makeStorageName, sanitizeFileName, streamUrl } from './storage-names';

export { sanitizeFileName };

// B2 auth tokens last 24 hours; renew well before that.
const AUTH_TTL_MS = 20 * 60 * 60 * 1000;
export const PRESIGN_EXPIRES_SECONDS = 15 * 60;

export class StorageError extends Error {
  constructor(message: string, readonly status?: number, readonly code?: string) {
    super(message);
    this.name = 'StorageError';
  }
}

export interface B2Session {
  client: B2;
  authorizationToken: string;
  accountId: string;
  downloadUrl: string;
  s3ApiUrl?: string;
  keyId: string;
  applicationKey: string;
  bucketId: string;
  bucketName: string;
  expiresAt: number;
}

export function errorStatus(error: unknown): number | undefined {
  const e = error as { status?: number; response?: { status?: number } } | null;
  return e?.response?.status ?? e?.status;
}

function readConfig() {
  const keyId = process.env.B2_APPLICATION_KEY_ID;
  const applicationKey = process.env.B2_APPLICATION_KEY;
  const bucketId = process.env.B2_BUCKET_ID;
  const bucketName = process.env.B2_BUCKET_NAME;
  if (!keyId || !applicationKey || !bucketId || !bucketName) {
    throw new StorageError(
      'File storage is not configured (set the B2_* environment variables).',
      503,
      'STORAGE_NOT_CONFIGURED'
    );
  }
  return { keyId, applicationKey, bucketId, bucketName };
}

async function authorize(): Promise<B2Session> {
  const config = readConfig();
  const client = new B2({
    applicationKeyId: config.keyId,
    applicationKey: config.applicationKey,
  });
  const { data } = await client.authorize();
  return {
    ...config,
    client,
    authorizationToken: data.authorizationToken,
    accountId: data.accountId,
    downloadUrl: data.downloadUrl,
    s3ApiUrl: data.s3ApiUrl,
    expiresAt: Date.now() + AUTH_TTL_MS,
  };
}

// One shared, possibly still in-flight, authorization.
let current: { promise: Promise<B2Session>; startedAt: number } | null = null;

function getSession() {
  if (!current || Date.now() - current.startedAt >= AUTH_TTL_MS) {
    const entry = { promise: authorize(), startedAt: Date.now() };
    entry.promise.catch(() => {
      if (current === entry) current = null;
    });
    current = entry;
  }
  return current;
}

// Run `fn` with a valid session; re-authorize and retry once on 401.
export async function withB2Auth<T>(fn: (session: B2Session) => Promise<T>): Promise<T> {
  const used = getSession();
  try {
    return await fn(await used.promise);
  } catch (error) {
    if (errorStatus(error) !== 401) throw error;
    // Only discard the session that failed, not a newer one another call made.
    if (current === used) current = null;
    return fn(await getSession().promise);
  }
}

// ---------------------------------------------------------------- SigV4

// RFC 3986 encoding, as required by S3 signatures.
const rfc3986 = (value: string) =>
  encodeURIComponent(value).replace(/[!'()*]/g, (c) =>
    `%${c.charCodeAt(0).toString(16).toUpperCase()}`
  );

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');
const hmac = (key: string | Buffer, value: string) =>
  createHmac('sha256', key).update(value).digest();

export function presignS3Url(options: {
  method: 'GET' | 'PUT';
  origin: string;
  path: string; // unencoded, starting with "/"
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  expiresSeconds: number;
  headers?: Record<string, string>; // signed in addition to host
  date?: Date;
}): string {
  const url = new URL(options.origin);
  const amzDate = (options.date ?? new Date()).toISOString().replace(/[-:]|\.\d{3}/g, '');
  const day = amzDate.slice(0, 8);
  const scope = `${day}/${options.region}/s3/aws4_request`;

  const headers: Record<string, string> = { host: url.host };
  for (const [key, value] of Object.entries(options.headers ?? {})) {
    headers[key.toLowerCase()] = value.trim().replace(/\s+/g, ' ');
  }
  const signedNames = Object.keys(headers).sort();
  const signedHeaders = signedNames.join(';');

  const query: Record<string, string> = {
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${options.accessKeyId}/${scope}`,
    'X-Amz-Date': amzDate,
    'X-Amz-Expires': String(options.expiresSeconds),
    'X-Amz-SignedHeaders': signedHeaders,
  };
  const canonicalQuery = Object.keys(query)
    .sort()
    .map((key) => `${rfc3986(key)}=${rfc3986(query[key])}`)
    .join('&');
  const canonicalPath = options.path.split('/').map(rfc3986).join('/');

  const canonicalRequest = [
    options.method,
    canonicalPath,
    canonicalQuery,
    signedNames.map((name) => `${name}:${headers[name]}\n`).join(''),
    signedHeaders,
    'UNSIGNED-PAYLOAD',
  ].join('\n');

  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256(canonicalRequest)].join('\n');
  const signingKey = ['s3', 'aws4_request'].reduce(
    (key, part) => hmac(key, part),
    hmac(hmac(`AWS4${options.secretAccessKey}`, day), options.region)
  );
  const signature = hmac(signingKey, stringToSign).toString('hex');

  return `${url.origin}${canonicalPath}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}

// A presigned PUT that can write exactly one key.
export async function createPresignedUpload(storageName: string, contentType: string) {
  let session: B2Session;
  try {
    session = await withB2Auth(async (s) => s);
  } catch (error) {
    if (error instanceof StorageError && error.code === 'STORAGE_NOT_CONFIGURED') {
      throw new StorageError(error.message, 503, 'DIRECT_UPLOAD_UNAVAILABLE');
    }
    throw error;
  }

  const region = session.s3ApiUrl
    ? /^s3\.([a-z0-9-]+)\./.exec(new URL(session.s3ApiUrl).host)?.[1]
    : undefined;
  // The account's master key cannot be used with the S3-compatible API.
  if (!session.s3ApiUrl || !region || session.keyId === session.accountId) {
    throw new StorageError(
      'Direct upload needs an S3-compatible endpoint and a non-master application key.',
      503,
      'DIRECT_UPLOAD_UNAVAILABLE'
    );
  }

  return presignS3Url({
    method: 'PUT',
    origin: session.s3ApiUrl,
    path: `/${session.bucketName}/${storageName}`,
    region,
    accessKeyId: session.keyId,
    secretAccessKey: session.applicationKey,
    expiresSeconds: PRESIGN_EXPIRES_SECONDS,
    headers: { 'content-type': contentType },
  });
}

// ---------------------------------------------------------------- Files

const isTransient = (error: unknown) => {
  if (error instanceof StorageError && error.code) return false;
  const status = errorStatus(error);
  return status === undefined || status === 408 || status === 429 || status >= 500;
};

// Server-side upload (used by the proxy route).
export async function uploadFileToB2(data: Buffer, originalName: string, contentType: string) {
  const name = sanitizeFileName(originalName);
  const storageName = makeStorageName(name);

  for (let attempt = 1; ; attempt++) {
    try {
      const response = await withB2Auth(async ({ client, bucketId }) => {
        // B2 upload URLs are single-use after a failure: fetch one per attempt.
        const target = await client.getUploadUrl({ bucketId });
        return client.uploadFile({
          uploadUrl: target.data.uploadUrl,
          uploadAuthToken: target.data.authorizationToken,
          fileName: storageName,
          data,
          contentLength: data.length,
          mime: contentType,
          // The library percent-encodes info values itself.
          info: { 'Original-Name': name },
        });
      });
      return {
        fileId: response.data.fileId as string,
        fileName: storageName,
        originalName: name,
        url: streamUrl(storageName),
        size: data.length,
      };
    } catch (error) {
      if (attempt >= 3 || !isTransient(error)) throw error;
      await new Promise((resolve) => setTimeout(resolve, 300 * attempt));
    }
  }
}

// Download by name. Returns B2's response so the caller can stream the body.
export function fetchFromB2(storageName: string, init: RequestInit = {}): Promise<Response> {
  return withB2Auth(async (session) => {
    const headers = new Headers(init.headers);
    headers.set('Authorization', session.authorizationToken);
    headers.set('Accept-Encoding', 'identity');
    const path = `${session.bucketName}/${encodeURIComponent(storageName)}`;
    const response = await fetch(`${session.downloadUrl}/file/${path}`, {
      ...init,
      headers,
      cache: 'no-store',
    });
    if (response.status === 401) {
      await response.body?.cancel();
      throw new StorageError('B2 rejected the authorization token.', 401);
    }
    return response;
  });
}

// Delete every version of one file. Returns false if it does not exist.
export function deleteFileByName(fileName: string): Promise<boolean> {
  return withB2Auth(async ({ client, bucketId }) => {
    // A retried direct upload can leave more than one version of a key.
    const { data } = await client.listFileVersions({
      bucketId,
      startFileName: fileName,
      maxFileCount: 20,
    } as Parameters<B2['listFileVersions']>[0]);
    const versions = (data.files as Array<{ fileName: string; fileId: string }>).filter(
      (file) => file.fileName === fileName
    );
    for (const version of versions) {
      await client.deleteFileVersion({ fileId: version.fileId, fileName });
    }
    return versions.length > 0;
  });
}

export async function deleteFilesByName(
  fileNames: string[],
  concurrency = 5
): Promise<{ deleted: number; failed: number }> {
  let deleted = 0;
  let failed = 0;
  let next = 0;
  const worker = async () => {
    while (next < fileNames.length) {
      const fileName = fileNames[next++];
      try {
        if (await deleteFileByName(fileName)) deleted++;
        else failed++;
      } catch (error) {
        console.error(`B2 delete failed for ${fileName}:`, error);
        failed++;
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, fileNames.length) }, worker));
  return { deleted, failed };
}
