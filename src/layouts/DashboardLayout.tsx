import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  FileUp,
  FlaskConical,
  History,
  LayoutDashboard,
  Leaf,
  LogOut,
  MapPin,
  Menu,
  ShieldCheck,
  Sprout,
  X,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { LanguageSelector } from '../components/LanguageSelector';
import { useAuth } from '../contexts/AuthContext';
import { useTranslation } from '../i18n';

export function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  const { profile, signOut } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const isAdmin = profile?.role === 'admin';

  const navItems = [
    { label: t.nav.dashboard, to: '/dashboard', icon: LayoutDashboard },
    { label: t.nav.farms, to: '/farms', icon: MapPin },
    { label: t.nav.soilAnalysis, to: '/soil-analysis', icon: FlaskConical },
    { label: t.nav.history, to: '/history', icon: History },
    { label: t.nav.uploadReport, to: '/upload-report', icon: FileUp },
    { label: t.nav.fertilizerLibrary, to: '/fertilizers', icon: BookOpen },
    { label: t.nav.soilGuidance, to: '/soil-guidance', icon: Leaf },
  ];

  if (isAdmin) {
    navItems.push({ label: t.nav.adminPanel, to: '/admin', icon: ShieldCheck });
  }

  const handleLogout = async () => {
    await signOut();
    navigate('/');
  };

  return (
    <div className="min-h-screen flex bg-agri-mist text-agri-charcoal">
      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="no-print fixed inset-0 z-40 bg-slate-900/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Responsive Sidebar */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-emerald-100 bg-white transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-emerald-100 px-5 py-4">
          <Link to="/" onClick={() => setSidebarOpen(false)}>
            <BrandLogo />
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-emerald-50 lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-4 py-4">
          <div className="rounded-2xl bg-emerald-50/80 border border-emerald-100 p-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-agri-deep text-white text-sm font-bold">
                {(profile?.full_name || 'F').charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-agri-deep">
                  {profile?.full_name || 'Farmer'}
                </p>
                <p className="truncate text-xs text-slate-500">
                  {profile?.district ? `${profile.district}, ${profile.state}` : profile?.email}
                </p>
              </div>
            </div>
            <div className="mt-2.5 flex items-center justify-between">
              <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-agri-forest border border-emerald-200">
                <Sprout className="h-3 w-3" />
                {profile?.role === 'admin' ? 'Administrator' : 'Farmer Account'}
              </span>
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              location.pathname === item.to ||
              (item.to !== '/dashboard' && location.pathname.startsWith(item.to));
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                  active
                    ? 'bg-agri-deep text-white shadow-sm'
                    : 'text-slate-600 hover:bg-emerald-50 hover:text-agri-deep'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-emerald-100 p-4">
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50/70 px-4 py-2.5 text-sm font-semibold text-rose-700 hover:bg-rose-100 transition-colors"
          >
            <LogOut className="h-4 w-4" />
            {t.nav.logout}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-emerald-100 bg-white/95 px-4 py-3 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-xl border border-emerald-200 p-2 text-agri-deep lg:hidden"
              aria-label="Open sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-xs font-semibold text-slate-500 hidden sm:inline">
              {t.brand.dtiTag}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <LanguageSelector />
            <Link to="/soil-analysis" className="agri-btn-primary py-2 text-xs sm:text-sm">
              <FlaskConical className="h-4 w-4" />
              <span className="hidden sm:inline">{t.dashboard.quickSoilAnalysis}</span>
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
