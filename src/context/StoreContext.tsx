import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  ArticleRecord,
  BrandRecord,
  CategoryRecord,
  ContactSubmission,
  FirestoreConnectionConfig,
  MediaAsset,
  SlugRedirectRecord,
  SubscriberRecord,
  WebsiteSettings,
} from '../types';

const BOOKMARKS_KEY = 'pixelo_reader_bookmarks_v1';

const EMPTY_SETTINGS: WebsiteSettings = {
  siteName: 'Pixelo India',
  brandMark: 'P',
  brandPrimaryPart: 'PIXELO',
  brandAccentPart: 'INDIA',
  tagline: 'Independent digital publication.',
  siteUrl: typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000',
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
};

export type AuthSource = 'env' | 'claimed' | 'unset';
export type StorageMode = 'firestore' | 'persistent' | 'ephemeral';

async function readJsonSafe(res: Response): Promise<Record<string, unknown>> {
  const text = await res.text();
  if (!text) return {};
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    return {
      error: `Server returned HTTP ${res.status} without JSON. Make sure the /api backend is deployed and running.`,
    };
  }
}

function loadBookmarks(): string[] {
  try {
    const raw = localStorage.getItem(BOOKMARKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export interface SaveArticleResult {
  article?: ArticleRecord;
  redirectCreated?: SlugRedirectRecord;
  error?: string;
}

interface StoreContextValue {
  authReady: boolean;
  authSource: AuthSource;
  isVercel: boolean;
  storageMode: StorageMode;
  loading: boolean;
  isAdmin: boolean;
  articles: ArticleRecord[];
  publishedArticles: ArticleRecord[];
  draftArticles: ArticleRecord[];
  categories: CategoryRecord[];
  brands: BrandRecord[];
  redirects: SlugRedirectRecord[];
  contacts: ContactSubmission[];
  subscribers: SubscriberRecord[];
  media: MediaAsset[];
  settings: WebsiteSettings;
  bookmarks: string[];
  setupAccessCode: (code: string) => Promise<{ ok: boolean; error?: string }>;
  loginWithCode: (code: string) => Promise<{ ok: boolean; error?: string }>;
  changeAccessCode: (
    currentCode: string,
    newCode: string
  ) => Promise<{ ok: boolean; error?: string }>;
  getFirestoreStatus: () => Promise<{
    connection: FirestoreConnectionConfig | null;
    envTarget: { projectId: string; databaseId: string; consoleUrl: string } | null;
    provisionedTarget: { projectId: string; databaseId: string } | null;
    hasServerCredentials: boolean;
    cloudSyncActive: boolean;
    storageMode: StorageMode;
    error?: string;
  }>;
  testFirestoreLink: (
    link: string,
    databaseId?: string
  ) => Promise<{ ok: boolean; result?: FirestoreConnectionConfig; error?: string }>;
  saveFirestoreLink: (
    link: string,
    databaseId?: string
  ) => Promise<{ ok: boolean; connection?: FirestoreConnectionConfig; error?: string }>;
  disconnectFirestore: () => Promise<{ ok: boolean; error?: string }>;
  exportBackup: () => Promise<{ ok: boolean; data?: Record<string, unknown>; error?: string }>;
  importBackup: (
    payload: Record<string, unknown>
  ) => Promise<{ ok: boolean; imported?: Record<string, number>; error?: string }>;
  logoutAdmin: () => Promise<void>;
  refreshPublicData: () => Promise<void>;
  refreshAdminData: () => Promise<void>;
  saveArticle: (
    input: Partial<ArticleRecord> & { title: string; status: 'draft' | 'published' }
  ) => Promise<SaveArticleResult>;
  unpublishArticle: (id: string) => Promise<void>;
  deleteArticle: (id: string) => Promise<void>;
  saveCategory: (input: {
    id?: string;
    name: string;
    description: string;
    order?: number;
  }) => Promise<{ ok: boolean; error?: string }>;
  deleteCategory: (id: string) => Promise<void>;
  saveBrand: (input: {
    id?: string;
    sector: string;
    name: string;
    description: string;
    image?: string;
    imageAlt?: string;
    category: string;
    searchQuery: string;
    storyCount?: number;
    order?: number;
  }) => Promise<{ ok: boolean; error?: string }>;
  deleteBrand: (id: string) => Promise<void>;
  addMediaAsset: (asset: {
    name: string;
    url: string;
    alt: string;
    mimeType: string;
    sizeBytes: number;
  }) => Promise<{ ok: boolean; asset?: MediaAsset; error?: string }>;
  deleteMediaAsset: (id: string) => Promise<void>;
  submitContact: (data: {
    senderName: string;
    brandName: string;
    email: string;
    phone: string;
    subject: string;
    message: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  toggleContactRead: (id: string) => Promise<void>;
  setContactStatus: (id: string, status: 'pending' | 'resolved') => Promise<void>;
  deleteContact: (id: string) => Promise<void>;
  deleteSubscriber: (id: string) => Promise<void>;
  deleteRedirect: (id: string) => Promise<void>;
  subscribeNewsletter: (email: string) => Promise<{ ok: boolean; error?: string }>;
  toggleBookmark: (articleId: string) => void;
  updateSettings: (next: Partial<WebsiteSettings>) => Promise<{ ok: boolean; error?: string }>;
  resolveArticleBySlug: (slug: string) => { article: ArticleRecord | null; redirectedFrom?: string };
  isSlugAvailable: (slug: string, excludeArticleId?: string) => boolean;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [authSource, setAuthSource] = useState<AuthSource>('unset');
  const [isVercel, setIsVercel] = useState(false);
  const [storageMode, setStorageMode] = useState<StorageMode>('persistent');
  const [loading, setLoading] = useState(true);
  // Session token held strictly in JS/React memory (never stored in localStorage/sessionStorage)
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const [articles, setArticles] = useState<ArticleRecord[]>([]);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [brands, setBrands] = useState<BrandRecord[]>([]);
  const [redirects, setRedirects] = useState<SlugRedirectRecord[]>([]);
  const [contacts, setContacts] = useState<ContactSubmission[]>([]);
  const [subscribers, setSubscribers] = useState<SubscriberRecord[]>([]);
  const [media, setMedia] = useState<MediaAsset[]>([]);
  const [settings, setSettings] = useState<WebsiteSettings>(EMPTY_SETTINGS);
  const [bookmarks, setBookmarks] = useState<string[]>(loadBookmarks);

  useEffect(() => {
    try {
      localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(bookmarks));
    } catch {
      // Ignore storage quota issues
    }
  }, [bookmarks]);

  const apiFetch = useCallback(
    async (path: string, init: RequestInit = {}, overrideToken?: string | null) => {
      const headers = new Headers(init.headers);
      if (init.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      const tokenToUse = overrideToken !== undefined ? overrideToken : sessionToken;
      if (tokenToUse) {
        headers.set('Authorization', `Bearer ${tokenToUse}`);
      }
      return fetch(path, { cache: 'no-store', ...init, headers });
    },
    [sessionToken]
  );

  const refreshPublicData = useCallback(async () => {
    try {
      const res = await fetch('/api/public/data', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      setArticles((prev) => {
        const drafts = prev.filter((a) => a.status === 'draft');
        const map = new Map<string, ArticleRecord>();
        drafts.forEach((d) => map.set(d.id, d));
        (data.articles as ArticleRecord[]).forEach((p) => map.set(p.id, p));
        return Array.from(map.values());
      });
      setCategories(Array.isArray(data.categories) ? data.categories : []);
      setBrands(Array.isArray(data.brands) ? data.brands : []);
      setRedirects(Array.isArray(data.redirects) ? data.redirects : []);
      setMedia(Array.isArray(data.media) ? data.media : []);
      if (data.settings) {
        setSettings({ ...EMPTY_SETTINGS, ...data.settings });
      }
      if (
        data.storageMode === 'firestore' ||
        data.storageMode === 'ephemeral' ||
        data.storageMode === 'persistent'
      ) {
        setStorageMode(data.storageMode);
      }
    } catch (err) {
      console.error('Failed to load public content:', err);
    }
  }, []);

  const refreshAdminData = useCallback(
    async (overrideToken?: string | null) => {
      const activeToken = overrideToken !== undefined ? overrideToken : sessionToken;
      if (!activeToken) {
        setContacts([]);
        setSubscribers([]);
        return;
      }
      const res = await apiFetch('/api/admin/data', {}, activeToken);
      if (res.status === 401) {
        setSessionToken(null);
        setIsAdmin(false);
        setContacts([]);
        setSubscribers([]);
        return;
      }
      if (!res.ok) return;
      const data = await res.json();
      setArticles(Array.isArray(data.articles) ? data.articles : []);
      setContacts(Array.isArray(data.contacts) ? data.contacts : []);
      setSubscribers(Array.isArray(data.subscribers) ? data.subscribers : []);
      if (data.authSource) setAuthSource(data.authSource as AuthSource);
      if (typeof data.isVercel === 'boolean') setIsVercel(data.isVercel);
      if (
        data.storageMode === 'firestore' ||
        data.storageMode === 'ephemeral' ||
        data.storageMode === 'persistent'
      ) {
        setStorageMode(data.storageMode);
      }
    },
    [apiFetch, sessionToken]
  );

  // Check server auth configuration and load public data on boot
  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const [statusRes] = await Promise.all([
          fetch('/api/auth/status', { cache: 'no-store' }),
          refreshPublicData(),
        ]);
        if (statusRes.ok && active) {
          const statusData = await readJsonSafe(statusRes);
          if (statusData.source) setAuthSource(statusData.source as AuthSource);
          if (typeof statusData.isVercel === 'boolean') setIsVercel(statusData.isVercel);
          if (
            statusData.storageMode === 'firestore' ||
            statusData.storageMode === 'ephemeral' ||
            statusData.storageMode === 'persistent'
          ) {
            setStorageMode(statusData.storageMode);
          }
        }
      } finally {
        if (active) {
          setAuthReady(true);
          setLoading(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshPublicData]);

  // Keep articles fresh across tabs/windows when returning to the site
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void refreshPublicData();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [refreshPublicData]);

  const publishedArticles = useMemo(
    () =>
      [...articles]
        .filter((a) => a.status === 'published')
        .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()),
    [articles]
  );

  const draftArticles = useMemo(
    () =>
      [...articles]
        .filter((a) => a.status === 'draft')
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()),
    [articles]
  );

  const isSlugAvailable = (slug: string, excludeArticleId?: string) => {
    const clean = slug.trim().toLowerCase();
    if (!clean) return false;
    return !articles.some((a) => a.slug.toLowerCase() === clean && a.id !== excludeArticleId);
  };

  const setupAccessCode = async (code: string) => {
    try {
      const res = await fetch('/api/auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      });
      const data = await readJsonSafe(res);
      if (!res.ok || typeof data.token !== 'string') {
        return { ok: false, error: (data.error as string) || 'Could not set access code.' };
      }
      setAuthSource('claimed');
      setSessionToken(data.token);
      setIsAdmin(true);
      await Promise.all([refreshPublicData(), refreshAdminData(data.token)]);
      return { ok: true };
    } catch {
      return {
        ok: false,
        error: 'Unable to reach /api/auth/setup. Confirm your backend server or Vercel API is running.',
      };
    }
  };

  const loginWithCode = async (code: string) => {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      });
      const data = await readJsonSafe(res);
      if (!res.ok || typeof data.token !== 'string') {
        return { ok: false, error: (data.error as string) || 'Invalid access code.' };
      }
      if (data.source) setAuthSource(data.source as AuthSource);
      setSessionToken(data.token);
      setIsAdmin(true);
      await Promise.all([refreshPublicData(), refreshAdminData(data.token)]);
      return { ok: true };
    } catch {
      return {
        ok: false,
        error: 'Unable to reach /api/auth/login. Confirm your backend server or Vercel API is running.',
      };
    }
  };

  const changeAccessCode = async (currentCode: string, newCode: string) => {
    const res = await apiFetch('/api/admin/change-code', {
      method: 'POST',
      body: JSON.stringify({ currentCode, newCode }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, error: data.error || 'Could not update access code.' };
    }
    if (data.token) {
      setSessionToken(data.token);
    }
    return { ok: true };
  };

  const getFirestoreStatus: StoreContextValue['getFirestoreStatus'] = async () => {
    try {
      const res = await apiFetch('/api/admin/firestore');
      const data = await readJsonSafe(res);
      if (!res.ok) {
        return {
          connection: null,
          envTarget: null,
          provisionedTarget: null,
          hasServerCredentials: false,
          cloudSyncActive: false,
          storageMode,
          error: (data.error as string) || 'Could not load Firestore settings.',
        };
      }
      const nextMode =
        data.storageMode === 'firestore' ||
        data.storageMode === 'ephemeral' ||
        data.storageMode === 'persistent'
          ? (data.storageMode as StorageMode)
          : storageMode;
      setStorageMode(nextMode);
      return {
        connection: (data.connection as FirestoreConnectionConfig | null) ?? null,
        envTarget:
          (data.envTarget as { projectId: string; databaseId: string; consoleUrl: string } | null) ??
          null,
        provisionedTarget:
          (data.provisionedTarget as { projectId: string; databaseId: string } | null) ?? null,
        hasServerCredentials: Boolean(data.hasServerCredentials),
        cloudSyncActive: Boolean(data.cloudSyncActive),
        storageMode: nextMode,
      };
    } catch {
      return {
        connection: null,
        envTarget: null,
        provisionedTarget: null,
        hasServerCredentials: false,
        cloudSyncActive: false,
        storageMode,
        error: 'Unable to reach /api/admin/firestore.',
      };
    }
  };

  const testFirestoreLink: StoreContextValue['testFirestoreLink'] = async (link, databaseId) => {
    const res = await apiFetch('/api/admin/firestore/test', {
      method: 'POST',
      body: JSON.stringify({ link, databaseId }),
    });
    const data = await readJsonSafe(res);
    if (!res.ok) {
      return { ok: false, error: (data.error as string) || 'Connection test failed.' };
    }
    return { ok: true, result: data as unknown as FirestoreConnectionConfig };
  };

  const saveFirestoreLink: StoreContextValue['saveFirestoreLink'] = async (link, databaseId) => {
    const res = await apiFetch('/api/admin/firestore', {
      method: 'PUT',
      body: JSON.stringify({ link, databaseId }),
    });
    const data = await readJsonSafe(res);
    if (!res.ok) {
      return { ok: false, error: (data.error as string) || 'Could not save Firestore link.' };
    }
    return { ok: true, connection: data.connection as FirestoreConnectionConfig };
  };

  const disconnectFirestore: StoreContextValue['disconnectFirestore'] = async () => {
    const res = await apiFetch('/api/admin/firestore', { method: 'DELETE' });
    const data = await readJsonSafe(res);
    if (!res.ok) {
      return { ok: false, error: (data.error as string) || 'Could not disconnect Firestore.' };
    }
    return { ok: true };
  };

  const exportBackup: StoreContextValue['exportBackup'] = async () => {
    const res = await apiFetch('/api/admin/backup');
    const data = await readJsonSafe(res);
    if (!res.ok) {
      return { ok: false, error: (data.error as string) || 'Could not export backup.' };
    }
    return { ok: true, data };
  };

  const importBackup: StoreContextValue['importBackup'] = async (payload) => {
    const res = await apiFetch('/api/admin/backup/import', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    const data = await readJsonSafe(res);
    if (!res.ok) {
      return { ok: false, error: (data.error as string) || 'Could not import backup.' };
    }
    await Promise.all([refreshPublicData(), refreshAdminData()]);
    return { ok: true, imported: data.imported as Record<string, number> | undefined };
  };

  const logoutAdmin = async () => {
    if (sessionToken) {
      await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    }
    setSessionToken(null);
    setIsAdmin(false);
    setContacts([]);
    setSubscribers([]);
    setArticles((prev) => prev.filter((a) => a.status === 'published'));
  };

  const saveArticle: StoreContextValue['saveArticle'] = async (input) => {
    if (!isAdmin || !sessionToken) {
      return { error: 'Admin sign-in is required to save articles.' };
    }
    const res = await apiFetch('/api/admin/articles', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { error: data.error || 'Could not save article.' };
    }
    await Promise.all([refreshPublicData(), refreshAdminData()]);
    return { article: data.article, redirectCreated: data.redirectCreated };
  };

  const unpublishArticle = async (id: string) => {
    const res = await apiFetch(`/api/admin/articles/${encodeURIComponent(id)}/unpublish`, {
      method: 'POST',
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || 'Failed to unpublish article.');
    }
    await Promise.all([refreshPublicData(), refreshAdminData()]);
  };

  const deleteArticle = async (id: string) => {
    const res = await apiFetch(`/api/admin/articles/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || 'Failed to delete article.');
    }
    setBookmarks((prev) => prev.filter((b) => b !== id));
    await Promise.all([refreshPublicData(), refreshAdminData()]);
  };

  const saveCategory: StoreContextValue['saveCategory'] = async (input) => {
    const res = await apiFetch('/api/admin/categories', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: data.error || 'Could not save category.' };
    await refreshPublicData();
    return { ok: true };
  };

  const deleteCategory = async (id: string) => {
    const res = await apiFetch(`/api/admin/categories/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (!res.ok) return;
    await refreshPublicData();
  };

  const saveBrand: StoreContextValue['saveBrand'] = async (input) => {
    const res = await apiFetch('/api/admin/brands', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: data.error || 'Could not save brand.' };
    await refreshPublicData();
    return { ok: true };
  };

  const deleteBrand = async (id: string) => {
    const res = await apiFetch(`/api/admin/brands/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (!res.ok) return;
    await refreshPublicData();
  };

  const addMediaAsset: StoreContextValue['addMediaAsset'] = async (asset) => {
    const res = await apiFetch('/api/admin/media', {
      method: 'POST',
      body: JSON.stringify(asset),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: data.error || 'Could not save media URL.' };
    await refreshPublicData();
    return { ok: true, asset: data.asset };
  };

  const deleteMediaAsset = async (id: string) => {
    const res = await apiFetch(`/api/admin/media/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (!res.ok) return;
    await refreshPublicData();
  };

  const submitContact: StoreContextValue['submitContact'] = async (payload) => {
    const res = await fetch('/api/public/contacts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: data.error || 'Could not submit inquiry.' };
    if (isAdmin) await refreshAdminData();
    return { ok: true };
  };

  const toggleContactRead = async (id: string) => {
    const target = contacts.find((c) => c.id === id);
    if (!target) return;
    await apiFetch(`/api/admin/contacts/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ read: !target.read }),
    });
    await refreshAdminData();
  };

  const setContactStatus = async (id: string, status: 'pending' | 'resolved') => {
    await apiFetch(`/api/admin/contacts/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, read: true }),
    });
    await refreshAdminData();
  };

  const deleteContact = async (id: string) => {
    await apiFetch(`/api/admin/contacts/${encodeURIComponent(id)}`, { method: 'DELETE' });
    await refreshAdminData();
  };

  const deleteSubscriber = async (id: string) => {
    await apiFetch(`/api/admin/subscribers/${encodeURIComponent(id)}`, { method: 'DELETE' });
    await refreshAdminData();
  };

  const deleteRedirect = async (id: string) => {
    await apiFetch(`/api/admin/redirects/${encodeURIComponent(id)}`, { method: 'DELETE' });
    await refreshPublicData();
  };

  const subscribeNewsletter: StoreContextValue['subscribeNewsletter'] = async (email) => {
    const res = await fetch('/api/public/subscribers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: data.error || 'Could not subscribe.' };
    if (isAdmin) await refreshAdminData();
    return { ok: true };
  };

  const toggleBookmark = (articleId: string) => {
    setBookmarks((prev) =>
      prev.includes(articleId) ? prev.filter((id) => id !== articleId) : [...prev, articleId]
    );
  };

  const updateSettings: StoreContextValue['updateSettings'] = async (next) => {
    const merged: WebsiteSettings = { ...settings, ...next };
    const res = await apiFetch('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(merged),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: data.error || 'Could not save settings.' };
    await refreshPublicData();
    return { ok: true };
  };

  const resolveArticleBySlug = (slug: string) => {
    const direct = articles.find((a) => a.slug === slug && a.status === 'published');
    if (direct) return { article: direct };

    const redirect = redirects.find((r) => r.fromSlug === slug);
    if (redirect) {
      const target =
        articles.find((a) => a.id === redirect.articleId && a.status === 'published') ||
        articles.find((a) => a.slug === redirect.toSlug && a.status === 'published');
      if (target) {
        return { article: target, redirectedFrom: `/${redirect.fromCategory}/${redirect.fromSlug}` };
      }
    }
    return { article: null };
  };

  return (
    <StoreContext.Provider
      value={{
        authReady,
        authSource,
        isVercel,
        storageMode,
        loading,
        isAdmin,
        articles,
        publishedArticles,
        draftArticles,
        categories,
        brands,
        redirects,
        contacts,
        subscribers,
        media,
        settings,
        bookmarks,
        setupAccessCode,
        loginWithCode,
        changeAccessCode,
        getFirestoreStatus,
        testFirestoreLink,
        saveFirestoreLink,
        disconnectFirestore,
        exportBackup,
        importBackup,
        logoutAdmin,
        refreshPublicData,
        refreshAdminData,
        saveArticle,
        unpublishArticle,
        deleteArticle,
        saveCategory,
        deleteCategory,
        saveBrand,
        deleteBrand,
        addMediaAsset,
        deleteMediaAsset,
        submitContact,
        toggleContactRead,
        setContactStatus,
        deleteContact,
        deleteSubscriber,
        deleteRedirect,
        subscribeNewsletter,
        toggleBookmark,
        updateSettings,
        resolveArticleBySlug,
        isSlugAvailable,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
