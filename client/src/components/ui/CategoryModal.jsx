import { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import { useCategories } from '../../context/CategoryContext';
import { useToast } from '../../context/ToastContext';
import {
  CATEGORY_COLOR_PALETTE,
  PICKABLE_CATEGORY_ICONS,
  getCategoryIconComponent,
} from '../../utils/categoryIcons';
import { CategoryIcon } from './CategoryIcon';

export function CategoryModal({
  isOpen,
  onClose,
  initialType = 'expense',
  editingCategory = null,
  onSaved,
}) {
  const { createCategory, updateCategory } = useCategories();
  const { showToast } = useToast();

  const [name, setName] = useState('');
  const [type, setType] = useState(initialType);
  const [icon, setIcon] = useState('Tag');
  const [color, setColor] = useState('#6366f1');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (editingCategory) {
      setName(editingCategory.name || '');
      setType(editingCategory.type || initialType);
      setIcon(editingCategory.icon || 'Tag');
      setColor(editingCategory.color || '#6366f1');
    } else {
      setName('');
      setType(initialType || 'expense');
      setIcon(initialType === 'income' ? 'Coins' : 'Tag');
      setColor(initialType === 'income' ? '#10b981' : '#6366f1');
    }
  }, [isOpen, editingCategory, initialType]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !submitting) onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, submitting, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      setError('Category name must be at least 2 characters.');
      return;
    }
    if (trimmed.length > 40) {
      setError('Category name cannot exceed 40 characters.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      let saved;
      if (editingCategory) {
        saved = await updateCategory(editingCategory.id || editingCategory._id, {
          name: trimmed,
          icon,
          color,
        });
        showToast(`Category "${saved.name}" updated.`, 'success');
      } else {
        saved = await createCategory({
          name: trimmed,
          type,
          icon,
          color,
        });
        showToast(`Category "${saved.name}" created.`, 'success');
      }
      onSaved?.(saved);
      onClose?.();
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Could not save category.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="category-modal-title"
    >
      <div
        className="fixed inset-0 backdrop-blur-md"
        style={{ backgroundColor: 'var(--glass-backdrop)' }}
        onClick={() => !submitting && onClose?.()}
      />

      <div className="glass-modal animate-modal-in relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2
              id="category-modal-title"
              className="text-lg font-semibold text-slate-900 dark:text-white"
            >
              {editingCategory ? 'Edit Custom Category' : 'Create Custom Category'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Personalize your own income or expense category with an icon and color.
            </p>
          </div>
          <button
            type="button"
            onClick={() => !submitting && onClose?.()}
            aria-label="Close modal"
            className="rounded-xl p-1.5 text-slate-500 transition hover:bg-slate-900/5 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Live Preview Pill */}
        <div className="glass-panel mt-4 flex items-center justify-between rounded-2xl px-4 py-3">
          <div className="flex items-center gap-3">
            <CategoryIcon icon={icon} color={color} size="md" />
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {name.trim() || 'Category Preview'}
              </p>
              <p className="text-[11px] capitalize text-slate-500 dark:text-slate-400">
                {type} · Custom Category
              </p>
            </div>
          </div>
          <span
            className="h-3.5 w-3.5 rounded-full ring-2 ring-white/70 dark:ring-slate-800"
            style={{ backgroundColor: color }}
          />
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {error && (
            <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-600 dark:text-rose-300">
              {error}
            </div>
          )}

          {/* Type Selector */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Category Type
            </label>
            <div className="grid grid-cols-2 gap-2">
              {['expense', 'income'].map((opt) => (
                <button
                  key={opt}
                  type="button"
                  disabled={Boolean(editingCategory)}
                  onClick={() => setType(opt)}
                  className={`rounded-2xl px-4 py-2.5 text-sm font-semibold capitalize transition ${
                    type === opt
                      ? opt === 'expense'
                        ? 'bg-rose-500/18 text-rose-700 ring-1 ring-rose-500/40 dark:text-rose-300'
                        : 'bg-emerald-500/18 text-emerald-700 ring-1 ring-emerald-500/40 dark:text-emerald-300'
                      : 'glass-btn-secondary text-slate-600 dark:text-slate-300'
                  } ${editingCategory ? 'cursor-not-allowed opacity-70' : ''}`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          {/* Name Input */}
          <div>
            <label
              htmlFor="custom-category-name"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300"
            >
              Category Name
            </label>
            <input
              id="custom-category-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Pet Care, Subscriptions, Side Hustle"
              maxLength={40}
              required
              className="glass-input w-full rounded-2xl px-3.5 py-2.5 text-sm"
            />
          </div>

          {/* Color Palette */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Color
            </label>
            <div className="flex flex-wrap gap-2">
              {CATEGORY_COLOR_PALETTE.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setColor(hex)}
                  aria-label={`Select color ${hex}`}
                  className={`flex h-8 w-8 items-center justify-center rounded-full transition hover:scale-110 ${
                    color === hex
                      ? 'ring-2 ring-slate-900 ring-offset-2 dark:ring-white dark:ring-offset-slate-900'
                      : ''
                  }`}
                  style={{ backgroundColor: hex }}
                >
                  {color === hex && <Check className="h-4 w-4 text-white" />}
                </button>
              ))}
            </div>
          </div>

          {/* Icon Picker */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Icon
            </label>
            <div className="grid grid-cols-7 gap-2">
              {PICKABLE_CATEGORY_ICONS.map((iconName) => {
                const IconComp = getCategoryIconComponent(iconName);
                const selected = icon === iconName;
                return (
                  <button
                    key={iconName}
                    type="button"
                    onClick={() => setIcon(iconName)}
                    title={iconName}
                    aria-label={`Select ${iconName} icon`}
                    className={`flex h-10 w-full items-center justify-center rounded-2xl transition ${
                      selected
                        ? 'ring-2 ring-indigo-500'
                        : 'glass-btn-secondary hover:scale-105'
                    }`}
                    style={
                      selected
                        ? { backgroundColor: `${color}24`, color }
                        : undefined
                    }
                  >
                    <IconComp className="h-4 w-4" />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => onClose?.()}
              disabled={submitting}
              className="glass-btn-secondary rounded-2xl px-4 py-2.5 text-sm font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="glass-btn-primary rounded-2xl px-5 py-2.5 text-sm font-semibold disabled:opacity-50"
            >
              {submitting
                ? 'Saving...'
                : editingCategory
                  ? 'Save Changes'
                  : 'Create Category'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default CategoryModal;
