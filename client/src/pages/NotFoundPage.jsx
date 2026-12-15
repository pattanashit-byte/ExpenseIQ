import { Link } from 'react-router-dom';

export const NotFoundPage = () => (
  <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 text-center dark:bg-slate-950">
    <p className="text-sm font-semibold tracking-wider text-indigo-600 uppercase dark:text-indigo-400">
      404 Error
    </p>
    <h1 className="mt-2 text-3xl font-bold text-slate-900 dark:text-white">
      Page not found
    </h1>
    <p className="mt-2 max-w-md text-sm text-slate-500 dark:text-slate-400">
      The page you are looking for does not exist or has been moved.
    </p>
    <Link
      to="/"
      className="mt-6 rounded-xl glass-btn-primary px-5 py-2.5 text-sm font-semibold text-white "
    >
      Back to Dashboard
    </Link>
  </div>
);
