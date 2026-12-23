import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  Check,
  Copy,
  Database,
  Download,
  ExternalLink,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { AppRoute, BrandRecord, CategoryRecord, FirestoreConnectionConfig } from '../../types';
import { formatBytes, formatDisplayDateTime } from '../../lib/slug';
import { buildRobotsTxt, buildSitemapXml } from '../../lib/seo';
import { MediaImage } from '../../components/MediaImage';

function ModuleHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <header className="h-16 bg-surface border-b border-outline-variant px-4 md:px-8 flex items-center justify-between">
      <div className="flex flex-col min-w-0">
        <h1 className="font-headline text-[18px] font-bold text-on-surface truncate">{title}</h1>
        <span className="font-body text-xs text-on-surface-variant truncate hidden sm:inline">
          {subtitle}
        </span>
      </div>
    </header>
  );
}

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function AdminCategoriesPanel() {
  const { categories, articles, saveCategory, deleteCategory } = useStore();
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [order, setOrder] = useState<number>(0);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const resetForm = () => {
    setEditingId(undefined);
    setName('');
    setDesc('');
    setOrder(categories.length);
  };

  const handleEdit = (cat: CategoryRecord) => {
    setEditingId(cat.id);
    setName(cat.name);
    setDesc(cat.description);
    setOrder(cat.order ?? 0);
    setFeedback(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const res = await saveCategory({
        id: editingId,
        name,
        description: desc,
        order,
      });
      if (!res.ok) {
        setFeedback({ ok: false, text: res.error || 'Could not save category.' });
        return;
      }
      setFeedback({
        ok: true,
        text: editingId ? `Updated category "${name.trim()}".` : `Added category "${name.trim()}".`,
      });
      resetForm();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : 'Save failed.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col flex-1">
      <ModuleHeader
        title="Categories"
        subtitle="Manage editorial desks powering navigation and archive routes"
      />
      <main className="p-4 md:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-4 bg-surface border border-outline-variant rounded p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between border-b border-outline-variant pb-2">
            <h2 className="font-headline text-base font-bold text-on-surface">
              {editingId ? 'Edit Category' : 'Add Editorial Category'}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-semibold text-primary cursor-pointer"
              >
                Cancel
              </button>
            )}
          </div>
          <form onSubmit={handleSubmit} className="flex flex-col gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-on-surface">Category Name</span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Technology"
                className="px-3 py-2 bg-surface border border-outline-variant rounded text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-on-surface">Description</span>
              <textarea
                rows={3}
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                placeholder="Short editorial description shown on the archive page."
                className="px-3 py-2 bg-surface border border-outline-variant rounded text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-on-surface">Display Order</span>
              <input
                type="number"
                value={order}
                onChange={(e) => setOrder(Number(e.target.value) || 0)}
                className="px-3 py-2 bg-surface border border-outline-variant rounded text-sm tabular-nums focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>
            {feedback && (
              <p className={`text-xs font-medium ${feedback.ok ? 'text-success' : 'text-error'}`}>
                {feedback.text}
              </p>
            )}
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-primary text-on-primary text-xs font-semibold rounded hover:bg-primary-deep disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{editingId ? 'Save Changes' : 'Create Category'}</span>
            </button>
          </form>
        </section>

        <section className="lg:col-span-8 bg-surface border border-outline-variant rounded overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead className="bg-surface-container-low border-b border-outline-variant">
              <tr>
                <th className="px-4 py-3 text-[11px] font-bold text-on-surface-variant uppercase">
                  Name &amp; Slug
                </th>
                <th className="px-4 py-3 text-[11px] font-bold text-on-surface-variant uppercase hidden sm:table-cell">
                  Description
                </th>
                <th className="px-4 py-3 text-[11px] font-bold text-on-surface-variant uppercase text-right">
                  Order
                </th>
                <th className="px-4 py-3 text-[11px] font-bold text-on-surface-variant uppercase text-right">
                  Articles
                </th>
                <th className="px-4 py-3 text-[11px] font-bold text-on-surface-variant uppercase text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {categories.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-sm text-on-surface-variant">
                    No categories yet. Add your first editorial desk on the left.
                  </td>
                </tr>
              ) : (
                categories.map((cat) => {
                  const count = articles.filter((a) => a.category === cat.slug).length;
                  return (
                    <tr key={cat.id}>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-sm text-on-surface">{cat.name}</div>
                        <div className="font-mono text-xs text-on-surface-variant">/{cat.slug}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-on-surface-variant hidden sm:table-cell max-w-xs">
                        {cat.description}
                      </td>
                      <td className="px-4 py-3 text-right text-xs tabular-nums">
                        {cat.order ?? 0}
                      </td>
                      <td className="px-4 py-3 text-right text-xs font-semibold tabular-nums">
                        {count}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleEdit(cat)}
                          className="text-on-surface-variant hover:text-primary mr-3 cursor-pointer"
                          aria-label={`Edit ${cat.name}`}
                        >
                          <Pencil className="w-4 h-4 inline" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteCategory(cat.id)}
                          className="text-on-surface-variant hover:text-error cursor-pointer"
                          aria-label={`Delete ${cat.name}`}
                        >
                          <Trash2 className="w-4 h-4 inline" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </section>
      </main>
    </div>
  );
}

