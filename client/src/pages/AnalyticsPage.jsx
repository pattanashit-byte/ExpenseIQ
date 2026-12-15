import { GlassTooltip } from '../components/ui/GlassTooltip';
import { useCallback, useEffect, useState } from 'react';
import {
  TrendingUp,
  TrendingDown,
  PiggyBank,
  Percent,
  BarChart3,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  getAnalyticsOverview,
  getMonthlyAnalytics,
  getCategoryAnalytics,
} from '../services/analyticsService';
import { StatCard } from '../components/ui/StatCard';
import { PageLoader } from '../components/ui/Spinner';
import { EmptyState } from '../components/ui/EmptyState';
import {
  MONTH_OPTIONS,
  formatCurrency,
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

export const AnalyticsPage = () => {
  const { month: defaultMonth, year: defaultYear } = getCurrentMonthYear();
  const [period, setPeriod] = useState('monthly');
  const [month, setMonth] = useState(defaultMonth);
  const [year, setYear] = useState(defaultYear);

  const [overviewData, setOverviewData] = useState(null);
  const [monthlyData, setMonthlyData] = useState([]);
  const [categoryData, setCategoryData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [ov, mo, cat] = await Promise.all([
        getAnalyticsOverview({ period, month, year }),
        getMonthlyAnalytics(year),
        getCategoryAnalytics({ period, month, year, type: 'expense' }),
      ]);
      setOverviewData(ov);
      setMonthlyData(mo.months || []);
      setCategoryData(cat.categories || []);
    } catch (err) {
      setError(err.message || 'Failed to load analytics.');
    } finally {
      setLoading(false);
    }
  }, [period, month, year]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const yearOptions = [defaultYear - 2, defaultYear - 1, defaultYear, defaultYear + 1];

  if (loading) {
    return <PageLoader label="Building financial analytics..." />;
  }

  const ov = overviewData?.overview || {
    totalIncome: 0,
    totalExpenses: 0,
    netSavings: 0,
    savingsRate: 0,
    averageExpense: 0,
    transactionCount: 0,
  };
  const budgetUtilization = overviewData?.budgetUtilization || [];
  const hasMonthlySeries = monthlyData.some((m) => m.income > 0 || m.expenses > 0);

  return (
    <div className="space-y-6">
      {/* Header & Period Filter */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Financial Analytics
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Interactive spending, savings, category, and budget insights.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-300 bg-white p-1 dark:border-slate-700 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setPeriod('monthly')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                period === 'monthly'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setPeriod('yearly')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                period === 'yearly'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Yearly
            </button>
          </div>

          {period === 'monthly' && (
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
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Period Income"
          value={formatCurrency(ov.totalIncome)}
          subtitle={`${ov.incomeCount || 0} income entries`}
          icon={TrendingUp}
          tone="emerald"
        />
        <StatCard
          label="Period Expenses"
          value={formatCurrency(ov.totalExpenses)}
          subtitle={`Avg expense: ${formatCurrency(ov.averageExpense)}`}
          icon={TrendingDown}
          tone="rose"
        />
        <StatCard
          label="Net Savings"
          value={formatCurrency(ov.netSavings)}
          subtitle={`${ov.transactionCount} total transactions`}
          icon={PiggyBank}
          tone={ov.netSavings >= 0 ? 'indigo' : 'rose'}
        />
        <StatCard
          label="Savings Rate"
          value={`${ov.savingsRate}%`}
          subtitle={period === 'yearly' ? `Full year ${year}` : 'Selected month'}
          icon={Percent}
          tone="amber"
        />
      </div>

      {/* Chart 1: Income vs Expenses (Full Year) */}
      <div className="glass-card rounded-3xl p-5 shadow-xs ">
        <h3 className="mb-4 text-sm font-semibold text-slate-900 dark:text-white">
          Income vs. Expenses ({year})
        </h3>
        {!hasMonthlySeries ? (
          <EmptyState
            icon={BarChart3}
            title={`No transactions in ${year}`}
            description="Record income and expenses to see your 12-month comparison."
          />
        ) : (
          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyData}>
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

      {/* Charts 2 & 3: Monthly Expense Trends & Savings Trends */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="glass-card rounded-3xl p-5 shadow-xs ">
          <h3 className="mb-4 text-sm font-semibold text-slate-900 dark:text-white">
            Monthly Expense Trends ({year})
          </h3>
          {!hasMonthlySeries ? (
            <EmptyState
              icon={BarChart3}
              title="No expense trend data"
              description="Add expenses across months to track your spending curve."
            />
          ) : (
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                  <XAxis dataKey="label" tick={{ fontSize: 12 }} stroke="#94a3b8" />
                  <YAxis tick={{ fontSize: 12 }} stroke="#94a3b8" />
                  <Tooltip
                    formatter={(val) => formatCurrency(val)}
                    contentStyle={TOOLTIP_STYLE}
                  />
                  <Area
                    type="monotone"
                    dataKey="expenses"
                    name="Expenses"
                    stroke="#f43f5e"
                    fill="#f43f5e"
                    fillOpacity={0.18}
                    strokeWidth={2.5}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="glass-card rounded-3xl p-5 shadow-xs ">
          <h3 className="mb-4 text-sm font-semibold text-slate-900 dark:text-white">
            Monthly Savings Trends ({year})
          </h3>
          {!hasMonthlySeries ? (
            <EmptyState
              icon={BarChart3}
              title="No savings trend data"
              description="Net monthly savings (income minus expenses) will plot here."
            />
          ) : (
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={monthlyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                  <XAxis dataKey="label" tick={{ fontSize: 12 }} stroke="#94a3b8" />
                  <YAxis tick={{ fontSize: 12 }} stroke="#94a3b8" />
                  <Tooltip
                    formatter={(val) => formatCurrency(val)}
                    contentStyle={TOOLTIP_STYLE}
                  />
                  <Line
                    type="monotone"
                    dataKey="savings"
                    name="Net Savings"
                    stroke="#6366f1"
                    strokeWidth={2.5}
                    dot={{ r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Charts 4 & 5: Category-Wise Spending & Budget Utilization */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="glass-card rounded-3xl p-5 shadow-xs ">
          <h3 className="mb-4 text-sm font-semibold text-slate-900 dark:text-white">
            Category-Wise Spending ({period === 'yearly' ? year : `${MONTH_OPTIONS[month - 1].label} ${year}`})
          </h3>
          {categoryData.length === 0 ? (
            <EmptyState
              icon={PiggyBank}
              title="No category expenses"
              description="Expenses for this period will be broken down by category here."
            />
          ) : (
            <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
              <div className="h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryData}
                      dataKey="amount"
                      nameKey="category"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={82}
                      paddingAngle={2}
                    >
                      {categoryData.map((entry, idx) => (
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
              <div className="space-y-2">
                {categoryData.map((item, idx) => (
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

        <div className="glass-card rounded-3xl p-5 shadow-xs ">
          <h3 className="mb-4 text-sm font-semibold text-slate-900 dark:text-white">
            Budget Limit vs. Actual Spent
          </h3>
          {budgetUtilization.length === 0 ? (
            <EmptyState
              icon={PiggyBank}
              title="No budgets configured for this period"
              description="Set category budgets on the Budgets page to compare limits against real spending."
            />
          ) : (
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={budgetUtilization}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                  <XAxis dataKey="category" tick={{ fontSize: 12 }} stroke="#94a3b8" />
                  <YAxis tick={{ fontSize: 12 }} stroke="#94a3b8" />
                  <Tooltip
                    formatter={(val) => formatCurrency(val)}
                    contentStyle={TOOLTIP_STYLE}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="limit" name="Budget Limit" fill="#6366f1" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="spent" name="Actual Spent" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
