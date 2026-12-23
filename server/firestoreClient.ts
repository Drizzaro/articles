import crypto from 'node:crypto';

export interface FirestoreTarget {
  projectId: string;
  databaseId: string;
}

interface ServiceAccountCreds {
  client_email: string;
  private_key: string;
  project_id?: string;
}

interface CachedToken {
  accessToken: string;
  expiresAtMs: number;
  clientEmail: string;
}

const PROJECT_ID_RE = /^[a-z][a-z0-9-]{4,29}$/;
const DATABASE_ID_RE = /^(\(default\)|[a-z][a-z0-9-]{2,62})$/;
const DOC_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;
const COLLECTION_ALLOWLIST = new Set([
  'articles',
  'categories',
  'brands',
  'redirects',
  'media',
  'contacts',
  'subscribers',
  'settings',
]);
const TIMESTAMP_FIELDS = new Set([
  'createdAt',
  'updatedAt',
  'submittedAt',
  'subscribedAt',
  'uploadedAt',
]);

let cachedToken: CachedToken | null = null;

function parseServiceAccount(): ServiceAccountCreds | null {
  const raw = (process.env.FIREBASE_SERVICE_ACCOUNT || '').trim();
  if (!raw) return null;
  const candidates = [raw];
  if (!raw.startsWith('{')) {
    try {
      candidates.push(Buffer.from(raw, 'base64').toString('utf8'));
    } catch {
      // ignore invalid base64
    }
  }
  for (const text of candidates) {
    try {
      const parsed = JSON.parse(text) as Partial<ServiceAccountCreds>;
      if (
        parsed &&
        typeof parsed.client_email === 'string' &&
        parsed.client_email.includes('@') &&
        typeof parsed.private_key === 'string' &&
        parsed.private_key.includes('BEGIN PRIVATE KEY')
      ) {
        return {
          client_email: parsed.client_email,
          private_key: parsed.private_key.replace(/\\n/g, '\n'),
          project_id: typeof parsed.project_id === 'string' ? parsed.project_id : undefined,
        };
      }
    } catch {
      // continue to next candidate
    }
  }
  return null;
}

export function hasServiceAccountCredentials(): boolean {
  return parseServiceAccount() !== null;
}

export function resolveCloudTarget(candidates: Array<FirestoreTarget | null | undefined>): FirestoreTarget | null {
  const envProjectId = (process.env.FIREBASE_PROJECT_ID || '').trim();
  const envDatabaseId = (process.env.FIREBASE_DATABASE_ID || '').trim() || '(default)';
  if (PROJECT_ID_RE.test(envProjectId) && DATABASE_ID_RE.test(envDatabaseId)) {
    return { projectId: envProjectId, databaseId: envDatabaseId };
  }

  for (const c of candidates) {
    if (c && PROJECT_ID_RE.test(c.projectId) && DATABASE_ID_RE.test(c.databaseId)) {
      return { projectId: c.projectId, databaseId: c.databaseId };
    }
  }

  const sa = parseServiceAccount();
  if (sa?.project_id && PROJECT_ID_RE.test(sa.project_id)) {
    return { projectId: sa.project_id, databaseId: envDatabaseId };
  }

  return null;
}

async function getAccessToken(): Promise<string> {
  const creds = parseServiceAccount();
  if (!creds) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT is not configured on the server.');
  }
  if (
    cachedToken &&
    cachedToken.clientEmail === creds.client_email &&
    Date.now() < cachedToken.expiresAtMs - 60_000
  ) {
    return cachedToken.accessToken;
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(
    JSON.stringify({
      iss: creds.client_email,
      scope: 'https://www.googleapis.com/auth/datastore',
      aud: 'https://oauth2.googleapis.com/token',
      iat: nowSec,
      exp: nowSec + 3600,
    })
  ).toString('base64url');
  const unsigned = `${header}.${payload}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(unsigned);
  signer.end();
  const signature = signer.sign(creds.private_key).toString('base64url');
  const assertion = `${unsigned}.${signature}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const resp = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      redirect: 'error',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion,
      }).toString(),
    });
    if (!resp.ok) {
      const errText = await resp.text().catch(() => '');
      throw new Error(`OAuth token exchange failed (HTTP ${resp.status}): ${errText.slice(0, 200)}`);
    }
    const json = (await resp.json()) as { access_token?: string; expires_in?: number };
    if (!json.access_token) {
      throw new Error('OAuth token response missing access_token.');
    }
    cachedToken = {
      accessToken: json.access_token,
      expiresAtMs: Date.now() + (Number(json.expires_in) || 3600) * 1000,
      clientEmail: creds.client_email,
    };
    return cachedToken.accessToken;
  } finally {
    clearTimeout(timer);
  }
}

