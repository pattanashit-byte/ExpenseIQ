export function Spinner({
  size = 'md',
  label,
  text,
  fullScreen = false,
  fullPage = false,
  className = '',
}) {
  const message = label || text;
  const sizeClass =
    size === 'sm'
      ? 'h-4 w-4 border-2'
      : size === 'lg'
        ? 'h-9 w-9 border-[3px]'
        : 'h-6 w-6 border-2';

  const spinnerNode = (
    <div
      className={`inline-flex flex-col items-center justify-center gap-2.5 ${className}`}
      role="status"
      aria-live="polite"
    >
      <span
        className={`${sizeClass} animate-spin rounded-full border-indigo-500/25 border-t-indigo-500 dark:border-indigo-400/25 dark:border-t-indigo-400`}
      />
      {message && (
        <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
          {message}
        </span>
      )}
    </div>
  );

  if (fullScreen || fullPage) {
    return (
      <div className="liquid-bg flex min-h-screen w-full items-center justify-center">
        <div className="glass-card rounded-3xl px-8 py-6">{spinnerNode}</div>
      </div>
    );
  }

  return spinnerNode;
}

export function PageLoader({ label = 'Loading ExpenseIQ...', text }) {
  return <Spinner size="lg" label={text || label} fullScreen />;
}

export default Spinner;
