import React, { useState } from 'react';
import { Menu, Search, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { AppRoute } from '../types';

interface PublicShellProps {
  activeNav: string;
  onNavigate: (next: AppRoute) => void;
  showReadingProgress?: number | null;
  children: React.ReactNode;
}

export function PublicShell({
  activeNav,
  onNavigate,
  showReadingProgress = null,
  children,
}: PublicShellProps) {
  const { categories, settings } = useStore();
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = [
    { label: 'Home', key: 'home', action: () => onNavigate({ mode: 'public', route: { view: 'home' } }) },
    ...categories.slice(0, 5).map((cat) => ({
      label: cat.name,
      key: cat.slug,
      action: () =>
        onNavigate({ mode: 'public', route: { view: 'archive', category: cat.slug } }),
    })),
  ];

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    setSearchOpen(false);
    onNavigate({
      mode: 'public',
      route: { view: 'archive', category: 'all', search: q },
    });
  };

  const handleSubscribeClick = () => {
    if (activeNav === 'home') {
      const el = document.getElementById('newsletter');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    onNavigate({ mode: 'public', route: { view: 'home' } });
    setTimeout(() => {
      document.getElementById('newsletter')?.scrollIntoView({ behavior: 'smooth' });
    }, 80);
  };

  const primaryWord = settings.brandPrimaryPart || settings.siteName;
  const accentWord = settings.brandAccentPart || '';

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      {showReadingProgress !== null && (
        <div className="fixed top-0 left-0 right-0 z-50 h-1 bg-surface-container">
          <div
            className="h-full bg-primary transition-all duration-150 ease-out"
            style={{ width: `${showReadingProgress}%` }}
          />
        </div>
      )}

      <header
        className={`sticky ${showReadingProgress !== null ? 'top-1' : 'top-0'} z-40 bg-surface border-b border-outline-variant`}
      >
        <div className="max-w-[1280px] mx-auto px-4 md:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
              className="md:hidden inline-flex items-center justify-center w-9 h-9 text-on-surface hover:text-primary rounded border border-outline-variant transition-colors"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ mode: 'public', route: { view: 'home' } })}
              className="flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-sm whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="inline-flex items-center justify-center w-7 h-7 bg-primary text-on-primary font-headline font-extrabold text-sm rounded-sm">
                {settings.brandMark || 'P'}
              </span>
              <span className="font-headline font-extrabold text-[18px] tracking-tight text-on-surface">
                {primaryWord}
                {accentWord && <span className="text-primary"> {accentWord}</span>}
              </span>
            </button>
          </div>

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-6">
            {navItems.map((item) => {
              const isActive = activeNav === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={item.action}
                  className={`font-body text-sm font-semibold py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'text-primary border-primary'
                      : 'text-on-surface-variant border-transparent hover:text-on-surface'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="Search articles"
              aria-expanded={searchOpen}
              className="inline-flex items-center justify-center w-9 h-9 bg-surface text-on-surface rounded border border-outline-variant hover:bg-surface-container-low hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors cursor-pointer"
            >
              {searchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={handleSubscribeClick}
              className="hidden sm:inline-flex items-center justify-center px-4 py-2 bg-primary text-on-primary font-body text-xs font-semibold rounded border border-primary hover:bg-primary-deep hover:border-primary-deep transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {settings.newsletterCtaLabel || 'Subscribe'}
            </button>
          </div>
        </div>

        {searchOpen && (
          <div className="border-t border-outline-variant bg-background">
            <form
              onSubmit={handleSearchSubmit}
              className="max-w-[1280px] mx-auto px-4 md:px-6 py-4 flex items-center gap-2"
            >
              <div className="relative flex-1 flex items-center">
                <Search
                  className="w-4 h-4 text-on-surface-variant absolute left-3 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Search ${settings.siteName} stories, brands, or authors...`}
                  className="w-full pl-10 pr-4 py-2 bg-surface text-on-surface font-body text-sm border border-outline-variant rounded placeholder:text-on-surface-variant focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 bg-primary text-on-primary text-xs font-semibold rounded hover:bg-primary-deep transition-colors whitespace-nowrap cursor-pointer"
              >
                Search
              </button>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="px-4 py-2 bg-surface text-on-surface-variant hover:text-on-surface border border-outline-variant rounded text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                Close
              </button>
            </form>
          </div>
        )}

        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="md:hidden border-t border-outline-variant bg-surface px-4 py-4 flex flex-col gap-1"
          >
            {navItems.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  item.action();
                }}
                className={`text-left py-2 px-2 rounded text-sm font-semibold ${
                  activeNav === item.key
                    ? 'text-primary bg-primary-tint'
                    : 'text-on-surface hover:bg-surface-container-low'
                }`}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigate({ mode: 'admin', section: 'overview' });
              }}
              className="text-left py-2 px-2 mt-2 border-t border-outline-variant text-sm font-semibold text-on-surface-variant"
            >
              Admin Studio
            </button>
          </nav>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="bg-surface border-t border-outline-variant">
        <div className="max-w-[1280px] mx-auto px-4 md:px-6 py-8">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 pb-6 border-b border-outline-variant">
            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                onClick={() => onNavigate({ mode: 'public', route: { view: 'home' } })}
                className="flex items-center gap-2 cursor-pointer w-fit"
              >
                <span className="inline-flex items-center justify-center w-6 h-6 bg-primary text-on-primary font-headline font-bold text-xs rounded-sm">
                  {settings.brandMark || 'P'}
                </span>
                <span className="font-headline font-bold text-base text-on-surface">
                  {primaryWord}
                  {accentWord && <span className="text-primary"> {accentWord}</span>}
                </span>
              </button>
              <p className="font-body text-xs text-on-surface-variant max-w-md">
                {settings.tagline}
              </p>
            </div>
            <nav aria-label="Footer links" className="flex flex-wrap items-center gap-6">
              <button
                type="button"
                onClick={() => onNavigate({ mode: 'public', route: { view: 'about' } })}
                className="font-body text-xs font-semibold text-on-surface-variant hover:text-primary transition-colors cursor-pointer"
              >
                About
              </button>
              <button
                type="button"
                onClick={() => onNavigate({ mode: 'public', route: { view: 'contact' } })}
                className="font-body text-xs font-semibold text-on-surface-variant hover:text-primary transition-colors cursor-pointer"
              >
                Contact
              </button>
              <button
                type="button"
                onClick={() => onNavigate({ mode: 'public', route: { view: 'privacy' } })}
                className="font-body text-xs font-semibold text-on-surface-variant hover:text-primary transition-colors cursor-pointer"
              >
                Privacy Policy
              </button>
              <button
                type="button"
                onClick={() => onNavigate({ mode: 'public', route: { view: 'terms' } })}
                className="font-body text-xs font-semibold text-on-surface-variant hover:text-primary transition-colors cursor-pointer"
              >
                Terms
              </button>
              <button
                type="button"
                onClick={() => onNavigate({ mode: 'admin', section: 'overview' })}
                className="font-body text-xs font-semibold text-primary hover:text-primary-deep transition-colors cursor-pointer"
              >
                Admin Studio
              </button>
            </nav>
          </div>
          <div className="pt-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
            <p className="font-body text-xs text-on-surface-variant">
              {settings.footerCopyright || `© 2026 ${settings.siteName}.`}
              {settings.cities ? ` ${settings.cities}.` : ''}
            </p>
            {settings.editorialEmail && (
              <p className="font-body text-xs text-on-surface-variant">
                Editorial Desk: {settings.editorialEmail}
              </p>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
