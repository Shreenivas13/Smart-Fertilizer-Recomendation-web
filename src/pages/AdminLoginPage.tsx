import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, Lock, Mail, ShieldCheck } from 'lucide-react';
import { PublicLayout } from '../layouts/PublicLayout';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useTranslation } from '../i18n';

export function AdminLoginPage() {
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
    setBusy(true);
    try {
      const profile = await signIn(email, password, true);
      showToast(`Administrator authenticated: ${profile.full_name}`, 'success');
      navigate('/admin');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Admin authentication failed.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <PublicLayout>
      <div className="mx-auto max-w-md px-4 py-12 sm:py-16">
        <div className="agri-card p-6 sm:p-8 border-emerald-200">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-agri-deep text-agri-yellow">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-agri-deep">{t.auth.adminLoginTitle}</h1>
              <p className="text-xs text-slate-500">Agronomic Reference & Governance Console</p>
            </div>
          </div>

          <div className="mt-4 rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-agri-deep">
            {t.auth.adminNotice}
          </div>

          {!isSupabaseReady && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-300 bg-agri-softYellow p-3 text-xs text-amber-950">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Configure Supabase credentials in <code>.env.local</code> and assign{' '}
                <code>role = &apos;admin&apos;</code> via SQL migration/Supabase Dashboard before signing in.
              </span>
            </div>
          )}

          {error && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="admin-email" className="block text-xs font-bold text-slate-700">
                {t.auth.email}
              </label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <input
                  id="admin-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="agri-input pl-10"
                  placeholder="admin@krishisetu.edu"
                />
              </div>
            </div>

            <div>
              <label htmlFor="admin-password" className="block text-xs font-bold text-slate-700">
                {t.auth.password}
              </label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <input
                  id="admin-password"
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

          <p className="mt-5 text-center text-xs text-slate-500">
            Farmer user?{' '}
            <Link to="/login" className="font-bold text-agri-deep hover:underline">
              Go to Farmer Login
            </Link>
          </p>
        </div>
      </div>
    </PublicLayout>
  );
}
