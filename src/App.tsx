import { useEffect, useState } from 'react';
import { StoreProvider, useStore } from './context/StoreContext';
import { AdminSection, AppRoute } from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PublicShell } from './components/PublicShell';
import { AdminShell } from './components/AdminShell';
import { HomePage } from './pages/HomePage';
import { ArticleDetailPage } from './pages/ArticleDetailPage';
import { ArchivePage } from './pages/ArchivePage';
import { ContactPage, InfoPage } from './pages/StaticPages';
import { AdminOverviewPage } from './pages/admin/AdminOverviewPage';
import { AdminEditorPage } from './pages/admin/AdminEditorPage';
import {
  AdminAdminsPanel,
  AdminBrandsPanel,
  AdminCategoriesPanel,
  AdminFirestorePanel,
  AdminInboxPanel,
  AdminMediaPanel,
  AdminRedirectsPanel,
  AdminSeoSettingsPanel,
  AdminSubscribersPanel,
  AdminWebsiteSettingsPanel,
} from './pages/admin/AdminModules';

function parseHashRoute(): AppRoute {
  const hash = window.location.hash.replace(/^#\/?/, '').trim();
  if (!hash || hash === '/') return { mode: 'public', route: { view: 'home' } };

  const parts = hash.split('/').filter(Boolean);
  if (parts[0] === 'admin') {
    const validSections: AdminSection[] = [
      'overview',
      'articles',
      'editor',
      'drafts',
      'published',
      'categories',
      'brands',
      'media',
      'inbox',
      'subscribers',
      'redirects',
      'database',
      'admins',
      'seo',
      'settings',
    ];
    const section = validSections.includes(parts[1] as AdminSection)
      ? (parts[1] as AdminSection)
      : 'overview';
    return {
      mode: 'admin',
      section,
      editingArticleId: section === 'editor' && parts[2] ? decodeURIComponent(parts[2]) : null,
    };
  }

  if (parts[0] === 'article' && parts[1]) {
    return { mode: 'public', route: { view: 'article', slug: decodeURIComponent(parts[1]) } };
  }
  if (parts[0] === 'archive') {
    return {
      mode: 'public',
      route: { view: 'archive', category: parts[1] ? decodeURIComponent(parts[1]) : 'all' },
    };
  }
  if (parts[0] === 'about') return { mode: 'public', route: { view: 'about' } };
  if (parts[0] === 'contact') return { mode: 'public', route: { view: 'contact' } };
  if (parts[0] === 'privacy') return { mode: 'public', route: { view: 'privacy' } };
  if (parts[0] === 'terms') return { mode: 'public', route: { view: 'terms' } };

  return { mode: 'public', route: { view: 'home' } };
}

function toHash(route: AppRoute): string {
  if (route.mode === 'admin') {
    if (route.section === 'editor' && route.editingArticleId) {
      return `#/admin/editor/${encodeURIComponent(route.editingArticleId)}`;
    }
    return `#/admin/${route.section}`;
  }
  const r = route.route;
  switch (r.view) {
    case 'home':
      return '#/';
    case 'archive':
      return `#/archive/${encodeURIComponent(r.category || 'all')}`;
    case 'article':
      return `#/article/${encodeURIComponent(r.slug)}`;
    default:
      return `#/${r.view}`;
  }
}

function AppRouter() {
  const { articles, isAdmin, resolveArticleBySlug } = useStore();
  const [currentRoute, setCurrentRoute] = useState<AppRoute>(parseHashRoute);
  const [readingProgress, setReadingProgress] = useState<number>(25);

  useEffect(() => {
    const onHashChange = () => {
      setCurrentRoute(parseHashRoute());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = (next: AppRoute) => {
    setCurrentRoute(next);
    const nextHash = toHash(next);
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  if (currentRoute.mode === 'admin') {
    const section = currentRoute.section;
    return (
      <AdminShell activeSection={section} onNavigate={navigate}>
        {section === 'overview' && (
          <AdminOverviewPage
            key="overview"
            initialFilter="all"
            heading="Editorial Overview"
            onNavigate={navigate}
          />
        )}
        {section === 'articles' && (
          <AdminOverviewPage
            key="articles"
            initialFilter="all"
            heading="All Articles"
            onNavigate={navigate}
          />
        )}
        {section === 'drafts' && (
          <AdminOverviewPage
            key="drafts"
            initialFilter="draft"
            heading="Drafts"
            onNavigate={navigate}
          />
        )}
        {section === 'published' && (
          <AdminOverviewPage
            key="published"
            initialFilter="published"
            heading="Published Articles"
            onNavigate={navigate}
          />
        )}
        {section === 'editor' && (
          <AdminEditorPage
            editingArticleId={currentRoute.editingArticleId}
            onNavigate={navigate}
          />
        )}
        {section === 'categories' && <AdminCategoriesPanel />}
        {section === 'brands' && <AdminBrandsPanel />}
        {section === 'media' && <AdminMediaPanel />}
        {section === 'inbox' && <AdminInboxPanel />}
        {section === 'subscribers' && <AdminSubscribersPanel />}
        {section === 'redirects' && <AdminRedirectsPanel onNavigate={navigate} />}
        {section === 'database' && <AdminFirestorePanel />}
        {section === 'admins' && <AdminAdminsPanel />}
        {section === 'seo' && <AdminSeoSettingsPanel />}
        {section === 'settings' && <AdminWebsiteSettingsPanel />}
      </AdminShell>
    );
  }

  const pub = currentRoute.route;
  let activeNav = 'home';
  if (pub.view === 'archive') activeNav = pub.category === 'all' ? 'home' : pub.category;
  if (pub.view === 'article') {
    const resolved = resolveArticleBySlug(pub.slug);
    const previewDraft = isAdmin ? articles.find((a) => a.slug === pub.slug) : undefined;
    activeNav = (resolved.article || previewDraft)?.category || 'home';
  }

  if (pub.view === 'article') {
    const resolved = resolveArticleBySlug(pub.slug);
    const draftPreview =
      !resolved.article && isAdmin
        ? articles.find((a) => a.slug === pub.slug && a.status === 'draft')
        : null;
    const articleToShow = resolved.article || draftPreview;

    return (
      <PublicShell
        activeNav={activeNav}
        onNavigate={navigate}
        showReadingProgress={articleToShow ? readingProgress : null}
      >
        {articleToShow ? (
          <ArticleDetailPage
            article={articleToShow}
            redirectedFrom={resolved.redirectedFrom}
            onNavigate={navigate}
            onProgressChange={setReadingProgress}
          />
        ) : (
          <section className="max-w-xl mx-auto px-4 py-20 text-center flex flex-col items-center gap-4">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">404</span>
            <h1 className="font-headline text-3xl font-extrabold text-on-surface">
              Article not found
            </h1>
            <p className="text-sm text-on-surface-variant">
              This story may have been moved, unpublished, or is currently saved as a private draft.
            </p>
            <button
              type="button"
              onClick={() => navigate({ mode: 'public', route: { view: 'home' } })}
              className="px-5 py-2.5 bg-primary text-on-primary text-sm font-semibold rounded hover:bg-primary-deep transition-colors cursor-pointer"
            >
              Return to Homepage
            </button>
          </section>
        )}
      </PublicShell>
    );
  }

  return (
    <PublicShell activeNav={activeNav} onNavigate={navigate}>
      {pub.view === 'home' && <HomePage onNavigate={navigate} />}
      {pub.view === 'archive' && (
        <ArchivePage
          initialCategory={pub.category}
          initialSearch={pub.search}
          onNavigate={navigate}
        />
      )}
      {pub.view === 'contact' && <ContactPage />}
      {pub.view === 'about' && <InfoPage type="about" />}
      {pub.view === 'privacy' && <InfoPage type="privacy" />}
      {pub.view === 'terms' && <InfoPage type="terms" />}
    </PublicShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <AppRouter />
      </StoreProvider>
    </ErrorBoundary>
  );
}
