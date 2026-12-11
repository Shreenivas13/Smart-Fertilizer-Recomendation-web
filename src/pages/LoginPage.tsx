import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, Lock, Mail, ShieldCheck } from 'lucide-react';
import { PublicLayout } from '../layouts/PublicLayout';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useTranslation } from '../i18n';

export function LoginPage() {
  const { t } = useTranslation();
  const { signIn, isSupabaseReady } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Email and password are required.');
      return;
    }
    setBusy(true);
    try {
      const profile = await signIn(email, password, false);
      showToast(`Welcome back, ${profile.full_name}`, 'success');
      navigate(profile.role === 'admin' ? '/admin' : '/dashboard');
    } catch (err) {
      const msg = err instanceof Error ? err.message : t.errors.authFailed;
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <PublicLayout>
      <div className="mx-auto max-w-md px-4 py-12 sm:py-16">
        <div className="agri-card p-6 sm:p-8">
          <h1 className="text-2xl font-extrabold text-agri-deep">{t.auth.farmerLoginTitle}</h1>
          <p className="mt-1 text-sm text-slate-500">
            Access your farm plots, lab tests, and fertilizer recommendations.
          </p>

          {!isSupabaseReady && (
            <div className="mt-4 rounded-xl border border-amber-300 bg-agri-softYellow p-3.5 text-xs text-amber-950">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <div>
                  <p className="font-bold">Supabase Backend Not Configured</p>
                  <p className="mt-1 leading-relaxed">{t.auth.supabaseMissingBanner}</p>
                </div>
              </div>
            </div>
          )}

          {error && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-xs font-bold text-slate-700">
                {t.auth.email}
              </label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="agri-input pl-10"
                  placeholder="farmer@example.com"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="login-password" className="block text-xs font-bold text-slate-700">
                  {t.auth.password}
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-semibold text-agri-forest hover:underline"
                >
                  {t.auth.forgotPassword}
                </Link>
              </div>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <input
                  id="login-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="agri-input pl-10"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <button type="submit" disabled={busy} className="agri-btn-primary w-full py-3">
              {busy ? t.common.loading : t.auth.signInBtn}
            </button>
          </form>

          <div className="mt-6 space-y-3 border-t border-emerald-100 pt-5 text-center text-xs text-slate-600">
            <p>
              {t.auth.noAccount}{' '}
              <Link to="/register" className="font-bold text-agri-deep hover:underline">
                {t.nav.register}
              </Link>
            </p>
            <div className="flex items-center justify-center gap-4 pt-1">
              <Link
                to="/admin-login"
                className="inline-flex items-center gap-1 font-semibold text-slate-500 hover:text-agri-deep"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                {t.auth.adminLoginTitle}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
