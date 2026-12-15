import { useCategories } from '../context/CategoryContext';
import { CategoryModal } from '../components/ui/CategoryModal';
import { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  PiggyBank,
  Pencil,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  X,
  Wallet,
  TrendingDown,
  Gauge,
} from 'lucide-react';
import {
  getBudgets,
  createBudget,
  updateBudget,
  deleteBudget,
} from '../services/budgetService';
import { useToast } from '../context/ToastContext';
import { PageLoader, Spinner } from '../components/ui/Spinner';
import { EmptyState } from '../components/ui/EmptyState';
import { StatCard } from '../components/ui/StatCard';
import { ConfirmModal } from '../components/ui/ConfirmModal';
import {
  EXPENSE_CATEGORIES,
  MONTH_OPTIONS,
  formatCurrency,
  getCurrentMonthYear,
} from '../utils/formatters';

export const BudgetsPage = () => {
  const { expenseCategoryNames, refreshCategories } = useCategories();
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const { month: defaultMonth, year: defaultYear } = getCurrentMonthYear();
  const [selectedMonth, setSelectedMonth] = useState(defaultMonth);
  const [selectedYear, setSelectedYear] = useState(defaultYear);

  const [budgets, setBudgets] = useState([]);
  const [summary, setSummary] = useState({
    totalBudgeted: 0,
    totalSpent: 0,
    totalRemaining: 0,
    overallUtilization: 0,
    warningCount: 0,
    exceededCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Create / Edit modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState(null);
  const [form, setForm] = useState({
    category: expenseCategoryNames[0],
    monthlyLimit: '',
  });
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  // Delete modal state
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const toast = useToast();

  const loadBudgets = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await getBudgets({
        month: selectedMonth,
        year: selectedYear,
      });
      setBudgets(result.budgets || []);
      setSummary(
        result.summary || {
          totalBudgeted: 0,
          totalSpent: 0,
          totalRemaining: 0,
          overallUtilization: 0,
          warningCount: 0,
          exceededCount: 0,
        }
      );
    } catch (err) {
      setError(err.message || 'Failed to load budgets.');
    } finally {
      setLoading(false);
    }
  }, [selectedMonth, selectedYear]);

  useEffect(() => {
    loadBudgets();
  }, [loadBudgets]);

  const openCreateModal = () => {
    const usedCategories = new Set(budgets.map((b) => b.category));
    const nextCategory =
      expenseCategoryNames.find((c) => !usedCategories.has(c)) ||
      expenseCategoryNames[0];
    setEditingBudget(null);
    setForm({ category: nextCategory, monthlyLimit: '' });
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (budget) => {
    setEditingBudget(budget);
    setForm({
      category: budget.category,
      monthlyLimit: String(budget.monthlyLimit),
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSaveBudget = async (e) => {
    e.preventDefault();
    setFormError('');

    const limit = Number(form.monthlyLimit);
    if (!Number.isFinite(limit) || limit < 1) {
      setFormError('Monthly limit must be at least ₹1.');
      return;
    }

    setSaving(true);
    try {
      if (editingBudget) {
        await updateBudget(editingBudget._id, { monthlyLimit: limit });
        toast.success(`Updated ${editingBudget.category} budget.`);
      } else {
        await createBudget({
          category: form.category,
          monthlyLimit: limit,
          month: selectedMonth,
          year: selectedYear,
        });
        toast.success(`Created ${form.category} budget.`);
      }
      setModalOpen(false);
      loadBudgets();
    } catch (err) {
      setFormError(err.message || 'Failed to save budget.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteBudget(deleteTarget._id);
      toast.success(`Deleted ${deleteTarget.category} budget.`);
      setDeleteTarget(null);
      loadBudgets();
    } catch (err) {
      toast.error(err.message || 'Could not delete budget.');
    } finally {
      setDeleting(false);
    }
  };

  const yearOptions = [defaultYear - 1, defaultYear, defaultYear + 1];

  return (
    <div className="space-y-6">
      {/* Header & Period Controls */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Monthly Budgets
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Set category limits and monitor real-time spending alerts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(Number(e.target.value))}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          >
            {MONTH_OPTIONS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>

          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 rounded-xl glass-btn-primary px-4 py-2 text-sm font-semibold text-white shadow-xs transition "
          >
            <Plus className="h-4 w-4" />
            Create Budget
          </button>
        </div>
      </div>

      {/* Warning / Exceeded Banner */}
      {(summary.exceededCount > 0 || summary.warningCount > 0) && (
        <div
          className={`flex items-start gap-3 rounded-2xl border px-4 py-3.5 text-sm ${
            summary.exceededCount > 0
              ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200'
              : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200'
          }`}
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-semibold">
              {summary.exceededCount > 0
                ? `${summary.exceededCount} budget${summary.exceededCount > 1 ? 's' : ''} exceeded this month`
                : `${summary.warningCount} budget${summary.warningCount > 1 ? 's' : ''} approaching limit (80%+)`}
            </p>
            <p className="text-xs opacity-90">
              Review your highlighted categories below or adjust your spending limits.
            </p>
          </div>
        </div>
      )}

      {/* Summary KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Budgeted"
          value={formatCurrency(summary.totalBudgeted)}
          subtitle={`${budgets.length} active categories`}
          icon={PiggyBank}
          tone="indigo"
        />
        <StatCard
          label="Total Spent"
          value={formatCurrency(summary.totalSpent)}
          subtitle="Expense transactions matched"
          icon={TrendingDown}
          tone="rose"
        />
        <StatCard
          label="Remaining Budget"
          value={formatCurrency(summary.totalRemaining)}
          subtitle={summary.totalRemaining < 0 ? 'Over total budget' : 'Available to spend'}
          icon={Wallet}
          tone={summary.totalRemaining < 0 ? 'rose' : 'emerald'}
        />
        <StatCard
          label="Overall Utilization"
          value={`${summary.overallUtilization}%`}
          subtitle="Across budgeted categories"
          icon={Gauge}
          tone={
            summary.overallUtilization >= 100
              ? 'rose'
              : summary.overallUtilization >= 80
                ? 'amber'
                : 'emerald'
          }
        />
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Budget Cards Grid */}
      {loading ? (
        <PageLoader label="Calculating budget progress..." />
      ) : budgets.length === 0 ? (
        <EmptyState
          icon={PiggyBank}
          title="No budgets for this month"
          description="Set monthly limits for Food, Rent, Travel, or other categories to track spending automatically."
          action={
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 rounded-xl glass-btn-primary px-4 py-2 text-sm font-semibold text-white "
            >
              <Plus className="h-4 w-4" />
              Create First Budget
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {budgets.map((b) => {
            const barWidth = Math.min(100, b.utilizationPercentage);
            const barColor =
              b.status === 'exceeded'
                ? 'bg-rose-500'
                : b.status === 'warning'
                  ? 'bg-amber-500'
                  : 'bg-emerald-500';
            const badgeStyle =
              b.status === 'exceeded'
                ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                : b.status === 'warning'
                  ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                  : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300';

            return (
              <div
                key={b._id}
                className="glass-card rounded-3xl p-5 shadow-xs "
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                      {b.category}
                    </h3>
                    <span
                      className={`mt-1 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${badgeStyle}`}
                    >
                      {b.status === 'safe' ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : (
                        <AlertTriangle className="h-3 w-3" />
                      )}
                      {b.status === 'exceeded'
                        ? 'Exceeded'
                        : b.status === 'warning'
                          ? 'Near Limit'
                          : 'On Track'}
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditModal(b)}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600 dark:text-slate-400 dark:hover:bg-slate-800"
                      title="Edit limit"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(b)}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-950/40"
                      title="Delete budget"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="mt-4">
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-600 dark:text-slate-400">
                      Spent: <strong className="text-slate-900 dark:text-white">{formatCurrency(b.spent)}</strong>
                    </span>
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      {b.utilizationPercentage}%
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-all ${barColor}`}
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                  <span className="text-slate-500 dark:text-slate-400">
                    Limit: <strong className="text-slate-700 dark:text-slate-200">{formatCurrency(b.monthlyLimit)}</strong>
                  </span>
                  <span
                    className={`font-semibold ${
                      b.remaining < 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {b.remaining < 0
                      ? `Over by ${formatCurrency(Math.abs(b.remaining))}`
                      : `${formatCurrency(b.remaining)} left`}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Budget Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md glass-card rounded-3xl p-6 shadow-xl ">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                {editingBudget
                  ? `Edit ${editingBudget.category} Budget`
                  : 'Create Monthly Budget'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {formError && (
              <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
                {formError}
              </div>
            )}

            <form onSubmit={handleSaveBudget} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Expense Category
                </label>
                <select
                  disabled={Boolean(editingBudget)}
                  value={form.category}
                  onChange={(e) => { if (e.target.value === '__CREATE_CUSTOM__') { setCategoryModalOpen(true); return; } setForm({ ...form, category: e.target.value }); }}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  {expenseCategoryNames.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                
                  <option value="__CREATE_CUSTOM__">+ Create Custom Category</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Monthly Limit (₹)
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  step="1"
                  value={form.monthlyLimit}
                  onChange={(e) =>
                    setForm({ ...form, monthlyLimit: e.target.value })
                  }
                  placeholder="e.g. 8000"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl glass-btn-primary px-4 py-2 text-sm font-semibold text-white  disabled:opacity-60"
                >
                  {saving ? (
                    <>
                      <Spinner size="sm" />
                      <span>Saving...</span>
                    </>
                  ) : editingBudget ? (
                    'Update Limit'
                  ) : (
                    'Save Budget'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Budget"
        message={
          deleteTarget
            ? `Delete the ${deleteTarget.category} budget (${formatCurrency(deleteTarget.monthlyLimit)})? Your transactions will not be deleted.`
            : ''
        }
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    
      <CategoryModal
        isOpen={categoryModalOpen}
        onClose={() => setCategoryModalOpen(false)}
        initialType="expense"
        onSaved={(created) => {
          refreshCategories();
          if (created?.name) {
            setForm((prev) => ({ ...prev, category: created.name }));
          }
        }}
      />
    </div>
  );
};
