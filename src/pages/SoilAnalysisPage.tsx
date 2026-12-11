import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, FlaskConical, HelpCircle, RotateCcw } from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useTranslation } from '../i18n';
import {
  analyzeSoilServerSide,
  fetchCrops,
  fetchFarmerFarms,
} from '../services/apiService';
import {
  CROPS_CATALOG_FALLBACK,
  GROWTH_STAGE_LABELS,
  SEASON_LABELS,
  SOIL_TYPE_LABELS,
} from '../data/referenceCatalog';
import type { Crop, Farm } from '../types/domain';
import { validateSoilForm, type SoilFormValues, type ValidationErrors } from '../utils/validation';
import { getLocalizedCropName } from '../utils/labels';
import { LoadingSpinner } from '../components/LoadingSpinner';

const EMPTY_FORM: SoilFormValues = {
  farm_id: '',
  crop_id: '',
  nitrogen_kg_ha: '',
  phosphorus_kg_ha: '',
  potassium_kg_ha: '',
  soil_ph: '',
  soil_moisture_pct: '',
  soil_type: 'black_cotton',
  n_method: 'alkaline_kmno4',
  p_method: 'olsen',
  k_method: 'ammonium_acetate',
  season: 'kharif',
  growth_stage: 'basal',
  land_area: '',
  area_unit: 'acre',
  lab_report_id: null,
};

