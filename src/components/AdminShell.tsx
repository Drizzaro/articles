import React, { useState } from 'react';
import {
  ArrowRightLeft,
  CheckCircle2,
  Database,
  Eye,
  EyeOff,
  FileClock,
  FileText,
  FolderOpen,
  Globe,
  Image as ImageIcon,
  Inbox,
  KeyRound,
  LayoutDashboard,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Menu,
  Settings,
  ShieldCheck,
  Sparkles,
  SquarePen,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { AdminSection, AppRoute } from '../types';
import { AuthorAvatar } from './MediaImage';

interface AdminShellProps {
  activeSection: AdminSection;
  onNavigate: (next: AppRoute) => void;
  children: React.ReactNode;
}

export function AdminShell({ activeSection, onNavigate, children }: AdminShellProps) {
  const {
    authReady,
    authSource,
    isVercel,
    storageMode,
    isAdmin,
    setupAccessCode,
    loginWithCode,
    logoutAdmin,
    draftArticles,
    contacts,
    subscribers,
    redirects,
    settings,
  } = useStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accessCode, setAccessCode] = useState('');
  const [confirmCode, setConfirmCode] = useState('');
  const [showCode, setShowCode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loginError, setLoginError] = useState('');

  if (!authReady) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="flex items-center gap-3 text-sm font-semibold text-on-surface-variant">
          <Loader2 className="w-5 h-5 animate-spin text-primary" />
          <span>Checking studio session…</span>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    const isSetupMode = authSource === 'unset';

    const handleSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      setLoginError('');

      const trimmed = accessCode.trim();
      if (!trimmed) {
        setLoginError('Enter your access code.');
        return;
      }

      if (isSetupMode) {
        if (trimmed.length < 4) {
          setLoginError('Choose an access code of at least 4 characters.');
          return;
        }
        if (trimmed !== confirmCode.trim()) {
          setLoginError('Access codes do not match.');
          return;
        }
      }

      setSubmitting(true);
      try {
        const res = isSetupMode
          ? await setupAccessCode(trimmed)
          : await loginWithCode(trimmed);
        if (!res.ok) {
          setLoginError(res.error || 'Authentication failed.');
        } else {
          setAccessCode('');
          setConfirmCode('');
        }
      } finally {
        setSubmitting(false);
      }
    };

    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-md bg-surface border border-outline-variant rounded-sm p-8 flex flex-col gap-6">
          <div className="flex items-center justify-between border-b border-outline-variant pb-4">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center justify-center w-8 h-8 bg-primary text-on-primary font-headline font-extrabold text-sm rounded-sm">
                {settings.brandMark || 'P'}
              </span>
              <div className="flex flex-col">
                <span className="font-headline font-bold text-sm text-on-surface leading-tight">
                  {settings.siteName.toUpperCase()}
                </span>
                <span className="font-mono text-xs text-on-surface-variant leading-tight">
                  /admin studio
                </span>
              </div>
            </div>
            <Lock className="w-4 h-4 text-primary" aria-hidden="true" />
          </div>

          <div className="flex flex-col gap-1.5">
            <h1 className="font-headline text-2xl font-bold text-on-surface">
              {isSetupMode ? 'Set Admin Access Code' : 'Admin Studio Login'}
            </h1>
            <p className="font-body text-xs text-on-surface-variant leading-relaxed">
              {isSetupMode
                ? isVercel
                  ? 'On Vercel, add ADMIN_ACCESS_CODE in Project Settings → Environment Variables and redeploy so your passcode persists across serverless instances.'
                  : 'First-time setup: choose your private admin access code. It is hashed securely on the server and locks this setup screen once saved. You can also override it anytime via ADMIN_ACCESS_CODE in Settings → Secrets.'
                : 'Enter your private admin access code to unlock publishing, media, brands, SEO, and website settings.'}
            </p>
          </div>

          {isSetupMode && isVercel && (
            <div className="px-3.5 py-2.5 bg-warning-container text-on-warning-container border border-warning/20 rounded-sm text-xs leading-relaxed">
              <strong>Vercel setup required:</strong> Go to{' '}
              <span className="font-mono">Project Settings → Environment Variables</span>, add{' '}
              <span className="font-mono">ADMIN_ACCESS_CODE</span>, then redeploy.
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-body text-xs font-semibold text-on-surface">
                {isSetupMode ? 'New Access Code' : 'Access Code'}
              </span>
              <div className="relative flex items-center">
                <input
                  type={showCode ? 'text' : 'password'}
                  autoFocus
                  required
                  autoComplete={isSetupMode ? 'new-password' : 'current-password'}
                  value={accessCode}
                  onChange={(e) => setAccessCode(e.target.value)}
                  placeholder="Enter access code"
                  className="w-full pl-3 pr-10 py-2.5 bg-surface border border-outline-variant rounded text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowCode((v) => !v)}
                  aria-label={showCode ? 'Hide access code' : 'Show access code'}
                  className="absolute right-2.5 text-on-surface-variant hover:text-on-surface cursor-pointer"
                >
                  {showCode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </label>

            {isSetupMode && (
              <label className="flex flex-col gap-1.5">
                <span className="font-body text-xs font-semibold text-on-surface">
                  Confirm Access Code
                </span>
                <input
                  type={showCode ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={confirmCode}
                  onChange={(e) => setConfirmCode(e.target.value)}
                  placeholder="Re-enter access code"
                  className="w-full px-3 py-2.5 bg-surface border border-outline-variant rounded text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>
            )}

            {loginError && (
              <div className="px-3.5 py-2.5 bg-error-container text-on-error-container border border-error/20 rounded-sm text-xs font-medium">
                {loginError}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || (isSetupMode && isVercel)}
              className="w-full py-2.5 px-4 bg-primary text-on-primary text-sm font-semibold rounded hover:bg-primary-deep disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{isSetupMode ? 'Saving code…' : 'Verifying…'}</span>
                </>
              ) : (
                <>
                  <KeyRound className="w-4 h-4" />
                  <span>{isSetupMode ? 'Save Code & Enter Studio' : 'Unlock Admin Studio'}</span>
                </>
              )}
            </button>
          </form>

          <div className="pt-4 border-t border-outline-variant flex items-center justify-between text-xs">
            <span className="text-on-surface-variant">Server-verified passcode</span>
            <button
              type="button"
              onClick={() => onNavigate({ mode: 'public', route: { view: 'home' } })}
              className="font-semibold text-primary hover:text-primary-deep cursor-pointer"
            >
              Back to Live Site
            </button>
          </div>
        </div>
      </div>
    );
  }

  const unreadContacts = contacts.filter((c) => !c.read).length;

  const primaryNav: Array<{
    key: AdminSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { key: 'overview', label: 'Overview', icon: LayoutDashboard },
    { key: 'articles', label: 'All Articles', icon: FileText },
    { key: 'editor', label: 'Create Article', icon: SquarePen },
    { key: 'drafts', label: 'Drafts', icon: FileClock, badge: draftArticles.length || undefined },
    { key: 'published', label: 'Published Articles', icon: CheckCircle2 },
    { key: 'categories', label: 'Categories', icon: FolderOpen },
    { key: 'brands', label: 'Featured Brands', icon: Sparkles },
    { key: 'media', label: 'Media Library', icon: ImageIcon },
    { key: 'inbox', label: 'Contact Inbox', icon: Inbox, badge: unreadContacts || undefined },
    { key: 'subscribers', label: 'Subscribers', icon: Mail, badge: subscribers.length || undefined },
    { key: 'redirects', label: 'Slug Redirects', icon: ArrowRightLeft, badge: redirects.length || undefined },
  ];

  const secondaryNav: Array<{
    key: AdminSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { key: 'database', label: 'Firestore DB', icon: Database },
    { key: 'admins', label: 'Access Code', icon: KeyRound },
    { key: 'seo', label: 'SEO Settings', icon: Globe },
    { key: 'settings', label: 'Website Settings', icon: Settings },
  ];

  const handleSelectSection = (section: AdminSection) => {
    setMobileOpen(false);
    onNavigate({
      mode: 'admin',
      section,
      editingArticleId: section === 'editor' ? null : undefined,
    });
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-background text-on-surface">
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 bg-surface border-r border-outline-variant lg:sticky lg:top-0 lg:h-screen flex-col justify-between">
        <div className="flex flex-col overflow-y-auto">
          <div className="h-16 px-5 border-b border-outline-variant flex items-center justify-between shrink-0">
            <button
              type="button"
              onClick={() => handleSelectSection('overview')}
              className="flex items-center gap-2.5 cursor-pointer text-left"
            >
              <span className="inline-flex items-center justify-center w-7 h-7 bg-primary text-on-primary font-headline font-extrabold text-sm rounded-sm">
                {settings.brandMark || 'P'}
              </span>
              <div className="flex flex-col min-w-0">
                <span className="font-headline font-bold text-sm text-on-surface leading-tight truncate">
                  {settings.siteName.toUpperCase()}
                </span>
                <span className="font-mono text-[11px] text-on-surface-variant leading-tight">
                  /admin
                </span>
              </div>
            </button>
            <ShieldCheck className="w-4 h-4 text-primary shrink-0" aria-label="Protected Studio" />
          </div>

          <nav aria-label="Admin navigation" className="p-3 flex flex-col gap-0.5">
            {primaryNav.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleSelectSection(item.key)}
                  className={`flex items-center justify-between px-3 py-2 rounded font-body text-sm font-semibold transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-primary-tint text-on-primary-tint'
                      : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
                  }`}
                >
                  <span className="flex items-center gap-2.5 whitespace-nowrap">
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </span>
                  {typeof item.badge === 'number' && (
                    <span className="text-[11px] font-semibold px-1.5 py-0.5 bg-surface-container text-on-surface rounded-sm tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}

            <div className="my-2 border-t border-outline-variant" />

            {secondaryNav.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleSelectSection(item.key)}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded font-body text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-primary-tint text-on-primary-tint'
                      : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-outline-variant flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <AuthorAvatar name="Admin" size="md" />
            <div className="flex flex-col min-w-0">
              <span className="font-body text-xs font-semibold text-on-surface truncate">
                Administrator
              </span>
              <span className="font-body text-[11px] text-on-surface-variant truncate">
                Code-verified session
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => logoutAdmin()}
            aria-label="Lock studio"
            title="Lock studio"
            className="inline-flex items-center justify-center w-8 h-8 rounded text-on-surface-variant hover:text-primary hover:bg-surface-container-low transition-colors shrink-0 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <div className="lg:hidden bg-surface border-b border-outline-variant px-4 h-12 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="inline-flex items-center gap-2 text-xs font-semibold text-on-surface cursor-pointer"
          >
            {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            <span>Studio Menu</span>
          </button>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate({ mode: 'public', route: { view: 'home' } })}
              className="text-xs font-semibold text-primary cursor-pointer"
            >
              View Live Site
            </button>
            <button
              type="button"
              onClick={() => logoutAdmin()}
              className="text-xs font-semibold text-on-surface-variant cursor-pointer"
            >
              Lock
            </button>
          </div>
        </div>

        {mobileOpen && (
          <nav
            aria-label="Mobile admin navigation"
            className="lg:hidden bg-surface border-b border-outline-variant p-3 grid grid-cols-2 gap-1"
          >
            {[...primaryNav, ...secondaryNav].map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => handleSelectSection(item.key)}
                className={`text-left px-3 py-2 rounded text-xs font-semibold cursor-pointer ${
                  activeSection === item.key
                    ? 'bg-primary-tint text-on-primary-tint'
                    : 'text-on-surface hover:bg-surface-container-low'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>
        )}

        {storageMode === 'ephemeral' && (
          <div className="bg-warning-container text-on-warning-container border-b border-warning/20 px-4 md:px-8 py-2 text-xs">
            <strong>Temporary serverless storage:</strong> Changes made on Vercel are stored in
            temporary memory/disk and can reset after redeploys or idle restarts until a cloud
            database is connected.
          </div>
        )}

        {children}
      </div>
    </div>
  );
}
