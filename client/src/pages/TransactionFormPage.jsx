import { useCategories } from '../context/CategoryContext';
import { CategoryModal } from '../components/ui/CategoryModal';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, AlertCircle } from 'lucide-react';
import {
  createTransaction,
  getTransactionById,
  updateTransaction,
} from '../services/transactionService';
import { useToast } from '../context/ToastContext';
import { PageLoader, Spinner } from '../components/ui/Spinner';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  formatDateInput,
} from '../utils/formatters';

export const TransactionFormPage = () => {
  const { expenseCategoryNames, incomeCategoryNames, refreshCategories } = useCategories();
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const { id } = useParams();
  const isEditMode = Boolean(id);
  const navigate = useNavigate();
  const toast = useToast();

  const [form, setForm] = useState({
    type: 'expense',
    title: '',
    amount: '',
    category: expenseCategoryNames[0],
    date: formatDateInput(new Date()),
    description: '',
  });
  const [loadingRecord, setLoadingRecord] = useState(isEditMode);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isEditMode) return;
    const loadRecord = async () => {
      try {
        const tx = await getTransactionById(id);
        setForm({
          type: tx.type,
          title: tx.title,
          amount: String(tx.amount),
          category: tx.category,
          date: formatDateInput(tx.date),
          description: tx.description || '',
        });
      } catch (err) {
        setError(err.message || 'Could not load transaction.');
      } finally {
        setLoadingRecord(false);
      }
    };
    loadRecord();
  }, [id, isEditMode]);

  const categories =
    form.type === 'income' ? incomeCategoryNames : expenseCategoryNames;

  const handleTypeSwitch = (nextType) => {
    const nextList =
      nextType === 'income' ? incomeCategoryNames : expenseCategoryNames;
    setForm((prev) => ({
      ...prev,
      type: nextType,
      category: nextList.includes(prev.category) ? prev.category : nextList[0],
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const numericAmount = Number(form.amount);
    if (!form.title.trim()) {
      setError('Please enter a transaction title.');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Amount must be greater than 0.');
      return;
    }
    if (!form.date) {
      setError('Please select a valid date.');
      return;
    }

    const payload = {
      type: form.type,
      title: form.title.trim(),
      amount: numericAmount,
      category: form.category,
      date: form.date,
      description: form.description.trim(),
    };

    setSubmitting(true);
    try {
      if (isEditMode) {
        await updateTransaction(id, payload);
        toast.success('Transaction updated successfully.');
      } else {
        await createTransaction(payload);
        toast.success('Transaction added successfully.');
      }
      navigate('/transactions');
    } catch (err) {
      setError(err.message || 'Failed to save transaction.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingRecord) {
    return <PageLoader label="Loading transaction details..." />;
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center gap-3">
        <Link
          to="/transactions"
          className="inline-flex h-9 w-9 items-center justify-center glass-card rounded-2xl text-slate-600 hover:bg-slate-50  dark:text-slate-300"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            {isEditMode ? 'Edit Transaction' : 'Add Transaction'}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {isEditMode
              ? 'Update details for this financial record.'
              : 'Record a new income or expense entry.'}
          </p>
        </div>
      </div>

      <div className="glass-card rounded-3xl p-6 shadow-xs ">
        {error && (
          <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Type Toggle */}
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Transaction Type
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleTypeSwitch('expense')}
                className={`rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
                  form.type === 'expense'
                    ? 'border-rose-500 bg-rose-50 text-rose-700 dark:border-rose-500 dark:bg-rose-950/50 dark:text-rose-300'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800'
                }`}
              >
                Expense
              </button>
              <button
                type="button"
                onClick={() => handleTypeSwitch('income')}
                className={`rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
                  form.type === 'income'
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:border-emerald-500 dark:bg-emerald-950/50 dark:text-emerald-300'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800'
                }`}
              >
                Income
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Title *
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder={form.type === 'income' ? 'Monthly Salary' : 'Grocery Shopping'}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Amount (₹) *
              </label>
              <input
                type="number"
                required
                min="0.01"
                step="0.01"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                placeholder="0.00"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Category *
              </label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Date *
              </label>
              <input
                type="date"
                required
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Description (Optional)
            </label>
            <textarea
              rows={3}
              maxLength={500}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Add any helpful notes..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <Link
              to="/transactions"
              className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl glass-btn-primary px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition  disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Spinner size="sm" />
                  <span>Saving...</span>
                </>
              ) : isEditMode ? (
                'Update Transaction'
              ) : (
                'Save Transaction'
              )}
            </button>
          </div>
        </form>
      </div>
    
      <CategoryModal
        isOpen={categoryModalOpen}
        onClose={() => setCategoryModalOpen(false)}
        initialType={form?.type || 'expense'}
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
