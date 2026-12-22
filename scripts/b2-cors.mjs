#!/usr/bin/env node
// Allow browsers on the given origins to upload straight to the B2 bucket.
// Usage: npm run b2:cors -- https://your-app.example [more origins]
import { readFileSync } from 'node:fs';

const RULE_NAME = 'upfilo-direct-upload';
const LOCAL_ORIGIN = 'http://localhost:3000';

function fail(message) {
  console.error(message);
  process.exit(1);
}

function loadEnvLocal() {
  let text;
  try {
    text = readFileSync('.env.local', 'utf8');
  } catch {
    return;
  }
  for (const line of text.split(/\r?\n/)) {
    const match = /^\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (!match || process.env[match[1]]) continue;
    const raw = match[2];
    const quoted = /^(["'])(.*?)\1/.exec(raw);
    process.env[match[1]] = quoted ? quoted[2] : raw.replace(/\s+#.*$/, '');
  }
}

function parseOrigin(value) {
  try {
    const url = new URL(value);
    if (!/^https?:$/.test(url.protocol) || value.includes('*')) throw new Error();
    return url.origin;
  } catch {
    return fail(`Not a valid origin: ${value} (expected e.g. https://your-app.example)`);
  }
}

async function call(url, options) {
  const response = await fetch(url, options);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    fail(`Backblaze request failed (${response.status} ${body.code ?? ''}): ${body.message ?? 'no details'}`);
  }
  return body;
}

const args = process.argv.slice(2);
if (args.length === 0) {
  fail('Give at least one origin, e.g. npm run b2:cors -- https://your-app.example');
}
const requested = [...new Set([...args.map(parseOrigin), LOCAL_ORIGIN])];

loadEnvLocal();
const { B2_APPLICATION_KEY_ID: keyId, B2_APPLICATION_KEY: key, B2_BUCKET_ID: bucketId } = process.env;
if (!keyId || !key || !bucketId) {
  fail('Set B2_APPLICATION_KEY_ID, B2_APPLICATION_KEY and B2_BUCKET_ID (environment or .env.local).');
}

const auth = await call('https://api.backblazeb2.com/b2api/v2/b2_authorize_account', {
  headers: { Authorization: `Basic ${Buffer.from(`${keyId}:${key}`).toString('base64')}` },
});
if (auth.allowed?.capabilities && !auth.allowed.capabilities.includes('writeBuckets')) {
  fail('This application key lacks the "writeBuckets" capability. Run the script with a key that has it.');
}
const api = (name, data) =>
  call(`${auth.apiUrl}/b2api/v2/${name}`, {
    method: 'POST',
    headers: { Authorization: auth.authorizationToken },
    body: JSON.stringify(data),
  });

const { buckets } = await api('b2_list_buckets', { accountId: auth.accountId, bucketId });
const bucket = buckets?.[0];
if (!bucket) fail('Bucket not found. Check B2_BUCKET_ID.');

const existing = bucket.corsRules ?? [];
const previous = existing.find((rule) => rule.corsRuleName === RULE_NAME);
const origins = [...new Set([...(previous?.allowedOrigins ?? []), ...requested])];
const rule = {
  corsRuleName: RULE_NAME,
  allowedOrigins: origins,
  allowedOperations: ['s3_put'],
  allowedHeaders: ['content-type'],
  exposeHeaders: ['etag'],
  maxAgeSeconds: 3600,
};
const others = existing.filter((r) => r.corsRuleName !== RULE_NAME);

if (previous && JSON.stringify(previous.allowedOrigins) === JSON.stringify(origins)) {
  console.log(`No change: "${RULE_NAME}" already allows ${origins.join(', ')}.`);
} else {
  // B2 applies the first matching rule, so ours goes first.
  await api('b2_update_bucket', {
    accountId: auth.accountId,
    bucketId,
    corsRules: [rule, ...others],
    ifRevisionIs: bucket.revision,
  });
  const added = origins.filter((o) => !previous?.allowedOrigins.includes(o));
  console.log(`${previous ? 'Updated' : 'Added'} CORS rule "${RULE_NAME}" on bucket "${bucket.bucketName}".`);
  console.log(`Origins added: ${added.join(', ')}`);
  console.log(`Allowed origins: ${origins.join(', ')}`);
  console.log(`Other rules kept unchanged: ${others.map((r) => r.corsRuleName).join(', ') || 'none'}`);
}
