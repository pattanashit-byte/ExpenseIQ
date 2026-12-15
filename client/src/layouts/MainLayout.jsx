import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  BarChart3,
  Bell,
  CheckCircle2,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  PiggyBank,
  Search,
  Settings,
  ShieldAlert,
  Sun,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/transactions', label: 'Transactions', icon: ArrowLeftRight },
  { to: '/budgets', label: 'Budgets', icon: PiggyBank },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/reports', label: 'Reports', icon: FileText },
  { to: '/settings', label: 'Settings', icon: Settings },
];

const ROUTE_TITLES = {
  '/': 'Dashboard',
  '/dashboard': 'Dashboard',
  '/transactions': 'Transactions',
  '/transactions/new': 'Add Transaction',
  '/budgets': 'Budgets',
  '/analytics': 'Analytics',
  '/reports': 'Reports',
  '/settings': 'Account & Settings',
};

export function MainLayout() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('expenseiq_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef(null);

  useEffect(() => {
    try {
      localStorage.setItem('expenseiq_sidebar_collapsed', String(collapsed));
    } catch {
      // ignore storage errors
    }
  }, [collapsed]);

  useEffect(() => {
    setMobileOpen(false);
    setNotifOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setMobileOpen(false);
        setNotifOpen(false);
      }
    };
    const onClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, []);

  const currentTitle =
    ROUTE_TITLES[location.pathname] ||
    (location.pathname.includes('/transactions/') ? 'Edit Transaction' : 'ExpenseIQ');

  const initials = (user?.name || 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

  const accountAlerts = [
    ...(user && !user.mobileVerified
      ? [
          {
            id: 'mobile-otp',
            title: 'Enable Mobile OTP Login',
            detail: 'Verify your mobile number in Settings to sign in with OTP.',
            to: '/settings',
          },
        ]
      : []),
    ...(user && user.pendingEmail
      ? [
          {
            id: 'pending-email',
            title: 'Pending Email Verification',
            detail: `Verify ${user.pendingEmail} to complete your email update.`,
            to: '/settings',
          },
        ]
      : []),
  ];

  const handleGlobalSearch = (e) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      navigate('/transactions');
      return;
    }
    navigate(`/transactions?search=${encodeURIComponent(trimmed)}`);
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const renderNavLinks = (isCollapsed = false) => (
    <nav className="mt-5 flex-1 space-y-1.5" aria-label="Primary Navigation">
      {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={Boolean(end)}
          title={isCollapsed ? label : undefined}
          className={({ isActive }) =>
            `group relative flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-medium transition-all duration-200 ${
              isCollapsed ? 'justify-center px-2.5' : ''
            } ${
              isActive
                ? 'bg-gradient-to-r from-indigo-500/90 to-blue-500/90 text-white shadow-[0_8px_22px_-8px_rgba(79,70,229,0.65)] ring-1 ring-white/25'
                : 'text-slate-700 hover:bg-white/55 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white'
            }`
          }
        >
          {({ isActive }) => (
            <>
              <Icon
                className={`h-[18px] w-[18px] shrink-0 transition-transform duration-200 ${
                  isActive ? 'scale-105' : 'group-hover:scale-105'
                }`}
                aria-hidden="true"
              />
              {!isCollapsed && <span className="truncate">{label}</span>}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="liquid-bg min-h-screen text-slate-900 dark:text-slate-100">
      <div className="mx-auto flex min-h-screen max-w-[1600px]">
        <aside
          className={`no-print sticky top-4 hidden h-[calc(100vh-2rem)] shrink-0 p-4 pr-0 transition-all duration-300 lg:block ${
            collapsed ? 'w-[92px]' : 'w-[264px]'
          }`}
        >
          <div className="glass-sidebar flex h-full flex-col rounded-3xl p-3.5">
            <div
              className={`flex items-center ${
                collapsed ? 'flex-col gap-3' : 'justify-between gap-2'
              }`}
            >
              <Link
                to="/"
                className="flex items-center gap-2.5 overflow-hidden rounded-2xl p-1 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 via-blue-500 to-cyan-400 text-white shadow-lg shadow-indigo-500/30 ring-1 ring-white/30">
                  <Wallet className="h-5 w-5" />
                </div>
                {!collapsed && (
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold tracking-tight text-slate-900 dark:text-white">
                      ExpenseIQ
                    </p>
                    <p className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Personal Finance
                    </p>
                  </div>
                )}
              </Link>

              <button
                type="button"
                onClick={() => setCollapsed((prev) => !prev)}
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                className="rounded-xl p-2 text-slate-500 transition hover:bg-white/60 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
              >
                {collapsed ? (
                  <PanelLeftOpen className="h-4 w-4" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" />
                )}
              </button>
            </div>

            {renderNavLinks(collapsed)}

            <div className="mt-auto border-t border-slate-200/60 pt-3 dark:border-white/10">
              <button
                type="button"
                onClick={handleLogout}
                title={collapsed ? 'Sign out' : undefined}
                className={`flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-medium text-rose-600 transition hover:bg-rose-500/10 dark:text-rose-400 dark:hover:bg-rose-500/15 ${
                  collapsed ? 'justify-center px-2.5' : ''
                }`}
              >
                <LogOut className="h-[18px] w-[18px] shrink-0" />
                {!collapsed && <span>Sign Out</span>}
              </button>
            </div>
          </div>
        </aside>

        {mobileOpen && (
          <div
            className="no-print fixed inset-0 z-50 flex lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile Navigation"
          >
            <div
              className="fixed inset-0 backdrop-blur-md"
              style={{ backgroundColor: 'var(--glass-backdrop)' }}
              onClick={() => setMobileOpen(false)}
            />
            <div className="glass-modal relative z-10 m-3 flex w-72 max-w-[85vw] flex-col rounded-3xl p-4">
              <div className="flex items-center justify-between">
                <Link
                  to="/"
                  className="flex items-center gap-2.5"
                  onClick={() => setMobileOpen(false)}
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 via-blue-500 to-cyan-400 text-white shadow-lg shadow-indigo-500/30">
                    <Wallet className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      ExpenseIQ
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Personal Finance
                    </p>
                  </div>
                </Link>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close navigation menu"
                  className="rounded-xl p-2 text-slate-500 hover:bg-slate-900/5 dark:text-slate-300 dark:hover:bg-white/10"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {renderNavLinks(false)}

              <div className="mt-auto border-t border-slate-200/60 pt-3 dark:border-white/10">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-medium text-rose-600 transition hover:bg-rose-500/10 dark:text-rose-400"
                >
                  <LogOut className="h-[18px] w-[18px]" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="flex min-w-0 flex-1 flex-col p-3 sm:p-4 lg:p-4">
          <header className="no-print glass-nav sticky top-3 z-30 mb-5 flex items-center justify-between gap-3 rounded-3xl px-3.5 py-2.5 sm:px-5">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation menu"
                className="rounded-xl p-2 text-slate-700 transition hover:bg-white/60 dark:text-slate-200 dark:hover:bg-white/10 lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>

              <div className="min-w-0">
                <h1 className="truncate text-base font-semibold tracking-tight text-slate-900 dark:text-white sm:text-lg">
                  {currentTitle}
                </h1>
              </div>
            </div>

            <form
              onSubmit={handleGlobalSearch}
              className="hidden max-w-xs flex-1 md:block lg:max-w-sm"
            >
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search transactions..."
                  aria-label="Search transactions"
                  className="glass-input w-full rounded-2xl py-2 pl-10 pr-3.5 text-xs sm:text-sm"
                />
              </div>
            </form>

            <div className="flex items-center gap-1.5 sm:gap-2">
              <div className="relative" ref={notifRef}>
                <button
                  type="button"
                  onClick={() => setNotifOpen((prev) => !prev)}
                  aria-label="Notifications"
                  className="relative flex h-9 w-9 items-center justify-center rounded-2xl text-slate-600 transition hover:bg-white/60 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
                >
                  <Bell className="h-[18px] w-[18px]" />
                  {accountAlerts.length > 0 && (
                    <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-indigo-500 ring-2 ring-white dark:ring-slate-900" />
                  )}
                </button>

                {notifOpen && (
                  <div className="glass-popover animate-modal-in absolute right-0 mt-2.5 w-72 rounded-3xl p-3.5">
                    <div className="mb-2 flex items-center justify-between px-1">
                      <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Account Status
                      </span>
                      <span className="rounded-full bg-indigo-500/12 px-2 py-0.5 text-[11px] font-semibold text-indigo-600 dark:text-indigo-300">
                        {accountAlerts.length}
                      </span>
                    </div>

                    {accountAlerts.length === 0 ? (
                      <div className="flex items-center gap-2.5 rounded-2xl bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        <span>All account security checks look good.</span>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {accountAlerts.map((item) => (
                          <Link
                            key={item.id}
                            to={item.to}
                            onClick={() => setNotifOpen(false)}
                            className="flex items-start gap-2.5 rounded-2xl p-2.5 transition hover:bg-slate-900/5 dark:hover:bg-white/10"
                          >
                            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-slate-900 dark:text-white">
                                {item.title}
                              </p>
                              <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                                {item.detail}
                              </p>
                            </div>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={toggleTheme}
                aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
                title={`Switch to ${theme === 'dark' ? 'Light Glass' : 'Dark Glass'}`}
                className="flex h-9 w-9 items-center justify-center rounded-2xl text-slate-600 transition hover:bg-white/60 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
              >
                {theme === 'dark' ? (
                  <Sun className="h-[18px] w-[18px] text-amber-300" />
                ) : (
                  <Moon className="h-[18px] w-[18px] text-indigo-600" />
                )}
              </button>

              <Link
                to="/settings"
                aria-label="Account Settings"
                title="Account Settings"
                className="hidden h-9 w-9 items-center justify-center rounded-2xl text-slate-600 transition hover:bg-white/60 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white sm:flex"
              >
                <Settings className="h-[18px] w-[18px]" />
              </Link>

              <Link
                to="/settings"
                className="flex items-center gap-2.5 rounded-2xl py-1 pl-1 pr-2.5 transition hover:bg-white/60 dark:hover:bg-white/10"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 text-xs font-bold text-white shadow-sm ring-1 ring-white/30">
                  {initials}
                </div>
                <span className="hidden max-w-[120px] truncate text-sm font-medium text-slate-800 dark:text-slate-100 sm:inline">
                  {user?.name || 'Account'}
                </span>
              </Link>
            </div>
          </header>

          <main
            key={location.pathname}
            className="animate-glass-in flex-1 pb-8"
          >
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}

export default MainLayout;
