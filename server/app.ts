import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  type FirestoreTarget,
  fsDeleteDocument,
  fsGetDocument,
  fsListCollection,
  fsQueryPublishedArticles,
  fsSetDocument,
  hasServiceAccountCredentials,
  resolveCloudTarget,
} from './firestoreClient.ts';

const IS_VERCEL = Boolean(process.env.VERCEL);
const DATA_DIR = IS_VERCEL
  ? path.join('/tmp', 'pixelo-data')
  : path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'pixelo-db.json');
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX_ATTEMPTS = 12;

type ArticleStatus = 'draft' | 'published';

interface StoredArticle {
  id: string;
  title: string;
  slug: string;
  brandName: string;
  category: string;
  authorName: string;
  authorRole: string;
  excerpt: string;
  content: string;
  featuredImage: string;
  imageAlt: string;
  imageCaption?: string;
  status: ArticleStatus;
  featured: boolean;
  trendingRank?: number;
  readTimeMinutes: number;
  tags: string[];
  publishedAt: string;
  updatedAt: string;
  createdAt: string;
  ownerUid: string;
  seoTitle: string;
  metaDescription: string;
  seoKeywords: string;
  canonicalUrl: string;
  ogTitle: string;
  ogDescription: string;
  ogImage: string;
  noIndex: boolean;
}

interface StoredCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  order: number;
  createdAt: string;
  updatedAt: string;
}

interface StoredBrand {
  id: string;
  sector: string;
  name: string;
  description: string;
  image?: string;
  imageAlt?: string;
  category: string;
  searchQuery: string;
  storyCount?: number;
  order: number;
  createdAt: string;
  updatedAt: string;
}

interface StoredRedirect {
  id: string;
  fromCategory: string;
  fromSlug: string;
  toCategory: string;
  toSlug: string;
  articleId: string;
  createdAt: string;
}

interface StoredMedia {
  id: string;
  name: string;
  url: string;
  alt: string;
  sizeBytes: number;
  mimeType: string;
  uploadedAt: string;
}

interface StoredContact {
  id: string;
  senderName: string;
  brandName: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  submittedAt: string;
  read: boolean;
  status: 'pending' | 'resolved';
}

interface StoredSubscriber {
  id: string;
  email: string;
  subscribedAt: string;
}

interface StoredSettings {
  siteName: string;
  brandMark: string;
  brandPrimaryPart: string;
  brandAccentPart: string;
  tagline: string;
  siteUrl: string;
  editorialEmail: string;
  cities: string;
  defaultSeoTitle: string;
  defaultMetaDescription: string;
  allowIndexing: boolean;
  newsletterKicker: string;
  newsletterHeading: string;
  newsletterDescription: string;
  newsletterCtaLabel: string;
  aboutTitle: string;
  aboutBody: string;
  privacyTitle: string;
  privacyBody: string;
  termsTitle: string;
  termsBody: string;
  footerCopyright: string;
  updatedAt: string;
}

interface AdminAuthHash {
  salt: string;
  hash: string;
  updatedAt: string;
}

interface FirestoreConnectionState {
  projectId: string;
  databaseId: string;
  consoleUrl: string;
  lastStatus: 'untested' | 'connected' | 'protected' | 'not_found' | 'error';
  lastMessage: string;
  lastCheckedAt?: string;
}

interface DatabaseSchema {
  adminAuthHash: AdminAuthHash | null;
  firestoreConnection: FirestoreConnectionState | null;
  articles: StoredArticle[];
  categories: StoredCategory[];
  brands: StoredBrand[];
  redirects: StoredRedirect[];
  media: StoredMedia[];
  contacts: StoredContact[];
  subscribers: StoredSubscriber[];
  settings: StoredSettings;
}

const DEFAULT_SETTINGS: StoredSettings = {
  siteName: 'Pixelo India',
  brandMark: 'P',
  brandPrimaryPart: 'PIXELO',
  brandAccentPart: 'INDIA',
  tagline: 'Independent digital publication.',
  siteUrl:
    process.env.APP_URL ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3000'),
  editorialEmail: '',
  cities: '',
  defaultSeoTitle: 'Pixelo India',
  defaultMetaDescription: 'Digital editorial publication managed in Admin Studio.',
  allowIndexing: true,
  newsletterKicker: 'Newsletter',
  newsletterHeading: 'Subscribe to our newsletter',
  newsletterDescription: 'Receive newly published stories directly in your inbox.',
  newsletterCtaLabel: 'Subscribe',
  aboutTitle: 'About',
  aboutBody: '',
  privacyTitle: 'Privacy Policy',
  privacyBody: '',
  termsTitle: 'Terms of Service',
  termsBody: '',
  footerCopyright: '© 2026 Pixelo India.',
  updatedAt: new Date().toISOString(),
};

function createEmptyDb(): DatabaseSchema {
  return {
    adminAuthHash: null,
    firestoreConnection: null,
    articles: [],
    categories: [],
    brands: [],
    redirects: [],
    media: [],
    contacts: [],
    subscribers: [],
    settings: { ...DEFAULT_SETTINGS, updatedAt: new Date().toISOString() },
  };
}

