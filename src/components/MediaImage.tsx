import { useState } from 'react';
import { Newspaper } from 'lucide-react';

interface MediaImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function MediaImage({ src, alt, className = '', fallbackLabel }: MediaImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-surface-container to-surface-container-high text-on-surface-variant p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Newspaper className="w-8 h-8 text-primary/60 mb-2" aria-hidden="true" />
        <span className="text-xs font-semibold tracking-wide text-on-surface-variant line-clamp-2">
          {fallbackLabel || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function AuthorAvatar({ name, size = 'sm' }: { name: string; size?: 'sm' | 'md' | 'lg' }) {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const sizeClass =
    size === 'lg' ? 'w-11 h-11 text-sm' : size === 'md' ? 'w-8 h-8 text-xs' : 'w-7 h-7 text-[11px]';

  return (
    <span
      className={`inline-flex items-center justify-center rounded-full bg-on-surface text-surface font-headline font-bold tracking-tight shrink-0 ${sizeClass}`}
      aria-hidden="true"
    >
      {initials || 'PI'}
    </span>
  );
}
