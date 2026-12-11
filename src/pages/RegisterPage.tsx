import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { PublicLayout } from '../layouts/PublicLayout';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useTranslation } from '../i18n';
import { MAHARASHTRA_DISTRICTS } from '../data/referenceCatalog';

export function RegisterPage() {
  const { t, language } = useTranslation();
  const { registerFarmer, isSupabaseReady } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [village, setVillage] = useState('');
  const [district, setDistrict] = useState('Pune');
  const [stateName, setStateName] = useState('Maharashtra');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [confirmationMsg, setConfirmationMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setConfirmationMsg(null);

    if (fullName.trim().length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!village.trim() || !district.trim()) {
      setError('Village and district are required.');
      return;
    }

    setBusy(true);
    try {
      const res = await registerFarmer({
        email,
        password,
        fullName,
        phone,
        village,
        district,
        state: stateName,
        preferredLanguage: language,
      });

      if (res.needsEmailConfirmation) {
        setConfirmationMsg(
          'Registration successful! Please check your email inbox to confirm your account before logging in.',
        );
        showToast('Account created — verify your email.', 'success');
      } else {
        showToast('Farmer account registered successfully!', 'success');
        navigate('/dashboard');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Registration failed.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <PublicLayout>
      <div className="mx-auto max-w-xl px-4 py-10 sm:py-14">
        <div className="agri-card p-6 sm:p-8">
          <h1 className="text-2xl font-extrabold text-agri-deep">{t.auth.registerTitle}</h1>
          <p className="mt-1 text-sm text-slate-500">
            Register to manage your farms, soil test history, and multilingual advisory reports.
          </p>

          {!isSupabaseReady && (
            <div className="mt-4 rounded-xl border border-amber-300 bg-agri-softYellow p-3.5 text-xs text-amber-950">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-bold">Supabase Not Configured</p>
                  <p className="mt-1">{t.auth.supabaseMissingBanner}</p>
                </div>
              </div>
            </div>
          )}

          {error && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
              {error}
            </div>
          )}

          {confirmationMsg && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-medium text-emerald-900">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{confirmationMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="reg-name" className="block text-xs font-bold text-slate-700">
                {t.auth.fullName} *
              </label>
              <input
                id="reg-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="agri-input mt-1"
                placeholder="e.g. Ramesh Kulkarni"
              />
            </div>

            <div>
              <label htmlFor="reg-email" className="block text-xs font-bold text-slate-700">
                {t.auth.email} *
              </label>
              <input
                id="reg-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="agri-input mt-1"
                placeholder="farmer@example.com"
              />
            </div>

            <div>
              <label htmlFor="reg-phone" className="block text-xs font-bold text-slate-700">
                {t.auth.phone}
              </label>
              <input
                id="reg-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="agri-input mt-1"
                placeholder="+91 98XXXXXXXX"
              />
            </div>

            <div>
              <label htmlFor="reg-village" className="block text-xs font-bold text-slate-700">
                {t.auth.village} *
              </label>
              <input
                id="reg-village"
                type="text"
                required
                value={village}
                onChange={(e) => setVillage(e.target.value)}
                className="agri-input mt-1"
                placeholder="e.g. Baramati"
              />
            </div>

            <div>
              <label htmlFor="reg-district" className="block text-xs font-bold text-slate-700">
                {t.auth.district} *
              </label>
              <select
                id="reg-district"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="agri-input mt-1"
              >
                {MAHARASHTRA_DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="reg-state" className="block text-xs font-bold text-slate-700">
                {t.auth.state} *
              </label>
              <input
                id="reg-state"
                type="text"
                required
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                className="agri-input mt-1"
              />
            </div>

            <div>
              <label htmlFor="reg-password" className="block text-xs font-bold text-slate-700">
                {t.auth.password} *
              </label>
              <input
                id="reg-password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="agri-input mt-1"
                placeholder="Min 6 characters"
              />
            </div>

            <div>
              <label htmlFor="reg-confirm" className="block text-xs font-bold text-slate-700">
                {t.auth.confirmPassword} *
              </label>
              <input
                id="reg-confirm"
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="agri-input mt-1"
                placeholder="Re-enter password"
              />
            </div>

            <div className="sm:col-span-2 pt-2">
              <button type="submit" disabled={busy} className="agri-btn-primary w-full py-3">
                {busy ? t.common.loading : t.auth.createAccountBtn}
              </button>
            </div>
          </form>

          <p className="mt-5 text-center text-xs text-slate-600">
            {t.auth.haveAccount}{' '}
            <Link to="/login" className="font-bold text-agri-deep hover:underline">
              {t.nav.login}
            </Link>
          </p>
        </div>
      </div>
    </PublicLayout>
  );
}