function safeSaveDb(nextDb: DatabaseSchema): boolean {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpFile = `${DB_FILE}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(nextDb, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpFile, DB_FILE);
    return true;
  } catch (err) {
    console.error('Database write failed:', err instanceof Error ? err.message : String(err));
    return false;
  }
}

function loadDb(): DatabaseSchema {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(DB_FILE)) {
      const empty = createEmptyDb();
      safeSaveDb(empty);
      return empty;
    }
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    return {
      adminAuthHash: parsed.adminAuthHash ?? null,
      firestoreConnection: parsed.firestoreConnection ?? null,
      articles: Array.isArray(parsed.articles) ? parsed.articles : [],
      categories: Array.isArray(parsed.categories) ? parsed.categories : [],
      brands: Array.isArray(parsed.brands) ? parsed.brands : [],
      redirects: Array.isArray(parsed.redirects) ? parsed.redirects : [],
      media: Array.isArray(parsed.media) ? parsed.media : [],
      contacts: Array.isArray(parsed.contacts) ? parsed.contacts : [],
      subscribers: Array.isArray(parsed.subscribers) ? parsed.subscribers : [],
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
    };
  } catch {
    return createEmptyDb();
  }
}

let db: DatabaseSchema = loadDb();

function persistDbOrRespond(res: Response): boolean {
  if (safeSaveDb(db)) return true;
  res.status(503).json({
    error: IS_VERCEL
      ? 'Unable to save to Vercel temporary storage. Connect a persistent database (e.g., Postgres or Redis) for permanent writes.'
      : 'Unable to save data to disk.',
  });
  return false;
}

// Ephemeral fallback signing secret used only when neither SESSION_SECRET nor ADMIN_ACCESS_CODE is set
const EPHEMERAL_SIGNING_SECRET = crypto.randomBytes(32);

function getSigningKey(): Buffer {
  const sessionSecret = (process.env.SESSION_SECRET || '').trim();
  if (sessionSecret.length > 0) {
    return crypto.createHash('sha256').update(sessionSecret).digest();
  }
  const envCode = (process.env.ADMIN_ACCESS_CODE || '').trim();
  if (envCode.length > 0) {
    // Deterministic across serverless instances sharing the same ADMIN_ACCESS_CODE
    return crypto.createHmac('sha256', envCode).update('pixelo-session-key-v1').digest();
  }
  if (db.adminAuthHash?.hash) {
    return crypto
      .createHmac('sha256', db.adminAuthHash.hash)
      .update('pixelo-claimed-session-key-v1')
      .digest();
  }
  return EPHEMERAL_SIGNING_SECRET;
}

function getAuthVersionTag(): string {
  const source = getAuthSource();
  if (source === 'env') {
    const envCode = (process.env.ADMIN_ACCESS_CODE || '').trim();
    return crypto.createHash('sha256').update(`env:${envCode}`).digest('hex').slice(0, 16);
  }
  if (source === 'claimed' && db.adminAuthHash) {
    return crypto
      .createHash('sha256')
      .update(`claimed:${db.adminAuthHash.salt}:${db.adminAuthHash.hash}`)
      .digest('hex')
      .slice(0, 16);
  }
  return 'unset';
}

// Optional immediate logout revocation set (best-effort within the active instance)
const revokedJtis = new Set<string>();

// Simple per-IP login attempt limiter
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || now > entry.resetAt) return false;
  return entry.count >= RATE_LIMIT_MAX_ATTEMPTS;
}

function recordFailedAttempt(ip: string): void {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

function clearAttempts(ip: string): void {
  loginAttempts.delete(ip);
}

function hashPasscode(code: string, salt?: string): { salt: string; hash: string } {
  const effectiveSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(code, effectiveSalt, 64).toString('hex');
  return { salt: effectiveSalt, hash: derived };
}

function timingSafeMatchString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

function getAuthSource(): 'env' | 'claimed' | 'unset' {
  const envCode = (process.env.ADMIN_ACCESS_CODE || '').trim();
  if (envCode.length > 0) return 'env';
  if (db.adminAuthHash && db.adminAuthHash.salt && db.adminAuthHash.hash) return 'claimed';
  return 'unset';
}

function verifyPasscode(submitted: string): boolean {
  const source = getAuthSource();
  if (source === 'env') {
    const envCode = (process.env.ADMIN_ACCESS_CODE || '').trim();
    const a = crypto.scryptSync(submitted, 'pixelo-env-check-v1', 64).toString('hex');
    const b = crypto.scryptSync(envCode, 'pixelo-env-check-v1', 64).toString('hex');
    return timingSafeMatchString(a, b);
  }
  if (source === 'claimed' && db.adminAuthHash) {
    const candidate = hashPasscode(submitted, db.adminAuthHash.salt).hash;
    return timingSafeMatchString(candidate, db.adminAuthHash.hash);
  }
  return false;
}

interface SessionPayload {
  jti: string;
  iat: number;
  exp: number;
  ver: string;
}

function issueSession(): string {
  const now = Date.now();
  const payload: SessionPayload = {
    jti: crypto.randomBytes(16).toString('hex'),
    iat: now,
    exp: now + SESSION_TTL_MS,
    ver: getAuthVersionTag(),
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSigningKey()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function parseAndVerifyToken(token: string | null): SessionPayload | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSigningKey())
    .update(encoded)
    .digest('base64url');
  if (!timingSafeMatchString(sig, expectedSig)) return null;

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!payload || typeof payload.exp !== 'number' || typeof payload.jti !== 'string') {
      return null;
    }
    if (Date.now() > payload.exp) return null;
    if (revokedJtis.has(payload.jti)) return null;
    if (payload.ver !== getAuthVersionTag()) return null;
    return payload;
  } catch {
    return null;
  }
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length > 0 ? token : null;
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!parseAndVerifyToken(token)) {
    res.status(401).json({ error: 'Admin sign-in required.' });
    return;
  }
  next();
}

function makeDocId(prefix: string): string {
  return `${prefix}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
}

function slugify(value: string): string {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function isSafeUrl(url: string): boolean {
  const trimmed = String(url || '').trim();
  if (!trimmed) return true;
  if (trimmed.length > 1200) return false;
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    (trimmed.startsWith('/') && !trimmed.startsWith('//'))
  );
}

