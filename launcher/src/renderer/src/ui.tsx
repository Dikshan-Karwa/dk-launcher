/** Small building blocks used by every screen. */
import type { ReactNode } from 'react';

const PATHS = {
  home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  box: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9',
  shirt: 'M8 4l-5 3 2 4 2-1v10h10V10l2 1 2-4-5-3a4 4 0 0 1-8 0z',
  gauge: 'M4 18a9 9 0 1 1 16 0M12 14l4-5',
  gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 1 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19',
  moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z',
};
export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}

type ButtonProps = {
  children: ReactNode;
  onClick?: () => void;
  kind?: 'primary' | 'plain' | 'danger';
  disabled?: boolean;
  type?: 'button' | 'submit';
  className?: string;
};

export function Button({ children, onClick, kind = 'plain', disabled, type = 'button', className = '' }: ButtonProps) {
  const look = {
    primary: 'bg-accent text-ink border-transparent',
    plain: 'bg-white/5 border-line',
    danger: 'bg-danger/10 border-danger/40 text-danger',
  }[kind];
  return (
    <button type={type} onClick={onClick} disabled={disabled}
      className={`lift rounded-xl border px-4 py-2 text-sm font-semibold ${look} ${className}`}>
      {children}
    </button>
  );
}

export function Choice<T extends string>({ value, options, onChange, label }: {
  value: T;
  options: { value: T; label: ReactNode }[];
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="no-drag inline-flex gap-1 rounded-xl border border-line bg-black/30 p-1">
      {options.map((option) => (
        <button key={option.value} type="button" role="radio" aria-checked={value === option.value}
          onClick={() => onChange(option.value)}
          className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-semibold transition-colors ${
            value === option.value ? 'bg-white/12 text-white' : 'text-muted hover:text-white'
          }`}>
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Panel({ title, children, className = '' }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-line bg-panel p-5 ${className}`}>
      {title && <h2 className="mb-3 text-[15px] font-bold">{title}</h2>}
      {children}
    </section>
  );
}

export function Page({ title, children, actions }: { title: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="mb-4 flex items-center gap-3">
        <h1 className="mr-auto text-2xl font-extrabold">{title}</h1>
        {actions}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto pr-1">{children}</div>
    </div>
  );
}

/** "1.20 to 1.21.11" for a long list of versions (newest first), the plain list for a short one. */
export function versionRange(versions: string[]): string {
  return versions.length > 3 ? `${versions[versions.length - 1]} to ${versions[0]}` : versions.join(', ');
}