export function SoilAnalysisPage() {
  const { t, language } = useTranslation();
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [farms, setFarms] = useState<Farm[]>([]);
  const [crops, setCrops] = useState<Crop[]>(CROPS_CATALOG_FALLBACK);
  const [form, setForm] = useState<SoilFormValues>(EMPTY_FORM);
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      const reportId = searchParams.get('reportId');

      if (!user) {
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        const [farmList, cropsRes] = await Promise.all([fetchFarmerFarms(user.id), fetchCrops()]);
        if (!active) return;
        setFarms(farmList);
        setCrops(cropsRes.data);

        const defaultFarm = farmList[0];
        const defaultCrop = cropsRes.data[0];
        setForm((prev) => ({
          ...prev,
          farm_id: defaultFarm?.id ?? '',
          crop_id: defaultCrop?.id ?? '',
          soil_type: defaultFarm?.soil_type ?? 'black_cotton',
          land_area: defaultFarm ? String(defaultFarm.land_area) : '',
          area_unit: defaultFarm?.area_unit ?? 'acre',
          lab_report_id: reportId,
        }));
      } catch (err) {
        if (active) {
          showToast(err instanceof Error ? err.message : t.errors.networkError, 'error');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [searchParams, showToast, t.errors.networkError, user]);

  const handleFarmChange = (farmId: string) => {
    const selected = farms.find((f) => f.id === farmId);
    setForm((prev) => ({
      ...prev,
      farm_id: farmId,
      soil_type: selected?.soil_type ?? prev.soil_type,
      land_area: selected ? String(selected.land_area) : prev.land_area,
      area_unit: selected?.area_unit ?? prev.area_unit,
    }));
  };

  const handleReset = () => {
    setForm({
      ...EMPTY_FORM,
      farm_id: farms[0]?.id ?? '',
      crop_id: crops[0]?.id ?? '',
      soil_type: farms[0]?.soil_type ?? 'black_cotton',
      land_area: farms[0] ? String(farms[0].land_area) : '',
      area_unit: farms[0]?.area_unit ?? 'acre',
    });
    setErrors({});
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationErrors = validateSoilForm(form);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      showToast(t.soilForm.validationRange, 'error');
      return;
    }

    setSubmitting(true);
    try {
      const selectedFarm = farms.find((f) => f.id === form.farm_id);
      const response = await analyzeSoilServerSide({
        farm_id: form.farm_id,
        crop_id: form.crop_id,
        nitrogen_kg_ha: Number(form.nitrogen_kg_ha),
        phosphorus_kg_ha: Number(form.phosphorus_kg_ha),
        potassium_kg_ha: Number(form.potassium_kg_ha),
        soil_ph: Number(form.soil_ph),
        soil_moisture_pct:
          form.soil_moisture_pct.trim() === '' ? null : Number(form.soil_moisture_pct),
        soil_type: form.soil_type,
        n_method: form.n_method,
        p_method: form.p_method,
        k_method: form.k_method,
        season: form.season,
        growth_stage: form.growth_stage,
        land_area: Number(form.land_area),
        area_unit: form.area_unit,
        lab_report_id: form.lab_report_id ?? null,
        region: selectedFarm?.state || 'Maharashtra',
      });

      showToast('Server-side soil analysis completed!', 'success');
      navigate(`/recommendations/${response.recommendation.id}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : t.errors.generic, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <DashboardLayout>
        <LoadingSpinner />
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-agri-deep">{t.soilForm.title}</h1>
            <p className="text-sm text-slate-600">
              Validated & computed securely by Supabase Edge Functions against reference tables.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={handleReset} className="agri-btn-secondary text-xs">
              <RotateCcw className="h-4 w-4" />
              {t.soilForm.resetForm}
            </button>
          </div>
        </div>

        {/* Lab Test Notice */}
        <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-agri-deep sm:text-sm">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-agri-emerald" />
          <div>
            <p className="font-bold">{t.soilForm.labNotice}</p>
            <p className="mt-1 text-xs text-slate-600">
              Need to review your PDF/photo report first?{' '}
              <Link to="/upload-report" className="font-bold text-agri-deep underline">
                Upload Soil Lab Report
              </Link>
            </p>
          </div>
        </div>

        {farms.length === 0 ? (
          <div className="agri-card p-10 text-center">
            <p className="text-base font-bold text-agri-deep">{t.errors.missingFarm}</p>
            <Link to="/farms" className="agri-btn-primary mt-4">
              Register a Farm Plot
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Farm & Crop Context */}
            <div className="agri-card p-6">
              <h2 className="text-base font-bold text-agri-deep mb-4">
                1. {t.results.cropDetails}
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700">
                    {t.soilForm.selectFarm} *
                  </label>
                  <select
                    value={form.farm_id}
                    onChange={(e) => handleFarmChange(e.target.value)}
                    className="agri-input mt-1"
                  >
                    {farms.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.farm_name} ({f.district})
                      </option>
                    ))}
                  </select>
                  {errors.farm_id && <p className="mt-1 text-xs text-rose-600">{errors.farm_id}</p>}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700">
                    {t.soilForm.selectCrop} *
                  </label>
                  <select
                    value={form.crop_id}
                    onChange={(e) => setForm({ ...form, crop_id: e.target.value })}
                    className="agri-input mt-1"
                  >
                    {crops.map((c) => (
                      <option key={c.id} value={c.id}>
                        {getLocalizedCropName(c, language)}
                      </option>
                    ))}
                  </select>
                  {errors.crop_id && <p className="mt-1 text-xs text-rose-600">{errors.crop_id}</p>}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700">
                    {t.soilForm.season} *
                  </label>
                  <select
                    value={form.season}
                    onChange={(e) => setForm({ ...form, season: e.target.value })}
                    className="agri-input mt-1"
                  >
                    {Object.entries(SEASON_LABELS).map(([k, labels]) => (
                      <option key={k} value={k}>
                        {labels[language]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700">
                    {t.soilForm.growthStage} *
                  </label>
                  <select
                    value={form.growth_stage}
                    onChange={(e) => setForm({ ...form, growth_stage: e.target.value })}
                    className="agri-input mt-1"
                  >
                    {Object.entries(GROWTH_STAGE_LABELS).map(([k, labels]) => (
                      <option key={k} value={k}>
                        {labels[language]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700">
                    {t.soilForm.soilType} *
                  </label>
                  <select
                    value={form.soil_type}
                    onChange={(e) => setForm({ ...form, soil_type: e.target.value })}
                    className="agri-input mt-1"
                  >
                    {Object.entries(SOIL_TYPE_LABELS).map(([k, labels]) => (
                      <option key={k} value={k}>
                        {labels[language]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-bold text-slate-700">
                      {t.soilForm.landArea} *
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.05"
                      max="10000"
                      value={form.land_area}
                      onChange={(e) => setForm({ ...form, land_area: e.target.value })}
                      className="agri-input mt-1"
                    />
                    {errors.land_area && (
                      <p className="mt-1 text-xs text-rose-600">{errors.land_area}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700">
                      {t.soilForm.areaUnit} *
                    </label>
                    <select
                      value={form.area_unit}
                      onChange={(e) => setForm({ ...form, area_unit: e.target.value })}
                      className="agri-input mt-1"
                    >
                      <option value="acre">{t.common.acre}</option>
                      <option value="hectare">{t.common.hectare}</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>

            {/* Soil Parameters with Side-by-Side Explanations & Extraction Methods */}
            <div className="agri-card p-6 space-y-5">
              <h2 className="text-base font-bold text-agri-deep">
                2. {t.results.nutrientProfile}
              </h2>

              {/* Nitrogen */}
              <div className="grid gap-4 rounded-xl border border-emerald-100 bg-agri-mist/60 p-4 lg:grid-cols-12">
                <div className="lg:col-span-4">
                  <label htmlFor="input-n" className="block text-xs font-bold text-slate-800">
                    {t.soilForm.nitrogen} *
                  </label>
                  <div className="mt-1 flex items-center gap-2">
                    <input
                      id="input-n"
                      type="number"
                      step="0.1"
                      min="0"
                      max="2500"
                      required
                      value={form.nitrogen_kg_ha}
                      onChange={(e) => setForm({ ...form, nitrogen_kg_ha: e.target.value })}
                      className="agri-input"
                      placeholder="0–2500"
                    />
                    <span className="text-xs font-bold text-slate-500 shrink-0">kg/ha</span>
                  </div>
                  {errors.nitrogen_kg_ha && (
                    <p className="mt-1 text-xs text-rose-600">{errors.nitrogen_kg_ha}</p>
                  )}
                </div>
                <div className="lg:col-span-4">
                  <label className="block text-xs font-bold text-slate-800">
                    {t.soilForm.nMethod}
                  </label>
                  <select
                    value={form.n_method}
                    onChange={(e) => setForm({ ...form, n_method: e.target.value })}
                    className="agri-input mt-1"
                  >
                    <option value="alkaline_kmno4">Alkaline KMnO4 (Subbiah & Asija)</option>
                    <option value="organic_carbon_proxy">Walkley-Black OC Proxy (Unverified N)</option>
                    <option value="unknown">Other / Unknown Method</option>
                  </select>
                </div>
                <div className="flex items-start gap-2 lg:col-span-4 text-xs text-slate-600 pt-1">
                  <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-agri-emerald" />
                  <span>{t.soilForm.nHelp}</span>
                </div>
              </div>

              {/* Phosphorus */}
              <div className="grid gap-4 rounded-xl border border-emerald-100 bg-agri-mist/60 p-4 lg:grid-cols-12">
                <div className="lg:col-span-4">
                  <label htmlFor="input-p" className="block text-xs font-bold text-slate-800">
                    {t.soilForm.phosphorus} *
                  </label>
                  <div className="mt-1 flex items-center gap-2">
                    <input
                      id="input-p"
                      type="number"
                      step="0.1"
                      min="0"
                      max="1000"
                      required
                      value={form.phosphorus_kg_ha}
                      onChange={(e) => setForm({ ...form, phosphorus_kg_ha: e.target.value })}
                      className="agri-input"
                      placeholder="0–1000"
                    />
                    <span className="text-xs font-bold text-slate-500 shrink-0">kg/ha</span>
                  </div>
                  {errors.phosphorus_kg_ha && (
                    <p className="mt-1 text-xs text-rose-600">{errors.phosphorus_kg_ha}</p>
                  )}
                </div>
                <div className="lg:col-span-4">
                  <label className="block text-xs font-bold text-slate-800">
                    {t.soilForm.pMethod}
                  </label>
                  <select
                    value={form.p_method}
                    onChange={(e) => setForm({ ...form, p_method: e.target.value })}
                    className="agri-input mt-1"
                  >
                    <option value="olsen">Olsen NaHCO3 (Neutral / Alkaline Soils)</option>
                    <option value="bray_1">Bray & Kurtz No. 1 (Acidic Soils)</option>
                    <option value="mehlich_3">Mehlich-3 (Unverified against Olsen kg/ha)</option>
                    <option value="unknown">Other / Unknown Method</option>
                  </select>
                </div>
                <div className="flex items-start gap-2 lg:col-span-4 text-xs text-slate-600 pt-1">
                  <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-agri-emerald" />
                  <span>{t.soilForm.pHelp}</span>
                </div>
              </div>

              {/* Potassium */}
              <div className="grid gap-4 rounded-xl border border-emerald-100 bg-agri-mist/60 p-4 lg:grid-cols-12">
                <div className="lg:col-span-4">
                  <label htmlFor="input-k" className="block text-xs font-bold text-slate-800">
                    {t.soilForm.potassium} *
                  </label>
                  <div className="mt-1 flex items-center gap-2">
                    <input
                      id="input-k"
                      type="number"
                      step="0.1"
                      min="0"
                      max="3000"
                      required
                      value={form.potassium_kg_ha}
                      onChange={(e) => setForm({ ...form, potassium_kg_ha: e.target.value })}
                      className="agri-input"
                      placeholder="0–3000"
                    />
                    <span className="text-xs font-bold text-slate-500 shrink-0">kg/ha</span>
                  </div>
                  {errors.potassium_kg_ha && (
                    <p className="mt-1 text-xs text-rose-600">{errors.potassium_kg_ha}</p>
                  )}
                </div>
                <div className="lg:col-span-4">
                  <label className="block text-xs font-bold text-slate-800">
                    {t.soilForm.kMethod}
                  </label>
                  <select
                    value={form.k_method}
                    onChange={(e) => setForm({ ...form, k_method: e.target.value })}
                    className="agri-input mt-1"
                  >
                    <option value="ammonium_acetate">Neutral 1N Ammonium Acetate (NH4OAc)</option>
                    <option value="mehlich_3">Mehlich-3 (Unverified against NH4OAc)</option>
                    <option value="unknown">Other / Unknown Method</option>
                  </select>
                </div>
                <div className="flex items-start gap-2 lg:col-span-4 text-xs text-slate-600 pt-1">
                  <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-agri-emerald" />
                  <span>{t.soilForm.kHelp}</span>
                </div>
              </div>

              {/* pH & Moisture */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-emerald-100 bg-agri-mist/60 p-4">
                  <label htmlFor="input-ph" className="block text-xs font-bold text-slate-800">
                    {t.soilForm.soilPh} *
                  </label>
                  <input
                    id="input-ph"
                    type="number"
                    step="0.1"
                    min="3.0"
                    max="10.5"
                    required
                    value={form.soil_ph}
                    onChange={(e) => setForm({ ...form, soil_ph: e.target.value })}
                    className="agri-input mt-1"
                    placeholder="e.g. 6.8 (Range 3.0 - 10.5)"
                  />
                  {errors.soil_ph && <p className="mt-1 text-xs text-rose-600">{errors.soil_ph}</p>}
                  <p className="mt-2 flex items-start gap-1.5 text-xs text-slate-600">
                    <HelpCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-agri-emerald" />
                    <span>{t.soilForm.phHelp}</span>
                  </p>
                </div>

                <div className="rounded-xl border border-emerald-100 bg-agri-mist/60 p-4">
                  <label htmlFor="input-moisture" className="block text-xs font-bold text-slate-800">
                    {t.soilForm.soilMoisture}
                  </label>
                  <div className="mt-1 flex items-center gap-2">
                    <input
                      id="input-moisture"
                      type="number"
                      step="0.5"
                      min="0"
                      max="100"
                      value={form.soil_moisture_pct}
                      onChange={(e) => setForm({ ...form, soil_moisture_pct: e.target.value })}
                      className="agri-input"
                      placeholder="Optional (0 - 100)"
                    />
                    <span className="text-xs font-bold text-slate-500">%</span>
                  </div>
                  {errors.soil_moisture_pct && (
                    <p className="mt-1 text-xs text-rose-600">{errors.soil_moisture_pct}</p>
                  )}
                  <p className="mt-2 flex items-start gap-1.5 text-xs text-slate-600">
                    <HelpCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-agri-emerald" />
                    <span>{t.soilForm.moistureHelp}</span>
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-3">
              <button type="button" onClick={handleReset} className="agri-btn-secondary">
                {t.soilForm.resetForm}
              </button>
              <button type="submit" disabled={submitting} className="agri-btn-primary px-8 py-3">
                <FlaskConical className="h-4 w-4" />
                {submitting ? t.soilForm.analyzing : t.soilForm.submitAnalysis}
              </button>
            </div>
          </form>
        )}
      </div>
    </DashboardLayout>
  );
}
