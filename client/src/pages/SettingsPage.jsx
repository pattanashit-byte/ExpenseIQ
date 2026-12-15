import { CustomCategoriesSection } from '../components/settings/CustomCategoriesSection';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  User,
  Mail,
  Smartphone,
  Lock,
  ShieldCheck,
  Sun,
  Moon,
  LogOut,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import {
  getUserProfile,
  updateUserProfile,
  requestEmailChange,
  verifyEmailChange,
  changeUserPassword,
  requestMobileChange,
  verifyMobileChange,
} from '../services/userService';
import { PageLoader, Spinner } from '../components/ui/Spinner';
import { formatDate } from '../utils/formatters';

const COUNTRY_CODES = [
  { code: '+91', label: 'IN (+91)' },
  { code: '+1', label: 'US (+1)' },
  { code: '+44', label: 'UK (+44)' },
  { code: '+61', label: 'AU (+61)' },
  { code: '+971', label: 'AE (+971)' },
  { code: '+65', label: 'SG (+65)' },
];

const STRONG_PW_REGEX =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,100}$/;

export const SettingsPage = () => {
  const { user, updateUserSession, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const toast = useToast();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);

  // 1. Profile state
  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    bio: user?.bio || '',
    preferredLoginMethod: user?.preferredLoginMethod || 'email',
  });
  const [savingProfile, setSavingProfile] = useState(false);

  // 2. Email state
  const [newEmail, setNewEmail] = useState('');
  const [pendingEmail, setPendingEmail] = useState(null);
  const [emailOtp, setEmailOtp] = useState('');
  const [emailCooldown, setEmailCooldown] = useState(0);
  const [emailLoading, setEmailLoading] = useState(false);
  const [emailError, setEmailError] = useState('');

  // 3. Mobile state
  const [countryCode, setCountryCode] = useState('+91');
  const [mobileDigits, setMobileDigits] = useState('');
  const [pendingMobile, setPendingMobile] = useState(null);
  const [mobileOtp, setMobileOtp] = useState('');
  const [mobileCooldown, setMobileCooldown] = useState(0);
  const [mobileLoading, setMobileLoading] = useState(false);
  const [mobileError, setMobileError] = useState('');

  // 4. Password state
  const [pwForm, setPwForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [showPw, setShowPw] = useState(false);
  const [pwLoading, setPwLoading] = useState(false);
  const [pwError, setPwError] = useState('');

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const res = await getUserProfile();
        updateUserSession(res.user);
        setProfileForm({
          name: res.user.name || '',
          bio: res.user.bio || '',
          preferredLoginMethod: res.user.preferredLoginMethod || 'email',
        });
        setPendingEmail(res.pendingEmail || null);
        setPendingMobile(res.pendingMobileNumber || null);
      } catch (err) {
        toast.error(err.message || 'Could not load profile.');
      } finally {
        setLoading(false);
      }
    };
    loadProfile();
  }, []);

  useEffect(() => {
    if (emailCooldown <= 0) return;
    const t = setInterval(() => setEmailCooldown((p) => (p > 0 ? p - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, [emailCooldown]);

  useEffect(() => {
    if (mobileCooldown <= 0) return;
    const t = setInterval(() => setMobileCooldown((p) => (p > 0 ? p - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, [mobileCooldown]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (profileForm.name.trim().length < 2) {
      toast.error('Name must be at least 2 characters.');
      return;
    }
    setSavingProfile(true);
    try {
      const updated = await updateUserProfile({
        name: profileForm.name.trim(),
        bio: profileForm.bio.trim(),
        preferredLoginMethod: profileForm.preferredLoginMethod,
      });
      updateUserSession(updated);
      toast.success('Profile updated successfully.');
    } catch (err) {
      toast.error(err.message || 'Failed to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleRequestEmail = async (e) => {
    e.preventDefault();
    setEmailError('');
    setEmailLoading(true);
    try {
      const targetEmail = newEmail.trim() || pendingEmail;
      const res = await requestEmailChange(targetEmail);
      setPendingEmail(res.pendingEmail);
      setEmailCooldown(res.cooldownSeconds || 45);
      toast.success('6-digit verification code sent for your new email.');
    } catch (err) {
      setEmailError(err.message || 'Could not initiate email change.');
    } finally {
      setEmailLoading(false);
    }
  };

  const handleVerifyEmail = async (e) => {
    e.preventDefault();
    setEmailError('');
    setEmailLoading(true);
    try {
      const updated = await verifyEmailChange(emailOtp.trim());
      updateUserSession(updated);
      setPendingEmail(null);
      setNewEmail('');
      setEmailOtp('');
      toast.success('Email address verified and updated!');
    } catch (err) {
      setEmailError(err.message || 'Email verification failed.');
    } finally {
      setEmailLoading(false);
    }
  };

  const handleRequestMobile = async (e) => {
    e.preventDefault();
    setMobileError('');
    const digits = mobileDigits.replace(/\D/g, '');
    const targetNumber = digits ? `${countryCode}${digits}` : pendingMobile;

    if (!targetNumber || !/^\+[1-9]\d{7,14}$/.test(targetNumber)) {
      setMobileError('Please enter a valid mobile number.');
      return;
    }

    setMobileLoading(true);
    try {
      const res = await requestMobileChange(targetNumber);
      setPendingMobile(res.pendingMobileNumber);
      setMobileCooldown(res.cooldownSeconds || 45);
      toast.success('Verification OTP sent to your mobile number.');
    } catch (err) {
      setMobileError(err.message || 'Could not send mobile OTP.');
    } finally {
      setMobileLoading(false);
    }
  };

  const handleVerifyMobile = async (e) => {
    e.preventDefault();
    setMobileError('');
    setMobileLoading(true);
    try {
      const updated = await verifyMobileChange(mobileOtp.trim());
      updateUserSession(updated);
      setPendingMobile(null);
      setMobileDigits('');
      setMobileOtp('');
      toast.success('Mobile number verified and linked to your account!');
    } catch (err) {
      setMobileError(err.message || 'Mobile OTP verification failed.');
    } finally {
      setMobileLoading(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwError('');

    if (!STRONG_PW_REGEX.test(pwForm.newPassword)) {
      setPwError(
        'New password must be at least 8 characters and include uppercase, lowercase, number, and special character.'
      );
      return;
    }
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      setPwError('New password and confirmation do not match.');
      return;
    }

    setPwLoading(true);
    try {
      const res = await changeUserPassword(pwForm);
      updateUserSession(res.user, res.token);
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      toast.success('Password updated! Other active sessions were signed out.');
    } catch (err) {
      setPwError(err.message || 'Failed to change password.');
    } finally {
      setPwLoading(false);
    }
  };

  const handleLogout = () => {
    logout();
    toast.info('You have been signed out.');
    navigate('/login', { replace: true });
  };

  if (loading) {
    return <PageLoader label="Loading account settings..." />;
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
          Account Settings & Profile
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Manage your personal details, verified email and mobile credentials, password, and login preferences.
        </p>
      </div>

      {/* 1. Profile Information */}
      <section className="glass-card rounded-3xl p-6 shadow-xs ">
        <div className="mb-5 flex items-center gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 text-lg font-bold text-white">
            {user?.name?.charAt(0)?.toUpperCase() || 'U'}
          </div>
          <div>
            <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-white">
              <User className="h-4 w-4 text-indigo-500" />
              Profile Information
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Member since {formatDate(user?.createdAt)}
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Full Name
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={profileForm.name}
                onChange={(e) =>
                  setProfileForm({ ...profileForm, name: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Preferred Login Method
              </label>
              <select
                value={profileForm.preferredLoginMethod}
                onChange={(e) =>
                  setProfileForm({
                    ...profileForm,
                    preferredLoginMethod: e.target.value,
                  })
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option value="email">Email & Password</option>
                <option value="otp" disabled={!user?.mobileVerified}>
                  Mobile Number & OTP {!user?.mobileVerified ? '(Verify mobile first)' : ''}
                </option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Bio / Personal Note (Optional)
            </label>
            <textarea
              rows={2}
              maxLength={240}
              value={profileForm.bio}
              onChange={(e) =>
                setProfileForm({ ...profileForm, bio: e.target.value })
              }
              placeholder="Short personal note or financial goal..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-2 rounded-xl glass-btn-primary px-4 py-2 text-sm font-semibold text-white  disabled:opacity-60"
            >
              {savingProfile && <Spinner size="sm" />}
              Save Profile
            </button>
          </div>
        </form>
      </section>

      {/* 2. Email Management & 3. Mobile Number Management */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* 2. Email Management */}
        <section className="glass-card rounded-3xl p-6 shadow-xs ">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-white">
              <Mail className="h-4 w-4 text-indigo-500" />
              Email Management
            </h3>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                user?.emailVerified
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                  : 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400'
              }`}
            >
              {user?.emailVerified ? (
                <>
                  <CheckCircle2 className="h-3 w-3" /> Verified
                </>
              ) : (
                'Unverified'
              )}
            </span>
          </div>

          <p className="mb-4 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600 dark:bg-slate-950 dark:text-slate-300">
            Current email: <strong className="text-slate-900 dark:text-white">{user?.email}</strong>
          </p>

          {emailError && (
            <div className="mb-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{emailError}</span>
            </div>
          )}

          <form onSubmit={handleRequestEmail} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                New Email Address
              </label>
              <input
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="newemail@example.com"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <button
              type="submit"
              disabled={emailLoading || emailCooldown > 0}
              className="w-full rounded-xl border border-indigo-600 px-4 py-2 text-xs font-semibold text-indigo-600 hover:bg-indigo-50 disabled:opacity-50 dark:border-indigo-500 dark:text-indigo-400 dark:hover:bg-indigo-950/40"
            >
              {emailCooldown > 0
                ? `Resend Code in ${emailCooldown}s`
                : 'Send Email Verification Code'}
            </button>
          </form>

          {pendingEmail && (
            <form
              onSubmit={handleVerifyEmail}
              className="mt-4 space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800"
            >
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Enter the 6-digit code sent for <strong>{pendingEmail}</strong>:
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={emailOtp}
                  onChange={(e) => setEmailOtp(e.target.value.replace(/\D/g, ''))}
                  placeholder="6-digit code"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-center text-sm font-semibold tracking-widest text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
                <button
                  type="submit"
                  disabled={emailLoading}
                  className="shrink-0 rounded-xl glass-btn-primary px-4 py-2 text-xs font-semibold text-white  disabled:opacity-60"
                >
                  Verify
                </button>
              </div>
            </form>
          )}
        </section>

        {/* 3. Mobile Number Management */}
        <section className="glass-card rounded-3xl p-6 shadow-xs ">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-white">
              <Smartphone className="h-4 w-4 text-indigo-500" />
              Mobile Number & OTP
            </h3>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                user?.mobileVerified
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
              }`}
            >
              {user?.mobileVerified ? (
                <>
                  <CheckCircle2 className="h-3 w-3" /> Verified
                </>
              ) : (
                'Not Verified'
              )}
            </span>
          </div>

          <p className="mb-4 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600 dark:bg-slate-950 dark:text-slate-300">
            Current mobile:{' '}
            <strong className="text-slate-900 dark:text-white">
              {user?.mobileNumber || 'Not added yet'}
            </strong>
          </p>

          {mobileError && (
            <div className="mb-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{mobileError}</span>
            </div>
          )}

          <form onSubmit={handleRequestMobile} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Add / Update Mobile Number
              </label>
              <div className="flex gap-2">
                <select
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                  className="w-28 shrink-0 rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  {COUNTRY_CODES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <input
                  type="tel"
                  required={!pendingMobile}
                  value={mobileDigits}
                  onChange={(e) =>
                    setMobileDigits(e.target.value.replace(/[^\d]/g, ''))
                  }
                  placeholder="9876543210"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={mobileLoading || mobileCooldown > 0}
              className="w-full rounded-xl border border-indigo-600 px-4 py-2 text-xs font-semibold text-indigo-600 hover:bg-indigo-50 disabled:opacity-50 dark:border-indigo-500 dark:text-indigo-400 dark:hover:bg-indigo-950/40"
            >
              {mobileCooldown > 0
                ? `Resend OTP in ${mobileCooldown}s`
                : 'Send Mobile Verification OTP'}
            </button>
          </form>

          {pendingMobile && (
            <form
              onSubmit={handleVerifyMobile}
              className="mt-4 space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800"
            >
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Enter the 6-digit OTP sent to <strong>{pendingMobile}</strong>:
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={mobileOtp}
                  onChange={(e) =>
                    setMobileOtp(e.target.value.replace(/\D/g, ''))
                  }
                  placeholder="6-digit OTP"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-center text-sm font-semibold tracking-widest text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
                <button
                  type="submit"
                  disabled={mobileLoading}
                  className="shrink-0 rounded-xl glass-btn-primary px-4 py-2 text-xs font-semibold text-white  disabled:opacity-60"
                >
                  Verify
                </button>
              </div>
            </form>
          )}
        </section>
      </div>

      {/* 4. Change Password */}
      <section className="glass-card rounded-3xl p-6 shadow-xs ">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-white">
              <Lock className="h-4 w-4 text-indigo-500" />
              Change Password
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Use at least 8 characters with uppercase, lowercase, a number, and a symbol.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowPw((p) => !p)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {showPw ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {showPw ? 'Hide' : 'Show'}
          </button>
        </div>

        {pwError && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{pwError}</span>
          </div>
        )}

        <form onSubmit={handleChangePassword} className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Current Password
            </label>
            <input
              type={showPw ? 'text' : 'password'}
              required
              value={pwForm.currentPassword}
              onChange={(e) =>
                setPwForm({ ...pwForm, currentPassword: e.target.value })
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              New Password
            </label>
            <input
              type={showPw ? 'text' : 'password'}
              required
              value={pwForm.newPassword}
              onChange={(e) =>
                setPwForm({ ...pwForm, newPassword: e.target.value })
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Confirm New Password
            </label>
            <input
              type={showPw ? 'text' : 'password'}
              required
              value={pwForm.confirmPassword}
              onChange={(e) =>
                setPwForm({ ...pwForm, confirmPassword: e.target.value })
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div className="flex justify-end sm:col-span-3">
            <button
              type="submit"
              disabled={pwLoading}
              className="inline-flex items-center gap-2 rounded-xl glass-btn-primary px-4 py-2 text-sm font-semibold text-white  disabled:opacity-60"
            >
              {pwLoading && <Spinner size="sm" />}
              Update Password
            </button>
          </div>
        </form>
      </section>

      {/* 5. Login, Appearance & Session Security */}
      <section className="flex flex-col justify-between gap-4 glass-card rounded-3xl p-6 shadow-xs sm:flex-row sm:items-center ">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 text-emerald-600 dark:text-emerald-400" />
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Appearance & Active Session
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Theme: <span className="font-medium capitalize">{theme}</span> • All financial records remain linked to your account across credential updates.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </section>
    
      <CustomCategoriesSection />
    </div>
  );
};
