import { GlassTooltip } from '../components/ui/GlassTooltip';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  PiggyBank,
  Plus,
  BarChart3,
  ArrowRight,
  ArrowLeftRight,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  getDashboardSummary,
  getRecentTransactions,
} from '../services/dashboardService';
import { StatCard } from '../components/ui/StatCard';
import { EmptyState } from '../components/ui/EmptyState';
import { PageLoader } from '../components/ui/Spinner';
import {
  MONTH_OPTIONS,
  formatCurrency,
  formatDate,
  getCurrentMonthYear,
} from '../utils/formatters';

const CHART_COLORS = [
  '#6366f1',
  '#10b981',
  '#f43f5e',
  '#f59e0b',
  '#06b6d4',
  '#8b5cf6',
  '#ec4899',
  '#14b8a6',
  '#f97316',
  '#64748b',
];

const TOOLTIP_STYLE = {
  borderRadius: '12px',
  border: '1px solid #334155',
  backgroundColor: '#0f172a',
  color: '#f8fafc',
  fontSize: '12px',
};

export const DashboardPage = () => {
  const { month: defaultMonth, year: defaultYear } = getCurrentMonthYear();
  const [month, setMonth] = useState(defaultMonth);
  const [year, setYear] = useState(defaultYear);

  const [summary, setSummary] = useState(null);
  const [recentTransactions, setRecentTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [summaryData, recentData] = await Promise.all([
        getDashboardSummary({ month, year }),
        getRecentTransactions(5),
      ]);
      setSummary(summaryData);
      setRecentTransactions(recentData || []);
    } catch (err) {
      setError(err.message || 'Failed to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, [month, year]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const yearOptions = [defaultYear - 1, defaultYear, defaultYear + 1];

  if (loading) {
    return <PageLoader label="Loading your financial dashboard..." />;
  }

  const totals = summary?.totals || {
    totalIncome: 0,
    totalExpenses: 0,
    availableBalance: 0,
    monthlyIncome: 0,
    monthlyExpenses: 0,
    monthlySavings: 0,
    savingsRate: 0,
  };
  const monthlyTrend = summary?.monthlyTrend || [];
  const categoryBreakdown = summary?.categoryBreakdown || [];
  const budgetItems = summary?.budgetUtilization?.items || [];
  const hasTrendData = monthlyTrend.some((m) => m.income > 0 || m.expenses > 0);

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Financial Overview
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Live summary calculated directly from your MongoDB records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          >
            {MONTH_OPTIONS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>

          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          <Link
            to="/transactions/new"
            className="inline-flex items-center justify-center gap-2 rounded-xl glass-btn-primary px-4 py-2 text-sm font-semibold text-white shadow-xs transition "
          >
            <Plus className="h-4 w-4" />
            Add Transaction
          </Link>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* KPI Stat Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Income"
          value={formatCurrency(totals.totalIncome)}
          subtitle={`This month: ${formatCurrency(totals.monthlyIncome)}`}
          icon={TrendingUp}
          tone="emerald"
        />
        <StatCard
          label="Total Expenses"
          value={formatCurrency(totals.totalExpenses)}
          subtitle={`This month: ${formatCurrency(totals.monthlyExpenses)}`}
          icon={TrendingDown}
          tone="rose"
        />
        <StatCard
          label="Available Balance"
          value={formatCurrency(totals.availableBalance)}
          subtitle="All-time income minus expenses"
          icon={Wallet}
          tone="indigo"
        />
        <StatCard
          label="Monthly Savings"
          value={formatCurrency(totals.monthlySavings)}
          subtitle={`Savings rate: ${totals.savingsRate}%`}
          icon={PiggyBank}
          tone={totals.monthlySavings >= 0 ? 'amber' : 'rose'}
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* 6-Month Income vs Expenses */}
        <div className="glass-card rounded-3xl p-5 shadow-xs lg:col-span-2 ">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Monthly Income vs. Expenses (Last 6 Months)
            </h3>
            <Link
              to="/analytics"
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
            >
              Full Analytics <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {!hasTrendData ? (
            <EmptyState
              icon={BarChart3}
              title="No trend data yet"
              description="Add income and expense transactions to visualize your 6-month trend."
            />
          ) : (
            <div className="h-[280px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                  <XAxis dataKey="label" tick={{ fontSize: 12 }} stroke="#94a3b8" />
                  <YAxis tick={{ fontSize: 12 }} stroke="#94a3b8" />
                  <Tooltip
                    formatter={(val) => formatCurrency(val)}
                    contentStyle={TOOLTIP_STYLE}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="income" name="Income" fill="#10b981" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="expenses" name="Expenses" fill="#f43f5e" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Category Breakdown Donut */}
        <div className="glass-card rounded-3xl p-5 shadow-xs ">
          <h3 className="mb-4 text-sm font-semibold text-slate-900 dark:text-white">
            Expense Category Breakdown
          </h3>
          {categoryBreakdown.length === 0 ? (
            <EmptyState
              icon={PiggyBank}
              title="No expenses this month"
              description="Expenses recorded in this month will appear by category here."
            />
          ) : (
            <div>
              <div className="h-[200px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryBreakdown}
                      dataKey="amount"
                      nameKey="category"
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={80}
                      paddingAngle={3}
                    >
                      {categoryBreakdown.map((entry, idx) => (
                        <Cell
                          key={entry.category}
                          fill={CHART_COLORS[idx % CHART_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val) => formatCurrency(val)}
                      contentStyle={TOOLTIP_STYLE}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-3 space-y-1.5">
                {categoryBreakdown.slice(0, 5).map((item, idx) => (
                  <div
                    key={item.category}
                    className="flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{
                          backgroundColor: CHART_COLORS[idx % CHART_COLORS.length],
                        }}
                      />
                      <span className="text-slate-700 dark:text-slate-300">
                        {item.category}
                      </span>
                    </div>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {formatCurrency(item.amount)} ({item.percentage}%)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row: Recent Transactions & Budget Utilization */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Recent Transactions */}
        <div className="glass-card rounded-3xl p-5 shadow-xs ">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Recent Transactions
            </h3>
            <Link
              to="/transactions"
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
            >
              View All <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {recentTransactions.length === 0 ? (
            <EmptyState
              icon={ArrowLeftRight}
              title="No recent transactions"
              description="Your latest income and expenses will show up right here."
            />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentTransactions.map((tx) => (
                <div
                  key={tx._id}
                  className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                      {tx.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {tx.category} • {formatDate(tx.date)}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 text-sm font-semibold ${
                      tx.type === 'income'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {tx.type === 'income' ? '+' : '-'}
                    {formatCurrency(tx.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Budget Utilization */}
        <div className="glass-card rounded-3xl p-5 shadow-xs ">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Budget Utilization
            </h3>
            <Link
              to="/budgets"
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
            >
              Manage Budgets <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {budgetItems.length === 0 ? (
            <EmptyState
              icon={PiggyBank}
              title="No budgets for this month"
              description="Create monthly category limits to monitor your spending utilization."
            />
          ) : (
            <div className="space-y-4">
              {budgetItems.map((b) => {
                const barColor =
                  b.status === 'exceeded'
                    ? 'bg-rose-500'
                    : b.status === 'warning'
                      ? 'bg-amber-500'
                      : 'bg-emerald-500';
                return (
                  <div key={b._id}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {b.category}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">
                        {formatCurrency(b.spent)} / {formatCurrency(b.monthlyLimit)} ({b.utilizationPercentage}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className={`h-full rounded-full ${barColor}`}
                        style={{ width: `${Math.min(100, b.utilizationPercentage)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
