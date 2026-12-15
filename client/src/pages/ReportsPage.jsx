import { useCallback, useEffect, useState } from 'react';
import {
  Download,
  Printer,
  TrendingUp,
  TrendingDown,
  PiggyBank,
  Percent,
  FileSpreadsheet,
} from 'lucide-react';
import {
  getMonthlyReport,
  getYearlyReport,
  downloadReportCsv,
} from '../services/reportService';
import { useToast } from '../context/ToastContext';
import { StatCard } from '../components/ui/StatCard';
import { PageLoader, Spinner } from '../components/ui/Spinner';
import { EmptyState } from '../components/ui/EmptyState';
import {
  MONTH_OPTIONS,
  formatCurrency,
  formatDate,
  getCurrentMonthYear,
} from '../utils/formatters';

export const ReportsPage = () => {
  const { month: defaultMonth, year: defaultYear } = getCurrentMonthYear();
  const [reportType, setReportType] = useState('monthly');
  const [month, setMonth] = useState(defaultMonth);
  const [year, setYear] = useState(defaultYear);

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');

  const toast = useToast();

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data =
        reportType === 'yearly'
          ? await getYearlyReport(year)
          : await getMonthlyReport({ month, year });
      setReport(data);
    } catch (err) {
      setError(err.message || 'Failed to generate report.');
    } finally {
      setLoading(false);
    }
  }, [reportType, month, year]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const filename = await downloadReportCsv({
        type: reportType,
        month,
        year,
      });
      toast.success(`Downloaded ${filename}`);
    } catch (err) {
      toast.error(err.message || 'Failed to export CSV.');
    } finally {
      setExporting(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const yearOptions = [defaultYear - 2, defaultYear - 1, defaultYear, defaultYear + 1];
  const periodTitle =
    reportType === 'yearly'
      ? `Annual Financial Report — ${year}`
      : `Monthly Financial Report — ${MONTH_OPTIONS[month - 1].label} ${year}`;

  return (
    <div className="space-y-6">
      {/* Controls Bar (hidden when printing) */}
      <div className="no-print flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Financial Reports
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Generate monthly or yearly summaries, export CSVs, or print clean statements.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-300 bg-white p-1 dark:border-slate-700 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setReportType('monthly')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                reportType === 'monthly'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setReportType('yearly')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                reportType === 'yearly'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Yearly
            </button>
          </div>

          {reportType === 'monthly' && (
            <select
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              {MONTH_OPTIONS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          )}

          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={exporting || loading}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 rounded-xl glass-btn-primary px-4 py-2 text-sm font-semibold text-white shadow-xs  disabled:opacity-60"
          >
            {exporting ? <Spinner size="sm" /> : <Download className="h-4 w-4" />}
            Export CSV
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={handlePrint}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Printer className="h-4 w-4" />
            Print
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
          {error}
        </div>
      )}

      {loading ? (
        <PageLoader label="Generating financial report..." />
      ) : !report ? (
        <EmptyState
          icon={FileSpreadsheet}
          title="No report data"
          description="Add transactions to generate monthly and yearly reports."
        />
      ) : (
        <div className="space-y-6">
          {/* Printable Report Header */}
          <div className="glass-card rounded-3xl p-5 shadow-xs ">
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
              <div>
                <p className="text-xs font-semibold tracking-wider text-indigo-600 uppercase dark:text-indigo-400">
                  ExpenseIQ Financial Statement
                </p>
                <h3 className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                  {periodTitle}
                </h3>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Generated on {formatDate(new Date())} • {report.summary.transactionCount} transactions
              </p>
            </div>
          </div>

          {/* Summary KPIs */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Total Income"
              value={formatCurrency(report.summary.totalIncome)}
              icon={TrendingUp}
              tone="emerald"
            />
            <StatCard
              label="Total Expenses"
              value={formatCurrency(report.summary.totalExpenses)}
              icon={TrendingDown}
              tone="rose"
            />
            <StatCard
              label="Net Savings"
              value={formatCurrency(report.summary.netSavings)}
              icon={PiggyBank}
              tone={report.summary.netSavings >= 0 ? 'indigo' : 'rose'}
            />
            <StatCard
              label="Savings Rate"
              value={`${report.summary.savingsRate}%`}
              icon={Percent}
              tone="amber"
            />
          </div>

          {/* Yearly Highlights */}
          {reportType === 'yearly' &&
            (report.summary.bestSavingsMonth ||
              report.summary.highestExpenseMonth) && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {report.summary.bestSavingsMonth && (
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/30">
                    <p className="text-xs font-semibold text-emerald-700 uppercase dark:text-emerald-400">
                      Best Savings Month
                    </p>
                    <p className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                      {report.summary.bestSavingsMonth.monthName} —{' '}
                      {formatCurrency(report.summary.bestSavingsMonth.savings)}
                    </p>
                  </div>
                )}
                {report.summary.highestExpenseMonth && (
                  <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4 dark:border-rose-900/60 dark:bg-rose-950/30">
                    <p className="text-xs font-semibold text-rose-700 uppercase dark:text-rose-400">
                      Highest Expense Month
                    </p>
                    <p className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                      {report.summary.highestExpenseMonth.monthName} —{' '}
                      {formatCurrency(report.summary.highestExpenseMonth.expenses)}
                    </p>
                  </div>
                )}
              </div>
            )}

          {/* Category-Wise Spending Table */}
          <div className="overflow-hidden glass-card rounded-3xl shadow-xs ">
            <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Category-Wise Expense Breakdown
              </h3>
            </div>
            {report.expenseCategories.length === 0 ? (
              <p className="p-5 text-sm text-slate-500 dark:text-slate-400">
                No expenses recorded during this period.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase dark:bg-slate-950 dark:text-slate-400">
                    <tr>
                      <th className="px-5 py-3">Category</th>
                      <th className="px-5 py-3 text-right">Transactions</th>
                      <th className="px-5 py-3 text-right">Total Spent</th>
                      <th className="px-5 py-3 text-right">Share</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {report.expenseCategories.map((c) => (
                      <tr key={c.category}>
                        <td className="px-5 py-3 font-medium text-slate-900 dark:text-white">
                          {c.category}
                        </td>
                        <td className="px-5 py-3 text-right text-slate-600 dark:text-slate-300">
                          {c.count}
                        </td>
                        <td className="px-5 py-3 text-right font-semibold text-rose-600 dark:text-rose-400">
                          {formatCurrency(c.amount)}
                        </td>
                        <td className="px-5 py-3 text-right text-slate-600 dark:text-slate-300">
                          {c.percentage}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Yearly 12-Month Breakdown Table */}
          {reportType === 'yearly' && (
            <div className="overflow-hidden glass-card rounded-3xl shadow-xs ">
              <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  12-Month Financial Breakdown ({year})
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase dark:bg-slate-950 dark:text-slate-400">
                    <tr>
                      <th className="px-5 py-3">Month</th>
                      <th className="px-5 py-3 text-right">Income</th>
                      <th className="px-5 py-3 text-right">Expenses</th>
                      <th className="px-5 py-3 text-right">Net Savings</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {report.monthlyBreakdown.map((m) => (
                      <tr key={m.month}>
                        <td className="px-5 py-3 font-medium text-slate-900 dark:text-white">
                          {m.monthName}
                        </td>
                        <td className="px-5 py-3 text-right text-emerald-600 dark:text-emerald-400">
                          {formatCurrency(m.income)}
                        </td>
                        <td className="px-5 py-3 text-right text-rose-600 dark:text-rose-400">
                          {formatCurrency(m.expenses)}
                        </td>
                        <td
                          className={`px-5 py-3 text-right font-semibold ${
                            m.savings >= 0
                              ? 'text-indigo-600 dark:text-indigo-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {formatCurrency(m.savings)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Monthly Itemized Transactions Table */}
          {reportType === 'monthly' && (
            <div className="overflow-hidden glass-card rounded-3xl shadow-xs ">
              <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Itemized Transactions ({report.transactions.length})
                </h3>
              </div>
              {report.transactions.length === 0 ? (
                <p className="p-5 text-sm text-slate-500 dark:text-slate-400">
                  No transactions recorded in this month.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase dark:bg-slate-950 dark:text-slate-400">
                      <tr>
                        <th className="px-5 py-3">Date</th>
                        <th className="px-5 py-3">Title</th>
                        <th className="px-5 py-3">Category</th>
                        <th className="px-5 py-3">Type</th>
                        <th className="px-5 py-3 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {report.transactions.map((tx) => (
                        <tr key={tx._id}>
                          <td className="px-5 py-3 text-slate-600 dark:text-slate-300">
                            {formatDate(tx.date)}
                          </td>
                          <td className="px-5 py-3 font-medium text-slate-900 dark:text-white">
                            {tx.title}
                          </td>
                          <td className="px-5 py-3 text-slate-600 dark:text-slate-300">
                            {tx.category}
                          </td>
                          <td className="px-5 py-3 capitalize text-slate-600 dark:text-slate-300">
                            {tx.type}
                          </td>
                          <td
                            className={`px-5 py-3 text-right font-semibold ${
                              tx.type === 'income'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {tx.type === 'income' ? '+' : '-'}
                            {formatCurrency(tx.amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
