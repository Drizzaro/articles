import { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ExternalLink,
  FileEdit,
  Globe,
  SquarePen,
  Trash2,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { AppRoute } from '../../types';
import { formatDisplayDate } from '../../lib/slug';

interface AdminOverviewPageProps {
  initialFilter?: 'all' | 'published' | 'draft';
  heading?: string;
  onNavigate: (next: AppRoute) => void;
}

export function AdminOverviewPage({
  initialFilter = 'all',
  heading = 'Editorial Overview',
  onNavigate,
}: AdminOverviewPageProps) {
  const {
    articles,
    publishedArticles,
    draftArticles,
    categories,
    brands,
    subscribers,
    unpublishArticle,
    deleteArticle,
    saveArticle,
    settings,
    storageMode,
  } = useStore();

  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>(initialFilter);
  const [searchQuery, setSearchQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const seoHealthPct = useMemo(() => {
    if (articles.length === 0) return 100;
    const valid = articles.filter(
      (a) =>
        (a.seoTitle || '').trim().length > 0 &&
        (a.metaDescription || '').trim().length > 0 &&
        (a.canonicalUrl || '').trim().length > 0 &&
        (a.imageAlt || '').trim().length > 0
    ).length;
    return Math.round((valid / articles.length) * 100);
  }, [articles]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...articles]
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .filter((a) => {
        if (statusFilter !== 'all' && a.status !== statusFilter) return false;
        if (!q) return true;
        return (
          a.title.toLowerCase().includes(q) ||
          a.slug.toLowerCase().includes(q) ||
          a.authorName.toLowerCase().includes(q) ||
          a.category.toLowerCase().includes(q)
        );
      });
  }, [articles, searchQuery, statusFilter]);

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3500);
  };

  const handleUnpublish = async (id: string, title: string) => {
    setBusyId(id);
    try {
      await unpublishArticle(id);
      showToast(`Unpublished "${title}" to drafts.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to unpublish article.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handlePublish = async (id: string) => {
    const target = articles.find((a) => a.id === id);
    if (!target) return;
    setBusyId(id);
    try {
      const res = await saveArticle({ ...target, status: 'published' });
      if (res.error) {
        showToast(res.error, 'error');
      } else {
        showToast(`Published "${target.title}" — now live on the site.`);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to publish article.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string, title: string) => {
    setBusyId(id);
    try {
      await deleteArticle(id);
      showToast(`Deleted "${title}".`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete article.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="flex flex-col flex-1">
      {/* Top Studio Header */}
      <header className="h-16 bg-surface border-b border-outline-variant px-4 md:px-8 flex items-center justify-between gap-4">
        <div className="flex flex-col min-w-0">
          <h1 className="font-headline text-[18px] font-bold text-on-surface truncate">
            {heading}
          </h1>
          <span className="font-body text-xs text-on-surface-variant hidden sm:inline">
            Code-protected publishing control room · {settings.siteUrl.replace(/^https?:\/\//, '')}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate({ mode: 'public', route: { view: 'home' } })}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 bg-surface text-on-surface rounded border border-outline-variant hover:bg-surface-container-low text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            <span>View Live Site</span>
          </button>
          <button
            type="button"
            onClick={() =>
              onNavigate({ mode: 'admin', section: 'editor', editingArticleId: null })
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary text-on-primary rounded border border-primary hover:bg-primary-deep text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
          >
            <SquarePen className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Create Article</span>
          </button>
        </div>
      </header>

      <main className="p-4 md:p-8 flex flex-col gap-8">
        {storageMode !== 'firestore' && (
          <div className="px-4 py-3 rounded-sm border bg-warning-container text-on-warning-container border-warning/30 text-xs flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong>
                {storageMode === 'ephemeral'
                  ? 'Temporary storage active:'
                  : 'Local server storage active:'}
              </strong>{' '}
              Articles saved here are not yet synced to Firestore cloud storage, so other devices,
              browsers, or Vercel instances may not see them.
            </span>
            <button
              type="button"
              onClick={() => onNavigate({ mode: 'admin', section: 'database' })}
              className="font-bold underline cursor-pointer whitespace-nowrap"
            >
              Open Firestore DB →
            </button>
          </div>
        )}

        {toast && (
          <div
            className={`px-4 py-3 rounded-sm border text-xs font-semibold ${
              toast.type === 'success'
                ? 'bg-success-container text-on-success-container border-success/20'
                : 'bg-error-container text-on-error-container border-error/20'
            }`}
          >
            {toast.text}
          </div>
        )}

        {/* KPI Metrics Row */}
        {initialFilter === 'all' && heading === 'Editorial Overview' && (
          <section
            aria-label="Publication metrics"
            className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
          >
            <article className="bg-surface border border-outline-variant rounded p-6 flex flex-col justify-between gap-3">
              <header className="flex items-center justify-between gap-2">
                <h2 className="font-body text-xs font-semibold tracking-wider text-on-surface-variant uppercase">
                  Total Articles
                </h2>
                <BookOpen className="w-4 h-4 text-on-surface-variant" aria-hidden="true" />
              </header>
              <div>
                <p className="font-headline font-extrabold text-[34px] leading-none text-on-surface tabular-nums">
                  {articles.length}
                </p>
                <p className="font-body text-xs text-on-surface-variant mt-2">
                  {categories.length} categories · {brands.length} featured brands
                </p>
              </div>
            </article>

            <article className="bg-surface border border-outline-variant rounded p-6 flex flex-col justify-between gap-3">
              <header className="flex items-center justify-between gap-2">
                <h2 className="font-body text-xs font-semibold tracking-wider text-on-surface-variant uppercase">
                  Published Articles
                </h2>
                <CheckCircle2 className="w-4 h-4 text-success" aria-hidden="true" />
              </header>
              <div>
                <p className="font-headline font-extrabold text-[34px] leading-none text-on-surface tabular-nums">
                  {publishedArticles.length}
                </p>
                <p className="font-body text-xs text-on-surface-variant mt-2">
                  {subscribers.length} newsletter subscribers
                </p>
              </div>
            </article>

            <article className="bg-surface border border-outline-variant rounded p-6 flex flex-col justify-between gap-3">
              <header className="flex items-center justify-between gap-2">
                <h2 className="font-body text-xs font-semibold tracking-wider text-on-surface-variant uppercase">
                  Draft Articles
                </h2>
                <FileEdit className="w-4 h-4 text-warning" aria-hidden="true" />
              </header>
              <div>
                <p className="font-headline font-extrabold text-[34px] leading-none text-on-surface tabular-nums">
                  {draftArticles.length}
                </p>
                <p className="font-body text-xs text-on-surface-variant mt-2">
                  Hidden from public readers
                </p>
              </div>
            </article>

            <article className="bg-surface border border-outline-variant rounded p-6 flex flex-col justify-between gap-3">
              <header className="flex items-center justify-between gap-2">
                <h2 className="font-body text-xs font-semibold tracking-wider text-on-surface-variant uppercase">
                  SEO Health
                </h2>
                <Globe className="w-4 h-4 text-primary" aria-hidden="true" />
              </header>
              <div>
                <p className="font-headline font-extrabold text-[34px] leading-none text-on-surface tabular-nums">
                  {seoHealthPct}%
                </p>
                <p className="font-body text-xs text-on-surface-variant mt-2">
                  Canonical, alt &amp; meta tags valid
                </p>
              </div>
            </article>
          </section>
        )}

        {/* Articles Management Table */}
        <section className="flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-headline text-[20px] font-bold text-on-surface">
                {statusFilter === 'draft'
                  ? 'Draft Articles'
                  : statusFilter === 'published'
                  ? 'Published Articles'
                  : 'All Stories & Active Drafts'}
              </h2>
              <p className="font-body text-xs text-on-surface-variant">
                Manage headlines, URL slugs, instant publishing, and editorial status.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title or slug..."
                className="px-3 py-1.5 bg-surface text-on-surface font-body text-xs border border-outline-variant rounded focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none w-48"
              />
              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | 'published' | 'draft')}
                className="px-3 py-1.5 bg-surface text-on-surface font-body text-xs font-semibold border border-outline-variant rounded focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              >
                <option value="all">All Statuses</option>
                <option value="published">Published</option>
                <option value="draft">Drafts</option>
              </select>
            </div>
          </div>

          <div className="w-full overflow-x-auto">
            <div className="w-full border border-outline-variant rounded bg-surface overflow-hidden">
              <table className="w-full text-left border-collapse min-w-[780px]">
                <thead className="bg-surface-container-low border-b border-outline-variant">
                  <tr>
                    <th scope="col" className="px-4 py-3 text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">
                      Article &amp; Slug
                    </th>
                    <th scope="col" className="px-4 py-3 text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">
                      Category
                    </th>
                    <th scope="col" className="px-4 py-3 text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">
                      Author
                    </th>
                    <th scope="col" className="px-4 py-3 text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">
                      Status
                    </th>
                    <th scope="col" className="px-4 py-3 text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">
                      Date
                    </th>
                    <th scope="col" className="px-4 py-3 text-[11px] font-bold text-on-surface-variant uppercase tracking-wider text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-12 text-center text-sm text-on-surface-variant">
                        {articles.length === 0 ? (
                          <div className="flex flex-col items-center gap-3">
                            <span>No articles published or drafted yet.</span>
                            <button
                              type="button"
                              onClick={() =>
                                onNavigate({ mode: 'admin', section: 'editor', editingArticleId: null })
                              }
                              className="px-4 py-2 bg-primary text-on-primary text-xs font-semibold rounded hover:bg-primary-deep cursor-pointer"
                            >
                              Write First Article
                            </button>
                          </div>
                        ) : (
                          'No articles match your current filter.'
                        )}
                      </td>
                    </tr>
                  ) : (
                    filtered.map((art) => {
                      const isBusy = busyId === art.id;
                      return (
                        <tr
                          key={art.id}
                          className="hover:bg-surface-container-low transition-colors"
                        >
                          <td className="px-4 py-3.5 max-w-md">
                            <div className="flex flex-col">
                              <button
                                type="button"
                                onClick={() =>
                                  onNavigate({
                                    mode: 'admin',
                                    section: 'editor',
                                    editingArticleId: art.id,
                                  })
                                }
                                className="font-body text-sm font-semibold text-on-surface hover:text-primary text-left cursor-pointer"
                              >
                                {art.title}
                              </button>
                              <span className="font-mono text-xs text-on-surface-variant truncate">
                                /{art.category}/{art.slug}
                                {art.featured ? ' · Lead' : ''}
                                {typeof art.trendingRank === 'number' ? ` · #${art.trendingRank}` : ''}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <span className="font-body text-[11px] font-bold text-primary uppercase">
                              {art.category}
                            </span>
                          </td>
                          <td className="px-4 py-3.5">
                            <span className="font-body text-xs text-on-surface whitespace-nowrap">
                              {art.authorName}
                            </span>
                          </td>
                          <td className="px-4 py-3.5">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-sm text-[11px] font-bold ${
                                art.status === 'published'
                                  ? 'bg-success-container text-on-success-container'
                                  : 'bg-warning-container text-on-warning-container'
                              }`}
                            >
                              {art.status === 'published' ? 'Published' : 'Draft'}
                            </span>
                          </td>
                          <td className="px-4 py-3.5">
                            <span className="font-body text-xs text-on-surface-variant tabular-nums whitespace-nowrap">
                              {formatDisplayDate(art.publishedAt)}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() =>
                                  onNavigate({
                                    mode: 'admin',
                                    section: 'editor',
                                    editingArticleId: art.id,
                                  })
                                }
                                className="font-body text-xs font-semibold text-primary hover:text-primary-deep cursor-pointer"
                              >
                                {art.status === 'draft' ? 'Resume' : 'Edit'}
                              </button>
                              {art.status === 'published' ? (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleUnpublish(art.id, art.title)}
                                  className="font-body text-xs font-semibold text-on-surface-variant hover:text-on-surface disabled:opacity-40 cursor-pointer"
                                >
                                  Unpublish
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handlePublish(art.id)}
                                  className="font-body text-xs font-semibold text-success hover:underline disabled:opacity-40 cursor-pointer"
                                >
                                  Publish
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  onNavigate({
                                    mode: 'public',
                                    route: { view: 'article', slug: art.slug },
                                  })
                                }
                                title={art.status === 'published' ? 'View live' : 'Preview draft'}
                                className="text-on-surface-variant hover:text-primary cursor-pointer"
                                aria-label="Open article"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleDelete(art.id, art.title)}
                                title="Delete article"
                                aria-label={`Delete ${art.title}`}
                                className="text-on-surface-variant hover:text-error disabled:opacity-40 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