function assertValidTarget(target: FirestoreTarget): void {
  if (!PROJECT_ID_RE.test(target.projectId)) {
    throw new Error('Invalid Firestore project ID.');
  }
  if (!DATABASE_ID_RE.test(target.databaseId)) {
    throw new Error('Invalid Firestore database ID.');
  }
}

function assertValidCollection(collection: string): void {
  if (!COLLECTION_ALLOWLIST.has(collection)) {
    throw new Error(`Disallowed Firestore collection: ${collection}`);
  }
}

function assertValidDocId(docId: string): void {
  if (!DOC_ID_RE.test(docId)) {
    throw new Error('Invalid Firestore document ID.');
  }
}

function baseDocumentsUrl(target: FirestoreTarget): string {
  assertValidTarget(target);
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    target.projectId
  )}/databases/${encodeURIComponent(target.databaseId)}/documents`;
}

type FirestoreValue =
  | { nullValue: null }
  | { booleanValue: boolean }
  | { integerValue: string }
  | { doubleValue: number }
  | { timestampValue: string }
  | { stringValue: string }
  | { arrayValue: { values?: FirestoreValue[] } }
  | { mapValue: { fields?: Record<string, FirestoreValue> } };

function encodeValue(val: unknown, key?: string): FirestoreValue {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    if (Number.isInteger(val)) return { integerValue: String(val) };
    return { doubleValue: val };
  }
  if (typeof val === 'string') {
    if (key && TIMESTAMP_FIELDS.has(key) && !Number.isNaN(Date.parse(val))) {
      return { timestampValue: new Date(val).toISOString() };
    }
    return { stringValue: val };
  }
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map((item) => encodeValue(item)) } };
  }
  if (typeof val === 'object') {
    const fields: Record<string, FirestoreValue> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) {
        fields[k] = encodeValue(v, k);
      }
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function decodeValue(val: FirestoreValue | undefined): unknown {
  if (!val) return undefined;
  if ('nullValue' in val) return null;
  if ('booleanValue' in val) return val.booleanValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return val.doubleValue;
  if ('timestampValue' in val) return val.timestampValue;
  if ('stringValue' in val) return val.stringValue;
  if ('arrayValue' in val) {
    return (val.arrayValue.values || []).map((item) => decodeValue(item));
  }
  if ('mapValue' in val) {
    const obj: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val.mapValue.fields || {})) {
      obj[k] = decodeValue(v);
    }
    return obj;
  }
  return undefined;
}

function encodeFields(data: Record<string, unknown>): Record<string, FirestoreValue> {
  const fields: Record<string, FirestoreValue> = {};
  for (const [k, v] of Object.entries(data)) {
    if (v !== undefined) {
      fields[k] = encodeValue(v, k);
    }
  }
  return fields;
}

function decodeDocument<T>(doc: { name?: string; fields?: Record<string, FirestoreValue> }): T {
  const obj: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(doc.fields || {})) {
    obj[k] = decodeValue(v);
  }
  if (doc.name && !obj.id) {
    const parts = doc.name.split('/');
    obj.id = parts[parts.length - 1];
  }
  return obj as T;
}

async function firestoreRequest(url: string, init: RequestInit): Promise<Response> {
  const token = await getAccessToken();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    return await fetch(url, {
      ...init,
      redirect: 'error',
      signal: controller.signal,
      headers: {
        ...(init.headers || {}),
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

export async function fsListCollection<T>(
  target: FirestoreTarget,
  collection: string
): Promise<T[]> {
  assertValidCollection(collection);
  const base = `${baseDocumentsUrl(target)}/${encodeURIComponent(collection)}`;
  const items: T[] = [];
  let pageToken = '';

  for (let page = 0; page < 20; page += 1) {
    const url = pageToken
      ? `${base}?pageSize=300&pageToken=${encodeURIComponent(pageToken)}`
      : `${base}?pageSize=300`;
    const resp = await firestoreRequest(url, { method: 'GET' });
    if (resp.status === 404) return [];
    if (!resp.ok) {
      const txt = await resp.text().catch(() => '');
      throw new Error(`Firestore list ${collection} failed (HTTP ${resp.status}): ${txt.slice(0, 200)}`);
    }
    const json = (await resp.json()) as {
      documents?: Array<{ name?: string; fields?: Record<string, FirestoreValue> }>;
      nextPageToken?: string;
    };
    for (const doc of json.documents || []) {
      items.push(decodeDocument<T>(doc));
    }
    if (!json.nextPageToken) break;
    pageToken = json.nextPageToken;
  }

  return items;
}

export async function fsQueryPublishedArticles<T>(target: FirestoreTarget): Promise<T[]> {
  const url = `${baseDocumentsUrl(target)}:runQuery`;
  const resp = await firestoreRequest(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: 'articles' }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'status' },
            op: 'EQUAL',
            value: { stringValue: 'published' },
          },
        },
      },
    }),
  });
  if (!resp.ok) {
    const txt = await resp.text().catch(() => '');
    throw new Error(`Firestore query articles failed (HTTP ${resp.status}): ${txt.slice(0, 200)}`);
  }
  const rows = (await resp.json()) as Array<{
    document?: { name?: string; fields?: Record<string, FirestoreValue> };
  }>;
  const out: T[] = [];
  for (const row of rows) {
    if (row.document) out.push(decodeDocument<T>(row.document));
  }
  return out;
}

export async function fsGetDocument<T>(
  target: FirestoreTarget,
  collection: string,
  docId: string
): Promise<T | null> {
  assertValidCollection(collection);
  assertValidDocId(docId);
  const url = `${baseDocumentsUrl(target)}/${encodeURIComponent(collection)}/${encodeURIComponent(docId)}`;
  const resp = await firestoreRequest(url, { method: 'GET' });
  if (resp.status === 404) return null;
  if (!resp.ok) {
    const txt = await resp.text().catch(() => '');
    throw new Error(`Firestore get ${collection}/${docId} failed (HTTP ${resp.status}): ${txt.slice(0, 200)}`);
  }
  const doc = (await resp.json()) as { name?: string; fields?: Record<string, FirestoreValue> };
  return decodeDocument<T>(doc);
}

export async function fsSetDocument(
  target: FirestoreTarget,
  collection: string,
  docId: string,
  data: Record<string, unknown>
): Promise<void> {
  assertValidCollection(collection);
  assertValidDocId(docId);
  const url = `${baseDocumentsUrl(target)}/${encodeURIComponent(collection)}/${encodeURIComponent(docId)}`;
  const resp = await firestoreRequest(url, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: encodeFields(data) }),
  });
  if (!resp.ok) {
    const txt = await resp.text().catch(() => '');
    throw new Error(`Firestore write ${collection}/${docId} failed (HTTP ${resp.status}): ${txt.slice(0, 200)}`);
  }
}

export async function fsDeleteDocument(
  target: FirestoreTarget,
  collection: string,
  docId: string
): Promise<void> {
  assertValidCollection(collection);
  assertValidDocId(docId);
  const url = `${baseDocumentsUrl(target)}/${encodeURIComponent(collection)}/${encodeURIComponent(docId)}`;
  const resp = await firestoreRequest(url, { method: 'DELETE' });
  if (resp.status === 404) return;
  if (!resp.ok) {
    const txt = await resp.text().catch(() => '');
    throw new Error(`Firestore delete ${collection}/${docId} failed (HTTP ${resp.status}): ${txt.slice(0, 200)}`);
  }
}
