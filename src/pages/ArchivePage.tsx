import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { AppRoute } from '../types';
import { formatDisplayDate } from '../lib/slug';
import { applyDocumentSeo } from '../lib/seo';
import { MediaImage } from '../components/MediaImage';

interface ArchivePageProps {
  initialCategory: string;
  initialSearch?: string;
  onNavigate: (next: AppRoute) => void;
}

const PAGE_SIZE = 6;

export function ArchivePage({
  initialCategory,
  initialSearch = '',
  onNavigate,
}: ArchivePageProps) {
  const { publishedArticles, categories, settings } = useStore();
  const [activeCategory, setActiveCategory] = useState(initialCategory || 'all');
  const [query, setQuery] = useState(initialSearch);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  useEffect(() => {
    setActiveCategory(initialCategory || 'all');
    setVisibleCount(PAGE_SIZE);
  }, [initialCategory]);

  useEffect(() => {
    setQuery(initialSearch || '');
  }, [initialSearch]);

  const currentCatObj = categories.find((c) => c.slug === activeCategory);
  const headingTitle =
    activeCategory === 'all' ? 'All Editorial Stories' : currentCatObj?.name || activeCategory;
  const headingDescription = currentCatObj?.description || settings.tagline;

  useEffect(() => {
    applyDocumentSeo({
      title: `${headingTitle} — ${settings.siteName}`,
      description: headingDescription,
      canonical:
        activeCategory === 'all'
          ? `${settings.siteUrl}/archive`
          : `${settings.siteUrl}/${activeCategory}`,
      noIndex: !settings.allowIndexing,
    });
  }, [activeCategory, headingDescription, headingTitle, settings]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return publishedArticles.filter((art) => {
      const catMatch = activeCategory === 'all' || art.category === activeCategory;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        art.title.toLowerCase().includes(q) ||
        art.excerpt.toLowerCase().includes(q) ||
        art.authorName.toLowerCase().includes(q) ||
        art.brandName.toLowerCase().includes(q) ||
        art.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [activeCategory, publishedArticles, query]);

  const displayed = filtered.slice(0, visibleCount);
  const hasMore = filtered.length > visibleCount;

  return (
    <div className="bg-background min-h-[70vh]">
      <section className="bg-surface border-b border-outline-variant">
        <div className="max-w-[1280px] mx-auto px-4 md:px-6 pt-8 flex flex-col gap-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="flex flex-col gap-1.5 max-w-2xl">
              <span className="font-body text-[11px] font-bold tracking-wider text-primary uppercase">
                Editorial Archive
              </span>
              <h1 className="font-headline font-extrabold text-[30px] leading-[36px] md:text-[36px] md:leading-[42px] tracking-tight text-on-surface">
                {headingTitle}
              </h1>
              <p className="font-body text-[15px] text-on-surface-variant text-pretty">
                {headingDescription}
              </p>
            </div>

            <div className="w-full md:w-80">
              <label className="relative flex items-center">
                <span className="sr-only">Filter articles</span>
                <Search className="w-4 h-4 text-on-surface-variant absolute left-3 pointer-events-none" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  placeholder="Filter by title, author, or topic..."
                  className="w-full pl-10 pr-4 py-2 bg-surface text-on-surface font-body text-sm border border-outline-variant rounded focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>
            </div>
          </div>

          <div role="tablist" aria-label="Filter stories by category" className="flex items-center gap-6 overflow-x-auto">
            <button
              role="tab"
              aria-selected={activeCategory === 'all'}
              type="button"
              onClick={() => {
                setActiveCategory('all');
                setVisibleCount(PAGE_SIZE);
              }}
              className={`pb-3 border-b-2 font-body text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeCategory === 'all'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-on-surface-variant hover:text-on-surface'
              }`}
            >
              All Stories
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                role="tab"
                aria-selected={activeCategory === cat.slug}
                type="button"
                onClick={() => {
                  setActiveCategory(cat.slug);
                  setVisibleCount(PAGE_SIZE);
                }}
                className={`pb-3 border-b-2 font-body text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activeCategory === cat.slug
                    ? 'border-primary text-primary'
                    : 'border-transparent text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="max-w-[1280px] mx-auto px-4 md:px-6 py-10 flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <p className="font-body text-xs text-on-surface-variant tabular-nums">
            Showing {displayed.length} of {filtered.length} published article
            {filtered.length === 1 ? '' : 's'}
          </p>
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="font-body text-xs font-semibold text-primary hover:text-primary-deep cursor-pointer"
            >
              Clear filter
            </button>
          )}
        </div>

        {displayed.length === 0 ? (
          <div className="bg-surface border border-outline-variant rounded-sm p-12 text-center flex flex-col items-center gap-3">
            <h2 className="font-headline text-lg font-bold text-on-surface">
              No published articles yet
            </h2>
            <p className="font-body text-sm text-on-surface-variant max-w-md">
              Publish stories from the Admin Studio to populate this archive.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
            {displayed.map((article) => (
              <button
                key={article.id}
                type="button"
                onClick={() =>
                  onNavigate({
                    mode: 'public',
                    route: { view: 'article', slug: article.slug },
                  })
                }
                className="group bg-surface border border-outline-variant rounded-sm overflow-hidden flex flex-col h-full text-left hover:border-on-surface-variant transition-colors cursor-pointer"
              >
                <div className="aspect-[16/10] w-full bg-surface-container overflow-hidden">
                  <MediaImage
                    src={article.featuredImage}
                    alt={article.imageAlt}
                    fallbackLabel={article.title}
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                  />
                </div>
                <div className="p-6 flex flex-col flex-1 justify-between gap-4">
                  <header className="flex flex-col gap-1.5">
                    <span className="font-body text-[11px] font-bold tracking-wider text-primary uppercase">
                      {article.category}
                    </span>
                    <h2 className="font-headline text-[18px] leading-[24px] font-bold text-on-surface group-hover:text-primary transition-colors text-balance">
                      {article.title}
                    </h2>
                    <p className="font-body text-[13px] leading-[20px] text-on-surface-variant text-pretty line-clamp-2">
                      {article.excerpt}
                    </p>
                  </header>
                  <div className="flex items-center gap-2 text-xs text-on-surface-variant pt-3 border-t border-outline-variant">
                    <span className="font-semibold text-on-surface">{article.authorName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{formatDisplayDate(article.publishedAt)}</span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}

        {filtered.length > 0 && (
          <div className="flex flex-col items-center gap-3 pt-6 border-t border-outline-variant">
            {hasMore ? (
              <button
                type="button"
                onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                className="inline-flex items-center justify-center gap-2 px-6 py-2.5 bg-surface text-on-surface rounded border border-outline-variant hover:border-primary hover:text-primary transition-colors text-sm font-semibold cursor-pointer"
              >
                <span>Load More Articles</span>
                <ChevronDown className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : (
              <p className="font-body text-xs text-on-surface-variant tabular-nums">
                All {filtered.length} matching article{filtered.length === 1 ? '' : 's'} displayed.
              </p>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