function str(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function estimateReadTime(content: string): number {
  const words = String(content || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.min(120, Math.max(1, Math.ceil(words / 220)));
}

function isValidEmail(email: string): boolean {
  return email.length >= 3 && email.length <= 200 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email);
}

function sortByOrder<T extends { order?: number }>(items: T[]): T[] {
  return [...items].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

export function createApiApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '512kb' }));

  const PROJECT_ID_RE_TOP = /^[a-z][a-z0-9-]{4,29}$/;
  const DATABASE_ID_RE_TOP = /^(\(default\)|[a-z][a-z0-9-]{2,62})$/;

  function readProvisionedTargetTop(): FirestoreTarget | null {
    try {
      const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
      if (!fs.existsSync(cfgPath)) return null;
      const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as {
        projectId?: string;
        firestoreDatabaseId?: string;
      };
      const projectId = str(cfg.projectId, 60);
      const databaseId = str(cfg.firestoreDatabaseId, 80) || '(default)';
      if (!PROJECT_ID_RE_TOP.test(projectId) || !DATABASE_ID_RE_TOP.test(databaseId)) return null;
      return { projectId, databaseId };
    } catch {
      return null;
    }
  }

  function getActiveFirestoreTarget(): FirestoreTarget | null {
    if (!hasServiceAccountCredentials()) return null;
    return resolveCloudTarget([
      db.firestoreConnection
        ? {
            projectId: db.firestoreConnection.projectId,
            databaseId: db.firestoreConnection.databaseId,
          }
        : null,
      readProvisionedTargetTop(),
    ]);
  }

  function getStorageMode(): 'firestore' | 'ephemeral' | 'persistent' {
    if (getActiveFirestoreTarget()) return 'firestore';
    return IS_VERCEL ? 'ephemeral' : 'persistent';
  }

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    next();
  });

  // ---- Auth Endpoints ----
  app.get('/api/auth/status', (req, res) => {
    const source = getAuthSource();
    const authenticated = Boolean(parseAndVerifyToken(extractBearerToken(req)));
    res.json({
      configured: source !== 'unset',
      source,
      authenticated,
      isVercel: IS_VERCEL,
      storageMode: getStorageMode(),
    });
  });

  app.post('/api/auth/setup', (req, res) => {
    if (getAuthSource() !== 'unset') {
      res.status(409).json({ error: 'Admin access code is already configured.' });
      return;
    }
    if (IS_VERCEL) {
      res.status(503).json({
        error:
          'On Vercel, first-run code setup cannot be saved to disk. Add ADMIN_ACCESS_CODE in Vercel Project Settings → Environment Variables and redeploy.',
      });
      return;
    }
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    if (code.length < 4 || code.length > 128) {
      res.status(400).json({ error: 'Access code must be between 4 and 128 characters.' });
      return;
    }
    const { salt, hash } = hashPasscode(code);
    db.adminAuthHash = { salt, hash, updatedAt: new Date().toISOString() };
    if (!persistDbOrRespond(res)) return;
    const token = issueSession();
    res.json({ ok: true, token, source: 'claimed' });
  });

  app.post('/api/auth/login', (req, res) => {
    const ip = getClientIp(req);
    if (isRateLimited(ip)) {
      res
        .status(429)
        .json({ error: 'Too many failed attempts. Please wait 15 minutes and try again.' });
      return;
    }
    const source = getAuthSource();
    if (source === 'unset') {
      res.status(409).json({
        error: IS_VERCEL
          ? 'ADMIN_ACCESS_CODE is not set. Add it in Vercel Project Settings → Environment Variables and redeploy.'
          : 'No admin access code is set yet. Complete initial setup first.',
      });
      return;
    }
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    if (!code || !verifyPasscode(code)) {
      recordFailedAttempt(ip);
      res.status(401).json({ error: 'Invalid access code.' });
      return;
    }
    clearAttempts(ip);
    const token = issueSession();
    res.json({ ok: true, token, source });
  });

  app.post('/api/auth/logout', (req, res) => {
    const payload = parseAndVerifyToken(extractBearerToken(req));
    if (payload) {
      revokedJtis.add(payload.jti);
    }
    res.json({ ok: true });
  });

  // ---- Public Data Endpoints ----
  app.get('/api/public/data', async (_req, res) => {
    const fsTarget = getActiveFirestoreTarget();
    if (fsTarget) {
      try {
        const [publishedRaw, categoriesRaw, brandsRaw, redirectsRaw, mediaRaw, settingsDoc] =
          await Promise.all([
            fsQueryPublishedArticles<StoredArticle>(fsTarget),
            fsListCollection<StoredCategory>(fsTarget, 'categories'),
            fsListCollection<StoredBrand>(fsTarget, 'brands'),
            fsListCollection<StoredRedirect>(fsTarget, 'redirects'),
            fsListCollection<StoredMedia>(fsTarget, 'media'),
            fsGetDocument<StoredSettings>(fsTarget, 'settings', 'public'),
          ]);
        const published = publishedRaw.sort(
          (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
        );
        res.json({
          articles: published,
          categories: sortByOrder(categoriesRaw),
          brands: sortByOrder(brandsRaw),
          redirects: redirectsRaw.sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          ),
          media: mediaRaw.sort(
            (a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime()
          ),
          settings: { ...DEFAULT_SETTINGS, ...(settingsDoc || {}) },
          storageMode: 'firestore',
        });
        return;
      } catch (err) {
        console.error('Firestore public read failed:', err instanceof Error ? err.message : String(err));
        res.status(502).json({
          error: 'Could not read published content from connected Firestore database.',
        });
        return;
      }
    }

    const published = db.articles
      .filter((a) => a.status === 'published')
      .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());

    res.json({
      articles: published,
      categories: sortByOrder(db.categories),
      brands: sortByOrder(db.brands),
      redirects: [...db.redirects].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      ),
      media: [...db.media].sort(
        (a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime()
      ),
      settings: db.settings,
      storageMode: getStorageMode(),
    });
  });

  app.post('/api/public/contacts', async (req, res) => {
    const senderName = str(req.body?.senderName, 120);
    const brandName = str(req.body?.brandName, 120);
    const email = str(req.body?.email, 200).toLowerCase();
    const phone = str(req.body?.phone, 40);
    const subject = str(req.body?.subject, 200) || 'Editorial Inquiry';
    const message = str(req.body?.message, 5000);

    if (!senderName || !isValidEmail(email) || !message) {
      res.status(400).json({ error: 'Please complete name, valid email, and message.' });
      return;
    }

    const record: StoredContact = {
      id: makeDocId('cnt'),
      senderName,
      brandName,
      email,
      phone,
      subject,
      message,
      read: false,
      status: 'pending',
      submittedAt: new Date().toISOString(),
    };
    const fsTarget = getActiveFirestoreTarget();
    if (fsTarget) {
      try {
        await fsSetDocument(fsTarget, 'contacts', record.id, record as unknown as Record<string, unknown>);
        res.status(201).json({ ok: true, id: record.id });
        return;
      } catch (err) {
        console.error('Firestore contact write failed:', err instanceof Error ? err.message : String(err));
        res.status(502).json({ error: 'Could not save inquiry to Firestore.' });
        return;
      }
    }
    db.contacts.unshift(record);
    if (!persistDbOrRespond(res)) return;
    res.status(201).json({ ok: true, id: record.id });
  });

  app.post('/api/public/subscribers', async (req, res) => {
    const email = str(req.body?.email, 200).toLowerCase();
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    const fsTarget = getActiveFirestoreTarget();
    if (fsTarget) {
      try {
        const subId = `sub-${crypto.createHash('sha256').update(email).digest('hex').slice(0, 20)}`;
        const existing = await fsGetDocument<StoredSubscriber>(fsTarget, 'subscribers', subId);
        if (!existing) {
          const rec: StoredSubscriber = {
            id: subId,
            email,
            subscribedAt: new Date().toISOString(),
          };
          await fsSetDocument(fsTarget, 'subscribers', subId, rec as unknown as Record<string, unknown>);
        }
        res.status(201).json({ ok: true });
        return;
      } catch (err) {
        console.error('Firestore subscriber write failed:', err instanceof Error ? err.message : String(err));
        res.status(502).json({ error: 'Could not save subscription to Firestore.' });
        return;
      }
    }
    const existing = db.subscribers.find((s) => s.email === email);
    if (!existing) {
      db.subscribers.unshift({
        id: makeDocId('sub'),
        email,
        subscribedAt: new Date().toISOString(),
      });
      if (!persistDbOrRespond(res)) return;
    }
    res.status(201).json({ ok: true });
  });

  // ---- Protected Admin Endpoints ----
  app.get('/api/admin/data', requireAdmin, async (_req, res) => {
    const fsTarget = getActiveFirestoreTarget();
    if (fsTarget) {
      try {
        const [articlesRaw, contactsRaw, subscribersRaw] = await Promise.all([
          fsListCollection<StoredArticle>(fsTarget, 'articles'),
          fsListCollection<StoredContact>(fsTarget, 'contacts'),
          fsListCollection<StoredSubscriber>(fsTarget, 'subscribers'),
        ]);
        res.json({
          articles: articlesRaw.sort(
            (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
          ),
          contacts: contactsRaw.sort(
            (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
          ),
          subscribers: subscribersRaw.sort(
            (a, b) => new Date(b.subscribedAt).getTime() - new Date(a.subscribedAt).getTime()
          ),
          authSource: getAuthSource(),
          isVercel: IS_VERCEL,
          storageMode: 'firestore',
        });
        return;
      } catch (err) {
        console.error('Firestore admin read failed:', err instanceof Error ? err.message : String(err));
        res.status(502).json({ error: 'Could not load admin data from Firestore.' });
        return;
      }
    }

    res.json({
      articles: [...db.articles].sort(
        (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      ),
      contacts: [...db.contacts].sort(
        (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
      ),
      subscribers: [...db.subscribers].sort(
        (a, b) => new Date(b.subscribedAt).getTime() - new Date(a.subscribedAt).getTime()
      ),
      authSource: getAuthSource(),
      isVercel: IS_VERCEL,
      storageMode: getStorageMode(),
    });
  });

  app.post('/api/admin/change-code', requireAdmin, (req, res) => {
    if (getAuthSource() === 'env') {
      res.status(409).json({
        error: 'Access code is controlled by ADMIN_ACCESS_CODE in Settings → Secrets / Environment Variables.',
      });
      return;
    }
    const currentCode =
      typeof req.body?.currentCode === 'string' ? req.body.currentCode.trim() : '';
    const newCode = typeof req.body?.newCode === 'string' ? req.body.newCode.trim() : '';
    if (!currentCode || !verifyPasscode(currentCode)) {
      res.status(401).json({ error: 'Current access code is incorrect.' });
      return;
    }
    if (newCode.length < 4 || newCode.length > 128) {
      res.status(400).json({ error: 'New access code must be between 4 and 128 characters.' });
      return;
    }
    const { salt, hash } = hashPasscode(newCode);
    db.adminAuthHash = { salt, hash, updatedAt: new Date().toISOString() };
    if (!persistDbOrRespond(res)) return;
    // New hash updates authVersionTag automatically, invalidating all prior tokens
    const token = issueSession();
    res.json({ ok: true, token });
  });

  app.post('/api/admin/articles', requireAdmin, async (req, res) => {
    const body = req.body || {};
    const title = str(body.title, 220);
    if (!title) {
      res.status(400).json({ error: 'Article title is required.' });
      return;
    }

    const fsTarget = getActiveFirestoreTarget();
    let currentArticles: StoredArticle[] = db.articles;
    let currentSettings: StoredSettings = db.settings;
    if (fsTarget) {
      try {
        const [fsArticles, fsSettings] = await Promise.all([
          fsListCollection<StoredArticle>(fsTarget, 'articles'),
          fsGetDocument<StoredSettings>(fsTarget, 'settings', 'public'),
        ]);
        currentArticles = fsArticles;
        currentSettings = { ...DEFAULT_SETTINGS, ...(fsSettings || {}) };
      } catch (err) {
        console.error('Firestore article pre-read failed:', err instanceof Error ? err.message : String(err));
        res.status(502).json({ error: 'Could not reach Firestore to verify slug uniqueness.' });
        return;
      }
    }

    const inputId = str(body.id, 128);
    const existing = inputId ? currentArticles.find((a) => a.id === inputId) : undefined;
    const rawSlug = str(body.slug, 180) || slugify(title);
    const slug = slugify(rawSlug).slice(0, 180) || `story-${Date.now()}`;

    const duplicate = currentArticles.find(
      (a) => a.slug.toLowerCase() === slug.toLowerCase() && a.id !== existing?.id
    );
    if (duplicate) {
      res.status(409).json({
        error: `The slug "${slug}" is already used by "${duplicate.title}". Choose a unique URL slug.`,
      });
      return;
    }

    const featuredImage = str(body.featuredImage, 1200);
    const ogImage = str(body.ogImage, 1200) || featuredImage;
    if (!isSafeUrl(featuredImage) || !isSafeUrl(ogImage)) {
      res.status(400).json({ error: 'Image URLs must start with https://, http://, or /' });
      return;
    }

    const category = slugify(str(body.category, 80) || 'general') || 'general';
    const baseUrl = (currentSettings.siteUrl || '').replace(/\/$/, '');
    const canonicalUrl = str(body.canonicalUrl, 500) || `${baseUrl}/${category}/${slug}`;
    if (!isSafeUrl(canonicalUrl)) {
      res.status(400).json({ error: 'Canonical URL must start with https://, http://, or /' });
      return;
    }

    const tags = Array.isArray(body.tags)
      ? body.tags
          .filter((t: unknown): t is string => typeof t === 'string')
          .map((t: string) => t.trim().slice(0, 60))
          .filter(Boolean)
          .slice(0, 10)
      : [];

    const nowIso = new Date().toISOString();
    const id = existing?.id || makeDocId('art');
    const content = typeof body.content === 'string' ? body.content.slice(0, 120000) : '';
    const status: ArticleStatus = body.status === 'published' ? 'published' : 'draft';
    const featured = Boolean(body.featured);

    const record: StoredArticle = {
      id,
      title,
      slug,
      brandName: str(body.brandName, 120),
      category,
      authorName: str(body.authorName, 120) || 'Editorial Desk',
      authorRole: str(body.authorRole, 120) || 'Editor',
      excerpt: str(body.excerpt, 600),
      content,
      featuredImage,
      imageAlt: str(body.imageAlt, 300) || title,
      imageCaption: str(body.imageCaption, 400),
      status,
      featured,
      readTimeMinutes: estimateReadTime(content || title),
      tags,
      publishedAt: str(body.publishedAt, 40) || nowIso.split('T')[0],
      seoTitle: str(body.seoTitle, 180) || `${title} | ${currentSettings.siteName}`,
      metaDescription: str(body.metaDescription, 400) || str(body.excerpt, 400),
      seoKeywords: str(body.seoKeywords, 400),
      canonicalUrl,
      ogTitle: str(body.ogTitle, 180) || title,
      ogDescription: str(body.ogDescription, 400) || str(body.excerpt, 400),
      ogImage,
      noIndex: Boolean(body.noIndex),
      ownerUid: existing?.ownerUid || 'admin',
      createdAt: existing?.createdAt || nowIso,
      updatedAt: nowIso,
    };

    if (
      typeof body.trendingRank === 'number' &&
      Number.isInteger(body.trendingRank) &&
      body.trendingRank >= 1 &&
      body.trendingRank <= 99
    ) {
      record.trendingRank = body.trendingRank;
    }

    let redirectCreated: StoredRedirect | undefined;
    if (
      existing &&
      existing.status === 'published' &&
      (existing.slug !== slug || existing.category !== category)
    ) {
      redirectCreated = {
        id: makeDocId('redir'),
        fromCategory: existing.category,
        fromSlug: existing.slug,
        toCategory: category,
        toSlug: slug,
        articleId: id,
        createdAt: nowIso,
      };
    }

    if (fsTarget) {
      try {
        const ops: Array<Promise<void>> = [
          fsSetDocument(fsTarget, 'articles', id, record as unknown as Record<string, unknown>),
        ];
        if (featured) {
          for (const a of currentArticles) {
            if (a.id !== id && a.featured) {
              ops.push(
                fsSetDocument(fsTarget, 'articles', a.id, {
                  ...a,
                  featured: false,
                  updatedAt: nowIso,
                } as unknown as Record<string, unknown>)
              );
            }
          }
        }
        if (redirectCreated) {
          ops.push(
            fsSetDocument(
              fsTarget,
              'redirects',
              redirectCreated.id,
              redirectCreated as unknown as Record<string, unknown>
            )
          );
        }
        await Promise.all(ops);
        res.json({ article: record, redirectCreated });
        return;
      } catch (err) {
        console.error('Firestore article write failed:', err instanceof Error ? err.message : String(err));
        res.status(502).json({ error: 'Could not save article to Firestore.' });
        return;
      }
    }

    if (featured) {
      db.articles = db.articles.map((a) =>
        a.id !== id && a.featured ? { ...a, featured: false, updatedAt: nowIso } : a
      );
    }
    if (redirectCreated) {
      db.redirects.unshift(redirectCreated);
    }
    if (existing) {
      db.articles = db.articles.map((a) => (a.id === id ? record : a));
    } else {
      db.articles.unshift(record);
    }

    if (!persistDbOrRespond(res)) return;
    res.json({ article: record, redirectCreated });
  });

  app.post('/api/admin/articles/:id/unpublish', requireAdmin, async (req, res) => {
    const id = str(req.params.id, 128);
    const fsTarget = getActiveFirestoreTarget();
    if (fsTarget) {
      try {
        const existing = await fsGetDocument<StoredArticle>(fsTarget, 'articles', id);
        if (!existing) {
          res.status(404).json({ error: 'Article not found.' });
          return;
        }
        await fsSetDocument(fsTarget, 'articles', id, {
          ...existing,
          status: 'draft',
          updatedAt: new Date().toISOString(),
        } as unknown as Record<string, unknown>);
        res.json({ ok: true });
        return;
      } catch (err) {
        console.error('Firestore unpublish failed:', err instanceof Error ? err.message : String(err));
        res.status(502).json({ error: 'Could not update article in Firestore.' });
        return;
      }
    }
    const idx = db.articles.findIndex((a) => a.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Article not found.' });
      return;
    }
    db.articles[idx] = {
      ...db.articles[idx],
      status: 'draft',
      updatedAt: new Date().toISOString(),
    };
    if (!persistDbOrRespond(res)) return;
    res.json({ ok: true });
  });

  app.delete('/api/admin/articles/:id', requireAdmin, async (req, res) => {
    const id = str(req.params.id, 128);
    const fsTarget = getActiveFirestoreTarget();
    if (fsTarget) {
      try {
        await fsDeleteDocument(fsTarget, 'articles', id);
        res.json({ ok: true });
        return;
      } catch (err) {
        console.error('Firestore delete article failed:', err instanceof Error ? err.message : String(err));
        res.status(502).json({ error: 'Could not delete article from Firestore.' });
        return;
      }
    }
    db.articles = db.articles.filter((a) => a.id !== id);
    if (!persistDbOrRespond(res)) return;
    res.json({ ok: true });
  });

  app.post('/api/admin/categories', requireAdmin, async (req, res) => {
    const inputId = str(req.body?.id, 128);
    const name = str(req.body?.name, 60);
    if (!name) {
      res.status(400).json({ error: 'Category name is required.' });
      return;
    }
    const slug = slugify(name).slice(0, 80);
    if (!slug) {
      res.status(400).json({ error: 'Category name must contain letters or numbers.' });
      return;
    }
    const fsTarget = getActiveFirestoreTarget();
    let currentCats: StoredCategory[] = db.categories;
    if (fsTarget) {
      try {
        currentCats = await fsListCollection<StoredCategory>(fsTarget, 'categories');
      } catch (err) {
        console.error('Firestore categories read failed:', err instanceof Error ? err.message : String(err));
        res.status(502).json({ error: 'Could not read categories from Firestore.' });
        return;
      }
    }
    const conflict = currentCats.find((c) => c.slug === slug && c.id !== inputId);
    if (conflict) {
      res.status(409).json({ error: `Category "${slug}" already exists.` });
      return;
    }
    const nowIso = new Date().toISOString();
    const orderRaw = Number(req.body?.order);
    const order = Number.isFinite(orderRaw)
      ? Math.max(0, Math.min(999, Math.round(orderRaw)))
      : currentCats.length;

    const existing = inputId ? currentCats.find((c) => c.id === inputId) : undefined;
    if (inputId && !existing) {
      res.status(404).json({ error: 'Category not found.' });
      return;
    }
    const record: StoredCategory = {
      id: inputId || makeDocId('cat'),
      name,
      slug,
      description: str(req.body?.description, 300),
      order,
      createdAt: existing?.createdAt || nowIso,
      updatedAt: nowIso,
    };

    if (fsTarget) {
      try {
        await fsSetDocument(fsTarget, 'categories', record.id, record as unknown as Record<string, unknown>);
        res.json({ ok: true });
        return;
      } catch (err) {
        console.error('Firestore category write failed:', err instanceof Error ? err.message : String(err));
        res.status(502).json({ error: 'Could not save category to Firestore.' });
        return;
      }
    }

    if (existing) {
      db.categories = db.categories.map((c) => (c.id === record.id ? record : c));
    } else {
      db.categories.push(record);
    }
    if (!persistDbOrRespond(res)) return;
    res.json({ ok: true });
  });

  app.delete('/api/admin/categories/:id', requireAdmin, async (req, res) => {
    const id = str(req.params.id, 128);
    const fsTarget = getActiveFirestoreTarget();
    if (fsTarget) {
      try {
        await fsDeleteDocument(fsTarget, 'categories', id);
        res.json({ ok: true });
        return;
      } catch (err) {
        console.error('Firestore delete category failed:', err instanceof Error ? err.message : String(err));
        res.status(502).json({ error: 'Could not delete category from Firestore.' });
        return;
      }
    }
    db.categories = db.categories.filter((c) => c.id !== id);
    if (!persistDbOrRespond(res)) return;
    res.json({ ok: true });
  });

  app.post('/api/admin/brands', requireAdmin, async (req, res) => {
    const inputId = str(req.body?.id, 128);
    const name = str(req.body?.name, 100);
    const sector = str(req.body?.sector, 60);
    if (!name || !sector) {
      res.status(400).json({ error: 'Brand name and sector are required.' });
      return;
    }
    const image = str(req.body?.image, 1200);
    if (!isSafeUrl(image)) {
      res.status(400).json({ error: 'Brand image URL must start with https://, http://, or /' });
      return;
    }
    const fsTarget = getActiveFirestoreTarget();
    let currentBrands: StoredBrand[] = db.brands;
    if (fsTarget) {
      try {
        currentBrands = await fsListCollection<StoredBrand>(fsTarget, 'brands');
      } catch (err) {
        console.error('Firestore brands read failed:', err instanceof Error ? err.message : String(err));
        res.status(502).json({ error: 'Could not read brands from Firestore.' });
        return;
      }
    }
    const existing = inputId ? currentBrands.find((b) => b.id === inputId) : undefined;
    if (inputId && !existing) {
      res.status(404).json({ error: 'Brand not found.' });
      return;
    }
    const nowIso = new Date().toISOString();
    const orderRaw = Number(req.body?.order);
    const order = Number.isFinite(orderRaw)
      ? Math.max(0, Math.min(999, Math.round(orderRaw)))
      : currentBrands.length;
    const storyCountRaw = req.body?.storyCount;
    const storyCount =
      typeof storyCountRaw === 'number' && Number.isFinite(storyCountRaw) && storyCountRaw >= 0
        ? Math.round(storyCountRaw)
        : undefined;

    const base: StoredBrand = {
      id: inputId || makeDocId('brand'),
      sector,
      name,
      description: str(req.body?.description, 400),
      image,
      imageAlt: str(req.body?.imageAlt, 300) || name,
      category: slugify(str(req.body?.category, 80) || 'brands') || 'brands',
      searchQuery: str(req.body?.searchQuery, 100) || name,
      order,
      createdAt: existing?.createdAt || nowIso,
      updatedAt: nowIso,
    };
    if (storyCount !== undefined) {
      base.storyCount = storyCount;
    }

    if (fsTarget) {
      try {
        await fsSetDocument(fsTarget, 'brands', base.id, base as unknown as Record<string, unknown>);
        res.json({ ok: true });
        return;
      } catch (err) {
        console.error('Firestore brand write failed:', err instanceof Error ? err.message : String(err));
        res.status(502).json({ error: 'Could not save brand to Firestore.' });
        return;
      }
    }

    if (existing) {
      db.brands = db.brands.map((b) => (b.id === base.id ? base : b));
    } else {
      db.brands.push(base);
    }
    if (!persistDbOrRespond(res)) return;
    res.json({ ok: true });
  });

  app.delete('/api/admin/brands/:id', requireAdmin, async (req, res) => {
    const id = str(req.params.id, 128);
    const fsTarget = getActiveFirestoreTarget();
    if (fsTarget) {
      try {
        await fsDeleteDocument(fsTarget, 'brands', id);
        res.json({ ok: true });
        return;
      } catch (err) {
        console.error('Firestore delete brand failed:', err instanceof Error ? err.message : String(err));
        res.status(502).json({ error: 'Could not delete brand from Firestore.' });
        return;
      }
    }
    db.brands = db.brands.filter((b) => b.id !== id);
    if (!persistDbOrRespond(res)) return;
    res.json({ ok: true });
  });

  app.post('/api/admin/media', requireAdmin, async (req, res) => {
    const url = str(req.body?.url, 1200);
    if (!url || !isSafeUrl(url)) {
      res.status(400).json({ error: 'Provide a valid https://, http://, or / image URL.' });
      return;
    }
    const name = str(req.body?.name, 160) || 'image';
    const record: StoredMedia = {
      id: makeDocId('med'),
      name,
      url,
      alt: str(req.body?.alt, 300) || name,
      mimeType: str(req.body?.mimeType, 80) || 'image/jpeg',
      sizeBytes: Math.max(0, Math.round(Number(req.body?.sizeBytes) || 0)),
      uploadedAt: new Date().toISOString(),
    };
    const fsTarget = getActiveFirestoreTarget();
    if (fsTarget) {
      try {
        await fsSetDocument(fsTarget, 'media', record.id, record as unknown as Record<string, unknown>);
        res.status(201).json({ ok: true, asset: record });
        return;
      } catch (err) {
        console.error('Firestore media write failed:', err instanceof Error ? err.message : String(err));
        res.status(502).json({ error: 'Could not save media URL to Firestore.' });
        return;
      }
    }
    db.media.unshift(record);
    if (!persistDbOrRespond(res)) return;
    res.status(201).json({ ok: true, asset: record });
  });

  app.delete('/api/admin/media/:id', requireAdmin, async (req, res) => {
    const id = str(req.params.id, 128);
    const fsTarget = getActiveFirestoreTarget();
    if (fsTarget) {
      try {
        await fsDeleteDocument(fsTarget, 'media', id);
        res.json({ ok: true });
        return;
      } catch (err) {
        console.error('Firestore delete media failed:', err instanceof Error ? err.message : String(err));
        res.status(502).json({ error: 'Could not delete media from Firestore.' });
        return;
      }
    }
    db.media = db.media.filter((m) => m.id !== id);
    if (!persistDbOrRespond(res)) return;
    res.json({ ok: true });
  });

  app.patch('/api/admin/contacts/:id', requireAdmin, async (req, res) => {
    const id = str(req.params.id, 128);
    const fsTarget = getActiveFirestoreTarget();
    if (fsTarget) {
      try {
        const existing = await fsGetDocument<StoredContact>(fsTarget, 'contacts', id);
        if (!existing) {
          res.status(404).json({ error: 'Message not found.' });
          return;
        }
        const next = { ...existing };
        if (typeof req.body?.read === 'boolean') next.read = req.body.read;
        if (req.body?.status === 'pending' || req.body?.status === 'resolved') {
          next.status = req.body.status;
        }
        await fsSetDocument(fsTarget, 'contacts', id, next as unknown as Record<string, unknown>);
        res.json({ ok: true });
        return;
      } catch (err) {
        console.error('Firestore update contact failed:', err instanceof Error ? err.message : String(err));
        res.status(502).json({ error: 'Could not update message in Firestore.' });
        return;
      }
    }
    const idx = db.contacts.findIndex((c) => c.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Message not found.' });
      return;
    }
    const next = { ...db.contacts[idx] };
    if (typeof req.body?.read === 'boolean') next.read = req.body.read;
    if (req.body?.status === 'pending' || req.body?.status === 'resolved') {
      next.status = req.body.status;
    }
    db.contacts[idx] = next;
    if (!persistDbOrRespond(res)) return;
    res.json({ ok: true });
  });

  app.delete('/api/admin/contacts/:id', requireAdmin, async (req, res) => {
    const id = str(req.params.id, 128);
    const fsTarget = getActiveFirestoreTarget();
    if (fsTarget) {
      try {
        await fsDeleteDocument(fsTarget, 'contacts', id);
        res.json({ ok: true });
        return;
      } catch (err) {
        console.error('Firestore delete contact failed:', err instanceof Error ? err.message : String(err));
        res.status(502).json({ error: 'Could not delete message from Firestore.' });
        return;
      }
    }
    db.contacts = db.contacts.filter((c) => c.id !== id);
    if (!persistDbOrRespond(res)) return;
    res.json({ ok: true });
  });

  app.delete('/api/admin/subscribers/:id', requireAdmin, async (req, res) => {
    const id = str(req.params.id, 128);
    const fsTarget = getActiveFirestoreTarget();
    if (fsTarget) {
      try {
        await fsDeleteDocument(fsTarget, 'subscribers', id);
        res.json({ ok: true });
        return;
      } catch (err) {
        console.error('Firestore delete subscriber failed:', err instanceof Error ? err.message : String(err));
        res.status(502).json({ error: 'Could not delete subscriber from Firestore.' });
        return;
      }
    }
    db.subscribers = db.subscribers.filter((s) => s.id !== id);
    if (!persistDbOrRespond(res)) return;
    res.json({ ok: true });
  });

  app.delete('/api/admin/redirects/:id', requireAdmin, async (req, res) => {
    const id = str(req.params.id, 128);
    const fsTarget = getActiveFirestoreTarget();
    if (fsTarget) {
      try {
        await fsDeleteDocument(fsTarget, 'redirects', id);
        res.json({ ok: true });
        return;
      } catch (err) {
        console.error('Firestore delete redirect failed:', err instanceof Error ? err.message : String(err));
        res.status(502).json({ error: 'Could not delete redirect from Firestore.' });
        return;
      }
    }
    db.redirects = db.redirects.filter((r) => r.id !== id);
    if (!persistDbOrRespond(res)) return;
    res.json({ ok: true });
  });

  app.put('/api/admin/settings', requireAdmin, async (req, res) => {
    const body = req.body || {};
    const fsTarget = getActiveFirestoreTarget();
    const baseSettings = fsTarget
      ? { ...DEFAULT_SETTINGS, ...((await fsGetDocument<StoredSettings>(fsTarget, 'settings', 'public').catch(() => null)) || {}) }
      : db.settings;

    const siteName = str(body.siteName, 80) || baseSettings.siteName;
    const siteUrl = str(body.siteUrl, 300) || baseSettings.siteUrl;
    if (!isSafeUrl(siteUrl)) {
      res.status(400).json({ error: 'Site URL must start with https:// or http://' });
      return;
    }
    const nextSettings: StoredSettings = {
      siteName,
      brandMark: str(body.brandMark, 4) || 'P',
      brandPrimaryPart: str(body.brandPrimaryPart, 40),
      brandAccentPart: str(body.brandAccentPart, 40),
      tagline: str(body.tagline, 400),
      siteUrl,
      editorialEmail: str(body.editorialEmail, 200),
      cities: str(body.cities, 160),
      defaultSeoTitle: str(body.defaultSeoTitle, 180),
      defaultMetaDescription: str(body.defaultMetaDescription, 400),
      allowIndexing:
        typeof body.allowIndexing === 'boolean' ? body.allowIndexing : baseSettings.allowIndexing,
      newsletterKicker: str(body.newsletterKicker, 80),
      newsletterHeading: str(body.newsletterHeading, 200),
      newsletterDescription: str(body.newsletterDescription, 400),
      newsletterCtaLabel: str(body.newsletterCtaLabel, 40) || 'Subscribe',
      aboutTitle: str(body.aboutTitle, 200) || 'About',
      aboutBody:
        typeof body.aboutBody === 'string' ? body.aboutBody.slice(0, 10000) : baseSettings.aboutBody,
      privacyTitle: str(body.privacyTitle, 200) || 'Privacy Policy',
      privacyBody:
        typeof body.privacyBody === 'string'
          ? body.privacyBody.slice(0, 10000)
          : baseSettings.privacyBody,
      termsTitle: str(body.termsTitle, 200) || 'Terms of Service',
      termsBody:
        typeof body.termsBody === 'string' ? body.termsBody.slice(0, 10000) : baseSettings.termsBody,
      footerCopyright: str(body.footerCopyright, 200),
      updatedAt: new Date().toISOString(),
    };

    if (fsTarget) {
      try {
        await fsSetDocument(
          fsTarget,
          'settings',
          'public',
          nextSettings as unknown as Record<string, unknown>
        );
        res.json({ ok: true, settings: nextSettings });
        return;
      } catch (err) {
        console.error('Firestore settings write failed:', err instanceof Error ? err.message : String(err));
        res.status(502).json({ error: 'Could not save settings to Firestore.' });
        return;
      }
    }

    db.settings = nextSettings;
    if (!persistDbOrRespond(res)) return;
    res.json({ ok: true, settings: db.settings });
  });

  // ---- Backup Export & Import (Admin Only) ----
  app.get('/api/admin/backup', requireAdmin, async (_req, res) => {
    const fsTarget = getActiveFirestoreTarget();
    try {
      if (fsTarget) {
        const [articles, categories, brands, redirects, media, contacts, subscribers, settings] =
          await Promise.all([
            fsListCollection<StoredArticle>(fsTarget, 'articles'),
            fsListCollection<StoredCategory>(fsTarget, 'categories'),
            fsListCollection<StoredBrand>(fsTarget, 'brands'),
            fsListCollection<StoredRedirect>(fsTarget, 'redirects'),
            fsListCollection<StoredMedia>(fsTarget, 'media'),
            fsListCollection<StoredContact>(fsTarget, 'contacts'),
            fsListCollection<StoredSubscriber>(fsTarget, 'subscribers'),
            fsGetDocument<StoredSettings>(fsTarget, 'settings', 'public'),
          ]);
        res.json({
          exportedAt: new Date().toISOString(),
          storageMode: 'firestore',
          articles,
          categories,
          brands,
          redirects,
          media,
          contacts,
          subscribers,
          settings: { ...DEFAULT_SETTINGS, ...(settings || {}) },
        });
        return;
      }
      res.json({
        exportedAt: new Date().toISOString(),
        storageMode: getStorageMode(),
        articles: db.articles,
        categories: db.categories,
        brands: db.brands,
        redirects: db.redirects,
        media: db.media,
        contacts: db.contacts,
        subscribers: db.subscribers,
        settings: db.settings,
      });
    } catch (err) {
      console.error('Backup export failed:', err instanceof Error ? err.message : String(err));
      res.status(502).json({ error: 'Could not export backup.' });
    }
  });

  app.post('/api/admin/backup/import', requireAdmin, async (req, res) => {
    const payload = req.body;
    if (!payload || typeof payload !== 'object') {
      res.status(400).json({ error: 'Invalid backup JSON payload.' });
      return;
    }
    const articles = Array.isArray(payload.articles) ? (payload.articles as StoredArticle[]) : [];
    const categories = Array.isArray(payload.categories)
      ? (payload.categories as StoredCategory[])
      : [];
    const brands = Array.isArray(payload.brands) ? (payload.brands as StoredBrand[]) : [];
    const redirects = Array.isArray(payload.redirects)
      ? (payload.redirects as StoredRedirect[])
      : [];
    const media = Array.isArray(payload.media) ? (payload.media as StoredMedia[]) : [];

    const validId = (v: unknown): v is string =>
      typeof v === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(v);

    const safeArticles = articles
      .filter((a) => a && validId(a.id) && typeof a.title === 'string' && a.title.trim())
      .slice(0, 500)
      .map((a) => ({
        ...a,
        title: str(a.title, 220),
        slug: slugify(str(a.slug, 180) || a.title).slice(0, 180) || a.id,
        category: slugify(str(a.category, 80) || 'general') || 'general',
        featuredImage: isSafeUrl(a.featuredImage) ? str(a.featuredImage, 1200) : '',
        ogImage: isSafeUrl(a.ogImage) ? str(a.ogImage, 1200) : '',
        canonicalUrl: isSafeUrl(a.canonicalUrl) ? str(a.canonicalUrl, 500) : '',
        status: (a.status === 'published' ? 'published' : 'draft') as ArticleStatus,
        createdAt: typeof a.createdAt === 'string' ? a.createdAt : new Date().toISOString(),
        updatedAt: typeof a.updatedAt === 'string' ? a.updatedAt : new Date().toISOString(),
      }));
    const safeCategories = categories
      .filter((c) => c && validId(c.id) && typeof c.name === 'string' && c.name.trim())
      .slice(0, 100);
    const safeBrands = brands
      .filter((b) => b && validId(b.id) && typeof b.name === 'string' && b.name.trim())
      .slice(0, 200)
      .map((b) => ({
        ...b,
        image: b.image && isSafeUrl(b.image) ? str(b.image, 1200) : '',
      }));
    const safeRedirects = redirects
      .filter((r) => r && validId(r.id) && typeof r.fromSlug === 'string' && typeof r.toSlug === 'string')
      .slice(0, 500);
    const safeMedia = media
      .filter((m) => m && validId(m.id) && typeof m.url === 'string' && isSafeUrl(m.url))
      .slice(0, 500);

    const fsTarget = getActiveFirestoreTarget();
    if (fsTarget) {
      try {
        const ops: Array<Promise<void>> = [];
        for (const a of safeArticles) {
          ops.push(fsSetDocument(fsTarget, 'articles', a.id, a as unknown as Record<string, unknown>));
        }
        for (const c of safeCategories) {
          ops.push(fsSetDocument(fsTarget, 'categories', c.id, c as unknown as Record<string, unknown>));
        }
        for (const b of safeBrands) {
          ops.push(fsSetDocument(fsTarget, 'brands', b.id, b as unknown as Record<string, unknown>));
        }
        for (const r of safeRedirects) {
          ops.push(fsSetDocument(fsTarget, 'redirects', r.id, r as unknown as Record<string, unknown>));
        }
        for (const m of safeMedia) {
          ops.push(fsSetDocument(fsTarget, 'media', m.id, m as unknown as Record<string, unknown>));
        }
        if (payload.settings && typeof payload.settings === 'object') {
          const nextSettings = {
            ...DEFAULT_SETTINGS,
            ...payload.settings,
            siteUrl: isSafeUrl(payload.settings.siteUrl)
              ? str(payload.settings.siteUrl, 300)
              : DEFAULT_SETTINGS.siteUrl,
            updatedAt: new Date().toISOString(),
          };
          ops.push(
            fsSetDocument(
              fsTarget,
              'settings',
              'public',
              nextSettings as unknown as Record<string, unknown>
            )
          );
        }
        await Promise.all(ops);
        res.json({
          ok: true,
          imported: {
            articles: safeArticles.length,
            categories: safeCategories.length,
            brands: safeBrands.length,
            redirects: safeRedirects.length,
            media: safeMedia.length,
          },
          storageMode: 'firestore',
        });
        return;
      } catch (err) {
        console.error('Firestore import failed:', err instanceof Error ? err.message : String(err));
        res.status(502).json({ error: 'Could not import backup into Firestore.' });
        return;
      }
    }

    const mergeById = <T extends { id: string }>(existing: T[], incoming: T[]): T[] => {
      const map = new Map<string, T>();
      existing.forEach((item) => map.set(item.id, item));
      incoming.forEach((item) => map.set(item.id, item));
      return Array.from(map.values());
    };

    db.articles = mergeById(db.articles, safeArticles);
    db.categories = mergeById(db.categories, safeCategories);
    db.brands = mergeById(db.brands, safeBrands);
    db.redirects = mergeById(db.redirects, safeRedirects);
    db.media = mergeById(db.media, safeMedia);
    if (payload.settings && typeof payload.settings === 'object') {
      db.settings = {
        ...db.settings,
        ...payload.settings,
        siteUrl: isSafeUrl(payload.settings.siteUrl)
          ? str(payload.settings.siteUrl, 300)
          : db.settings.siteUrl,
        updatedAt: new Date().toISOString(),
      };
    }
    if (!persistDbOrRespond(res)) return;
    res.json({
      ok: true,
      imported: {
        articles: safeArticles.length,
        categories: safeCategories.length,
        brands: safeBrands.length,
        redirects: safeRedirects.length,
        media: safeMedia.length,
      },
      storageMode: getStorageMode(),
    });
  });

  // ---- Firestore Link & Connectivity Endpoints (Admin Only, SSRF-Safe) ----
  const PROJECT_ID_RE = /^[a-z][a-z0-9-]{4,29}$/;
  const DATABASE_ID_RE = /^(\(default\)|[a-z][a-z0-9-]{2,62})$/;

  function readProvisionedTarget(): { projectId: string; databaseId: string } | null {
    try {
      const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
      if (!fs.existsSync(cfgPath)) return null;
      const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as {
        projectId?: string;
        firestoreDatabaseId?: string;
      };
      const projectId = str(cfg.projectId, 60);
      const databaseId = str(cfg.firestoreDatabaseId, 80) || '(default)';
      if (!PROJECT_ID_RE.test(projectId) || !DATABASE_ID_RE.test(databaseId)) return null;
      return { projectId, databaseId };
    } catch {
      return null;
    }
  }

  function parseFirestoreLink(
    rawLink: string,
    rawDatabaseId?: string
  ): { projectId: string; databaseId: string; consoleUrl: string } | { error: string } {
    const input = str(rawLink, 500);
    if (!input) {
      return { error: 'Enter a Firestore Console URL, REST endpoint URL, or Firebase Project ID.' };
    }

    let projectId = '';
    let databaseId = str(rawDatabaseId, 80) || '';

    if (input.includes('://')) {
      let parsed: URL;
      try {
        parsed = new URL(input);
      } catch {
        return { error: 'That link is not a valid URL.' };
      }
      if (parsed.protocol !== 'https:') {
        return { error: 'Only https:// Firebase Console or Firestore REST URLs are supported.' };
      }
      if (parsed.hostname === 'console.firebase.google.com') {
        const projMatch = parsed.pathname.match(/\/project\/([a-z][a-z0-9-]{4,29})(?:\/|$)/);
        if (!projMatch) {
          return { error: 'Could not find a Firebase project ID inside that Console link.' };
        }
        projectId = projMatch[1];
        const dbMatch = parsed.pathname.match(/\/databases\/([^/]+)(?:\/|$)/);
        if (dbMatch && !databaseId) {
          databaseId = decodeURIComponent(dbMatch[1]);
        }
      } else if (parsed.hostname === 'firestore.googleapis.com') {
        const restMatch = parsed.pathname.match(
          /\/projects\/([a-z][a-z0-9-]{4,29})\/databases\/([^/]+)(?:\/|$)/
        );
        if (!restMatch) {
          return { error: 'Could not parse project/database from that Firestore API URL.' };
        }
        projectId = restMatch[1];
        if (!databaseId) {
          databaseId = decodeURIComponent(restMatch[2]);
        }
      } else {
        return {
          error:
            'Unsupported host. Paste a link from console.firebase.google.com or firestore.googleapis.com, or enter your Project ID directly.',
        };
      }
    } else {
      projectId = input.toLowerCase();
    }

    if (!databaseId) databaseId = '(default)';

    if (!PROJECT_ID_RE.test(projectId)) {
      return {
        error: 'Project ID must start with a letter and use 5–30 lowercase letters, numbers, or hyphens.',
      };
    }
    if (!DATABASE_ID_RE.test(databaseId)) {
      return {
        error: 'Database ID must be "(default)" or a valid Firestore database ID (lowercase letters, numbers, hyphens).',
      };
    }

    const consoleUrl = `https://console.firebase.google.com/project/${encodeURIComponent(
      projectId
    )}/firestore/databases/${encodeURIComponent(databaseId)}/data`;

    return { projectId, databaseId, consoleUrl };
  }

  async function testFirestoreReachability(
    projectId: string,
    databaseId: string
  ): Promise<{
    status: FirestoreConnectionState['lastStatus'];
    message: string;
    httpStatus?: number;
  }> {
    // Strictly pinned host to eliminate SSRF risk
    const targetUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      projectId
    )}/databases/${encodeURIComponent(databaseId)}/documents/settings/public`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    try {
      const resp = await fetch(targetUrl, {
        method: 'GET',
        redirect: 'error',
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      if (resp.status === 200) {
        return {
          status: 'connected',
          httpStatus: resp.status,
          message: 'Connected to Firestore and verified public document read (HTTP 200).',
        };
      }
      if (resp.status === 403 || resp.status === 401) {
        return {
          status: 'protected',
          httpStatus: resp.status,
          message:
            'Firestore database is online and reachable (HTTP 403). Security rules are protecting access as expected.',
        };
      }
      if (resp.status === 404) {
        const bodyText = await resp.text().catch(() => '');
        if (bodyText.includes('Document') && bodyText.includes('not found')) {
          return {
            status: 'connected',
            httpStatus: resp.status,
            message:
              'Connected to Firestore database (reachable; settings/public document has not been created yet).',
          };
        }
        return {
          status: 'not_found',
          httpStatus: resp.status,
          message: 'Firestore project or database ID was not found (HTTP 404). Check both IDs and retry.',
        };
      }
      return {
        status: 'error',
        httpStatus: resp.status,
        message: `Firestore returned HTTP ${resp.status}.`,
      };
    } catch (err) {
      const isTimeout = err instanceof Error && err.name === 'AbortError';
      return {
        status: 'error',
        message: isTimeout
          ? 'Connection to Firestore timed out after 6 seconds.'
          : 'Could not reach firestore.googleapis.com from the server.',
      };
    } finally {
      clearTimeout(timer);
    }
  }

  app.get('/api/admin/firestore', requireAdmin, (_req, res) => {
    const envProjectId = str(process.env.FIREBASE_PROJECT_ID, 60);
    const envDatabaseId = str(process.env.FIREBASE_DATABASE_ID, 80) || '(default)';
    const envConfigured = PROJECT_ID_RE.test(envProjectId) && DATABASE_ID_RE.test(envDatabaseId);

    res.json({
      connection: db.firestoreConnection,
      envTarget: envConfigured
        ? {
            projectId: envProjectId,
            databaseId: envDatabaseId,
            consoleUrl: `https://console.firebase.google.com/project/${encodeURIComponent(
              envProjectId
            )}/firestore/databases/${encodeURIComponent(envDatabaseId)}/data`,
          }
        : null,
      provisionedTarget: readProvisionedTarget(),
      hasServerCredentials: hasServiceAccountCredentials(),
      cloudSyncActive: Boolean(getActiveFirestoreTarget()),
      storageMode: getStorageMode(),
    });
  });

  app.post('/api/admin/firestore/test', requireAdmin, async (req, res) => {
    const parsed = parseFirestoreLink(
      typeof req.body?.link === 'string' ? req.body.link : '',
      typeof req.body?.databaseId === 'string' ? req.body.databaseId : undefined
    );
    if ('error' in parsed) {
      res.status(400).json({ error: parsed.error });
      return;
    }
    const result = await testFirestoreReachability(parsed.projectId, parsed.databaseId);
    res.json({
      ...parsed,
      lastStatus: result.status,
      lastMessage: result.message,
      httpStatus: result.httpStatus,
      lastCheckedAt: new Date().toISOString(),
    });
  });

  app.put('/api/admin/firestore', requireAdmin, async (req, res) => {
    const parsed = parseFirestoreLink(
      typeof req.body?.link === 'string' ? req.body.link : '',
      typeof req.body?.databaseId === 'string' ? req.body.databaseId : undefined
    );
    if ('error' in parsed) {
      res.status(400).json({ error: parsed.error });
      return;
    }
    const result = await testFirestoreReachability(parsed.projectId, parsed.databaseId);
    const saved: FirestoreConnectionState = {
      projectId: parsed.projectId,
      databaseId: parsed.databaseId,
      consoleUrl: parsed.consoleUrl,
      lastStatus: result.status,
      lastMessage: result.message,
      lastCheckedAt: new Date().toISOString(),
    };
    db.firestoreConnection = saved;
    if (!persistDbOrRespond(res)) return;
    res.json({ ok: true, connection: saved });
  });

  app.delete('/api/admin/firestore', requireAdmin, (_req, res) => {
    db.firestoreConnection = null;
    if (!persistDbOrRespond(res)) return;
    res.json({ ok: true });
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  return app;
}
