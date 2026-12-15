import React from 'react';
import { Inbox } from 'lucide-react';

export function EmptyState({
  icon: Icon = Inbox,
  title = 'No data yet',
  description,
  message,
  action,
  actionLabel,
  onAction,
}) {
  const body = description || message;

  const renderIcon = () => {
    if (!Icon) return null;
    if (React.isValidElement(Icon)) return Icon;
    return <Icon className="h-6 w-6 text-indigo-500 dark:text-indigo-400" />;
  };

  return (
    <div className="glass-panel flex flex-col items-center justify-center rounded-3xl px-6 py-12 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-500/12 ring-1 ring-indigo-500/20 dark:bg-indigo-400/15">
        {renderIcon()}
      </div>
      <h3 className="text-base font-semibold text-slate-900 dark:text-white">
        {title}
      </h3>
      {body && (
        <p className="mt-1.5 max-w-sm text-sm text-slate-600 dark:text-slate-400">
          {body}
        </p>
      )}
      {action ? (
        <div className="mt-5">{action}</div>
      ) : actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="glass-btn-primary mt-5 rounded-2xl px-4 py-2 text-sm font-semibold"
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}

export default EmptyState;
