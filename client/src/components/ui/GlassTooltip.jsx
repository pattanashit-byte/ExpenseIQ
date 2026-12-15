import { formatCurrency } from '../../utils/formatters';

export function GlassTooltip({
  active,
  payload,
  label,
  valueFormatter = formatCurrency,
}) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="glass-tooltip min-w-[168px] rounded-2xl px-3.5 py-2.5 text-xs">
      {label !== undefined && label !== null && (
        <p className="mb-1.5 font-semibold text-slate-900 dark:text-white">
          {label}
        </p>
      )}
      <div className="space-y-1">
        {payload.map((entry, idx) => {
          const color = entry.color || entry.payload?.fill || '#6366f1';
          const displayVal =
            typeof entry.value === 'number'
              ? valueFormatter(entry.value)
              : entry.value;

          return (
            <div
              key={`${entry.name || entry.dataKey || idx}`}
              className="flex items-center justify-between gap-4"
            >
              <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: color }}
                />
                {entry.name}
              </span>
              <span className="tabular-nums font-semibold text-slate-900 dark:text-white">
                {displayVal}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default GlassTooltip;