export function AdminBrandsPanel() {
  const { brands, categories, saveBrand, deleteBrand } = useStore();
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [sector, setSector] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [image, setImage] = useState('');
  const [imageAlt, setImageAlt] = useState('');
  const [category, setCategory] = useState(categories[0]?.slug || 'brands');
  const [searchQuery, setSearchQuery] = useState('');
  const [storyCount, setStoryCount] = useState('');
  const [order, setOrder] = useState(0);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const resetForm = () => {
    setEditingId(undefined);
    setSector('');
    setName('');
    setDescription('');
    setImage('');
    setImageAlt('');
    setCategory(categories[0]?.slug || 'brands');
    setSearchQuery('');
    setStoryCount('');
    setOrder(brands.length);
  };

  const handleEdit = (b: BrandRecord) => {
    setEditingId(b.id);
    setSector(b.sector);
    setName(b.name);
    setDescription(b.description);
    setImage(b.image || '');
    setImageAlt(b.imageAlt || '');
    setCategory(b.category);
    setSearchQuery(b.searchQuery);
    setStoryCount(typeof b.storyCount === 'number' ? String(b.storyCount) : '');
    setOrder(b.order ?? 0);
    setFeedback(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const res = await saveBrand({
        id: editingId,
        sector,
        name,
        description,
        image,
        imageAlt,
        category,
        searchQuery: searchQuery || name,
        storyCount: storyCount.trim() ? Math.max(0, Number(storyCount)) : undefined,
        order,
      });
      if (!res.ok) {
        setFeedback({ ok: false, text: res.error || 'Could not save brand.' });
        return;
      }
      setFeedback({ ok: true, text: editingId ? `Updated "${name.trim()}".` : `Added "${name.trim()}".` });
      resetForm();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : 'Save failed.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col flex-1">
      <ModuleHeader
        title="Featured Brands"
        subtitle="Customize the Brands Spotlight strip displayed on the homepage"
      />
      <main className="p-4 md:p-8 grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section className="xl:col-span-5 bg-surface border border-outline-variant rounded p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between border-b border-outline-variant pb-2">
            <h2 className="font-headline text-base font-bold text-on-surface">
              {editingId ? 'Edit Brand Card' : 'Add Featured Brand'}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-semibold text-primary cursor-pointer"
              >
                Cancel
              </button>
            )}
          </div>
          <form onSubmit={handleSubmit} className="flex flex-col gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-on-surface">Brand Name *</span>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="px-3 py-2 bg-surface border border-outline-variant rounded text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-on-surface">Sector Label *</span>
                <input
                  type="text"
                  required
                  value={sector}
                  onChange={(e) => setSector(e.target.value)}
                  placeholder="Consumer Tech"
                  className="px-3 py-2 bg-surface border border-outline-variant rounded text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>
            </div>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-on-surface">Description</span>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="px-3 py-2 bg-surface border border-outline-variant rounded text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-on-surface">
                Image URL (HTTPS or /src/assets/images/…)
              </span>
              <input
                type="text"
                value={image}
                onChange={(e) => setImage(e.target.value)}
                placeholder="https://example.com/brand.jpg"
                className="px-3 py-2 bg-surface border border-outline-variant rounded font-mono text-xs focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-on-surface">Image Alt Text</span>
              <input
                type="text"
                value={imageAlt}
                onChange={(e) => setImageAlt(e.target.value)}
                className="px-3 py-2 bg-surface border border-outline-variant rounded text-xs focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-on-surface">Target Category</span>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="px-3 py-2 bg-surface border border-outline-variant rounded text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                >
                  <option value="brands">brands</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-on-surface">Archive Search Query</span>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Defaults to brand name"
                  className="px-3 py-2 bg-surface border border-outline-variant rounded text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-on-surface">Story Count (optional)</span>
                <input
                  type="number"
                  min={0}
                  value={storyCount}
                  onChange={(e) => setStoryCount(e.target.value)}
                  className="px-3 py-2 bg-surface border border-outline-variant rounded text-sm tabular-nums focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-on-surface">Display Order</span>
                <input
                  type="number"
                  value={order}
                  onChange={(e) => setOrder(Number(e.target.value) || 0)}
                  className="px-3 py-2 bg-surface border border-outline-variant rounded text-sm tabular-nums focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>
            </div>
            {feedback && (
              <p className={`text-xs font-medium ${feedback.ok ? 'text-success' : 'text-error'}`}>
                {feedback.text}
              </p>
            )}
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-primary text-on-primary text-xs font-semibold rounded hover:bg-primary-deep disabled:opacity-50 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{editingId ? 'Save Brand Changes' : 'Add Brand Card'}</span>
            </button>
          </form>
        </section>

        <section className="xl:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {brands.length === 0 ? (
            <div className="sm:col-span-2 bg-surface border border-outline-variant rounded p-10 text-center text-sm text-on-surface-variant">
              No featured brands yet. The homepage spotlight section remains hidden until you add one.
            </div>
          ) : (
            brands.map((b) => (
              <article
                key={b.id}
                className="bg-surface border border-outline-variant rounded overflow-hidden flex flex-col"
              >
                {b.image && (
                  <div className="aspect-[16/9] bg-surface-container overflow-hidden">
                    <MediaImage
                      src={b.image}
                      alt={b.imageAlt || b.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                <div className="p-4 flex flex-col gap-2 flex-1">
                  <div className="flex items-center justify-between text-[11px] font-bold uppercase text-primary">
                    <span>{b.sector}</span>
                    <span className="text-on-surface-variant tabular-nums">#{b.order ?? 0}</span>
                  </div>
                  <h3 className="font-headline text-base font-bold text-on-surface">{b.name}</h3>
                  <p className="text-xs text-on-surface-variant line-clamp-2 flex-1">
                    {b.description}
                  </p>
                  <div className="pt-2 border-t border-outline-variant flex items-center justify-between text-xs">
                    <span className="font-mono text-[11px] text-on-surface-variant">
                      /{b.category}
                    </span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => handleEdit(b)}
                        className="font-semibold text-primary hover:underline cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteBrand(b.id)}
                        className="text-on-surface-variant hover:text-error cursor-pointer"
                        aria-label={`Delete ${b.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            ))
          )}
        </section>
      </main>
    </div>
  );
}

export function AdminMediaPanel() {
  const { media, addMediaAsset, deleteMediaAsset } = useStore();
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [alt, setAlt] = useState('');
  const [mimeType, setMimeType] = useState('image/jpeg');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const res = await addMediaAsset({
        name: name.trim() || url.split('/').pop()?.split('?')[0] || 'asset',
        url: url.trim(),
        alt: alt.trim() || name.trim(),
        mimeType,
        sizeBytes: 0,
      });
      if (!res.ok) {
        setFeedback({ ok: false, text: res.error || 'Could not register asset.' });
        return;
      }
      setFeedback({ ok: true, text: 'Media URL saved.' });
      setName('');
      setUrl('');
      setAlt('');
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : 'Failed to save asset.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col flex-1">
      <ModuleHeader
        title="Media Library"
        subtitle="Register hosted HTTPS or bundled /src/assets/images/… URLs for reuse across articles"
      />
      <main className="p-4 md:p-8 flex flex-col gap-6">
        <form
          onSubmit={handleAdd}
          className="bg-surface border border-outline-variant rounded p-6 flex flex-col gap-4"
        >
          <div>
            <h2 className="font-headline text-base font-bold text-on-surface">
              Add Media URL
            </h2>
            <p className="text-xs text-on-surface-variant">
              Store verified image URLs securely (base64 inline uploads are blocked to keep responses fast and safe).
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            <label className="flex flex-col gap-1 lg:col-span-2">
              <span className="text-xs font-semibold text-on-surface">Image URL *</span>
              <input
                type="text"
                required
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://example.com/photo.jpg"
                className="px-3 py-2 bg-surface border border-outline-variant rounded font-mono text-xs focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-on-surface">Label</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="cover-story.jpg"
                className="px-3 py-2 bg-surface border border-outline-variant rounded text-xs focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-on-surface">Format</span>
              <select
                value={mimeType}
                onChange={(e) => setMimeType(e.target.value)}
                className="px-3 py-2 bg-surface border border-outline-variant rounded text-xs focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              >
                <option value="image/jpeg">image/jpeg</option>
                <option value="image/png">image/png</option>
                <option value="image/webp">image/webp</option>
              </select>
            </label>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-end gap-3">
            <label className="flex flex-col gap-1 flex-1">
              <span className="text-xs font-semibold text-on-surface">Default Alt Text</span>
              <input
                type="text"
                value={alt}
                onChange={(e) => setAlt(e.target.value)}
                placeholder="Describe the photograph for accessibility"
                className="px-3 py-2 bg-surface border border-outline-variant rounded text-xs focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-primary text-on-primary text-xs font-semibold rounded hover:bg-primary-deep disabled:opacity-50 cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{busy ? 'Saving…' : 'Register URL'}</span>
            </button>
          </div>
          {feedback && (
            <p className={`text-xs font-medium ${feedback.ok ? 'text-success' : 'text-error'}`}>
              {feedback.text}
            </p>
          )}
        </form>

        {media.length === 0 ? (
          <div className="bg-surface border border-outline-variant rounded p-10 text-center text-sm text-on-surface-variant">
            No media assets registered yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {media.map((asset) => (
              <div
                key={asset.id}
                className="bg-surface border border-outline-variant rounded overflow-hidden flex flex-col"
              >
                <div className="aspect-[16/10] bg-surface-container overflow-hidden">
                  <MediaImage src={asset.url} alt={asset.alt} className="w-full h-full object-cover" />
                </div>
                <div className="p-4 flex flex-col gap-2">
                  <div className="font-mono text-xs text-on-surface truncate font-medium">
                    {asset.name}
                  </div>
                  <div className="text-[11px] text-on-surface-variant tabular-nums">
                    {asset.sizeBytes > 0 ? `${formatBytes(asset.sizeBytes)} · ` : ''}
                    {asset.mimeType}
                  </div>
                  <div className="pt-2 border-t border-outline-variant flex items-center justify-between text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(asset.url).catch(() => {});
                        setCopiedId(asset.id);
                        setTimeout(() => setCopiedId(null), 2000);
                      }}
                      className="inline-flex items-center gap-1 font-semibold text-primary hover:text-primary-deep cursor-pointer"
                    >
                      {copiedId === asset.id ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Copied URL</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy URL</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteMediaAsset(asset.id)}
                      className="text-on-surface-variant hover:text-error cursor-pointer"
                      aria-label={`Delete ${asset.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

export function AdminInboxPanel() {
  const { contacts, toggleContactRead, setContactStatus, deleteContact } = useStore();
  const [busyId, setBusyId] = useState<string | null>(null);

  const runAction = async (id: string, fn: () => Promise<void>) => {
    setBusyId(id);
    try {
      await fn();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="flex flex-col flex-1">
      <ModuleHeader
        title="Contact Inbox"
        subtitle="Submissions received securely from the public contact form"
      />
      <main className="p-4 md:p-8 flex flex-col gap-4">
        {contacts.length === 0 ? (
          <div className="bg-surface border border-outline-variant rounded p-12 text-center text-sm text-on-surface-variant">
            Your editorial inbox is currently empty.
          </div>
        ) : (
          contacts.map((c) => {
            const busy = busyId === c.id;
            return (
              <article
                key={c.id}
                className={`bg-surface border rounded p-5 flex flex-col gap-3 ${
                  c.read ? 'border-outline-variant' : 'border-primary/40'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="font-headline text-base font-bold text-on-surface">{c.subject}</h2>
                    <p className="text-xs text-on-surface-variant">
                      <strong className="text-on-surface">{c.senderName}</strong>
                      {c.brandName ? ` · ${c.brandName}` : ''} · {c.email}
                      {c.phone ? ` · ${c.phone}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] font-bold">
                    <span
                      className={`px-2 py-0.5 rounded-sm ${
                        c.status === 'resolved'
                          ? 'bg-success-container text-on-success-container'
                          : 'bg-warning-container text-on-warning-container'
                      }`}
                    >
                      {c.status === 'resolved' ? 'Resolved' : 'Pending'}
                    </span>
                    {!c.read && (
                      <span className="px-2 py-0.5 rounded-sm bg-primary-tint text-on-primary-tint">
                        Unread
                      </span>
                    )}
                  </div>
                </div>
                <p className="text-sm text-on-surface leading-relaxed">{c.message}</p>
                <div className="pt-3 border-t border-outline-variant flex flex-wrap items-center justify-between gap-3 text-xs">
                  <span className="text-on-surface-variant tabular-nums">
                    {formatDisplayDateTime(c.submittedAt)}
                  </span>
                  <div className="flex items-center gap-4">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => runAction(c.id, () => toggleContactRead(c.id))}
                      className="font-semibold text-on-surface-variant hover:text-on-surface disabled:opacity-40 cursor-pointer"
                    >
                      Mark as {c.read ? 'Unread' : 'Read'}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        runAction(c.id, () =>
                          setContactStatus(c.id, c.status === 'resolved' ? 'pending' : 'resolved')
                        )
                      }
                      className="font-semibold text-primary hover:text-primary-deep disabled:opacity-40 cursor-pointer"
                    >
                      Mark {c.status === 'resolved' ? 'Pending' : 'Resolved'}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => runAction(c.id, () => deleteContact(c.id))}
                      className="text-on-surface-variant hover:text-error disabled:opacity-40 cursor-pointer"
                      aria-label="Delete message"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </main>
    </div>
  );
}

export function AdminSubscribersPanel() {
  const { subscribers, deleteSubscriber } = useStore();

  const handleExportCsv = () => {
    const header = 'email,subscribedAt';
    const rows = subscribers.map(
      (s) => `${escapeCsvCell(s.email)},${escapeCsvCell(s.subscribedAt)}`
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'newsletter-subscribers.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col flex-1">
      <ModuleHeader
        title="Newsletter Subscribers"
        subtitle="Private reader email list (admin access only)"
      />
      <main className="p-4 md:p-8 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold text-on-surface-variant tabular-nums">
            {subscribers.length} {subscribers.length === 1 ? 'subscriber' : 'subscribers'}
          </p>
          <button
            type="button"
            disabled={subscribers.length === 0}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-surface border border-outline-variant rounded text-xs font-semibold text-on-surface hover:border-primary disabled:opacity-40 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>

        <div className="bg-surface border border-outline-variant rounded overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead className="bg-surface-container-low border-b border-outline-variant">
              <tr>
                <th className="px-4 py-3 text-[11px] font-bold text-on-surface-variant uppercase">
                  Email Address
                </th>
                <th className="px-4 py-3 text-[11px] font-bold text-on-surface-variant uppercase">
                  Subscribed
                </th>
                <th className="px-4 py-3 text-[11px] font-bold text-on-surface-variant uppercase text-right">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {subscribers.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-4 py-10 text-center text-sm text-on-surface-variant">
                    No newsletter signups recorded yet.
                  </td>
                </tr>
              ) : (
                subscribers.map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-3 text-sm font-medium text-on-surface">{s.email}</td>
                    <td className="px-4 py-3 text-xs text-on-surface-variant tabular-nums">
                      {formatDisplayDateTime(s.subscribedAt)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => deleteSubscriber(s.id)}
                        className="text-on-surface-variant hover:text-error cursor-pointer"
                        aria-label={`Remove ${s.email}`}
                      >
                        <Trash2 className="w-4 h-4 inline" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}

export function AdminRedirectsPanel({ onNavigate }: { onNavigate: (next: AppRoute) => void }) {
  const { redirects, deleteRedirect } = useStore();
  return (
    <div className="flex flex-col flex-1">
      <ModuleHeader
        title="Slug Redirects (301)"
        subtitle="Automatic permanent redirects created when published article URLs change"
      />
      <main className="p-4 md:p-8">
        <div className="bg-surface border border-outline-variant rounded overflow-hidden">
          <table className="w-full text-left border-collapse min-w-[640px]">
            <thead className="bg-surface-container-low border-b border-outline-variant">
              <tr>
                <th className="px-4 py-3 text-[11px] font-bold text-on-surface-variant uppercase">
                  Old URL
                </th>
                <th className="px-4 py-3 text-[11px] font-bold text-on-surface-variant uppercase">
                  Target URL
                </th>
                <th className="px-4 py-3 text-[11px] font-bold text-on-surface-variant uppercase">
                  Created
                </th>
                <th className="px-4 py-3 text-[11px] font-bold text-on-surface-variant uppercase text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {redirects.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-10 text-center text-sm text-on-surface-variant">
                    No redirects recorded yet. Changing a published article&apos;s slug automatically creates a 301 redirect here.
                  </td>
                </tr>
              ) : (
                redirects.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3 font-mono text-xs text-on-surface-variant">
                      /{r.fromCategory}/{r.fromSlug}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-on-surface">
                      <span className="inline-flex items-center gap-1.5">
                        <ArrowRightLeft className="w-3.5 h-3.5 text-primary shrink-0" />
                        /{r.toCategory}/{r.toSlug}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-on-surface-variant tabular-nums">
                      {formatDisplayDateTime(r.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate({
                            mode: 'public',
                            route: { view: 'article', slug: r.fromSlug },
                          })
                        }
                        className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline mr-4 cursor-pointer"
                      >
                        <span>Test Redirect</span>
                        <ExternalLink className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteRedirect(r.id)}
                        className="text-on-surface-variant hover:text-error cursor-pointer"
                        aria-label="Delete redirect"
                      >
                        <Trash2 className="w-3.5 h-3.5 inline" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}

export function AdminAdminsPanel() {
  const { authSource, changeAccessCode } = useStore();
  const [currentCode, setCurrentCode] = useState('');
  const [newCode, setNewCode] = useState('');
  const [confirmCode, setConfirmCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const isEnvManaged = authSource === 'env';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (newCode.trim().length < 4) {
      setFeedback({ ok: false, text: 'New access code must be at least 4 characters.' });
      return;
    }
    if (newCode.trim() !== confirmCode.trim()) {
      setFeedback({ ok: false, text: 'New access codes do not match.' });
      return;
    }
    setBusy(true);
    try {
      const res = await changeAccessCode(currentCode, newCode);
      if (!res.ok) {
        setFeedback({ ok: false, text: res.error || 'Could not change access code.' });
        return;
      }
      setFeedback({ ok: true, text: 'Access code updated and other sessions signed out.' });
      setCurrentCode('');
      setNewCode('');
      setConfirmCode('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col flex-1">
      <ModuleHeader
        title="Access Code & Security"
        subtitle="Manage the server-verified passcode protecting Admin Studio"
      />
      <main className="p-4 md:p-8 flex flex-col gap-6 max-w-2xl">
        <section className="bg-surface border border-outline-variant rounded p-5 flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-primary shrink-0 mt-0.5" />
          <div className="flex flex-col gap-1">
            <h2 className="font-headline text-sm font-bold text-on-surface">
              {isEnvManaged
                ? 'Managed by Environment Secret (ADMIN_ACCESS_CODE)'
                : 'Managed by Server-Stored Hashed Code'}
            </h2>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              {isEnvManaged
                ? 'Your passcode is loaded directly from ADMIN_ACCESS_CODE in Settings → Secrets. Update it there to rotate your code.'
                : 'Your passcode is stored as a salted scrypt hash on the server. Setting ADMIN_ACCESS_CODE in Settings → Secrets always overrides this value.'}
            </p>
          </div>
        </section>

        {!isEnvManaged && (
          <form
            onSubmit={handleSubmit}
            className="bg-surface border border-outline-variant rounded p-6 flex flex-col gap-4"
          >
            <h2 className="font-headline text-base font-bold text-on-surface border-b border-outline-variant pb-2">
              Change Access Code
            </h2>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-on-surface">Current Access Code</span>
              <input
                type="password"
                required
                value={currentCode}
                onChange={(e) => setCurrentCode(e.target.value)}
                className="px-3 py-2 bg-surface border border-outline-variant rounded text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-on-surface">New Access Code</span>
              <input
                type="password"
                required
                value={newCode}
                onChange={(e) => setNewCode(e.target.value)}
                className="px-3 py-2 bg-surface border border-outline-variant rounded text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-on-surface">Confirm New Code</span>
              <input
                type="password"
                required
                value={confirmCode}
                onChange={(e) => setConfirmCode(e.target.value)}
                className="px-3 py-2 bg-surface border border-outline-variant rounded text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>
            {feedback && (
              <p className={`text-xs font-medium ${feedback.ok ? 'text-success' : 'text-error'}`}>
                {feedback.text}
              </p>
            )}
            <div>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 bg-primary text-on-primary text-xs font-semibold rounded hover:bg-primary-deep disabled:opacity-50 cursor-pointer"
              >
                {busy ? 'Updating…' : 'Update Access Code'}
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}

export function AdminFirestorePanel() {
  const {
    storageMode,
    getFirestoreStatus,
    testFirestoreLink,
    saveFirestoreLink,
    disconnectFirestore,
    exportBackup,
    importBackup,
  } = useStore();

  const [loading, setLoading] = useState(true);
  const [linkInput, setLinkInput] = useState('');
  const [databaseIdInput, setDatabaseIdInput] = useState('');
  const [connection, setConnection] = useState<FirestoreConnectionConfig | null>(null);
  const [envTarget, setEnvTarget] = useState<{
    projectId: string;
    databaseId: string;
    consoleUrl: string;
  } | null>(null);
  const [provisionedTarget, setProvisionedTarget] = useState<{
    projectId: string;
    databaseId: string;
  } | null>(null);
  const [hasServerCredentials, setHasServerCredentials] = useState(false);
  const [cloudSyncActive, setCloudSyncActive] = useState(false);
  const [busy, setBusy] = useState<'test' | 'save' | 'disconnect' | 'export' | 'import' | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'warning' | 'error';
    text: string;
  } | null>(null);
  const [backupMsg, setBackupMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(
    null
  );

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      const data = await getFirestoreStatus();
      if (!active) return;
      setConnection(data.connection);
      setEnvTarget(data.envTarget);
      setProvisionedTarget(data.provisionedTarget);
      setHasServerCredentials(data.hasServerCredentials);
      setCloudSyncActive(data.cloudSyncActive);
      if (data.connection) {
        setLinkInput(data.connection.consoleUrl);
        setDatabaseIdInput(data.connection.databaseId);
      } else if (data.envTarget) {
        setLinkInput(data.envTarget.consoleUrl);
        setDatabaseIdInput(data.envTarget.databaseId);
      }
      if (data.error) {
        setFeedback({ tone: 'error', text: data.error });
      }
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleExportBackup = async () => {
    setBackupMsg(null);
    setBusy('export');
    try {
      const res = await exportBackup();
      if (!res.ok || !res.data) {
        setBackupMsg({ tone: 'error', text: res.error || 'Export failed.' });
        return;
      }
      const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pixelo-backup-${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setBackupMsg({ tone: 'success', text: 'Backup downloaded as JSON.' });
    } finally {
      setBusy(null);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBackupMsg(null);
    setBusy('import');
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Record<string, unknown>;
      const res = await importBackup(parsed);
      if (!res.ok) {
        setBackupMsg({ tone: 'error', text: res.error || 'Import failed.' });
        return;
      }
      const counts = res.imported || {};
      setBackupMsg({
        tone: 'success',
        text: `Imported ${counts.articles ?? 0} articles, ${counts.categories ?? 0} categories, ${
          counts.brands ?? 0
        } brands.`,
      });
    } catch {
      setBackupMsg({ tone: 'error', text: 'Selected file is not valid JSON backup data.' });
    } finally {
      setBusy(null);
    }
  };

  const statusBadge = (status: FirestoreConnectionConfig['lastStatus']) => {
    switch (status) {
      case 'connected':
        return {
          label: 'Connected',
          cls: 'bg-success-container text-on-success-container',
        };
      case 'protected':
        return {
          label: 'Online · Rules Active',
          cls: 'bg-warning-container text-on-warning-container',
        };
      case 'not_found':
        return {
          label: 'Not Found',
          cls: 'bg-error-container text-on-error-container',
        };
      case 'error':
        return {
          label: 'Connection Error',
          cls: 'bg-error-container text-on-error-container',
        };
      default:
        return {
          label: 'Untested',
          cls: 'bg-surface-container text-on-surface',
        };
    }
  };

  const handleTest = async () => {
    setFeedback(null);
    setBusy('test');
    try {
      const res = await testFirestoreLink(linkInput, databaseIdInput);
      if (!res.ok || !res.result) {
        setFeedback({ tone: 'error', text: res.error || 'Connection test failed.' });
        return;
      }
      const tone =
        res.result.lastStatus === 'connected'
          ? 'success'
          : res.result.lastStatus === 'protected'
          ? 'warning'
          : 'error';
      setFeedback({ tone, text: res.result.lastMessage });
    } finally {
      setBusy(null);
    }
  };

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setBusy('save');
    try {
      const res = await saveFirestoreLink(linkInput, databaseIdInput);
      if (!res.ok || !res.connection) {
        setFeedback({ tone: 'error', text: res.error || 'Could not save Firestore link.' });
        return;
      }
      setConnection(res.connection);
      setLinkInput(res.connection.consoleUrl);
      setDatabaseIdInput(res.connection.databaseId);
      const tone =
        res.connection.lastStatus === 'connected'
          ? 'success'
          : res.connection.lastStatus === 'protected'
          ? 'warning'
          : 'error';
      setFeedback({ tone, text: res.connection.lastMessage });
    } finally {
      setBusy(null);
    }
  };

  const handleDisconnect = async () => {
    setFeedback(null);
    setBusy('disconnect');
    try {
      const res = await disconnectFirestore();
      if (!res.ok) {
        setFeedback({ tone: 'error', text: res.error || 'Could not disconnect Firestore.' });
        return;
      }
      setConnection(null);
      setLinkInput('');
      setDatabaseIdInput('');
      setFeedback({ tone: 'success', text: 'Firestore link removed.' });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-col flex-1">
      <ModuleHeader
        title="Firestore Database Connection"
        subtitle="Paste your Firebase Console URL, Firestore API link, or Project ID to test and connect"
      />
      <main className="p-4 md:p-8 flex flex-col gap-6 max-w-3xl">
        {loading ? (
          <div className="bg-surface border border-outline-variant rounded p-8 flex items-center gap-3 text-sm text-on-surface-variant">
            <Loader2 className="w-4 h-4 animate-spin text-primary" />
            <span>Loading Firestore connection status…</span>
          </div>
        ) : (
          <>
            {/* Active Status Summary */}
            <section className="bg-surface border border-outline-variant rounded p-6 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Database className="w-4 h-4 text-primary" />
                  <h2 className="font-headline text-base font-bold text-on-surface">
                    Current Connection
                  </h2>
                </div>
                {connection ? (
                  <span
                    className={`px-2 py-0.5 rounded-sm text-[11px] font-bold ${
                      statusBadge(connection.lastStatus).cls
                    }`}
                  >
                    {statusBadge(connection.lastStatus).label}
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-sm text-[11px] font-bold bg-surface-container text-on-surface-variant">
                    Not Linked
                  </span>
                )}
              </div>

              {connection ? (
                <div className="flex flex-col gap-2 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <span className="text-on-surface-variant block">Project ID</span>
                      <span className="font-mono font-semibold text-on-surface">
                        {connection.projectId}
                      </span>
                    </div>
                    <div>
                      <span className="text-on-surface-variant block">Database ID</span>
                      <span className="font-mono font-semibold text-on-surface">
                        {connection.databaseId}
                      </span>
                    </div>
                  </div>
                  <p className="text-on-surface-variant leading-relaxed">{connection.lastMessage}</p>
                  <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-outline-variant">
                    <a
                      href={connection.consoleUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                    >
                      <span>Open in Firebase Console</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                    {connection.lastCheckedAt && (
                      <span className="text-[11px] text-on-surface-variant tabular-nums">
                        Checked {formatDisplayDateTime(connection.lastCheckedAt)}
                      </span>
                    )}
                    <button
                      type="button"
                      disabled={busy !== null}
                      onClick={handleDisconnect}
                      className="ml-auto text-xs font-semibold text-error hover:underline disabled:opacity-50 cursor-pointer"
                    >
                      Disconnect
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-on-surface-variant leading-relaxed">
                  No Firestore link saved yet. Paste your Firebase Console Firestore URL or Project
                  ID below to test reachability and link it here.
                </p>
              )}
            </section>

            {/* Link Form */}
            <form
              onSubmit={handleConnect}
              className="bg-surface border border-outline-variant rounded p-6 flex flex-col gap-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant pb-2">
                <h2 className="font-headline text-base font-bold text-on-surface">
                  Connect Firestore Link
                </h2>
                {provisionedTarget && (
                  <button
                    type="button"
                    onClick={() => {
                      setLinkInput(
                        `https://console.firebase.google.com/project/${provisionedTarget.projectId}/firestore/databases/${provisionedTarget.databaseId}/data`
                      );
                      setDatabaseIdInput(provisionedTarget.databaseId);
                      setFeedback(null);
                    }}
                    className="text-xs font-semibold text-primary hover:underline cursor-pointer"
                  >
                    Use Provisioned Project ({provisionedTarget.projectId})
                  </button>
                )}
              </div>

              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-on-surface">
                  Firestore Link or Firebase Project ID *
                </span>
                <input
                  type="text"
                  required
                  value={linkInput}
                  onChange={(e) => setLinkInput(e.target.value)}
                  placeholder="https://console.firebase.google.com/project/your-project/firestore/databases/(default)/data"
                  className="px-3 py-2 bg-surface border border-outline-variant rounded font-mono text-xs focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
                <span className="text-[11px] text-on-surface-variant">
                  Accepts a Firebase Console URL, a{' '}
                  <span className="font-mono">firestore.googleapis.com</span> API URL, or a bare
                  Project ID.
                </span>
              </label>

              <label className="flex flex-col gap-1 max-w-sm">
                <span className="text-xs font-semibold text-on-surface">
                  Database ID (optional)
                </span>
                <input
                  type="text"
                  value={databaseIdInput}
                  onChange={(e) => setDatabaseIdInput(e.target.value)}
                  placeholder="(default)"
                  className="px-3 py-2 bg-surface border border-outline-variant rounded font-mono text-xs focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>

              {feedback && (
                <div
                  className={`px-3.5 py-2.5 rounded-sm border text-xs font-medium ${
                    feedback.tone === 'success'
                      ? 'bg-success-container text-on-success-container border-success/20'
                      : feedback.tone === 'warning'
                      ? 'bg-warning-container text-on-warning-container border-warning/20'
                      : 'bg-error-container text-on-error-container border-error/20'
                  }`}
                >
                  {feedback.text}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="submit"
                  disabled={busy !== null || !linkInput.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary text-on-primary text-xs font-semibold rounded hover:bg-primary-deep disabled:opacity-50 cursor-pointer"
                >
                  {busy === 'save' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Database className="w-3.5 h-3.5" />
                  )}
                  <span>{busy === 'save' ? 'Connecting…' : 'Test & Save Connection'}</span>
                </button>
                <button
                  type="button"
                  disabled={busy !== null || !linkInput.trim()}
                  onClick={handleTest}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-surface border border-outline-variant text-on-surface text-xs font-semibold rounded hover:border-primary disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${busy === 'test' ? 'animate-spin' : ''}`} />
                  <span>Test Only</span>
                </button>
              </div>
            </form>

            {/* Security & Environment Variables Info */}
            <section className="bg-surface border border-outline-variant rounded p-5 flex flex-col gap-3 text-xs text-on-surface-variant leading-relaxed">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-on-surface font-semibold">
                  <ShieldCheck className="w-4 h-4 text-primary shrink-0" />
                  <span>Live Sync &amp; Credentials Status</span>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-sm text-[11px] font-bold ${
                    cloudSyncActive
                      ? 'bg-success-container text-on-success-container'
                      : storageMode === 'ephemeral'
                      ? 'bg-error-container text-on-error-container'
                      : 'bg-warning-container text-on-warning-container'
                  }`}
                >
                  {cloudSyncActive
                    ? 'Cloud Sync Active (All Devices)'
                    : storageMode === 'ephemeral'
                    ? 'Temporary Memory Only (Vercel)'
                    : 'Local File Only (Single Server)'}
                </span>
              </div>
              {!cloudSyncActive && (
                <p className="text-on-surface">
                  Articles saved right now are <strong>not synced to a shared cloud database</strong>,
                  so other browsers, devices, or Vercel instances can show different or empty data.
                </p>
              )}
              <p>
                For security, private keys and service account secrets are never entered in this
                panel. Server-side credentials status:{' '}
                <strong className="text-on-surface">
                  {hasServerCredentials ? 'Configured in environment' : 'Not configured yet'}
                </strong>
                .
              </p>
              <p>
                To sync all articles across every browser, device, and deployment, add{' '}
                <span className="font-mono text-on-surface">FIREBASE_PROJECT_ID</span>,{' '}
                <span className="font-mono text-on-surface">FIREBASE_DATABASE_ID</span>, and{' '}
                <span className="font-mono text-on-surface">FIREBASE_SERVICE_ACCOUNT</span> (service
                account JSON or base64) in{' '}
                <strong>Vercel → Project Settings → Environment Variables</strong> (or server
                Secrets) and redeploy.
                {envTarget && (
                  <>
                    {' '}
                    (Currently set from env: <span className="font-mono">{envTarget.projectId}</span>
                    .)
                  </>
                )}
              </p>
            </section>

            {/* Export / Import Backup */}
            <section className="bg-surface border border-outline-variant rounded p-5 flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <h2 className="font-headline text-sm font-bold text-on-surface">
                  Backup &amp; Migrate Content
                </h2>
                <p className="text-xs text-on-surface-variant">
                  Export articles, categories, brands, redirects, media URLs, and settings as JSON
                  to back up or migrate into a connected Firestore database.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={handleExportBackup}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-surface border border-outline-variant text-on-surface text-xs font-semibold rounded hover:border-primary disabled:opacity-50 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{busy === 'export' ? 'Exporting…' : 'Export Backup (JSON)'}</span>
                </button>
                <label className="inline-flex items-center gap-1.5 px-4 py-2 bg-surface border border-outline-variant text-on-surface text-xs font-semibold rounded hover:border-primary cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{busy === 'import' ? 'Importing…' : 'Import Backup (JSON)'}</span>
                  <input
                    type="file"
                    accept="application/json,.json"
                    className="sr-only"
                    disabled={busy !== null}
                    onChange={handleImportFile}
                  />
                </label>
              </div>
              {backupMsg && (
                <p
                  className={`text-xs font-medium ${
                    backupMsg.tone === 'success' ? 'text-success' : 'text-error'
                  }`}
                >
                  {backupMsg.text}
                </p>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}

export function AdminSeoSettingsPanel() {
  const { articles, categories, settings, updateSettings } = useStore();
  const [defaultSeoTitle, setDefaultSeoTitle] = useState(settings.defaultSeoTitle);
  const [defaultMetaDescription, setDefaultMetaDescription] = useState(
    settings.defaultMetaDescription
  );
  const [allowIndexing, setAllowIndexing] = useState(settings.allowIndexing);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setDefaultSeoTitle(settings.defaultSeoTitle);
    setDefaultMetaDescription(settings.defaultMetaDescription);
    setAllowIndexing(settings.allowIndexing);
  }, [settings]);

  const sitemapXml = useMemo(
    () => buildSitemapXml(articles, categories, { ...settings, allowIndexing }),
    [allowIndexing, articles, categories, settings]
  );
  const robotsTxt = useMemo(
    () => buildRobotsTxt({ ...settings, allowIndexing }),
    [allowIndexing, settings]
  );

  const handleDownload = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSave = async () => {
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await updateSettings({
        defaultSeoTitle,
        defaultMetaDescription,
        allowIndexing,
      });
      if (!res.ok) {
        setStatusMsg({ ok: false, text: res.error || 'Failed to save SEO settings.' });
      } else {
        setStatusMsg({ ok: true, text: 'SEO settings saved.' });
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col flex-1">
      <ModuleHeader
        title="SEO Settings & Sitemap"
        subtitle="Dynamic sitemap.xml, robots.txt, and default indexing directives"
      />
      <main className="p-4 md:p-8 flex flex-col gap-6">
        <section className="bg-surface border border-outline-variant rounded p-6 flex flex-col gap-4 max-w-3xl">
          <h2 className="font-headline text-base font-bold text-on-surface border-b border-outline-variant pb-2">
            Global Search Defaults
          </h2>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-on-surface">Default Homepage SEO Title</span>
            <input
              type="text"
              value={defaultSeoTitle}
              onChange={(e) => setDefaultSeoTitle(e.target.value)}
              className="px-3 py-2 bg-surface border border-outline-variant rounded text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-on-surface">Default Meta Description</span>
            <textarea
              rows={2}
              value={defaultMetaDescription}
              onChange={(e) => setDefaultMetaDescription(e.target.value)}
              className="px-3 py-2 bg-surface border border-outline-variant rounded text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </label>
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={allowIndexing}
              onChange={(e) => setAllowIndexing(e.target.checked)}
              className="w-4 h-4 accent-primary"
            />
            <span className="text-xs font-semibold text-on-surface">
              Allow search engines to index {settings.siteName}
            </span>
          </label>
          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="px-4 py-2 bg-primary text-on-primary text-xs font-semibold rounded hover:bg-primary-deep disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Saving…' : 'Save SEO Settings'}
            </button>
            {statusMsg && (
              <span className={`text-xs font-medium ${statusMsg.ok ? 'text-success' : 'text-error'}`}>
                {statusMsg.text}
              </span>
            )}
          </div>
        </section>

        <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <div className="bg-surface border border-outline-variant rounded p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="font-headline text-sm font-bold text-on-surface">
                Live sitemap.xml ({articles.filter((a) => a.status === 'published' && !a.noIndex).length}{' '}
                articles)
              </h3>
              <button
                type="button"
                onClick={() => handleDownload('sitemap.xml', sitemapXml, 'application/xml')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download</span>
              </button>
            </div>
            <pre className="p-3 bg-background border border-outline-variant rounded font-mono text-[11px] overflow-x-auto max-h-80 text-on-surface-variant">
              {sitemapXml}
            </pre>
          </div>

          <div className="bg-surface border border-outline-variant rounded p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="font-headline text-sm font-bold text-on-surface">Live robots.txt</h3>
              <button
                type="button"
                onClick={() => handleDownload('robots.txt', robotsTxt, 'text/plain')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download</span>
              </button>
            </div>
            <pre className="p-3 bg-background border border-outline-variant rounded font-mono text-xs overflow-x-auto text-on-surface-variant">
              {robotsTxt}
            </pre>
          </div>
        </section>
      </main>
    </div>
  );
}

export function AdminWebsiteSettingsPanel() {
  const { settings, updateSettings, subscribers } = useStore();
  const [form, setForm] = useState(settings);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const setField = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await updateSettings(form);
      if (!res.ok) {
        setStatusMsg({ ok: false, text: res.error || 'Could not save settings.' });
      } else {
        setStatusMsg({ ok: true, text: 'Website settings updated.' });
      }
    } catch (err) {
      setStatusMsg({ ok: false, text: err instanceof Error ? err.message : 'Save failed.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col flex-1">
      <ModuleHeader
        title="Website Settings"
        subtitle="Customize branding, newsletter copy, footer, and static editorial pages"
      />
      <main className="p-4 md:p-8 flex flex-col gap-6 max-w-3xl">
        <form onSubmit={handleSave} className="flex flex-col gap-6">
          {/* Identity & Branding */}
          <section className="bg-surface border border-outline-variant rounded p-6 flex flex-col gap-4">
            <h2 className="font-headline text-base font-bold text-on-surface border-b border-outline-variant pb-2">
              Branding &amp; Identity
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <label className="flex flex-col gap-1 sm:col-span-2">
                <span className="text-xs font-semibold text-on-surface">Site Name *</span>
                <input
                  type="text"
                  required
                  value={form.siteName}
                  onChange={(e) => setField('siteName', e.target.value)}
                  className="px-3 py-2 bg-surface border border-outline-variant rounded text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-on-surface">Monogram Mark</span>
                <input
                  type="text"
                  maxLength={4}
                  value={form.brandMark}
                  onChange={(e) => setField('brandMark', e.target.value)}
                  className="px-3 py-2 bg-surface border border-outline-variant rounded text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-on-surface">Wordmark Primary</span>
                <input
                  type="text"
                  value={form.brandPrimaryPart}
                  onChange={(e) => setField('brandPrimaryPart', e.target.value)}
                  className="px-3 py-2 bg-surface border border-outline-variant rounded text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-on-surface">Wordmark Accent</span>
                <input
                  type="text"
                  value={form.brandAccentPart}
                  onChange={(e) => setField('brandAccentPart', e.target.value)}
                  className="px-3 py-2 bg-surface border border-outline-variant rounded text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-on-surface">Canonical Site URL</span>
                <input
                  type="url"
                  value={form.siteUrl}
                  onChange={(e) => setField('siteUrl', e.target.value)}
                  className="px-3 py-2 bg-surface border border-outline-variant rounded font-mono text-xs focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>
            </div>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-on-surface">Tagline</span>
              <textarea
                rows={2}
                value={form.tagline}
                onChange={(e) => setField('tagline', e.target.value)}
                className="px-3 py-2 bg-surface border border-outline-variant rounded text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-on-surface">Editorial Email</span>
                <input
                  type="email"
                  value={form.editorialEmail}
                  onChange={(e) => setField('editorialEmail', e.target.value)}
                  className="px-3 py-2 bg-surface border border-outline-variant rounded text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-on-surface">Newsroom Cities</span>
                <input
                  type="text"
                  value={form.cities}
                  onChange={(e) => setField('cities', e.target.value)}
                  className="px-3 py-2 bg-surface border border-outline-variant rounded text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>
            </div>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-on-surface">Footer Copyright</span>
              <input
                type="text"
                value={form.footerCopyright}
                onChange={(e) => setField('footerCopyright', e.target.value)}
                className="px-3 py-2 bg-surface border border-outline-variant rounded text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>
          </section>

          {/* Newsletter Copy */}
          <section className="bg-surface border border-outline-variant rounded p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-outline-variant pb-2">
              <h2 className="font-headline text-base font-bold text-on-surface">
                Newsletter Banner Copy
              </h2>
              <span className="text-xs text-on-surface-variant tabular-nums">
                {subscribers.length} subscribers
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-on-surface">Kicker Label</span>
                <input
                  type="text"
                  value={form.newsletterKicker}
                  onChange={(e) => setField('newsletterKicker', e.target.value)}
                  className="px-3 py-2 bg-surface border border-outline-variant rounded text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-on-surface">Button Label</span>
                <input
                  type="text"
                  value={form.newsletterCtaLabel}
                  onChange={(e) => setField('newsletterCtaLabel', e.target.value)}
                  className="px-3 py-2 bg-surface border border-outline-variant rounded text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>
            </div>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-on-surface">Heading</span>
              <input
                type="text"
                value={form.newsletterHeading}
                onChange={(e) => setField('newsletterHeading', e.target.value)}
                className="px-3 py-2 bg-surface border border-outline-variant rounded text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-on-surface">Description</span>
              <textarea
                rows={2}
                value={form.newsletterDescription}
                onChange={(e) => setField('newsletterDescription', e.target.value)}
                className="px-3 py-2 bg-surface border border-outline-variant rounded text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
            </label>
          </section>

          {/* Static Pages */}
          <section className="bg-surface border border-outline-variant rounded p-6 flex flex-col gap-4">
            <h2 className="font-headline text-base font-bold text-on-surface border-b border-outline-variant pb-2">
              Static Editorial Pages
            </h2>
            <div className="flex flex-col gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-on-surface">About Page Title</span>
                <input
                  type="text"
                  value={form.aboutTitle}
                  onChange={(e) => setField('aboutTitle', e.target.value)}
                  className="px-3 py-2 bg-surface border border-outline-variant rounded text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-on-surface">About Page Body</span>
                <textarea
                  rows={4}
                  value={form.aboutBody}
                  onChange={(e) => setField('aboutBody', e.target.value)}
                  placeholder="Write paragraphs separated by blank lines..."
                  className="px-3 py-2 bg-surface border border-outline-variant rounded text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>
            </div>
            <div className="flex flex-col gap-3 pt-2 border-t border-outline-variant">
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-on-surface">Privacy Policy Title</span>
                <input
                  type="text"
                  value={form.privacyTitle}
                  onChange={(e) => setField('privacyTitle', e.target.value)}
                  className="px-3 py-2 bg-surface border border-outline-variant rounded text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-on-surface">Privacy Policy Body</span>
                <textarea
                  rows={3}
                  value={form.privacyBody}
                  onChange={(e) => setField('privacyBody', e.target.value)}
                  className="px-3 py-2 bg-surface border border-outline-variant rounded text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>
            </div>
            <div className="flex flex-col gap-3 pt-2 border-t border-outline-variant">
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-on-surface">Terms Page Title</span>
                <input
                  type="text"
                  value={form.termsTitle}
                  onChange={(e) => setField('termsTitle', e.target.value)}
                  className="px-3 py-2 bg-surface border border-outline-variant rounded text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-on-surface">Terms Page Body</span>
                <textarea
                  rows={3}
                  value={form.termsBody}
                  onChange={(e) => setField('termsBody', e.target.value)}
                  className="px-3 py-2 bg-surface border border-outline-variant rounded text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>
            </div>
          </section>

          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 bg-primary text-on-primary text-xs font-semibold rounded hover:bg-primary-deep disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Saving…' : 'Save All Website Settings'}
            </button>
            {statusMsg && (
              <span className={`text-xs font-medium ${statusMsg.ok ? 'text-success' : 'text-error'}`}>
                {statusMsg.text}
              </span>
            )}
          </div>
        </form>
      </main>
    </div>
  );
}
