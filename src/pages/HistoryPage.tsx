import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, GitCompare, Search, Trash2 } from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useTranslation } from '../i18n';
import {
  deleteSoilTestRecord,
  fetchCrops,
  fetchFarmerHistory,
} from '../services/apiService';
import { CROPS_CATALOG_FALLBACK } from '../data/referenceCatalog';
import type { Crop, Recommendation, SoilTest } from '../types/domain';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { StatusBadge } from '../components/StatusBadge';
import { HistoricalSoilTrendChart } from '../charts/SoilCharts';
import { formatRatingLabel, getLocalizedCropName } from '../utils/labels';

export function HistoryPage() {
  const { t, language } = useTranslation();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [soilTests, setSoilTests] = useState<SoilTest[]>([]);
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [crops, setCrops] = useState<Crop[]>(CROPS_CATALOG_FALLBACK);
  const [loading, setLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState('');
  const [cropFilter, setCropFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [selectedCompareIds, setSelectedCompareIds] = useState<string[]>([]);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [busyDelete, setBusyDelete] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!user) {
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const [hist, cropsRes] = await Promise.all([
          fetchFarmerHistory(user.id),
          fetchCrops(),
        ]);
        if (!active) return;
        setSoilTests(hist.soilTests);
        setRecommendations(hist.recommendations);
        setCrops(cropsRes.data);
      } catch (err) {
        if (active) {
          showToast(err instanceof Error ? err.message : 'Failed to load history.', 'error');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [showToast, user]);

  const filteredRecords = useMemo(() => {
    return recommendations.filter((rec) => {
      const test = rec.soil_tests;
      if (!test) return false;
      if (cropFilter !== 'all' && test.crop_id !== cropFilter) return false;

      const testDate = test.tested_at.slice(0, 10);
      if (dateFrom && testDate < dateFrom) return false;
      if (dateTo && testDate > dateTo) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${rec.report_code} ${test.farms?.farm_name || ''} ${
          test.crops?.name_en || ''
        } ${test.crops?.name_mr || ''} ${test.crops?.name_hi || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [cropFilter, dateFrom, dateTo, recommendations, searchQuery]);

  const toggleCompare = (soilTestId: string) => {
    setSelectedCompareIds((prev) => {
      if (prev.includes(soilTestId)) return prev.filter((x) => x !== soilTestId);
      if (prev.length >= 2) return [prev[1], soilTestId];
      return [...prev, soilTestId];
    });
  };

  const comparedTests = useMemo(
    () => soilTests.filter((s) => selectedCompareIds.includes(s.id)),
    [selectedCompareIds, soilTests],
  );

  const handleDeleteConfirm = async () => {
    if (!deleteTargetId) return;
    setBusyDelete(true);
    try {
      await deleteSoilTestRecord(deleteTargetId);
      setSoilTests((prev) => prev.filter((s) => s.id !== deleteTargetId));
      setRecommendations((prev) => prev.filter((r) => r.soil_test_id !== deleteTargetId));
      setSelectedCompareIds((prev) => prev.filter((id) => id !== deleteTargetId));
      showToast('Soil test record deleted.', 'info');
      setDeleteTargetId(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to delete record.', 'error');
    } finally {
      setBusyDelete(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-agri-deep">{t.nav.history}</h1>
            <p className="text-sm text-slate-600">
              Search, filter, open previous reports, or select two records to compare soil trends.
            </p>
          </div>
          <Link to="/soil-analysis" className="agri-btn-primary">
            + {t.results.newAnalysis}
          </Link>
        </div>

        {/* Filters */}
        <div className="agri-card p-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`${t.common.search} report, farm, crop...`}
              className="agri-input pl-9"
            />
          </div>

          <select
            value={cropFilter}
            onChange={(e) => setCropFilter(e.target.value)}
            className="agri-input"
            aria-label="Filter by crop"
          >
            <option value="all">{t.common.all} Crops</option>
            {crops.map((c) => (
              <option key={c.id} value={c.id}>
                {getLocalizedCropName(c, language)}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="agri-input"
            aria-label="From date"
          />

          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="agri-input"
            aria-label="To date"
          />
        </div>

        {/* Side-by-Side Comparison Panel */}
        {comparedTests.length === 2 && (
          <div className="agri-card border-emerald-300 bg-emerald-50/40 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-agri-deep font-bold">
                <GitCompare className="h-5 w-5 text-agri-emerald" />
                Soil Test Comparison
              </div>
              <button
                type="button"
                onClick={() => setSelectedCompareIds([])}
                className="text-xs font-bold text-slate-600 hover:underline"
              >
                Clear Comparison
              </button>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {comparedTests.map((st) => (
                <div key={st.id} className="rounded-xl bg-white p-4 border border-emerald-100 text-xs space-y-1.5">
                  <p className="text-sm font-bold text-agri-deep">
                    {st.crops ? getLocalizedCropName(st.crops, language) : 'Crop'} —{' '}
                    {st.farms?.farm_name}
                  </p>
                  <p className="text-slate-500">
                    Date: {new Date(st.tested_at).toLocaleDateString()} • Methods: {st.n_method} /{' '}
                    {st.p_method} / {st.k_method}
                  </p>
                  <p className="font-semibold text-slate-800">
                    N: {st.nitrogen_kg_ha} kg/ha | P: {st.phosphorus_kg_ha} kg/ha | K:{' '}
                    {st.potassium_kg_ha} kg/ha | pH: {st.soil_ph}
                  </p>
                </div>
              ))}
            </div>
            {comparedTests[0].p_method !== comparedTests[1].p_method && (
              <p className="text-xs font-bold text-amber-800">
                Method Notice: These two tests use different Phosphorus extraction methods (
                {comparedTests[0].p_method} vs {comparedTests[1].p_method}); do not compare their P
                values directly!
              </p>
            )}
          </div>
        )}

        {/* Trend Chart */}
        <div className="agri-card p-6">
          <h2 className="mb-3 text-base font-bold text-agri-deep">
            Historical Soil Nutrient Trajectory
          </h2>
          <HistoricalSoilTrendChart soilTests={soilTests} />
        </div>

        {/* Records List */}
        {loading ? (
          <LoadingSpinner />
        ) : filteredRecords.length === 0 ? (
          <div className="agri-card p-10 text-center text-sm text-slate-500">
            No matching soil-test records found.
          </div>
        ) : (
          <div className="space-y-3">
            {filteredRecords.map((rec) => {
              const test = rec.soil_tests!;
              const isSelected = selectedCompareIds.includes(test.id);
              return (
                <div
                  key={rec.id}
                  className="agri-card flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg bg-emerald-100 px-2 py-0.5 text-xs font-extrabold text-agri-deep">
                        {rec.report_code}
                      </span>
                      <span className="text-sm font-bold text-agri-charcoal">
                        {test.crops ? getLocalizedCropName(test.crops, language) : 'Crop'} •{' '}
                        {test.farms?.farm_name || 'Farm'}
                      </span>
                      <span className="text-xs text-slate-500">
                        {new Date(test.tested_at).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">
                      N: {test.nitrogen_kg_ha} | P: {test.phosphorus_kg_ha} ({test.p_method}) | K:{' '}
                      {test.potassium_kg_ha} kg/ha • pH {test.soil_ph}
                    </p>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <StatusBadge color={rec.n_status} label={`N: ${formatRatingLabel(rec.n_rating, language)}`} />
                      <StatusBadge color={rec.p_status} label={`P: ${formatRatingLabel(rec.p_rating, language)}`} />
                      <StatusBadge color={rec.k_status} label={`K: ${formatRatingLabel(rec.k_rating, language)}`} />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleCompare(test.id)}
                      className={`inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                        isSelected
                          ? 'border-agri-deep bg-agri-deep text-white'
                          : 'border-emerald-200 bg-emerald-50 text-agri-deep hover:bg-emerald-100'
                      }`}
                    >
                      <GitCompare className="h-3.5 w-3.5" />
                      {isSelected ? 'Selected' : 'Compare'}
                    </button>
                    <Link
                      to={`/recommendations/${rec.id}`}
                      className="agri-btn-secondary py-2 px-3 text-xs"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Open Report
                    </Link>
                    <button
                      type="button"
                      onClick={() => setDeleteTargetId(test.id)}
                      className="rounded-xl border border-rose-200 p-2 text-rose-600 hover:bg-rose-50"
                      aria-label={`Delete ${rec.report_code}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTargetId)}
        title={t.common.confirmDelete}
        message="This will permanently delete this soil test and its generated recommendation report."
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTargetId(null)}
        busy={busyDelete}
      />
    </DashboardLayout>
  );
}
