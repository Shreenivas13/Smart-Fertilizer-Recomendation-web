import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Mail } from 'lucide-react';
import { PublicLayout } from '../layouts/PublicLayout';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useTranslation } from '../i18n';

export function ForgotPasswordPage() {
  const { t } = useTranslation();
  const { sendPasswordReset } = useAuth();
  const { showToast } = useToast();

  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await sendPasswordReset(email);
      setSent(true);
      showToast('Password reset email requested.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to send reset link.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <PublicLayout>
      <div className="mx-auto max-w-md px-4 py-14">
        <div className="agri-card p-6 sm:p-8">
          <h1 className="text-2xl font-extrabold text-agri-deep">{t.auth.resetTitle}</h1>
          <p className="mt-1 text-sm text-slate-500">
            Enter your registered email address to receive a Supabase password recovery link.
          </p>

          {error && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
              {error}
            </div>
          )}

          {sent ? (
            <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              <div>
                <p className="font-bold">Reset Instructions Sent</p>
                <p className="mt-1 text-xs">
                  If an account matches <strong>{email}</strong>, check your inbox for the reset link.
                </p>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label htmlFor="reset-email" className="block text-xs font-bold text-slate-700">
                  {t.auth.email}
                </label>
                <div className="relative mt-1.5">
                  <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <input
                    id="reset-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="agri-input pl-10"
                    placeholder="farmer@example.com"
                  />
                </div>
              </div>
              <button type="submit" disabled={busy} className="agri-btn-primary w-full py-3">
                {busy ? t.common.loading : t.auth.sendResetBtn}
              </button>
            </form>
          )}

          <p className="mt-5 text-center text-xs text-slate-500">
            <Link to="/login" className="font-bold text-agri-deep hover:underline">
              ← Back to Login
            </Link>
          </p>
        </div>
      </div>
    </PublicLayout>
  );
}
