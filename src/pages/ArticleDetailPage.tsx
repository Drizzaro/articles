import { useEffect, useState } from 'react';
import { ArrowRightLeft, Bookmark, Check, ChevronRight, Link2, Share2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { AppRoute, ArticleRecord } from '../types';
import { formatDisplayDate, formatDisplayDateTime } from '../lib/slug';
import { applyDocumentSeo, buildArticleJsonLd, buildBreadcrumbJsonLd } from '../lib/seo';
import { AuthorAvatar, MediaImage } from '../components/MediaImage';
import { ArticleBodyRenderer } from '../components/ArticleBodyRenderer';

interface ArticleDetailPageProps {
  article: ArticleRecord;
  redirectedFrom?: string;
  onNavigate: (next: AppRoute) => void;
  onProgressChange: (pct: number) => void;
}

export function ArticleDetailPage({
  article,
  redirectedFrom,
  onNavigate,
  onProgressChange,
}: ArticleDetailPageProps) {
  const { publishedArticles, categories, settings, bookmarks, toggleBookmark } = useStore();
  const [copied, setCopied] = useState(false);

  const isBookmarked = bookmarks.includes(article.id);
  const categoryRecord = categories.find((c) => c.slug === article.category);
  const categoryLabel = categoryRecord?.name || article.category;

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    const baseUrl = settings.siteUrl.replace(/\/$/, '');
    const canonical = article.canonicalUrl || `${baseUrl}/${article.category}/${article.slug}`;
    applyDocumentSeo({
      title: article.seoTitle || `${article.title} — ${settings.siteName}`,
      description: article.metaDescription || article.excerpt,
      canonical,
      noIndex: article.noIndex || !settings.allowIndexing,
      jsonLd: [
        buildArticleJsonLd(article, settings),
        buildBreadcrumbJsonLd(article, categoryLabel, settings),
      ],
    });
  }, [article, categoryLabel, settings]);

  useEffect(() => {
    const handleScroll = () => {
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const pct =
        docHeight > 0 ? Math.min(100, Math.max(8, Math.round((window.scrollY / docHeight) * 100))) : 25;
      onProgressChange(pct);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [onProgressChange]);

  const relatedStories = publishedArticles
    .filter((a) => a.id !== article.id)
    .sort((a, b) => (b.category === article.category ? 1 : 0) - (a.category === article.category ? 1 : 0))
    .slice(0, 3);

  const displayUrl = `${settings.siteUrl.replace(/^https?:\/\//, '').replace(/\/$/, '')}/${article.category}/${article.slug}`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(article.canonicalUrl || `https://${displayUrl}`);
    } catch {
      // Ignore clipboard permission errors
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 3500);
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: article.title,
          text: article.excerpt,
          url: article.canonicalUrl || `https://${displayUrl}`,
        });
        return;
      } catch {
        // Cancelled
      }
    }
    handleCopyLink();
  };

  return (
    <>
      <article className="max-w-[1280px] mx-auto px-4 md:px-6 py-8">
        {redirectedFrom && (
          <div className="max-w-3xl mx-auto mb-6 px-4 py-3 bg-primary-tint border border-primary/20 rounded-sm flex items-center gap-2 text-xs text-on-primary-tint">
            <ArrowRightLeft className="w-4 h-4 shrink-0" />
            <span>
              301 Redirect applied from <code className="font-mono">{redirectedFrom}</code> to{' '}
              <code className="font-mono">/{article.category}/{article.slug}</code>.
            </span>
          </div>
        )}

        {article.status === 'draft' && (
          <div className="max-w-3xl mx-auto mb-6 px-4 py-3 bg-warning-container border border-warning/20 rounded-sm flex items-center justify-between gap-4 text-xs text-on-warning-container">
            <span className="font-semibold">
              Draft Preview — Only visible to signed-in administrators.
            </span>
            <button
              type="button"
              onClick={() =>
                onNavigate({ mode: 'admin', section: 'editor', editingArticleId: article.id })
              }
              className="font-semibold underline whitespace-nowrap cursor-pointer"
            >
              Return to Editor
            </button>
          </div>
        )}

        <header className="max-w-3xl mx-auto flex flex-col gap-4 mb-8">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 font-body text-xs text-on-surface-variant">
            <button type="button" onClick={() => onNavigate({ mode: 'public', route: { view: 'home' } })} className="hover:text-primary cursor-pointer">
              Home
            </button>
            <ChevronRight className="w-3.5 h-3.5" />
            <button type="button" onClick={() => onNavigate({ mode: 'public', route: { view: 'archive', category: article.category } })} className="hover:text-primary cursor-pointer">
              {categoryLabel}
            </button>
            <ChevronRight className="w-3.5 h-3.5" />
            <span className="text-on-surface font-semibold truncate max-w-[220px]">
              {article.brandName || article.title}
            </span>
          </nav>

          <div className="flex items-center gap-2 text-xs">
            <span className="font-bold tracking-wider uppercase text-primary">{categoryLabel}</span>
            <span className="text-on-surface-variant">·</span>
            <span className="text-on-surface-variant tabular-nums">{article.readTimeMinutes} min read</span>
          </div>

          <h1 className="font-headline font-extrabold text-[32px] leading-[38px] md:text-[46px] md:leading-[52px] tracking-[-0.8px] md:tracking-[-1.1px] text-on-surface text-balance">
            {article.title}
          </h1>

          {article.excerpt && (
            <p className="font-body text-[17px] leading-[28px] text-on-surface-variant text-pretty">
              {article.excerpt}
            </p>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-b border-outline-variant py-4">
            <div className="flex items-center gap-3">
              <AuthorAvatar name={article.authorName} size="lg" />
              <div className="flex flex-col">
                <span className="font-body text-sm font-semibold text-on-surface">{article.authorName}</span>
                <div className="flex flex-wrap items-center gap-2 font-body text-xs text-on-surface-variant tabular-nums">
                  <span>Published: {formatDisplayDate(article.publishedAt)}</span>
                  <span>·</span>
                  <span>Updated: {formatDisplayDateTime(article.updatedAt)}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="font-body text-[11px] font-bold text-on-surface-variant uppercase mr-1">Share</span>
              <button type="button" onClick={handleShare} aria-label="Share story" className="inline-flex items-center justify-center w-9 h-9 bg-surface text-on-surface rounded border border-outline-variant hover:border-primary hover:text-primary cursor-pointer">
                <Share2 className="w-4 h-4" />
              </button>
              <button type="button" onClick={handleCopyLink} aria-label="Copy article link" className="inline-flex items-center justify-center w-9 h-9 bg-surface text-on-surface rounded border border-outline-variant hover:border-primary hover:text-primary cursor-pointer">
                {copied ? <Check className="w-4 h-4 text-success" /> : <Link2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => toggleBookmark(article.id)}
                aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark story'}
                aria-pressed={isBookmarked}
                className={`inline-flex items-center justify-center w-9 h-9 rounded border cursor-pointer ${
                  isBookmarked
                    ? 'bg-primary-tint border-primary text-primary'
                    : 'bg-surface border-outline-variant text-on-surface hover:border-primary hover:text-primary'
                }`}
              >
                <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`} />
              </button>
            </div>
          </div>

          {copied && <p className="font-body text-xs text-success font-medium">Article URL copied: {displayUrl}</p>}
        </header>

        {article.featuredImage && (
          <figure className="max-w-5xl mx-auto mb-10">
            <MediaImage
              src={article.featuredImage}
              alt={article.imageAlt}
              fallbackLabel={article.title}
              className="w-full aspect-[16/9] object-cover rounded-sm border border-outline-variant"
            />
            {article.imageCaption && (
              <figcaption className="font-body text-xs text-on-surface-variant mt-2">{article.imageCaption}</figcaption>
            )}
          </figure>
        )}

        <ArticleBodyRenderer content={article.content} />

        <div className="max-w-prose mx-auto pt-6 mt-10 border-t border-outline-variant flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {article.tags.length > 0 && <span className="font-semibold text-on-surface-variant">Topics:</span>}
            {article.tags.map((tag, i) => (
              <span key={tag} className="inline-flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate({ mode: 'public', route: { view: 'archive', category: 'all', search: tag } })}
                  className="font-semibold text-on-surface hover:text-primary cursor-pointer"
                >
                  {tag}
                </button>
                {i < article.tags.length - 1 && <span className="text-on-surface-variant">·</span>}
              </span>
            ))}
          </div>
          <span className="font-mono text-xs text-on-surface-variant">slug: {article.slug}</span>
        </div>
      </article>

      {relatedStories.length > 0 && (
        <section className="bg-background border-t border-outline-variant">
          <div className="max-w-[1280px] mx-auto px-4 md:px-6 py-12">
            <div className="flex items-baseline justify-between border-b border-outline-variant pb-4 mb-8">
              <h2 className="font-headline text-[26px] font-bold tracking-tight text-on-surface">Related Stories</h2>
              <button
                type="button"
                onClick={() => onNavigate({ mode: 'public', route: { view: 'archive', category: article.category } })}
                className="font-body text-sm font-semibold text-primary hover:text-primary-deep cursor-pointer"
              >
                More in {categoryLabel}
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
              {relatedStories.map((rel) => (
                <button
                  key={rel.id}
                  type="button"
                  onClick={() => onNavigate({ mode: 'public', route: { view: 'article', slug: rel.slug } })}
                  className="group bg-surface border border-outline-variant rounded-sm overflow-hidden flex flex-col h-full text-left hover:border-on-surface-variant transition-colors cursor-pointer"
                >
                  <div className="aspect-[16/10] w-full bg-surface-container overflow-hidden">
                    <MediaImage src={rel.featuredImage} alt={rel.imageAlt} fallbackLabel={rel.title} className="w-full h-full object-cover" />
                  </div>
                  <div className="p-5 flex flex-col flex-1 justify-between gap-4">
                    <header className="flex flex-col gap-1">
                      <span className="font-body text-[11px] font-bold tracking-wider text-primary uppercase">{rel.category}</span>
                      <h3 className="font-headline text-[17px] leading-[23px] font-bold text-on-surface group-hover:text-primary text-balance">{rel.title}</h3>
                    </header>
                    <div className="font-body text-xs text-on-surface-variant tabular-nums">
                      {rel.authorName} · {formatDisplayDate(rel.publishedAt)}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
