import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Download,
  FlaskConical,
  History,
  Info,
  Leaf,
  Printer,
  ShieldAlert,
  Sprout,
} from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useTranslation } from '../i18n';
import { fetchRecommendationById, prepareReportServerSide } from '../services/apiService';
import type { Recommendation } from '../types/domain';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { StatusBadge } from '../components/StatusBadge';
import { NutrientBarChart, PhComparisonBarChart } from '../charts/SoilCharts';
import {
  formatPhInterpretation,
  formatRatingLabel,
  getLocalizedCropName,
} from '../utils/labels';
import {
  GROWTH_STAGE_LABELS,
  SEASON_LABELS,
  SOIL_TYPE_LABELS,
} from '../data/referenceCatalog';
import { downloadElementAsPdf } from '../utils/pdfReport';

export function RecommendationResultPage() {
  const { id } = useParams<{ id: string }>();
  const { t, language } = useTranslation();
  const { profile } = useAuth();
  const { showToast } = useToast();

  const [recommendation, setRecommendation] = useState<Recommendation | null>(null);
  const [loading, setLoading] = useState(true);
  const [exportingPdf, setExportingPdf] = useState(false);
  const reportRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!id) {
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const rec = await fetchRecommendationById(id);
        if (active) setRecommendation(rec);
      } catch (err) {
        if (active) {
          showToast(err instanceof Error ? err.message : 'Unable to load report.', 'error');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id, showToast]);

  const handleDownloadPdf = async () => {
    if (!recommendation || !reportRef.current) return;
    setExportingPdf(true);
    try {
      await prepareReportServerSide(recommendation.id);
      await downloadElementAsPdf(
        reportRef.current,
        `${recommendation.report_code}-soil-fertilizer-report.pdf`,
      );
      showToast('PDF report downloaded successfully.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to generate PDF.', 'error');
    } finally {
      setExportingPdf(false);
    }
  };

  if (loading) {
    return (
      <DashboardLayout>
        <LoadingSpinner />
      </DashboardLayout>
    );
  }

  if (!recommendation || !recommendation.soil_tests) {
    return (
      <DashboardLayout>
        <div className="mx-auto max-w-xl agri-card p-10 text-center">
          <h2 className="text-lg font-bold text-agri-deep">Recommendation Report Not Found</h2>
          <p className="mt-2 text-sm text-slate-600">
            This report does not exist or belongs to another account.
          </p>
          <Link to="/history" className="agri-btn-primary mt-5">
            {t.results.viewHistory}
          </Link>
        </div>
      </DashboardLayout>
    );
  }

  const test = recommendation.soil_tests;
  const farm = test.farms;
  const crop = test.crops;
  const items = recommendation.items ?? recommendation.recommendation_items ?? [];
  const summaryText =
    language === 'mr'
      ? recommendation.summary_mr
      : language === 'hi'
        ? recommendation.summary_hi
        : recommendation.summary_en;

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Action Bar */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-agri-deep">{t.results.title}</h1>
            <p className="text-xs text-slate-500">
              {t.results.reportId}: <strong>{recommendation.report_code}</strong> •{' '}
              {new Date(recommendation.created_at).toLocaleString()}
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={exportingPdf}
              className="agri-btn-primary"
            >
              <Download className="h-4 w-4" />
              {exportingPdf ? t.common.loading : t.results.downloadPdf}
            </button>
            <button type="button" onClick={() => window.print()} className="agri-btn-secondary">
              <Printer className="h-4 w-4" />
              {t.results.printReport}
            </button>
            <Link to="/history" className="agri-btn-secondary">
              <History className="h-4 w-4" />
              {t.results.viewHistory}
            </Link>
            <Link to="/soil-analysis" className="agri-btn-secondary">
              <FlaskConical className="h-4 w-4" />
              {t.results.newAnalysis}
            </Link>
          </div>
        </div>

        {/* Printable / PDF Export Container */}
        <div ref={reportRef} className="print-container space-y-6 rounded-2xl bg-white p-6 sm:p-8 shadow-card border border-emerald-100">
          {/* PDF Header Branding */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-emerald-100 pb-5">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-agri-deep text-agri-yellow">
                <Sprout className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-lg font-extrabold text-agri-deep">
                  {t.brand.name} — {t.brand.tagline}
                </h2>
                <p className="text-xs text-slate-500">{t.brand.dtiTag}</p>
              </div>
            </div>
            <div className="text-right text-xs">
              <p className="font-extrabold text-agri-deep">
                {t.results.reportId}: {recommendation.report_code}
              </p>
              <p className="text-slate-500">
                {t.results.generatedOn}: {new Date(recommendation.created_at).toLocaleDateString()}
              </p>
            </div>
          </div>

          {/* Insufficient Verified Data Banner */}
          {recommendation.status === 'insufficient_data' && (
            <div className="rounded-2xl border-2 border-rose-300 bg-rose-50 p-5 text-rose-950">
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-rose-600" />
                <div>
                  <h3 className="text-base font-extrabold">{t.results.insufficientWarning}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed">{summaryText}</p>
                </div>
              </div>
            </div>
          )}

          {/* Farmer, Farm & Crop Metadata Grid */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl bg-agri-mist p-4 border border-emerald-100">
              <p className="text-[11px] font-bold uppercase text-slate-500">
                {t.results.farmerDetails}
              </p>
              <p className="mt-1 text-sm font-bold text-agri-deep">
                {profile?.full_name || 'Farmer'}
              </p>
              <p className="text-xs text-slate-600">
                {profile?.village ? `${profile.village}, ` : ''}
                {profile?.district}, {profile?.state}
              </p>
              {profile?.phone && <p className="text-xs text-slate-500">{profile.phone}</p>}
            </div>

            <div className="rounded-xl bg-agri-mist p-4 border border-emerald-100">
              <p className="text-[11px] font-bold uppercase text-slate-500">
                {t.results.farmDetails}
              </p>
              <p className="mt-1 text-sm font-bold text-agri-deep">
                {farm?.farm_name || 'Farm Plot'}
              </p>
              <p className="text-xs text-slate-600">
                {farm ? `${farm.village}, ${farm.district}` : ''}
              </p>
              <p className="text-xs text-slate-600">
                {test.land_area} {test.area_unit === 'acre' ? t.common.acre : t.common.hectare} •{' '}
                {SOIL_TYPE_LABELS[test.soil_type]?.[language] ?? test.soil_type}
              </p>
            </div>

            <div className="rounded-xl bg-agri-mist p-4 border border-emerald-100">
              <p className="text-[11px] font-bold uppercase text-slate-500">
                {t.results.cropDetails}
              </p>
              <p className="mt-1 text-sm font-bold text-agri-deep">
                {crop ? getLocalizedCropName(crop, language) : 'Crop'}
              </p>
              <p className="text-xs text-slate-600">
                {SEASON_LABELS[test.season]?.[language] ?? test.season}
              </p>
              <p className="text-xs text-slate-600">
                {GROWTH_STAGE_LABELS[test.growth_stage]?.[language] ?? test.growth_stage}
              </p>
            </div>
          </div>

          {/* Colored Indicator Legend + Soil Chemical Profile */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h3 className="text-base font-extrabold text-agri-deep">
                {t.results.nutrientProfile}
              </h3>
              <div className="flex flex-wrap gap-3 text-[11px] font-semibold text-slate-600">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                  {t.results.greenLegend}
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                  {t.results.yellowLegend}
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                  {t.results.redLegend}
                </span>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-emerald-100 p-4">
                <p className="text-xs font-bold text-slate-500">Nitrogen (N)</p>
                <p className="mt-1 text-2xl font-extrabold text-agri-deep">
                  {test.nitrogen_kg_ha} <span className="text-xs font-semibold">kg/ha</span>
                </p>
                <p className="text-[11px] text-slate-500 mb-2">Method: {test.n_method}</p>
                <StatusBadge
                  color={recommendation.n_status}
                  label={formatRatingLabel(recommendation.n_rating, language)}
                />
              </div>

              <div className="rounded-xl border border-emerald-100 p-4">
                <p className="text-xs font-bold text-slate-500">Phosphorus (P)</p>
                <p className="mt-1 text-2xl font-extrabold text-agri-deep">
                  {test.phosphorus_kg_ha} <span className="text-xs font-semibold">kg/ha</span>
                </p>
                <p className="text-[11px] text-slate-500 mb-2">Method: {test.p_method}</p>
                <StatusBadge
                  color={recommendation.p_status}
                  label={formatRatingLabel(recommendation.p_rating, language)}
                />
              </div>

              <div className="rounded-xl border border-emerald-100 p-4">
                <p className="text-xs font-bold text-slate-500">Potassium (K)</p>
                <p className="mt-1 text-2xl font-extrabold text-agri-deep">
                  {test.potassium_kg_ha} <span className="text-xs font-semibold">kg/ha</span>
                </p>
                <p className="text-[11px] text-slate-500 mb-2">Method: {test.k_method}</p>
                <StatusBadge
                  color={recommendation.k_status}
                  label={formatRatingLabel(recommendation.k_rating, language)}
                />
              </div>

              <div className="rounded-xl border border-emerald-100 p-4">
                <p className="text-xs font-bold text-slate-500">Soil pH</p>
                <p className="mt-1 text-2xl font-extrabold text-agri-deep">{test.soil_ph}</p>
                <p className="text-[11px] text-slate-500 mb-2">
                  Moisture: {test.soil_moisture_pct !== null ? `${test.soil_moisture_pct}%` : 'N/A'}
                </p>
                <StatusBadge
                  color={recommendation.ph_status}
                  label={formatPhInterpretation(recommendation.ph_interpretation, language)}
                />
              </div>
            </div>

            {/* Scientific Partial Snapshot Note (Never "Healthy/Unhealthy Soil" from NPK alone) */}
            <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50/70 p-3.5 text-xs text-sky-950">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" />
              <p>{recommendation.soil_snapshot_note}</p>
            </div>
          </div>

          {/* Summary & Deficiencies / Excesses */}
          <div className="rounded-xl border border-emerald-100 bg-agri-mist/50 p-5 space-y-3">
            <h3 className="text-base font-extrabold text-agri-deep">
              {t.results.snapshotSummary}
            </h3>
            <p className="text-sm leading-relaxed text-agri-charcoal">{summaryText}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-white p-3.5 border border-emerald-100">
                <p className="text-xs font-bold text-rose-700">{t.results.deficiencies}</p>
                <p className="mt-1 text-sm font-semibold text-slate-800">
                  {recommendation.deficiencies.length > 0
                    ? recommendation.deficiencies.join(', ')
                    : 'None detected in tested N-P-K parameters'}
                </p>
              </div>
              <div className="rounded-xl bg-white p-3.5 border border-emerald-100">
                <p className="text-xs font-bold text-amber-700">{t.results.excesses}</p>
                <p className="mt-1 text-sm font-semibold text-slate-800">
                  {recommendation.excesses.length > 0
                    ? recommendation.excesses.join(', ')
                    : 'No N-P-K excess flagged'}
                </p>
              </div>
            </div>
          </div>

          {/* Charts Section */}
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="rounded-xl border border-emerald-100 p-4 lg:col-span-8">
              <h4 className="mb-3 text-sm font-bold text-agri-deep">
                N-P-K Levels vs Method-Specific Reference Ranges
              </h4>
              <NutrientBarChart soilTest={test} crop={crop} />
            </div>
            <div className="rounded-xl border border-emerald-100 p-4 lg:col-span-4">
              <h4 className="mb-3 text-sm font-bold text-agri-deep">
                Soil pH vs Crop Optimal Range
              </h4>
              <PhComparisonBarChart soilPh={test.soil_ph} crop={crop} />
            </div>
          </div>

          {/* Suggested Fertilizers & Reasoning */}
          {items.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-base font-extrabold text-agri-deep">{t.results.suggestions}</h3>
              <div className="grid gap-4">
                {items.map((item) => {
                  const reason =
                    language === 'mr'
                      ? item.reason_mr
                      : language === 'hi'
                        ? item.reason_hi
                        : item.reason_en;
                  const precaution =
                    language === 'mr'
                      ? item.precaution_mr
                      : language === 'hi'
                        ? item.precaution_hi
                        : item.precaution_en;
                  return (
                    <div
                      key={item.id}
                      className={`rounded-xl border p-4 ${
                        item.is_organic
                          ? 'border-emerald-200 bg-emerald-50/50'
                          : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="text-sm font-extrabold text-agri-deep">
                            {item.priority}. {item.fertilizer_name}
                          </span>
                          <p className="text-xs font-semibold text-agri-forest">
                            {item.nutrient_focus} • {item.application_timing}
                          </p>
                        </div>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            item.is_organic
                              ? 'bg-emerald-100 text-emerald-900'
                              : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {item.is_organic ? 'Organic / INM' : 'Mineral Fertilizer'}
                        </span>
                      </div>
                      <p className="mt-2.5 text-xs font-semibold text-slate-800 bg-slate-50 rounded-lg px-3 py-2 border border-slate-100">
                        {item.guidance_note}
                      </p>
                      <p className="mt-2.5 text-xs leading-relaxed text-slate-700">
                        <strong>{t.results.reasons}:</strong> {reason}
                      </p>
                      <p className="mt-1.5 text-xs text-rose-800">
                        <strong>Precaution:</strong> {precaution}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Organic Alternatives, Precautions & Soil Improvement */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-emerald-100 bg-emerald-50/40 p-4">
              <h4 className="flex items-center gap-2 text-sm font-bold text-agri-deep">
                <Leaf className="h-4 w-4 text-agri-emerald" />
                {t.results.organicAlternatives}
              </h4>
              <ul className="mt-2.5 space-y-1.5 text-xs text-slate-700">
                {recommendation.organic_alternatives.map((alt) => (
                  <li key={alt} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-agri-emerald" />
                    <span>{alt}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4">
              <h4 className="flex items-center gap-2 text-sm font-bold text-amber-950">
                <ShieldAlert className="h-4 w-4 text-amber-600" />
                {t.results.precautions}
              </h4>
              <ul className="mt-2.5 space-y-1.5 text-xs text-slate-700">
                {(recommendation.precautions.length > 0
                  ? recommendation.precautions
                  : ['Follow standard protective handling and split nitrogen application practices.']
                ).map((p) => (
                  <li key={p} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-600" />
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="rounded-xl border border-emerald-100 p-4">
            <h4 className="text-sm font-bold text-agri-deep">{t.results.soilImprovement}</h4>
            <ul className="mt-2 space-y-1.5 text-xs text-slate-700">
              {recommendation.soil_improvement_tips.map((tip) => (
                <li key={tip} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-agri-forest" />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Reference Sources & Disclaimer */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-[11px] text-slate-600 space-y-1.5">
            <p className="font-bold text-slate-800">{t.results.disclaimerHeading}</p>
            <p>{recommendation.disclaimer}</p>
            {recommendation.reference_metadata?.reference_sources &&
              recommendation.reference_metadata.reference_sources.length > 0 && (
                <p>
                  <strong>Configured Agronomic Sources:</strong>{' '}
                  {recommendation.reference_metadata.reference_sources.join(' | ')}
                </p>
              )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
