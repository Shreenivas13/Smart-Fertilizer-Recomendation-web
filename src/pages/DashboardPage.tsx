import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BookOpen,
  FileCheck2,
  FlaskConical,
  Leaf,
  MapPin,
  Sprout,
} from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { useAuth } from '../contexts/AuthContext';
import { useTranslation } from '../i18n';
import { fetchCrops, fetchFarmerFarms, fetchFarmerHistory } from '../services/apiService';
import { CROPS_CATALOG_FALLBACK } from '../data/referenceCatalog';
import type { Crop, Farm, Recommendation, SoilTest } from '../types/domain';
import { HistoricalSoilTrendChart } from '../charts/SoilCharts';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { StatusBadge } from '../components/StatusBadge';
import { formatRatingLabel, getLocalizedCropName } from '../utils/labels';

export function DashboardPage() {
  const { t, language } = useTranslation();
  const { user, profile } = useAuth();

  const [farms, setFarms] = useState<Farm[]>([]);
  const [soilTests, setSoilTests] = useState<SoilTest[]>([]);
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [crops, setCrops] = useState<Crop[]>(CROPS_CATALOG_FALLBACK);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!user) {
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const [farmsData, historyData, cropsRes] = await Promise.all([
          fetchFarmerFarms(user.id),
          fetchFarmerHistory(user.id),
          fetchCrops(),
        ]);
        if (!active) return;
        setFarms(farmsData);
        setSoilTests(historyData.soilTests);
        setRecommendations(historyData.recommendations);
        setCrops(cropsRes.data);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : t.errors.networkError);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [t.errors.networkError, user]);

  const farmingTips = [
    'Use composite soil sampling (8–10 zig-zag cores per plot) before seasonal fertilization.',
    'Do not judge overall soil health from N-P-K numbers alone; track Organic Carbon and EC.',
    'Pair split Urea doses with light moisture or Neem Cake to minimize volatilization loss.',
    'Rotate cereal crops with pulses (Soybean, Chickpea, Tur) to build biological soil fertility.',
  ];

  if (loading) {
    return (
      <DashboardLayout>
        <LoadingSpinner />
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Welcome Banner */}
        <div className="flex flex-col justify-between gap-4 rounded-2xl bg-gradient-to-r from-agri-deep to-agri-forest p-6 text-white shadow-soft sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-200">
              Farmer Precision Dashboard
            </p>
            <h1 className="mt-1 text-2xl font-extrabold sm:text-3xl">
              {t.dashboard.welcome}, {profile?.full_name}
            </h1>
            <p className="mt-1 text-sm text-emerald-100">
              {profile?.village ? `${profile.village}, ` : ''}
              {profile?.district || 'Maharashtra'}, {profile?.state || 'India'}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/soil-analysis"
              className="inline-flex items-center gap-2 rounded-xl bg-agri-yellow px-4 py-2.5 text-sm font-bold text-agri-deep shadow hover:bg-yellow-300 transition-colors"
            >
              <FlaskConical className="h-4 w-4" />
              {t.dashboard.quickSoilAnalysis}
            </Link>
            <Link
              to="/farms"
              className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/20 transition-colors"
            >
              <MapPin className="h-4 w-4" />
              {t.nav.farms}
            </Link>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            {error}
          </div>
        )}

        {/* Summary Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="agri-card p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-slate-500">
                {t.dashboard.totalSoilTests}
              </span>
              <FlaskConical className="h-5 w-5 text-agri-emerald" />
            </div>
            <p className="mt-3 text-3xl font-extrabold text-agri-deep">{soilTests.length}</p>
          </div>

          <div className="agri-card p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-slate-500">
                {t.dashboard.totalRecommendations}
              </span>
              <FileCheck2 className="h-5 w-5 text-agri-emerald" />
            </div>
            <p className="mt-3 text-3xl font-extrabold text-agri-deep">{recommendations.length}</p>
          </div>

          <div className="agri-card p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-slate-500">
                {t.dashboard.registeredFarms}
              </span>
              <MapPin className="h-5 w-5 text-agri-emerald" />
            </div>
            <p className="mt-3 text-3xl font-extrabold text-agri-deep">{farms.length}</p>
          </div>

          <div className="agri-card p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-slate-500">
                {t.dashboard.recentActivity}
              </span>
              <Activity className="h-5 w-5 text-amber-500" />
            </div>
            <p className="mt-3 text-sm font-bold text-agri-charcoal">
              {recommendations[0]
                ? `Report ${recommendations[0].report_code}`
                : 'No activity recorded yet'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {recommendations[0]
                ? new Date(recommendations[0].created_at).toLocaleDateString()
                : 'Add a farm to begin'}
            </p>
          </div>
        </div>

        {/* Soil Health Overview Chart & Quick Shortcuts */}
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="agri-card p-6 lg:col-span-8">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-lg font-bold text-agri-deep">{t.dashboard.soilOverview}</h2>
                <p className="text-xs text-slate-500">
                  Historical N, P, K measurements (kg/ha) across recorded soil tests
                </p>
              </div>
              <Link to="/history" className="text-xs font-bold text-agri-forest hover:underline">
                {t.results.viewHistory} →
              </Link>
            </div>
            <HistoricalSoilTrendChart soilTests={soilTests} />
          </div>

          <div className="space-y-4 lg:col-span-4">
            <div className="agri-card p-5">
              <div className="flex items-center gap-2 text-agri-deep">
                <BookOpen className="h-5 w-5 text-agri-emerald" />
                <h3 className="text-base font-bold">{t.nav.fertilizerLibrary}</h3>
              </div>
              <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                Explore Urea, DAP, MOP, SSP, NPK grades, Ammonium Sulphate, Vermicompost, and Neem Cake profiles.
              </p>
              <Link to="/fertilizers" className="agri-btn-secondary mt-4 w-full text-xs">
                Open Fertilizer Library
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="agri-card p-5">
              <div className="flex items-center gap-2 text-agri-deep">
                <Leaf className="h-5 w-5 text-agri-emerald" />
                <h3 className="text-base font-bold">{t.dashboard.farmingTips}</h3>
              </div>
              <ul className="mt-3 space-y-2 text-xs text-slate-600">
                {farmingTips.map((tip) => (
                  <li key={tip} className="flex items-start gap-2">
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-agri-emerald" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Recent Soil Analyses & Recent Recommendations */}
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="agri-card p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-agri-deep">{t.dashboard.recentTests}</h2>
              <Link to="/soil-analysis" className="text-xs font-bold text-agri-forest hover:underline">
                + {t.results.newAnalysis}
              </Link>
            </div>

            {soilTests.length === 0 ? (
              <div className="rounded-xl border border-dashed border-emerald-200 bg-agri-mist p-6 text-center text-sm text-slate-500">
                {farms.length === 0 ? t.dashboard.registerFarmFirst : t.dashboard.noTestsYet}
              </div>
            ) : (
              <div className="space-y-3">
                {soilTests.slice(0, 4).map((test) => (
                  <div
                    key={test.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-100 bg-agri-mist/60 p-3.5"
                  >
                    <div>
                      <p className="text-sm font-bold text-agri-deep">
                        {test.crops ? getLocalizedCropName(test.crops, language) : 'Crop'} •{' '}
                        <span className="font-normal text-slate-600">
                          {test.farms?.farm_name || 'Farm Plot'}
                        </span>
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        N: {test.nitrogen_kg_ha} | P: {test.phosphorus_kg_ha} | K: {test.potassium_kg_ha} kg/ha • pH {test.soil_ph}
                      </p>
                    </div>
                    <span className="text-[11px] font-medium text-slate-500">
                      {new Date(test.tested_at).toLocaleDateString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="agri-card p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-agri-deep">{t.dashboard.recentRecs}</h2>
              <Link to="/history" className="text-xs font-bold text-agri-forest hover:underline">
                {t.results.viewHistory} →
              </Link>
            </div>

            {recommendations.length === 0 ? (
              <div className="rounded-xl border border-dashed border-emerald-200 bg-agri-mist p-6 text-center text-sm text-slate-500">
                No recommendation reports yet. Run your first soil analysis.
              </div>
            ) : (
              <div className="space-y-3">
                {recommendations.slice(0, 4).map((rec) => (
                  <Link
                    key={rec.id}
                    to={`/recommendations/${rec.id}`}
                    className="block rounded-xl border border-emerald-100 bg-white p-3.5 hover:border-agri-emerald hover:shadow-sm transition-all"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-agri-deep">
                        {rec.report_code}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        {new Date(rec.created_at).toLocaleDateString()}
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <StatusBadge color={rec.n_status} label={`N: ${formatRatingLabel(rec.n_rating, language)}`} />
                      <StatusBadge color={rec.p_status} label={`P: ${formatRatingLabel(rec.p_rating, language)}`} />
                      <StatusBadge color={rec.k_status} label={`K: ${formatRatingLabel(rec.k_rating, language)}`} />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Regional Crop Information Strip */}
        <div className="agri-card p-6">
          <div className="flex items-center gap-2 mb-4">
            <Sprout className="h-5 w-5 text-agri-emerald" />
            <h2 className="text-base font-bold text-agri-deep">{t.dashboard.cropInsights}</h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {crops.slice(0, 8).map((c) => (
              <div key={c.id} className="rounded-xl border border-emerald-100 bg-agri-mist/60 p-3.5">
                <p className="text-sm font-bold text-agri-deep">{getLocalizedCropName(c, language)}</p>
                <p className="mt-1 text-[11px] font-semibold text-slate-500">
                  Optimal pH: {c.optimal_ph_min}–{c.optimal_ph_max} • {c.supported_seasons.join(', ').toUpperCase()}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
