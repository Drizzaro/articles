import { ArticleRecord, CategoryRecord, WebsiteSettings } from '../types';

export function buildSitemapXml(
  articles: ArticleRecord[],
  categories: CategoryRecord[],
  settings: WebsiteSettings
): string {
  const baseUrl = settings.siteUrl.replace(/\/$/, '');
  const published = articles.filter((a) => a.status === 'published' && !a.noIndex);

  const staticUrls = [
    { loc: `${baseUrl}/`, priority: '1.0', changefreq: 'daily' },
    { loc: `${baseUrl}/about`, priority: '0.5', changefreq: 'monthly' },
    { loc: `${baseUrl}/contact`, priority: '0.5', changefreq: 'monthly' },
    ...categories.map((c) => ({
      loc: `${baseUrl}/${c.slug}`,
      priority: '0.8',
      changefreq: 'daily',
    })),
  ];

  const articleUrls = published.map((a) => ({
    loc: `${baseUrl}/${a.category}/${a.slug}`,
    lastmod: a.updatedAt.split('T')[0],
    priority: a.featured ? '0.9' : '0.7',
    changefreq: 'weekly',
  }));

  const entries = [
    ...staticUrls.map(
      (u) =>
        `  <url>\n    <loc>${escapeXml(u.loc)}</loc>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
    ),
    ...articleUrls.map(
      (u) =>
        `  <url>\n    <loc>${escapeXml(u.loc)}</loc>\n    <lastmod>${u.lastmod}</lastmod>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
    ),
  ];

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</urlset>`;
}

export function buildRobotsTxt(settings: WebsiteSettings): string {
  const baseUrl = settings.siteUrl.replace(/\/$/, '');
  if (!settings.allowIndexing) {
    return `User-agent: *\nDisallow: /\n`;
  }
  return `User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /api/\n\nSitemap: ${baseUrl}/sitemap.xml\n`;
}

export function buildArticleJsonLd(article: ArticleRecord, settings: WebsiteSettings): object {
  const baseUrl = settings.siteUrl.replace(/\/$/, '');
  const articleUrl = article.canonicalUrl || `${baseUrl}/${article.category}/${article.slug}`;
  return {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: article.seoTitle || article.title,
    description: article.metaDescription || article.excerpt,
    image: [article.ogImage || article.featuredImage],
    datePublished: article.publishedAt,
    dateModified: article.updatedAt,
    author: {
      '@type': 'Person',
      name: article.authorName,
      jobTitle: article.authorRole,
    },
    publisher: {
      '@type': 'Organization',
      name: settings.siteName,
      url: baseUrl,
    },
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': articleUrl,
    },
  };
}

export function buildBreadcrumbJsonLd(
  article: ArticleRecord,
  categoryName: string,
  settings: WebsiteSettings
): object {
  const baseUrl = settings.siteUrl.replace(/\/$/, '');
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Home',
        item: `${baseUrl}/`,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: categoryName,
        item: `${baseUrl}/${article.category}`,
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: article.brandName || article.title,
        item: `${baseUrl}/${article.category}/${article.slug}`,
      },
    ],
  };
}

export function applyDocumentSeo(params: {
  title: string;
  description: string;
  canonical?: string;
  noIndex?: boolean;
  jsonLd?: object[];
}) {
  document.title = params.title;

  const setMeta = (selector: string, attrs: Record<string, string>, content: string) => {
    let el = document.querySelector<HTMLMetaElement>(selector);
    if (!el) {
      el = document.createElement('meta');
      Object.entries(attrs).forEach(([k, v]) => el!.setAttribute(k, v));
      document.head.appendChild(el);
    }
    el.setAttribute('content', content);
  };

  setMeta('meta[name="description"]', { name: 'description' }, params.description);
  setMeta('meta[property="og:title"]', { property: 'og:title' }, params.title);
  setMeta('meta[property="og:description"]', { property: 'og:description' }, params.description);
  setMeta(
    'meta[name="robots"]',
    { name: 'robots' },
    params.noIndex ? 'noindex, nofollow' : 'index, follow'
  );

  if (params.canonical) {
    let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) {
      link = document.createElement('link');
      link.setAttribute('rel', 'canonical');
      document.head.appendChild(link);
    }
    link.setAttribute('href', params.canonical);
  }

  document.querySelectorAll('script[data-pixelo-jsonld="true"]').forEach((n) => n.remove());
  if (params.jsonLd && params.jsonLd.length > 0) {
    params.jsonLd.forEach((schema) => {
      const script = document.createElement('script');
      script.type = 'application/ld+json';
      script.setAttribute('data-pixelo-jsonld', 'true');
      script.textContent = JSON.stringify(schema);
      document.head.appendChild(script);
    });
  }
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}
