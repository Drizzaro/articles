import React, { useEffect, useState } from 'react';
import { ArrowRight, ChevronRight, Lock, Newspaper } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { AppRoute } from '../types';
import { formatDisplayDate } from '../lib/slug';
import { applyDocumentSeo } from '../lib/seo';
import { AuthorAvatar, MediaImage } from '../components/MediaImage';

interface HomePageProps {
  onNavigate: (next: AppRoute) => void;
}

export function HomePage({ onNavigate }: HomePageProps) {
  const { loading, publishedArticles, categories, brands, settings, subscribeNewsletter } = useStore();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [subFeedback, setSubFeedback] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  useEffect(() => {
    applyDocumentSeo({
      title: settings.defaultSeoTitle || settings.siteName,
      description: settings.defaultMetaDescription || settings.tagline,
      canonical: settings.siteUrl,
      noIndex: !settings.allowIndexing,
    });
  }, [settings]);

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setSubFeedback(null);
    try {
      const res = await subscribeNewsletter(email);
      if (!res.ok) {
        setSubFeedback({ type: 'error', text: res.error || 'Please enter a valid email.' });
      } else {
        setSubFeedback({
          type: 'ok',
          text: `Subscribed. You will receive ${settings.siteName} updates at this address.`,
        });
        setEmail('');
      }
    } catch {
      setSubFeedback({ type: 'error', text: 'Could not save subscription right now. Please try again.' });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading && publishedArticles.length === 0) {
    return (
      <div className="max-w-[1280px] mx-auto px-4 md:px-6 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 animate-pulse">
          <div className="lg:col-span-8 flex flex-col gap-4">
            <div className="w-full aspect-[16/9] bg-surface-container rounded-sm" />
            <div className="h-10 w-3/4 bg-surface-container rounded-sm" />
            <div className="h-5 w-full bg-surface-container rounded-sm" />
          </div>
          <div className="lg:col-span-4 flex flex-col gap-4">
            <div className="h-6 w-1/2 bg-surface-container rounded-sm" />
            <div className="h-20 w-full bg-surface-container rounded-sm" />
            <div className="h-20 w-full bg-surface-container rounded-sm" />
            <div className="h-20 w-full bg-surface-container rounded-sm" />
          </div>
        </div>
      </div>
    );
  }

  // Authentic empty state when database has zero published articles
  if (publishedArticles.length === 0) {
    return (
      <>
        <section className="bg-surface border-b border-outline-variant">
          <div className="max-w-2xl mx-auto px-4 md:px-6 py-24 text-center flex flex-col items-center gap-5">
            <span className="inline-flex items-center justify-center w-12 h-12 rounded-sm bg-primary-tint text-primary">
              <Newspaper className="w-6 h-6" aria-hidden="true" />
            </span>
            <h1 className="font-headline font-extrabold text-[32px] leading-[38px] md:text-[40px] md:leading-[46px] tracking-tight text-on-surface text-balance">
              No articles published yet
            </h1>
            <p className="font-body text-[15px] leading-relaxed text-on-surface-variant max-w-md">
              Your database is connected and clean. Sign in to the Admin Studio to configure your site branding, add categories, feature brands, and publish your first article.
            </p>
            <button
              type="button"
              onClick={() => onNavigate({ mode: 'admin', section: 'overview' })}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary text-on-primary text-sm font-semibold rounded hover:bg-primary-deep transition-colors cursor-pointer"
            >
              <Lock className="w-4 h-4" aria-hidden="true" />
              <span>Open Admin Studio</span>
            </button>
          </div>
        </section>

        {brands.length > 0 && (
          <section className="bg-background border-b border-outline-variant">
            <div className="max-w-[1280px] mx-auto px-4 md:px-6 py-12">
              <div className="border-b border-outline-variant pb-4 mb-8">
                <span className="font-body text-[11px] font-bold tracking-wider text-primary uppercase block mb-1">
                  Brand Spotlight
                </span>
                <h2 className="font-headline text-[26px] font-bold text-on-surface">
                  Featured Brands
                </h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
                {brands.map((brand) => (
                  <article
                    key={brand.id}
                    className="bg-surface border border-outline-variant rounded-sm p-6 flex flex-col justify-between gap-4"
                  >
                    <header className="flex flex-col gap-1">
                      <span className="font-body text-[11px] font-bold tracking-wider text-primary uppercase">
                        {brand.sector}
                      </span>
                      <h3 className="font-headline text-[19px] font-bold text-on-surface">
                        {brand.name}
                      </h3>
                    </header>
                    {brand.image && (
                      <MediaImage
                        src={brand.image}
                        alt={brand.imageAlt || brand.name}
                        fallbackLabel={brand.name}
                        className="w-full aspect-[16/9] object-cover rounded-sm border border-outline-variant"
                      />
                    )}
                    <p className="font-body text-[14px] leading-[22px] text-on-surface-variant">
                      {brand.description}
                    </p>
                  </article>
                ))}
              </div>
            </div>
          </section>
        )}

        <section id="newsletter" className="bg-surface">
          <div className="max-w-[1280px] mx-auto px-4 md:px-6 py-12">
            <div className="border border-outline-variant bg-background rounded-sm p-6 md:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-7 flex flex-col gap-2">
                <span className="font-body text-[11px] font-bold tracking-wider text-primary uppercase">
                  {settings.newsletterKicker}
                </span>
                <h2 className="font-headline font-extrabold text-[28px] leading-[34px] tracking-tight text-on-surface text-balance">
                  {settings.newsletterHeading}
                </h2>
                <p className="font-body text-[15px] text-on-surface-variant max-w-prose">
                  {settings.newsletterDescription}
                </p>
              </div>
              <div className="lg:col-span-5">
                <form onSubmit={handleNewsletterSubmit} className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.com"
                    aria-label="Email address"
                    className="flex-1 px-4 py-2.5 bg-surface text-on-surface font-body text-sm border border-outline-variant rounded focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center justify-center px-6 py-2.5 bg-primary text-on-primary font-body text-sm font-semibold rounded border border-primary hover:bg-primary-deep transition-colors whitespace-nowrap disabled:opacity-60 cursor-pointer"
                  >
                    {submitting ? 'Saving...' : settings.newsletterCtaLabel || 'Subscribe'}
                  </button>
                </form>
                {subFeedback && (
                  <p className={`font-body text-xs mt-2 font-medium ${subFeedback.type === 'ok' ? 'text-success' : 'text-error'}`}>
                    {subFeedback.text}
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>
      </>
    );
  }

  const leadArticle = publishedArticles.find((a) => a.featured) || publishedArticles[0];
  const restArticles = publishedArticles.filter((a) => a.id !== leadArticle.id);

  const trendingArticles = [
    ...restArticles.filter((a) => typeof a.trendingRank === 'number'),
  ].sort((a, b) => (a.trendingRank || 99) - (b.trendingRank || 99));

  const finalTrending = (
    trendingArticles.length >= 4
      ? trendingArticles
      : [
          ...trendingArticles,
          ...restArticles.filter((a) => !trendingArticles.some((t) => t.id === a.id)),
        ]
  ).slice(0, 4);

  const latestGrid = restArticles.slice(0, 3);

  const primaryCat = categories[0];
  const secondaryCat = categories[1];
  const primaryCatArticles = primaryCat
    ? publishedArticles.filter((a) => a.category === primaryCat.slug).slice(0, 3)
    : [];
  const secondaryCatFeatured = secondaryCat
    ? publishedArticles.find((a) => a.category === secondaryCat.slug)
    : undefined;

  return (
    <>
      {/* Featured Hero Section + Trending Sidebar */}
      <section className="border-b border-outline-variant bg-surface">
        <div className="max-w-[1280px] mx-auto px-4 md:px-6 py-6 md:py-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <article className={finalTrending.length > 0 ? 'lg:col-span-8 flex flex-col gap-4' : 'lg:col-span-12 flex flex-col gap-4'}>
              <button
                type="button"
                onClick={() =>
                  onNavigate({
                    mode: 'public',
                    route: { view: 'article', slug: leadArticle.slug },
                  })
                }
                className="group block w-full overflow-hidden rounded-sm border border-outline-variant bg-surface-container cursor-pointer text-left"
              >
                <MediaImage
                  src={leadArticle.featuredImage}
                  alt={leadArticle.imageAlt}
                  fallbackLabel={leadArticle.title}
                  className="w-full aspect-[16/9] object-cover group-hover:scale-[1.01] transition-transform duration-200"
                />
              </button>
              <div className="flex flex-col gap-2.5 pt-1">
                <div className="flex items-center gap-2 text-xs font-body">
                  <span className="font-bold tracking-wider uppercase text-primary">
                    Featured · {leadArticle.category}
                  </span>
                  <span className="text-on-surface-variant" aria-hidden="true">·</span>
                  <span className="text-on-surface-variant tabular-nums">
                    {leadArticle.readTimeMinutes} min read
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onNavigate({
                      mode: 'public',
                      route: { view: 'article', slug: leadArticle.slug },
                    })
                  }
                  className="group text-left cursor-pointer"
                >
                  <h1 className="font-headline font-extrabold text-[32px] leading-[38px] md:text-[46px] md:leading-[52px] tracking-[-0.8px] md:tracking-[-1.1px] text-on-surface group-hover:text-primary transition-colors text-balance">
                    {leadArticle.title}
                  </h1>
                </button>
                <p className="font-body text-[17px] leading-[28px] text-on-surface-variant max-w-prose text-pretty">
                  {leadArticle.excerpt}
                </p>
                <div className="flex items-center gap-2.5 pt-1 text-on-surface-variant">
                  <AuthorAvatar name={leadArticle.authorName} size="sm" />
                  <span className="font-body text-xs font-semibold text-on-surface">
                    {leadArticle.authorName}
                  </span>
                  <span aria-hidden="true">·</span>
                  <time dateTime={leadArticle.publishedAt} className="font-body text-xs tabular-nums">
                    {formatDisplayDate(leadArticle.publishedAt)}
                  </time>
                </div>
              </div>
            </article>

            {finalTrending.length > 0 && (
              <aside className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-outline-variant pt-6 lg:pt-0 lg:pl-8 flex flex-col gap-4">
                <div className="flex items-center justify-between border-b border-on-surface pb-2">
                  <h2 className="font-headline text-[17px] font-bold tracking-tight text-on-surface">
                    Trending Stories
                  </h2>
                  <span className="font-body text-xs font-semibold text-on-surface-variant">
                    Latest
                  </span>
                </div>
                <ol className="divide-y divide-outline-variant flex flex-col">
                  {finalTrending.map((story, idx) => (
                    <li key={story.id} className="py-4 first:pt-0 last:pb-0">
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate({
                            mode: 'public',
                            route: { view: 'article', slug: story.slug },
                          })
                        }
                        className="group flex items-start gap-4 text-left w-full cursor-pointer"
                      >
                        <span className="font-headline text-[22px] font-bold text-primary tabular-nums leading-none pt-0.5 shrink-0">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <div className="flex flex-col gap-1 min-w-0">
                          <span className="font-body text-[11px] font-bold tracking-wider uppercase text-primary">
                            {story.category}
                          </span>
                          <h3 className="font-headline text-[16px] leading-[22px] font-bold text-on-surface group-hover:text-primary transition-colors text-balance">
                            {story.title}
                          </h3>
                          <span className="font-body text-xs text-on-surface-variant tabular-nums">
                            {story.authorName} · {formatDisplayDate(story.publishedAt)}
                          </span>
                        </div>
                      </button>
                    </li>
                  ))}
                </ol>
              </aside>
            )}
          </div>
        </div>
      </section>

      {/* Latest Articles Grid */}
      {latestGrid.length > 0 && (
        <section className="bg-background border-b border-outline-variant">
          <div className="max-w-[1280px] mx-auto px-4 md:px-6 py-12">
            <div className="flex items-baseline justify-between border-b border-outline-variant pb-4 mb-8">
              <h2 className="font-headline text-[26px] md:text-[28px] font-bold tracking-tight text-on-surface">
                Latest Articles
              </h2>
              <button
                type="button"
                onClick={() =>
                  onNavigate({ mode: 'public', route: { view: 'archive', category: 'all' } })
                }
                className="inline-flex items-center gap-1 font-body text-sm font-semibold text-primary hover:text-primary-deep transition-colors cursor-pointer"
              >
                <span>View All Stories</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
              {latestGrid.map((article) => (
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
                      <h3 className="font-headline text-[18px] leading-[24px] font-bold text-on-surface group-hover:text-primary transition-colors text-balance">
                        {article.title}
                      </h3>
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
          </div>
        </section>
      )}

      {/* Dynamic Category Split Sections */}
      {(primaryCatArticles.length > 0 || secondaryCatFeatured) && (
        <section className="bg-surface border-b border-outline-variant">
          <div className="max-w-[1280px] mx-auto px-4 md:px-6 py-12">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
              {primaryCat && primaryCatArticles.length > 0 && (
                <div className="flex flex-col gap-4">
                  <div className="flex items-baseline justify-between border-b-2 border-primary pb-2">
                    <h2 className="font-headline text-[22px] font-bold text-on-surface">
                      {primaryCat.name}
                    </h2>
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate({
                          mode: 'public',
                          route: { view: 'archive', category: primaryCat.slug },
                        })
                      }
                      className="font-body text-xs font-semibold text-primary hover:text-primary-deep cursor-pointer"
                    >
                      More {primaryCat.name}
                    </button>
                  </div>
                  <div className="divide-y divide-outline-variant flex flex-col">
                    {primaryCatArticles.map((art) => (
                      <button
                        key={art.id}
                        type="button"
                        onClick={() =>
                          onNavigate({
                            mode: 'public',
                            route: { view: 'article', slug: art.slug },
                          })
                        }
                        className="group py-4 flex items-center justify-between gap-4 text-left cursor-pointer"
                      >
                        <div className="flex flex-col gap-1 min-w-0">
                          <h3 className="font-headline text-[16px] leading-[22px] font-bold text-on-surface group-hover:text-primary transition-colors text-balance">
                            {art.title}
                          </h3>
                          <span className="font-body text-xs text-on-surface-variant tabular-nums">
                            {art.authorName} · {formatDisplayDate(art.publishedAt)}
                          </span>
                        </div>
                        <ChevronRight className="w-5 h-5 text-on-surface-variant group-hover:text-primary shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {secondaryCat && secondaryCatFeatured && (
                <div className="flex flex-col gap-4">
                  <div className="flex items-baseline justify-between border-b-2 border-on-surface pb-2">
                    <h2 className="font-headline text-[22px] font-bold text-on-surface">
                      {secondaryCat.name}
                    </h2>
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate({
                          mode: 'public',
                          route: { view: 'archive', category: secondaryCat.slug },
                        })
                      }
                      className="font-body text-xs font-semibold text-primary hover:text-primary-deep cursor-pointer"
                    >
                      More {secondaryCat.name}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate({
                        mode: 'public',
                        route: { view: 'article', slug: secondaryCatFeatured.slug },
                      })
                    }
                    className="group grid grid-cols-1 sm:grid-cols-12 gap-4 items-center border border-outline-variant rounded-sm p-4 hover:border-on-surface-variant transition-colors text-left cursor-pointer"
                  >
                    <div className="sm:col-span-5 aspect-[16/10] overflow-hidden rounded-sm bg-surface-container">
                      <MediaImage
                        src={secondaryCatFeatured.featuredImage}
                        alt={secondaryCatFeatured.imageAlt}
                        fallbackLabel={secondaryCatFeatured.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="sm:col-span-7 flex flex-col gap-1.5">
                      <span className="font-body text-[11px] font-bold tracking-wider text-primary uppercase">
                        {secondaryCatFeatured.category}
                      </span>
                      <h3 className="font-headline text-[18px] leading-[24px] font-bold text-on-surface group-hover:text-primary transition-colors text-balance">
                        {secondaryCatFeatured.title}
                      </h3>
                      <p className="font-body text-[13px] leading-[20px] text-on-surface-variant line-clamp-3">
                        {secondaryCatFeatured.excerpt}
                      </p>
                    </div>
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Featured Brands Spotlight (100% from Firestore) */}
      {brands.length > 0 && (
        <section className="bg-background border-b border-outline-variant">
          <div className="max-w-[1280px] mx-auto px-4 md:px-6 py-12">
            <div className="flex items-end justify-between border-b border-outline-variant pb-4 mb-8 gap-4">
              <div>
                <span className="font-body text-[11px] font-bold tracking-wider text-primary uppercase block mb-1">
                  Brand Spotlight
                </span>
                <h2 className="font-headline text-[26px] md:text-[28px] font-bold tracking-tight text-on-surface">
                  Featured Brands
                </h2>
              </div>
              <button
                type="button"
                onClick={() =>
                  onNavigate({ mode: 'public', route: { view: 'archive', category: 'all' } })
                }
                className="font-body text-sm font-semibold text-primary hover:text-primary-deep whitespace-nowrap cursor-pointer"
              >
                Explore All
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
              {brands.map((brand) => (
                <article
                  key={brand.id}
                  className="bg-surface border border-outline-variant rounded-sm p-6 flex flex-col justify-between gap-4"
                >
                  <header className="flex flex-col gap-1">
                    <span className="font-body text-[11px] font-bold tracking-wider text-primary uppercase">
                      {brand.sector}
                    </span>
                    <h3 className="font-headline text-[19px] font-bold text-on-surface">
                      {brand.name}
                    </h3>
                  </header>
                  <div className="flex flex-col gap-3">
                    {brand.image && (
                      <MediaImage
                        src={brand.image}
                        alt={brand.imageAlt || brand.name}
                        fallbackLabel={brand.name}
                        className="w-full aspect-[16/9] object-cover rounded-sm border border-outline-variant"
                      />
                    )}
                    <p className="font-body text-[14px] leading-[22px] text-on-surface-variant text-pretty">
                      {brand.description}
                    </p>
                  </div>
                  <footer className="pt-3 border-t border-outline-variant flex items-center justify-between">
                    <span className="font-body text-xs text-on-surface-variant tabular-nums">
                      {typeof brand.storyCount === 'number' ? `${brand.storyCount} stories` : brand.category}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate({
                          mode: 'public',
                          route: {
                            view: 'archive',
                            category: 'all',
                            search: brand.searchQuery,
                          },
                        })
                      }
                      className="font-body text-sm font-semibold text-primary hover:text-primary-deep cursor-pointer"
                    >
                      Read Coverage
                    </button>
                  </footer>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Customizable Newsletter Subscription Section */}
      <section id="newsletter" className="bg-surface">
        <div className="max-w-[1280px] mx-auto px-4 md:px-6 py-12">
          <div className="border border-outline-variant bg-background rounded-sm p-6 md:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-7 flex flex-col gap-2">
              <span className="font-body text-[11px] font-bold tracking-wider text-primary uppercase">
                {settings.newsletterKicker}
              </span>
              <h2 className="font-headline font-extrabold text-[28px] leading-[34px] md:text-[34px] md:leading-[40px] tracking-tight text-on-surface text-balance">
                {settings.newsletterHeading}
              </h2>
              <p className="font-body text-[15px] text-on-surface-variant max-w-prose">
                {settings.newsletterDescription}
              </p>
            </div>
            <div className="lg:col-span-5">
              <form onSubmit={handleNewsletterSubmit} className="flex flex-col sm:flex-row gap-2">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  aria-label="Email address"
                  className="flex-1 px-4 py-2.5 bg-surface text-on-surface font-body text-sm border border-outline-variant rounded placeholder:text-on-surface-variant focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center justify-center px-6 py-2.5 bg-primary text-on-primary font-body text-sm font-semibold rounded border border-primary hover:bg-primary-deep transition-colors whitespace-nowrap disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Saving...' : settings.newsletterCtaLabel || 'Subscribe'}
                </button>
              </form>
              {subFeedback && (
                <p
                  className={`font-body text-xs mt-2 font-medium ${
                    subFeedback.type === 'ok' ? 'text-success' : 'text-error'
                  }`}
                >
                  {subFeedback.text}
                </p>
              )}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
