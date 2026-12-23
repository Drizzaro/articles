export type ArticleStatus = 'draft' | 'published';

export type CategorySlug = string;

export interface AdminUserRecord {
  uid: string;
  email: string;
  displayName: string;
  role: 'owner' | 'editor';
  createdAt: string;
}

export interface CategoryRecord {
  id: string;
  name: string;
  slug: string;
  description: string;
  order: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface ArticleRecord {
  id: string;
  title: string;
  slug: string;
  brandName: string;
  category: CategorySlug;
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
  // SEO
  seoTitle: string;
  metaDescription: string;
  seoKeywords: string;
  canonicalUrl: string;
  ogTitle: string;
  ogDescription: string;
  ogImage: string;
  noIndex: boolean;
}

export interface SlugRedirectRecord {
  id: string;
  fromCategory: string;
  fromSlug: string;
  toCategory: string;
  toSlug: string;
  articleId: string;
  createdAt: string;
}

export interface ContactSubmission {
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

export interface MediaAsset {
  id: string;
  name: string;
  url: string;
  alt: string;
  sizeBytes: number;
  mimeType: string;
  uploadedAt: string;
}

export interface BrandRecord {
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
  createdAt?: string;
  updatedAt?: string;
}

export interface WebsiteSettings {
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
  updatedAt?: string;
}

export interface SubscriberRecord {
  id: string;
  email: string;
  subscribedAt: string;
}

export type PublicRoute =
  | { view: 'home' }
  | { view: 'archive'; category: string; search?: string }
  | { view: 'article'; slug: string; redirectedFrom?: string }
  | { view: 'about' }
  | { view: 'contact' }
  | { view: 'privacy' }
  | { view: 'terms' };

export interface FirestoreConnectionConfig {
  projectId: string;
  databaseId: string;
  consoleUrl: string;
  lastStatus: 'untested' | 'connected' | 'protected' | 'not_found' | 'error';
  lastMessage: string;
  lastCheckedAt?: string;
}

export type AdminSection =
  | 'overview'
  | 'articles'
  | 'editor'
  | 'drafts'
  | 'published'
  | 'categories'
  | 'brands'
  | 'media'
  | 'inbox'
  | 'subscribers'
  | 'redirects'
  | 'database'
  | 'admins'
  | 'seo'
  | 'settings';

export type AppRoute =
  | { mode: 'public'; route: PublicRoute }
  | { mode: 'admin'; section: AdminSection; editingArticleId?: string | null };
