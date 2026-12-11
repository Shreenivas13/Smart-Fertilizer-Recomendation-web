import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { LanguageSelector } from '../components/LanguageSelector';
import { useTranslation } from '../i18n';
import { useAuth } from '../contexts/AuthContext';

export function PublicLayout({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  const { user, profile } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  const navLinks = [
    { label: t.nav.home, to: '/' },
    { label: t.nav.fertilizerLibrary, to: '/fertilizers' },
    { label: t.nav.soilGuidance, to: '/soil-guidance' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-agri-mist text-agri-charcoal">
      <header className="no-print sticky top-0 z-40 border-b border-emerald-100 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <Link to="/" className="shrink-0">
            <BrandLogo />
          </Link>

          <nav className="hidden items-center gap-6 lg:flex">
            {navLinks.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`text-sm font-semibold transition-colors ${
                  location.pathname === item.to
                    ? 'text-agri-deep'
                    : 'text-slate-600 hover:text-agri-deep'
                }`}
              >
                {item.label}
              </Link>
            ))}
            <a
              href="/#features"
              className="text-sm font-semibold text-slate-600 hover:text-agri-deep"
            >
              {t.nav.features}
            </a>
            <a
              href="/#crops"
              className="text-sm font-semibold text-slate-600 hover:text-agri-deep"
            >
              {t.nav.crops}
            </a>
          </nav>

          <div className="hidden items-center gap-3 lg:flex">
            <LanguageSelector />
            {user ? (
              <Link
                to={profile?.role === 'admin' ? '/admin' : '/dashboard'}
                className="agri-btn-primary"
              >
                {t.nav.dashboard}
              </Link>
            ) : (
              <>
                <Link to="/login" className="agri-btn-secondary">
                  {t.nav.login}
                </Link>
                <Link to="/register" className="agri-btn-primary">
                  {t.hero.getStarted}
                </Link>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 lg:hidden">
            <LanguageSelector compact />
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="rounded-xl border border-emerald-200 p-2 text-agri-deep"
              aria-label="Toggle navigation menu"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="border-t border-emerald-100 bg-white px-4 py-4 lg:hidden">
            <div className="flex flex-col gap-3">
              {navLinks.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-emerald-50"
                >
                  {item.label}
                </Link>
              ))}
              {user ? (
                <Link
                  to={profile?.role === 'admin' ? '/admin' : '/dashboard'}
                  onClick={() => setMobileOpen(false)}
                  className="agri-btn-primary text-center"
                >
                  {t.nav.dashboard}
                </Link>
              ) : (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="agri-btn-secondary text-center"
                  >
                    {t.nav.login}
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileOpen(false)}
                    className="agri-btn-primary text-center"
                  >
                    {t.hero.getStarted}
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="no-print border-t border-emerald-100 bg-agri-deep text-emerald-50">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div>
              <BrandLogo dark />
              <p className="mt-2 max-w-xl text-xs text-emerald-200">{t.landing.footerNote}</p>
            </div>
            <div className="flex flex-wrap gap-4 text-xs font-medium text-emerald-100">
              <Link to="/fertilizers" className="hover:text-agri-yellow">
                {t.nav.fertilizerLibrary}
              </Link>
              <Link to="/soil-guidance" className="hover:text-agri-yellow">
                {t.nav.soilGuidance}
              </Link>
              <Link to="/login" className="hover:text-agri-yellow">
                {t.nav.login}
              </Link>
              <Link to="/admin-login" className="hover:text-agri-yellow">
                {t.nav.adminPanel}
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
