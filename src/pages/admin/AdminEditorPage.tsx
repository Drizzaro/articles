import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Bold,
  CheckCircle2,
  ExternalLink,
  Eye,
  Globe,
  Image as ImageIcon,
  Italic,
  Link2,
  Loader2,
  Quote,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { AppRoute } from '../../types';
import { generateSlug } from '../../lib/slug';
import { MediaImage } from '../../components/MediaImage';

interface AdminEditorPageProps {
  editingArticleId?: string | null;
  onNavigate: (next: AppRoute) => void;
}

export function AdminEditorPage({ editingArticleId, onNavigate }: AdminEditorPageProps) {
  const {
    articles,
    categories,
    media,
    settings,
    saveArticle,
    unpublishArticle,
    addMediaAsset,
    isSlugAvailable,
  } = useStore();

  const existing = editingArticleId ? articles.find((a) => a.id === editingArticleId) : undefined;
  const baseUrl = settings.siteUrl.replace(/\/$/, '');

  const [articleId, setArticleId] = useState<string | undefined>(existing?.id);
  const [title, setTitle] = useState(existing?.title ?? '');
  const [slug, setSlug] = useState(existing?.slug ?? '');
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(Boolean(existing));
  const [brandName, setBrandName] = useState(existing?.brandName ?? '');
  const [category, setCategory] = useState(existing?.category ?? (categories[0]?.slug || 'general'));
  const [authorName, setAuthorName] = useState(existing?.authorName ?? '');
  const [authorRole, setAuthorRole] = useState(existing?.authorRole ?? 'Editor');
  const [publishedAt, setPublishedAt] = useState(
    existing?.publishedAt ?? new Date().toISOString().split('T')[0]
  );
  const [excerpt, setExcerpt] = useState(existing?.excerpt ?? '');
  const [content, setContent] = useState(existing?.content ?? '');
  const [featuredImage, setFeaturedImage] = useState(existing?.featuredImage ?? '');
  const [imageAlt, setImageAlt] = useState(existing?.imageAlt ?? '');
  const [imageCaption, setImageCaption] = useState(existing?.imageCaption ?? '');
  const [tagsText, setTagsText] = useState((existing?.tags || []).join(', '));
  const [featured, setFeatured] = useState(Boolean(existing?.featured));
  const [trendingRankText, setTrendingRankText] = useState(
    typeof existing?.trendingRank === 'number' ? String(existing.trendingRank) : ''
  );
  const [status, setStatus] = useState<'draft' | 'published'>(existing?.status ?? 'draft');

  // SEO fields
  const [seoTitle, setSeoTitle] = useState(existing?.seoTitle ?? '');
  const [metaDescription, setMetaDescription] = useState(existing?.metaDescription ?? '');
  const [seoKeywords, setSeoKeywords] = useState(existing?.seoKeywords ?? '');
  const [canonicalUrl, setCanonicalUrl] = useState(existing?.canonicalUrl ?? '');
  const [ogTitle, setOgTitle] = useState(existing?.ogTitle ?? '');
  const [ogDescription, setOgDescription] = useState(existing?.ogDescription ?? '');
  const [noIndex, setNoIndex] = useState(Boolean(existing?.noIndex));

  const [saving, setSaving] = useState(false);
  const [savingMedia, setSavingMedia] = useState(false);
  const [banner, setBanner] = useState<{
    type: 'success' | 'error';
    text: string;
    liveSlug?: string;
    redirectNote?: string;
  } | null>(null);
  const [showMediaPicker, setShowMediaPicker] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const target = editingArticleId ? articles.find((a) => a.id === editingArticleId) : undefined;
    if (target) {
      setArticleId(target.id);
      setTitle(target.title);
      setSlug(target.slug);
      setSlugManuallyEdited(true);
      setBrandName(target.brandName);
      setCategory(target.category);
      setAuthorName(target.authorName);
      setAuthorRole(target.authorRole || 'Editor');
      setPublishedAt(target.publishedAt);
      setExcerpt(target.excerpt);
      setContent(target.content);
      setFeaturedImage(target.featuredImage);
      setImageAlt(target.imageAlt);
      setImageCaption(target.imageCaption || '');
      setTagsText((target.tags || []).join(', '));
      setFeatured(Boolean(target.featured));
      setTrendingRankText(typeof target.trendingRank === 'number' ? String(target.trendingRank) : '');
      setStatus(target.status);
      setSeoTitle(target.seoTitle);
      setMetaDescription(target.metaDescription);
      setSeoKeywords(target.seoKeywords);
      setCanonicalUrl(target.canonicalUrl);
      setOgTitle(target.ogTitle);
      setOgDescription(target.ogDescription);
      setNoIndex(Boolean(target.noIndex));
    } else {
      setArticleId(undefined);
      setTitle('');
      setSlug('');
      setSlugManuallyEdited(false);
      setBrandName('');
      setCategory(categories[0]?.slug || 'general');
      setAuthorName('');
      setAuthorRole('Editor');
      setPublishedAt(new Date().toISOString().split('T')[0]);
      setExcerpt('');
      setContent('');
      setFeaturedImage('');
      setImageAlt('');
      setImageCaption('');
      setTagsText('');
      setFeatured(false);
      setTrendingRankText('');
      setStatus('draft');
      setSeoTitle('');
      setMetaDescription('');
      setSeoKeywords('');
      setCanonicalUrl('');
      setOgTitle('');
      setOgDescription('');
      setNoIndex(false);
    }
    setBanner(null);
  }, [editingArticleId]);

  const effectiveSlug = slug.trim() || generateSlug(title, true);
  const previewFullUrl = `${baseUrl}/${category}/${effectiveSlug || 'your-article-slug'}`;
  const slugConflict =
    effectiveSlug.length > 0 && !isSlugAvailable(effectiveSlug, articleId);
  const effectiveSeoTitle =
    seoTitle.trim() ||
    (title.trim() ? `${title.trim()} | ${settings.siteName}` : `Untitled Article | ${settings.siteName}`);
  const effectiveMetaDesc =
    metaDescription.trim() ||
    excerpt.trim() ||
    'Add a meta description to preview how this article appears in search results.';

  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (!slugManuallyEdited) {
      const nextSlug = generateSlug(val, true);
      setSlug(nextSlug);
      setCanonicalUrl(`${baseUrl}/${category}/${nextSlug}`);
    }
  };

  const handleRegenerateSlug = () => {
    const nextSlug = generateSlug(title, true);
    setSlugManuallyEdited(false);
    setSlug(nextSlug);
    setCanonicalUrl(`${baseUrl}/${category}/${nextSlug}`);
  };

  const handleCategoryChange = (nextCat: string) => {
    setCategory(nextCat);
    setCanonicalUrl(`${baseUrl}/${nextCat}/${effectiveSlug}`);
  };

  const handleSaveUrlToLibrary = async () => {
    const url = featuredImage.trim();
    if (!url) {
      setBanner({ type: 'error', text: 'Enter an HTTPS or / image URL first.' });
      return;
    }
    setSavingMedia(true);
    try {
      const nameGuess = url.split('/').pop()?.split('?')[0] || 'editorial-image';
      const res = await addMediaAsset({
        name: nameGuess,
        url,
        alt: imageAlt || title || nameGuess,
        mimeType: url.endsWith('.png') ? 'image/png' : url.endsWith('.webp') ? 'image/webp' : 'image/jpeg',
        sizeBytes: 0,
      });
      if (!res.ok) {
        setBanner({ type: 'error', text: res.error || 'Could not save URL to Media Library.' });
      } else {
        setBanner({ type: 'success', text: 'Image URL saved to Media Library.' });
      }
    } finally {
      setSavingMedia(false);
    }
  };

  const insertFormatting = (snippet: string) => {
    const el = textareaRef.current;
    if (!el) {
      setContent((prev) => `${prev}\n\n${snippet}`);
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = content.slice(start, end);
    let inserted = snippet;
    if (snippet === 'BOLD') inserted = `**${selected || 'bold text'}**`;
    else if (snippet === 'ITALIC') inserted = `*${selected || 'italic text'}*`;
    else if (snippet === 'H2') inserted = `\n\n## ${selected || 'Section Heading'}\n\n`;
    else if (snippet === 'H3') inserted = `\n\n### ${selected || 'Subheading'}\n\n`;
    else if (snippet === 'QUOTE')
      inserted = `\n\n> "${selected || 'Notable quote from founder or executive.'}" — Speaker Name\n\n`;
    else if (snippet === 'IMAGE')
      inserted = `\n\n![${imageAlt || 'Inline editorial image'}](${featuredImage || 'https://example.com/image.jpg'})\n\n`;

    const next = content.slice(0, start) + inserted + content.slice(end);
    setContent(next);
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + inserted.length, start + inserted.length);
    }, 0);
  };

  const handleSave = async (targetStatus: 'draft' | 'published') => {
    setSaving(true);
    setBanner(null);

    const parsedRank = trendingRankText.trim() ? Number(trendingRankText.trim()) : undefined;
    if (parsedRank !== undefined && (!Number.isInteger(parsedRank) || parsedRank < 1 || parsedRank > 99)) {
      setBanner({ type: 'error', text: 'Trending Rank must be a whole number between 1 and 99 (or blank).' });
      setSaving(false);
      return;
    }

    try {
      const res = await saveArticle({
        id: articleId,
        title,
        slug: effectiveSlug,
        brandName,
        category,
        authorName,
        authorRole,
        excerpt,
        content,
        featuredImage,
        imageAlt: imageAlt || title,
        imageCaption,
        status: targetStatus,
        featured,
        trendingRank: parsedRank,
        tags: tagsText
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        publishedAt,
        seoTitle: seoTitle.trim() || `${title.trim()} | ${settings.siteName}`,
        metaDescription: metaDescription.trim() || excerpt.trim(),
        seoKeywords,
        canonicalUrl: canonicalUrl.trim() || `${baseUrl}/${category}/${effectiveSlug}`,
        ogTitle: ogTitle.trim() || title.trim(),
        ogDescription: ogDescription.trim() || excerpt.trim(),
        ogImage: featuredImage,
        noIndex,
      });

      if (res.error || !res.article) {
        setBanner({ type: 'error', text: res.error || 'Could not save article.' });
        return;
      }

      setArticleId(res.article.id);
      setSlug(res.article.slug);
      setStatus(res.article.status);
      setCanonicalUrl(res.article.canonicalUrl);

      if (targetStatus === 'published') {
        setBanner({
          type: 'success',
          text: 'Published! Article is now live on the homepage, category archive, and sitemap.xml.',
          liveSlug: res.article.slug,
          redirectNote: res.redirectCreated
            ? `301 redirect registered: /${res.redirectCreated.fromCategory}/${res.redirectCreated.fromSlug} → /${res.redirectCreated.toCategory}/${res.redirectCreated.toSlug}`
            : undefined,
        });
      } else {
        setBanner({
          type: 'success',
          text: 'Draft saved securely. Draft articles stay hidden from public pages until published.',
        });
      }
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to save article.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleUnpublish = async () => {
    if (!articleId) return;
    setSaving(true);
    try {
      await unpublishArticle(articleId);
      setStatus('draft');
      setBanner({ type: 'success', text: 'Article moved back to drafts.' });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not unpublish article.',
      });
    } finally {
      setSaving(false);
    }
  };

  const categoryOptions = categories.length
    ? categories
    : [{ id: 'fallback', name: 'General', slug: 'general', description: '', order: 0 }];

  return (
    <div className="flex flex-col flex-1">
      {/* Sticky Editor Action Bar */}
      <header className="sticky top-0 z-30 min-h-16 bg-surface border-b border-outline-variant px-4 md:px-8 flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <h1 className="font-headline text-[18px] font-bold text-on-surface truncate">
            {articleId ? 'Edit Article' : 'Article Editor'}
          </h1>
          <span
            className={`hidden sm:inline-flex items-center px-2 py-0.5 rounded-sm text-[11px] font-bold ${
              status === 'published'
                ? 'bg-success-container text-on-success-container'
                : 'bg-warning-container text-on-warning-container'
            }`}
          >
            {status === 'published' ? 'Published' : 'Draft'}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {articleId && (
            <button
              type="button"
              onClick={() =>
                onNavigate({ mode: 'public', route: { view: 'article', slug: effectiveSlug } })
              }
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-2 bg-surface text-on-surface rounded border border-outline-variant hover:bg-surface-container-low text-xs font-semibold cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Preview</span>
            </button>
          )}
          {status === 'published' && articleId && (
            <button
              type="button"
              disabled={saving}
              onClick={handleUnpublish}
              className="hidden sm:inline-flex items-center px-3 py-2 bg-surface text-on-surface-variant hover:text-error rounded border border-outline-variant text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              Unpublish
            </button>
          )}
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave('draft')}
            className="inline-flex items-center justify-center gap-1.5 px-3 md:px-4 py-2 bg-surface text-on-surface rounded border border-outline-variant hover:bg-surface-container-low text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-50 cursor-pointer"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>Save Draft</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave('published')}
            className="inline-flex items-center justify-center gap-1.5 px-3 md:px-4 py-2 bg-primary text-on-primary rounded border border-primary hover:bg-primary-deep text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-50 cursor-pointer"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{status === 'published' ? 'Update Live' : 'Publish Article'}</span>
          </button>
        </div>
      </header>

      {/* Banner Notification */}
      {banner && (
        <div
          className={`mx-4 md:mx-8 mt-6 px-4 py-3 rounded-sm border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs ${
            banner.type === 'success'
              ? 'bg-success-container text-on-success-container border-success/20'
              : 'bg-error-container text-on-error-container border-error/20'
          }`}
        >
          <div className="flex flex-col gap-0.5">
            <div className="flex items-center gap-2 font-semibold">
              {banner.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{banner.text}</span>
            </div>
            {banner.redirectNote && (
              <span className="font-mono text-[11px] opacity-90 pl-6">{banner.redirectNote}</span>
            )}
          </div>
          {banner.liveSlug && (
            <button
              type="button"
              onClick={() =>
                onNavigate({ mode: 'public', route: { view: 'article', slug: banner.liveSlug! } })
              }
              className="inline-flex items-center gap-1 font-bold underline whitespace-nowrap cursor-pointer"
            >
              <span>View Published Article</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Two-Column Workspace */}
      <main className="p-4 md:p-8 grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left Column: Article Content & Core Fields */}
        <div className="xl:col-span-7 flex flex-col gap-6">
          <section className="bg-surface border border-outline-variant rounded p-6 flex flex-col gap-4">
            <h2 className="font-headline text-[18px] font-bold text-on-surface border-b border-outline-variant pb-2">
              Story Details
            </h2>

            <label className="flex flex-col gap-1.5">
              <span className="font-body text-xs font-semibold text-on-surface">
                Article Title *
              </span>
              <input
                type="text"
                value={title}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder="Write a clear, factual headline"
                className="w-full px-3.5 py-2.5 bg-surface text-on-surface font-headline text-[18px] font-bold border border-outline-variant rounded focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="editor-slug" className="font-body text-xs font-semibold text-on-surface">
                  URL Slug (Auto-generated, editable)
                </label>
                <button
                  type="button"
                  onClick={handleRegenerateSlug}
                  className="font-body text-[11px] font-bold text-primary hover:text-primary-deep cursor-pointer"
                >
                  Regenerate from title
                </button>
              </div>
              <div
                className={`flex items-center border rounded overflow-hidden focus-within:ring-1 ${
                  slugConflict
                    ? 'border-error focus-within:border-error focus-within:ring-error'
                    : 'border-outline-variant focus-within:border-primary focus-within:ring-primary'
                }`}
              >
                <span className="px-3 py-2 bg-surface-container-low text-on-surface-variant font-mono text-xs border-r border-outline-variant whitespace-nowrap">
                  /{category}/
                </span>
                <input
                  id="editor-slug"
                  type="text"
                  value={slug}
                  onChange={(e) => {
                    setSlugManuallyEdited(true);
                    const next = e.target.value;
                    setSlug(next);
                    setCanonicalUrl(`${baseUrl}/${category}/${generateSlug(next, false)}`);
                  }}
                  placeholder="auto-generated-url-slug"
                  className="flex-1 px-3 py-2 bg-surface text-on-surface font-mono text-xs border-0 focus:ring-0 focus:outline-none"
                />
              </div>
              {slugConflict && (
                <span className="text-xs text-error font-medium">
                  This slug is already taken by another article.
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="font-body text-xs font-semibold text-on-surface">Brand Name</span>
                <input
                  type="text"
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  placeholder="Featured brand or company"
                  className="w-full px-3 py-2 bg-surface text-on-surface text-sm border border-outline-variant rounded focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-body text-xs font-semibold text-on-surface">
                  Article Category
                </span>
                <select
                  value={category}
                  onChange={(e) => handleCategoryChange(e.target.value)}
                  className="w-full px-3 py-2 bg-surface text-on-surface text-sm border border-outline-variant rounded focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                >
                  {categoryOptions.map((c) => (
                    <option key={c.id} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                  {!categoryOptions.some((c) => c.slug === category) && (
                    <option value={category}>{category}</option>
                  )}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="font-body text-xs font-semibold text-on-surface">Author Name</span>
                <input
                  type="text"
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  placeholder="Editor name"
                  className="w-full px-3 py-2 bg-surface text-on-surface text-sm border border-outline-variant rounded focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-body text-xs font-semibold text-on-surface">Author Role</span>
                <input
                  type="text"
                  value={authorRole}
                  onChange={(e) => setAuthorRole(e.target.value)}
                  placeholder="Chief Editor"
                  className="w-full px-3 py-2 bg-surface text-on-surface text-sm border border-outline-variant rounded focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-body text-xs font-semibold text-on-surface">
                  Publication Date
                </span>
                <input
                  type="date"
                  value={publishedAt}
                  onChange={(e) => setPublishedAt(e.target.value)}
                  className="w-full px-3 py-2 bg-surface text-on-surface text-sm border border-outline-variant rounded focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none tabular-nums"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
              <label className="sm:col-span-6 flex flex-col gap-1.5">
                <span className="font-body text-xs font-semibold text-on-surface">
                  Topics / Tags (comma-separated, max 10)
                </span>
                <input
                  type="text"
                  value={tagsText}
                  onChange={(e) => setTagsText(e.target.value)}
                  placeholder="Startups, Technology, India"
                  className="w-full px-3 py-2 bg-surface text-on-surface text-sm border border-outline-variant rounded focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>
              <label className="sm:col-span-2 flex flex-col gap-1.5">
                <span className="font-body text-xs font-semibold text-on-surface">
                  Trending #
                </span>
                <input
                  type="number"
                  min={1}
                  max={99}
                  value={trendingRankText}
                  onChange={(e) => setTrendingRankText(e.target.value)}
                  placeholder="—"
                  className="w-full px-3 py-2 bg-surface text-on-surface text-sm border border-outline-variant rounded focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none tabular-nums"
                />
              </label>
              <label className="sm:col-span-4 flex items-center gap-2.5 pt-5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={featured}
                  onChange={(e) => setFeatured(e.target.checked)}
                  className="w-4 h-4 accent-primary rounded border-outline-variant"
                />
                <span className="font-body text-xs font-semibold text-on-surface">
                  Pin as Lead Story
                </span>
              </label>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="font-body text-xs font-semibold text-on-surface">
                Short Description / Excerpt
              </span>
              <textarea
                rows={3}
                value={excerpt}
                onChange={(e) => setExcerpt(e.target.value)}
                placeholder="Write a crisp 1–2 sentence editorial deck..."
                className="w-full px-3 py-2 bg-surface text-on-surface text-sm border border-outline-variant rounded focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>
          </section>

          {/* Featured Image URL & Media Picker */}
          <section className="bg-surface border border-outline-variant rounded p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-outline-variant pb-2">
              <h2 className="font-headline text-[18px] font-bold text-on-surface">
                Featured Image
              </h2>
              <span className="font-body text-xs text-on-surface-variant">
                HTTPS URL or /src/assets/images/…
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
              <div className="sm:col-span-5 aspect-[16/10] rounded-sm overflow-hidden border border-outline-variant bg-surface-container">
                <MediaImage
                  src={featuredImage}
                  alt={imageAlt || 'Featured preview'}
                  fallbackLabel="No image URL"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="sm:col-span-7 flex flex-col gap-3">
                <label className="flex flex-col gap-1">
                  <span className="font-body text-xs font-semibold text-on-surface">
                    Image URL (HTTPS or site-relative path)
                  </span>
                  <input
                    type="text"
                    value={featuredImage}
                    onChange={(e) => setFeaturedImage(e.target.value)}
                    placeholder="https://example.com/photo.jpg"
                    className="w-full px-3 py-1.5 bg-surface text-on-surface font-mono text-xs border border-outline-variant rounded focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                  />
                </label>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={savingMedia || !featuredImage.trim()}
                    onClick={handleSaveUrlToLibrary}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-surface-container-low border border-outline-variant rounded text-xs font-semibold text-on-surface hover:border-primary hover:text-primary disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{savingMedia ? 'Saving…' : 'Save URL to Library'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowMediaPicker((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-surface border border-outline-variant rounded text-xs font-semibold text-on-surface hover:border-primary transition-colors cursor-pointer"
                  >
                    <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Choose from Library ({media.length})</span>
                  </button>
                </div>

                <label className="flex flex-col gap-1">
                  <span className="font-body text-xs font-semibold text-on-surface">
                    Image Alt Text
                  </span>
                  <input
                    type="text"
                    value={imageAlt}
                    onChange={(e) => setImageAlt(e.target.value)}
                    placeholder="Describe the photograph for accessibility and SEO"
                    className="w-full px-3 py-1.5 bg-surface text-on-surface text-xs border border-outline-variant rounded focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-body text-xs font-semibold text-on-surface">
                    Caption (optional)
                  </span>
                  <input
                    type="text"
                    value={imageCaption}
                    onChange={(e) => setImageCaption(e.target.value)}
                    placeholder="Photo credit or caption"
                    className="w-full px-3 py-1.5 bg-surface text-on-surface text-xs border border-outline-variant rounded focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                  />
                </label>
              </div>
            </div>

            {showMediaPicker && (
              <div className="pt-3 border-t border-outline-variant">
                {media.length === 0 ? (
                  <p className="text-xs text-on-surface-variant">
                    Your Media Library is empty. Enter an image URL above and click &ldquo;Save URL
                    to Library&rdquo;, or add assets under Media Library.
                  </p>
                ) : (
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {media.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setFeaturedImage(m.url);
                          setImageAlt(m.alt);
                          setShowMediaPicker(false);
                        }}
                        className={`aspect-[16/10] rounded-sm overflow-hidden border-2 cursor-pointer ${
                          featuredImage === m.url
                            ? 'border-primary'
                            : 'border-transparent hover:border-outline'
                        }`}
                        title={m.name}
                      >
                        <img src={m.url} alt={m.alt} className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Rich Article Content Editor */}
          <section className="bg-surface border border-outline-variant rounded overflow-hidden flex flex-col">
            <div className="px-4 md:px-6 py-3 bg-surface-container-low border-b border-outline-variant flex flex-wrap items-center justify-between gap-2">
              <span className="font-headline text-sm font-bold text-on-surface">
                Article Content Editor
              </span>
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => insertFormatting('H2')}
                  aria-label="Insert Heading 2"
                  className="px-2.5 h-8 bg-surface border border-outline-variant rounded-sm font-headline text-xs font-bold text-on-surface hover:border-primary cursor-pointer"
                >
                  H2
                </button>
                <button
                  type="button"
                  onClick={() => insertFormatting('H3')}
                  aria-label="Insert Heading 3"
                  className="px-2.5 h-8 bg-surface border border-outline-variant rounded-sm font-headline text-xs font-bold text-on-surface hover:border-primary cursor-pointer"
                >
                  H3
                </button>
                <button
                  type="button"
                  onClick={() => insertFormatting('BOLD')}
                  aria-label="Bold"
                  className="w-8 h-8 inline-flex items-center justify-center bg-surface border border-outline-variant rounded-sm text-on-surface hover:border-primary cursor-pointer"
                >
                  <Bold className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => insertFormatting('ITALIC')}
                  aria-label="Italic"
                  className="w-8 h-8 inline-flex items-center justify-center bg-surface border border-outline-variant rounded-sm text-on-surface hover:border-primary cursor-pointer"
                >
                  <Italic className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => insertFormatting('QUOTE')}
                  aria-label="Quote block"
                  className="w-8 h-8 inline-flex items-center justify-center bg-surface border border-outline-variant rounded-sm text-on-surface hover:border-primary cursor-pointer"
                >
                  <Quote className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => insertFormatting('IMAGE')}
                  aria-label="Insert inline image"
                  className="w-8 h-8 inline-flex items-center justify-center bg-surface border border-outline-variant rounded-sm text-on-surface hover:border-primary cursor-pointer"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <textarea
              ref={textareaRef}
              rows={12}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              aria-label="Article body content"
              placeholder="Write your article in clean paragraphs. Use ## for H2 headings, ### for H3 headings, > for pull quotes, and **bold** for emphasis."
              className="w-full p-6 bg-surface text-on-surface font-body text-[15px] leading-relaxed border-0 focus:ring-0 focus:outline-none"
            />
          </section>
        </div>

        {/* Right Column: Live SEO Preview, SEO Settings & Open Graph */}
        <div className="xl:col-span-5 flex flex-col gap-6">
          <section className="bg-surface border border-outline-variant rounded p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-outline-variant pb-2">
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-primary" aria-hidden="true" />
                <h2 className="font-headline text-[18px] font-bold text-on-surface">
                  Live Search Preview
                </h2>
              </div>
              <span
                className={`font-body text-[11px] font-bold uppercase ${
                  noIndex ? 'text-warning' : 'text-success'
                }`}
              >
                {noIndex ? 'Noindex' : 'SEO Ready'}
              </span>
            </div>

            <div className="p-4 bg-background border border-outline-variant rounded-sm flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center justify-center w-5 h-5 bg-primary text-on-primary font-headline font-bold text-[10px] rounded-sm shrink-0">
                  {settings.brandMark || 'P'}
                </span>
                <div className="flex flex-col min-w-0">
                  <span className="font-body text-xs font-semibold text-on-surface leading-tight">
                    {settings.siteName}
                  </span>
                  <span className="font-mono text-[11px] text-on-surface-variant leading-tight truncate">
                    {previewFullUrl}
                  </span>
                </div>
              </div>
              <h3 className="font-headline text-[16px] font-bold text-primary mt-1.5 text-balance leading-snug">
                {effectiveSeoTitle}
              </h3>
              <p className="font-body text-xs text-on-surface-variant text-pretty leading-relaxed">
                {effectiveMetaDesc}
              </p>
            </div>
          </section>

          <section className="bg-surface border border-outline-variant rounded p-6 flex flex-col gap-4">
            <h2 className="font-headline text-[18px] font-bold text-on-surface border-b border-outline-variant pb-2">
              SEO Settings
            </h2>

            <label className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="font-body text-xs font-semibold text-on-surface">SEO Title</span>
                <span
                  className={`font-body text-xs tabular-nums ${
                    effectiveSeoTitle.length > 70 ? 'text-warning font-semibold' : 'text-on-surface-variant'
                  }`}
                >
                  {seoTitle.length} / 70 chars
                </span>
              </div>
              <input
                type="text"
                value={seoTitle}
                onChange={(e) => setSeoTitle(e.target.value)}
                placeholder={`${title || 'Headline'} | ${settings.siteName}`}
                className="w-full px-3 py-2 bg-surface text-on-surface text-sm border border-outline-variant rounded focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="font-body text-xs font-semibold text-on-surface">
                  SEO Meta Description
                </span>
                <span
                  className={`font-body text-xs tabular-nums ${
                    metaDescription.length > 160 ? 'text-warning font-semibold' : 'text-on-surface-variant'
                  }`}
                >
                  {metaDescription.length} / 160 chars
                </span>
              </div>
              <textarea
                rows={3}
                value={metaDescription}
                onChange={(e) => setMetaDescription(e.target.value)}
                placeholder="Summarize the story for search snippets..."
                className="w-full px-3 py-2 bg-surface text-on-surface text-sm border border-outline-variant rounded focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-body text-xs font-semibold text-on-surface">SEO Keywords</span>
              <input
                type="text"
                value={seoKeywords}
                onChange={(e) => setSeoKeywords(e.target.value)}
                placeholder="keyword one, keyword two"
                className="w-full px-3 py-2 bg-surface text-on-surface text-sm border border-outline-variant rounded focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-body text-xs font-semibold text-on-surface">Canonical URL</span>
              <input
                type="url"
                value={canonicalUrl || previewFullUrl}
                onChange={(e) => setCanonicalUrl(e.target.value)}
                className="w-full px-3 py-2 bg-surface text-on-surface font-mono text-xs border border-outline-variant rounded focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>

            <label className="flex items-center gap-2.5 pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={noIndex}
                onChange={(e) => setNoIndex(e.target.checked)}
                className="w-4 h-4 accent-primary rounded border-outline-variant"
              />
              <span className="font-body text-xs text-on-surface">
                Discourage search engines (noindex, excludes from sitemap.xml)
              </span>
            </label>
          </section>

          <section className="bg-surface border border-outline-variant rounded p-6 flex flex-col gap-4">
            <h2 className="font-headline text-[18px] font-bold text-on-surface border-b border-outline-variant pb-2">
              Social Sharing &amp; Open Graph
            </h2>

            <div className="flex items-center gap-3">
              <MediaImage
                src={featuredImage}
                alt="Open Graph preview"
                className="w-24 h-14 object-cover rounded-sm border border-outline-variant shrink-0"
              />
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="font-body text-xs font-semibold text-on-surface">
                  Social Sharing Image (OG Image)
                </span>
                <span className="font-body text-xs text-on-surface-variant">
                  Synced with Featured Image (1200×630)
                </span>
              </div>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="font-body text-xs font-semibold text-on-surface">
                Open Graph Title
              </span>
              <input
                type="text"
                value={ogTitle}
                onChange={(e) => setOgTitle(e.target.value)}
                placeholder={title || 'Share card headline'}
                className="w-full px-3 py-2 bg-surface text-on-surface text-sm border border-outline-variant rounded focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-body text-xs font-semibold text-on-surface">
                Open Graph Description
              </span>
              <textarea
                rows={2}
                value={ogDescription}
                onChange={(e) => setOgDescription(e.target.value)}
                placeholder={excerpt || 'Social preview description'}
                className="w-full px-3 py-2 bg-surface text-on-surface text-xs border border-outline-variant rounded focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>
          </section>
        </div>
      </main>
    </div>
  );
}
