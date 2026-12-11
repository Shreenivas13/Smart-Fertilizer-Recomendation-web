import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  FileText,
  FlaskConical,
  Globe,
  Leaf,
  Mail,
  MapPin,
  ShieldCheck,
  Sprout,
  Upload,
} from 'lucide-react';
import { PublicLayout } from '../layouts/PublicLayout';
import { useTranslation } from '../i18n';
import { CROPS_CATALOG_FALLBACK, SEASON_LABELS } from '../data/referenceCatalog';
import { getLocalizedCropDesc, getLocalizedCropName } from '../utils/labels';

export function LandingPage() {
  const { t, language } = useTranslation();

  const steps = [
    {
      num: '01',
      title: 'Register Farm & Crop',
      desc: 'Add plot location in Maharashtra, soil type, irrigation method, crop, season, and growth stage.',
      icon: MapPin,
    },
    {
      num: '02',
      title: 'Enter Soil Test Data',
      desc: 'Input lab-measured N, P, K (kg/ha), pH, and laboratory extraction method (Olsen / Bray-1 / KMnO4).',
      icon: FlaskConical,
    },
    {
      num: '03',
      title: 'Server Agronomic Analysis',
      desc: 'Edge Functions validate units and compare against verified ICAR / MPKV reference thresholds.',
      icon: ShieldCheck,
    },
    {
      num: '04',
      title: 'Clear Reports & PDFs',
      desc: 'Inspect deficiencies, fertilizer reasoning, organic alternatives, Chart.js graphs, and download Unicode PDFs.',
      icon: FileText,
    },
  ];

  const benefits = [
    'Prevents excess urea and phosphate waste on already sufficient soils.',
    'Protects soil pH balance and microbial health with organic alternatives.',
    'Checks laboratory extraction method compatibility before recommending rates.',
    'Accessible in English, Marathi (मराठी), and Hindi (हिन्दी).',
  ];

  const features = [
    {
      title: 'Method-Aware Fertilizer Engine',
      desc: 'Separates soil-test interpretation, fertilizer choices, and field-rate disclaimers; refuses to fabricate numbers when verified data is missing.',
      icon: FlaskConical,
    },
    {
      title: 'Interactive Chart.js Insights',
      desc: 'Visualizes N, P, K, pH, reference bands, and historical soil test comparisons across seasons.',
      icon: BarChart3,
    },
    {
      title: 'Multilingual (EN / मराठी / हिन्दी)',
      desc: 'Clear agricultural terminology across navigation, parameter explanations, errors, and PDF reports.',
      icon: Globe,
    },
    {
      title: 'Unicode PDF Report Export',
      desc: 'Downloadable Soil Health & Fertilizer Advisory PDFs with Report ID, farm details, and Marathi/Hindi support.',
      icon: FileText,
    },
    {
      title: 'Private Lab Report Vault',
      desc: 'Upload Soil Health Card PDFs or images securely to private Supabase Storage for reference and manual transcription.',
      icon: Upload,
    },
    {
      title: 'Role-Based Admin Reference CMS',
      desc: 'Authorized agricultural administrators manage crops, fertilizers, and regional reference standards securely.',
      icon: ShieldCheck,
    },
  ];

  return (
    <PublicLayout>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-emerald-50 via-white to-lime-50/70 py-14 sm:py-20">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white px-3.5 py-1.5 text-xs font-bold text-agri-deep shadow-sm">
              <Sprout className="h-4 w-4 text-agri-emerald" />
              {t.hero.badge}
            </span>
            <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-agri-deep sm:text-5xl sm:leading-[1.12]">
              {t.hero.heading}
            </h1>
            <p className="mt-5 text-base leading-relaxed text-slate-600 sm:text-lg">
              {t.hero.subtitle}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link to="/register" className="agri-btn-primary px-6 py-3 text-sm sm:text-base">
                {t.hero.getStarted}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a href="#features" className="agri-btn-secondary px-5 py-3 text-sm sm:text-base">
                {t.hero.exploreFeatures}
              </a>
              <Link
                to="/login"
                className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-agri-charcoal hover:bg-slate-50 transition-colors sm:text-base"
              >
                {t.hero.login}
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative rounded-3xl border border-emerald-100 bg-white p-3 shadow-soft">
              <img
                src="/images/hero-farm.svg"
                alt="Smart Soil Analysis and Crop Nutrient Management Illustration"
                className="w-full rounded-2xl object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="text-center">
          <h2 className="text-2xl font-extrabold text-agri-deep sm:text-3xl">
            {t.landing.howItWorksTitle}
          </h2>
          <p className="mx-auto mt-2 max-w-2xl text-sm text-slate-600 sm:text-base">
            {t.landing.howItWorksSubtitle}
          </p>
        </div>

        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step) => {
            const Icon = step.icon;
            return (
              <div key={step.num} className="agri-card p-6 hover:-translate-y-0.5">
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-agri-deep">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="text-xs font-extrabold text-emerald-600">{step.num}</span>
                </div>
                <h3 className="mt-4 text-base font-bold text-agri-charcoal">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{step.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Main Benefits */}
      <section className="bg-white py-16 border-y border-emerald-100">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-5">
            <img
              src="/images/soil-analysis-illustration.svg"
              alt="Soil Profile Horizons and Nutrient Layers"
              className="w-full rounded-2xl border border-emerald-100 shadow-card"
            />
          </div>
          <div className="lg:col-span-7">
            <h2 className="text-2xl font-extrabold text-agri-deep sm:text-3xl">
              {t.landing.benefitsTitle}
            </h2>
            <div className="mt-6 space-y-4">
              {benefits.map((b) => (
                <div
                  key={b}
                  className="flex items-start gap-3 rounded-2xl bg-agri-mist p-4 border border-emerald-100"
                >
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-agri-emerald" />
                  <p className="text-sm font-medium text-agri-charcoal sm:text-base">{b}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Supported Crops */}
      <section id="crops" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl font-extrabold text-agri-deep sm:text-3xl">
              {t.landing.cropsTitle}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Configurable Maharashtra crop database covering Kharif, Rabi, and Zaid seasons.
            </p>
          </div>
          <Link to="/register" className="text-sm font-bold text-agri-forest hover:underline">
            Analyze for your crop →
          </Link>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CROPS_CATALOG_FALLBACK.map((crop) => (
            <div key={crop.id} className="agri-card p-5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-agri-emerald">
                    <Leaf className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-agri-deep">
                      {getLocalizedCropName(crop, language)}
                    </h3>
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      pH {crop.optimal_ph_min}–{crop.optimal_ph_max}
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1 justify-end">
                  {crop.supported_seasons.map((s) => (
                    <span
                      key={s}
                      className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-agri-forest border border-emerald-200"
                    >
                      {SEASON_LABELS[s][language]}
                    </span>
                  ))}
                </div>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-slate-600">
                {getLocalizedCropDesc(crop, language)}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="bg-emerald-950 py-16 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="text-2xl font-extrabold sm:text-3xl">{t.landing.featuresTitle}</h2>
            <p className="mx-auto mt-2 max-w-2xl text-sm text-emerald-200">
              Built with React, TypeScript, Tailwind CSS, Chart.js, and Supabase PostgreSQL + Edge Functions.
            </p>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="rounded-2xl border border-emerald-800 bg-emerald-900/60 p-6"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-agri-yellow text-agri-deep">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-white">{feat.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-emerald-100/90">{feat.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* About & Contact */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-2">
          <div className="agri-card p-8">
            <span className="rounded-full bg-agri-softYellow px-3 py-1 text-xs font-bold text-amber-900">
              DTI Engineering Project
            </span>
            <h2 className="mt-4 text-2xl font-extrabold text-agri-deep">
              {t.landing.aboutTitle}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
              {t.landing.aboutDesc}
            </p>
          </div>

          <div className="agri-card p-8">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-agri-deep">
              <Mail className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-2xl font-extrabold text-agri-deep">
              {t.landing.contactTitle}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
              {t.landing.contactDesc}
            </p>
            <div className="mt-5 space-y-2 rounded-xl bg-agri-mist p-4 text-sm text-agri-charcoal border border-emerald-100">
              <p>
                <span className="font-bold">Project:</span> Smart Fertilizer Recommendation System (DTI)
              </p>
              <p>
                <span className="font-bold">Region Focus:</span> Maharashtra, India (ICAR / Soil Health Card Aligned)
              </p>
              <p>
                <span className="font-bold">Support Contact:</span>{' '}
                <a href="mailto:krishisetu.dti@example.edu" className="text-agri-forest font-semibold underline">
                  krishisetu.dti@example.edu
                </a>
              </p>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
