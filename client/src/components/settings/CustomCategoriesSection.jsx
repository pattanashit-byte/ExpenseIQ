import { useMemo, useState } from 'react';
import { AlertTriangle, Pencil, Plus, Tag, Trash2, X } from 'lucide-react';
import { useCategories } from '../../context/CategoryContext';
import { useToast } from '../../context/ToastContext';
import { CategoryIcon } from '../ui/CategoryIcon';
import { CategoryModal } from '../ui/CategoryModal';
import { ConfirmModal } from '../ui/ConfirmModal';

export function CustomCategoriesSection() {
  const {
    categories,
    customCategories,
    loading,
    removeCategory,
    refreshCategories,
  } = useCategories();
  const { showToast } = useToast();

  const [filterType, setFilterType] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);

  // Direct delete confirm (unused categories)
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Safe reassignment modal (in-use categories)
  const [reassignTarget, setReassignTarget] = useState(null);
  const [reassignTo, setReassignTo] = useState('');

  const visibleCustom = useMemo(() => {
    if (filterType === 'all') return customCategories;
    return customCategories.filter((c) => c.type === filterType);
  }, [customCategories, filterType]);

  const reassignmentOptions = useMemo(() => {
    if (!reassignTarget) return [];
    return categories.filter(
      (c) =>
        c.type === reassignTarget.type &&
        c.name.toLowerCase() !== reassignTarget.name.toLowerCase()
    );
  }, [categories, reassignTarget]);

  const openCreateModal = () => {
    setEditingCategory(null);
    setModalOpen(true);
  };

  const openEditModal = (cat) => {
    setEditingCategory(cat);
    setModalOpen(true);
  };

  const handleRequestDelete = (cat) => {
    if ((cat.usageCount || 0) > 0) {
      const fallback = cat.type === 'income' ? 'Other Income' : 'Other';
      setReassignTarget(cat);
      setReassignTo(fallback);
    } else {
      setDeleteTarget(cat);
    }
  };

  const handleConfirmDirectDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await removeCategory(deleteTarget.id || deleteTarget._id);
      showToast(`Deleted "${deleteTarget.name}".`, 'success');
      setDeleteTarget(null);
    } catch (err) {
      const data = err?.response?.data;
      if (err?.response?.status === 409 && data?.code === 'CATEGORY_IN_USE') {
        const fallback =
          deleteTarget.type === 'income' ? 'Other Income' : 'Other';
        setDeleteTarget(null);
        setReassignTarget({
          ...deleteTarget,
          usageCount: data.data?.transactionCount || 1,
          budgetCount: data.data?.budgetCount || 0,
        });
        setReassignTo(fallback);
      } else {
        showToast(data?.message || 'Failed to delete category.', 'error');
      }
    } finally {
      setDeleting(false);
    }
  };

  const handleConfirmReassignDelete = async (e) => {
    e.preventDefault();
    if (!reassignTarget || !reassignTo) return;
    setDeleting(true);
    try {
      await removeCategory(reassignTarget.id || reassignTarget._id, reassignTo);
      showToast(
        `Deleted "${reassignTarget.name}" and reassigned records to "${reassignTo}".`,
        'success'
      );
      setReassignTarget(null);
      setReassignTo('');
      await refreshCategories();
    } catch (err) {
      showToast(
        err?.response?.data?.message || 'Could not reassign and delete category.',
        'error'
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <section className="glass-card rounded-3xl p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Custom Categories
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Create private income and expense categories with custom icons and
            colors. They appear across transactions, budgets, analytics, and
            reports.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="glass-btn-primary inline-flex items-center justify-center gap-2 self-start rounded-2xl px-4 py-2.5 text-sm font-semibold sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          Create Custom Category
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        {[
          { key: 'all', label: `All (${customCategories.length})` },
          {
            key: 'expense',
            label: `Expense (${customCategories.filter((c) => c.type === 'expense').length})`,
          },
          {
            key: 'income',
            label: `Income (${customCategories.filter((c) => c.type === 'income').length})`,
          },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilterType(tab.key)}
            className={`rounded-2xl px-3.5 py-1.5 text-xs font-semibold transition ${
              filterType === tab.key
                ? 'bg-indigo-500/18 text-indigo-700 ring-1 ring-indigo-500/35 dark:text-indigo-300'
                : 'glass-btn-secondary text-slate-600 dark:text-slate-300'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Custom Category Cards */}
      <div className="mt-5">
        {loading && customCategories.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Loading custom categories...
          </p>
        ) : visibleCustom.length === 0 ? (
          <div className="glass-panel flex flex-col items-center justify-center rounded-2xl px-5 py-8 text-center">
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-500/12 text-indigo-500">
              <Tag className="h-5 w-5" />
            </div>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              No custom {filterType === 'all' ? '' : `${filterType} `}categories yet
            </p>
            <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
              Click “Create Custom Category” above or select “+ Create Custom Category”
              inside any transaction dropdown.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {visibleCustom.map((cat) => (
              <div
                key={cat.id || cat._id}
                className="glass-panel flex items-center justify-between gap-3 rounded-2xl p-3.5 transition hover:border-indigo-400/40"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <CategoryIcon icon={cat.icon} color={cat.color} size="md" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {cat.name}
                      </p>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          cat.type === 'income'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                        }`}
                      >
                        {cat.type}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {cat.usageCount || 0}{' '}
                      {(cat.usageCount || 0) === 1 ? 'transaction' : 'transactions'}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEditModal(cat)}
                    aria-label={`Edit ${cat.name}`}
                    title="Edit category"
                    className="rounded-xl p-2 text-slate-500 transition hover:bg-white/60 hover:text-indigo-600 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-indigo-300"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRequestDelete(cat)}
                    aria-label={`Delete ${cat.name}`}
                    title="Delete category"
                    className="rounded-xl p-2 text-slate-500 transition hover:bg-rose-500/10 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      <CategoryModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingCategory(null);
        }}
        initialType={filterType === 'income' ? 'income' : 'expense'}
        editingCategory={editingCategory}
      />

      {/* Direct Delete Confirm Modal (unused categories) */}
      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title={`Delete "${deleteTarget?.name || ''}"?`}
        message="This custom category is not linked to any transactions and will be permanently removed."
        confirmLabel="Delete Category"
        isLoading={deleting}
        onConfirm={handleConfirmDirectDelete}
        onCancel={() => !deleting && setDeleteTarget(null)}
      />

      {/* Safe Reassign & Delete Modal (in-use categories) */}
      {reassignTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reassign-modal-title"
        >
          <div
            className="fixed inset-0 backdrop-blur-md"
            style={{ backgroundColor: 'var(--glass-backdrop)' }}
            onClick={() => !deleting && setReassignTarget(null)}
          />
          <form
            onSubmit={handleConfirmReassignDelete}
            className="glass-modal animate-modal-in relative z-10 w-full max-w-md rounded-3xl p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600 ring-1 ring-amber-500/25 dark:text-amber-300">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h3
                    id="reassign-modal-title"
                    className="text-base font-semibold text-slate-900 dark:text-white"
                  >
                    Reassign before deleting
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    <strong>{reassignTarget.name}</strong> is currently used by{' '}
                    {reassignTarget.usageCount || 1} transaction(s). Choose a{' '}
                    {reassignTarget.type} category to move them to before deleting.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !deleting && setReassignTarget(null)}
                aria-label="Close modal"
                className="rounded-xl p-1.5 text-slate-500 hover:bg-slate-900/5 dark:text-slate-400 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5">
              <label
                htmlFor="reassign-category-select"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300"
              >
                Reassign Transactions To
              </label>
              <select
                id="reassign-category-select"
                value={reassignTo}
                onChange={(e) => setReassignTo(e.target.value)}
                required
                className="glass-input w-full rounded-2xl px-3.5 py-2.5 text-sm"
              >
                {reassignmentOptions.map((opt) => (
                  <option key={opt.id || opt._id} value={opt.name}>
                    {opt.name} {opt.isCustom ? '(Custom)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setReassignTarget(null)}
                disabled={deleting}
                className="glass-btn-secondary rounded-2xl px-4 py-2 text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={deleting || !reassignTo}
                className="rounded-2xl bg-gradient-to-r from-rose-500 to-red-600 px-4 py-2 text-sm font-semibold text-white shadow-lg transition hover:brightness-105 disabled:opacity-50"
              >
                {deleting ? 'Reassigning...' : 'Reassign & Delete'}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}

export default CustomCategoriesSection;
