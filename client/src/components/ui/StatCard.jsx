import React from 'react';

const TONE_STYLES = {
  indigo: {
    iconWrap:
      'bg-indigo-500/15 text-indigo-600 dark:bg-indigo-400/15 dark:text-indigo-300 ring-1 ring-indigo-500/20',
    glow: 'from-indigo-500/20 via-indigo-400/5 to-transparent',
    badge: 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300',
  },
  emerald: {
    iconWrap:
      'bg-emerald-500/15 text-emerald-600 dark:bg-emerald-400/15 dark:text-emerald-300 ring-1 ring-emerald-500/20',
    glow: 'from-emerald-500/20 via-emerald-400/5 to-transparent',
    badge: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
  },
  rose: {
    iconWrap:
      'bg-rose-500/15 text-rose-600 dark:bg-rose-400/15 dark:text-rose-300 ring-1 ring-rose-500/20',
    glow: 'from-rose-500/20 via-rose-400/5 to-transparent',
    badge: 'bg-rose-500/12 text-rose-700 dark:text-rose-300',
  },
  amber: {
    iconWrap:
      'bg-amber-500/15 text-amber-600 dark:bg-amber-400/15 dark:text-amber-300 ring-1 ring-amber-500/20',
    glow: 'from-amber-500/20 via-amber-400/5 to-transparent',
    badge: 'bg-amber-500/12 text-amber-700 dark:text-amber-300',
  },
  sky: {
    iconWrap:
      'bg-sky-500/15 text-sky-600 dark:bg-sky-400/15 dark:text-sky-300 ring-1 ring-sky-500/20',
    glow: 'from-sky-500/20 via-sky-400/5 to-transparent',
    badge: 'bg-sky-500/12 text-sky-700 dark:text-sky-300',
  },
  violet: {
    iconWrap:
      'bg-violet-500/15 text-violet-600 dark:bg-violet-400/15 dark:text-violet-300 ring-1 ring-violet-500/20',
    glow: 'from-violet-500/20 via-violet-400/5 to-transparent',
    badge: 'bg-violet-500/12 text-violet-700 dark:text-violet-300',
  },
  slate: {
    iconWrap:
      'bg-slate-500/12 text-slate-700 dark:bg-white/10 dark:text-slate-200 ring-1 ring-slate-400/20',
    glow: 'from-slate-400/15 via-slate-300/5 to-transparent',
    badge: 'bg-slate-500/12 text-slate-700 dark:text-slate-300',
  },
};

const TONE_ALIASES = {
  primary: 'indigo',
  balance: 'indigo',
  blue: 'sky',
  income: 'emerald',
  green: 'emerald',
  success: 'emerald',
  expense: 'rose',
  red: 'rose',
  danger: 'rose',
  savings: 'amber',
  warning: 'amber',
  purple: 'violet',
};

export function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  tone,
  variant,
  accent,
  trend,
  className = '',
}) {
  const rawTone = tone || variant || accent || 'indigo';
  const resolvedKey = TONE_STYLES[rawTone]
    ? rawTone
    : TONE_ALIASES[rawTone] || 'indigo';
  const styles = TONE_STYLES[resolvedKey];

  const renderIcon = () => {
    if (!Icon) return null;
    if (React.isValidElement(Icon)) return Icon;
    return <Icon className="h-5 w-5" aria-hidden="true" />;
  };

  return (
    <div
      className={`glass-card glass-card-interactive relative overflow-hidden rounded-3xl p-5 ${className}`}
    >
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-gradient-to-br blur-2xl ${styles.glow}`}
      />

      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500 dark:text-slate-400">
            {title}
          </p>
          <p className="tabular-nums mt-2 truncate text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-[26px]">
            {value}
          </p>
        </div>

        {Icon && (
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${styles.iconWrap}`}
          >
            {renderIcon()}
          </div>
        )}
      </div>

      {(subtitle || trend) && (
        <div className="relative mt-3 flex flex-wrap items-center justify-between gap-2">
          {subtitle && (
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {subtitle}
            </p>
          )}
          {trend && (
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${styles.badge}`}
            >
              {typeof trend === 'string' ? trend : trend.label}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

export default StatCard;
