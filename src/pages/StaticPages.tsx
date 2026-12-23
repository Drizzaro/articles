import React, { useEffect, useState } from 'react';
import { CheckCircle2, Mail, MapPin } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { applyDocumentSeo } from '../lib/seo';

export function ContactPage() {
  const { submitContact, settings } = useStore();
  const [senderName, setSenderName] = useState('');
  const [brandName, setBrandName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    applyDocumentSeo({
      title: `Contact — ${settings.siteName}`,
      description: `Send editorial pitches, press kits, or inquiries to ${settings.siteName}.`,
      canonical: `${settings.siteUrl}/contact`,
    });
  }, [settings]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!senderName.trim() || !email.trim() || !message.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await submitContact({
        senderName: senderName.trim(),
        brandName: brandName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        subject: subject.trim() || 'General Editorial Inquiry',
        message: message.trim(),
      });
      if (!res.ok) {
        setError(res.error || 'Could not submit inquiry.');
        return;
      }
      setSubmitted(true);
      setSenderName('');
      setBrandName('');
      setEmail('');
      setPhone('');
      setSubject('');
      setMessage('');
    } catch {
      setError('Unable to send message right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-background min-h-[70vh] py-12">
      <div className="max-w-[1040px] mx-auto px-4 md:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 flex flex-col gap-5">
          <div>
            <span className="font-body text-[11px] font-bold tracking-wider text-primary uppercase block mb-1">
              Editorial Desk
            </span>
            <h1 className="font-headline font-extrabold text-[32px] leading-[38px] tracking-tight text-on-surface">
              Contact {settings.siteName}
            </h1>
            <p className="font-body text-[15px] leading-relaxed text-on-surface-variant mt-2">
              {settings.tagline}
            </p>
          </div>
          {(settings.editorialEmail || settings.cities) && (
            <div className="border-t border-outline-variant pt-5 flex flex-col gap-3 text-sm text-on-surface">
              {settings.editorialEmail && (
                <div className="flex items-center gap-3">
                  <Mail className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                  <span>{settings.editorialEmail}</span>
                </div>
              )}
              {settings.cities && (
                <div className="flex items-center gap-3">
                  <MapPin className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                  <span>{settings.cities}</span>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 bg-surface border border-outline-variant rounded-sm p-6 md:p-8">
          {submitted ? (
            <div className="py-8 flex flex-col items-start gap-3">
              <CheckCircle2 className="w-8 h-8 text-success" aria-hidden="true" />
              <h2 className="font-headline text-xl font-bold text-on-surface">
                Message received
              </h2>
              <p className="font-body text-sm text-on-surface-variant max-w-md">
                Your inquiry has been securely saved to the editorial inbox.
              </p>
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="mt-2 px-4 py-2 border border-outline-variant rounded text-sm font-semibold text-on-surface hover:border-primary hover:text-primary transition-colors cursor-pointer"
              >
                Send Another Message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="font-body text-xs font-semibold text-on-surface">Full Name *</span>
                  <input
                    required
                    type="text"
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    className="px-3 py-2 bg-surface border border-outline-variant rounded text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="font-body text-xs font-semibold text-on-surface">Brand / Company</span>
                  <input
                    type="text"
                    value={brandName}
                    onChange={(e) => setBrandName(e.target.value)}
                    className="px-3 py-2 bg-surface border border-outline-variant rounded text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                  />
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="font-body text-xs font-semibold text-on-surface">Email *</span>
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="px-3 py-2 bg-surface border border-outline-variant rounded text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                  />
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="font-body text-xs font-semibold text-on-surface">Phone</span>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="px-3 py-2 bg-surface border border-outline-variant rounded text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                  />
                </label>
              </div>
              <label className="flex flex-col gap-1.5">
                <span className="font-body text-xs font-semibold text-on-surface">Subject</span>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="px-3 py-2 bg-surface border border-outline-variant rounded text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-body text-xs font-semibold text-on-surface">Message *</span>
                <textarea
                  required
                  rows={5}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="px-3 py-2 bg-surface border border-outline-variant rounded text-sm focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </label>
              {error && <p className="text-xs text-error font-medium">{error}</p>}
              <button
                type="submit"
                disabled={submitting}
                className="self-start px-6 py-2.5 bg-primary text-on-primary text-sm font-semibold rounded hover:bg-primary-deep transition-colors disabled:opacity-60 cursor-pointer"
              >
                {submitting ? 'Submitting...' : 'Submit Inquiry'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export function InfoPage({ type }: { type: 'about' | 'privacy' | 'terms' }) {
  const { settings } = useStore();
  const title =
    type === 'about'
      ? settings.aboutTitle || 'About'
      : type === 'privacy'
      ? settings.privacyTitle || 'Privacy Policy'
      : settings.termsTitle || 'Terms of Service';
  const body =
    type === 'about'
      ? settings.aboutBody
      : type === 'privacy'
      ? settings.privacyBody
      : settings.termsBody;

  const paragraphs = body
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  useEffect(() => {
    applyDocumentSeo({
      title: `${title} — ${settings.siteName}`,
      description: paragraphs[0] || settings.tagline,
      canonical: `${settings.siteUrl}/${type}`,
    });
  }, [paragraphs, settings, title, type]);

  return (
    <article className="max-w-3xl mx-auto px-4 md:px-6 py-12 flex flex-col gap-5 min-h-[60vh]">
      <span className="font-body text-[11px] font-bold tracking-wider text-primary uppercase">
        {type === 'about' ? 'About Us' : 'Legal'}
      </span>
      <h1 className="font-headline font-extrabold text-[32px] leading-[38px] md:text-[40px] md:leading-[46px] tracking-tight text-on-surface text-balance">
        {title}
      </h1>
      <div className="border-t border-outline-variant pt-6 flex flex-col gap-4">
        {paragraphs.length === 0 ? (
          <p className="font-body text-[15px] text-on-surface-variant">
            This page has not been filled in yet. You can edit its heading and content anytime from Admin Studio → Website Settings.
          </p>
        ) : (
          paragraphs.map((p, idx) => (
            <p key={idx} className="font-body text-[16px] leading-[28px] text-on-surface-variant">
              {p}
            </p>
          ))
        )}
      </div>
    </article>
  );
}
