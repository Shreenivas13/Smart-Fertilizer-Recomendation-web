import React, { useEffect, useState } from 'react';
import {
  Activity,
  Database,
  FlaskConical,
  Plus,
  ShieldCheck,
  Sprout,
  Trash2,
  Users,
} from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { useToast } from '../contexts/ToastContext';
import {
  adminManageResource,
  fetchAdminOverview,
  fetchCropRequirements,
  fetchCrops,
  fetchFertilizers,
  fetchReferenceBands,
} from '../services/apiService';
import type {
  ActivityLog,
  Crop,
  CropNutrientRequirement,
  Fertilizer,
  FertilizerReferenceBand,
  UserProfile,
} from '../types/domain';
import { LoadingSpinner } from '../components/LoadingSpinner';

type AdminTab = 'overview' | 'farmers' | 'crops' | 'fertilizers' | 'reference' | 'logs';

export function AdminDashboardPage() {
  const { showToast } = useToast();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [farmers, setFarmers] = useState<UserProfile[]>([]);
  const [totalTests, setTotalTests] = useState(0);
  const [totalRecs, setTotalRecs] = useState(0);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [crops, setCrops] = useState<Crop[]>([]);
  const [fertilizers, setFertilizers] = useState<Fertilizer[]>([]);
  const [bands, setBands] = useState<FertilizerReferenceBand[]>([]);
  const [requirements, setRequirements] = useState<CropNutrientRequirement[]>([]);

  // New Crop Form
  const [cropSlug, setCropSlug] = useState('');
  const [cropNameEn, setCropNameEn] = useState('');
  const [cropNameMr, setCropNameMr] = useState('');
  const [cropNameHi, setCropNameHi] = useState('');
  const [cropCategory, setCropCategory] = useState<Crop['category']>('cereal');
  const [cropPhMin, setCropPhMin] = useState('6.0');
  const [cropPhMax, setCropPhMax] = useState('7.5');

  // New Fertilizer Form
  const [fertSlug, setFertSlug] = useState('');
  const [fertNameEn, setFertNameEn] = useState('');
  const [fertNameMr, setFertNameMr] = useState('');
  const [fertNameHi, setFertNameHi] = useState('');
  const [fertCategory, setFertCategory] = useState<Fertilizer['category']>('nitrogenous');
  const [fertN, setFertN] = useState('0');
  const [fertP, setFertP] = useState('0');
  const [fertK, setFertK] = useState('0');
  const [fertApp, setFertApp] = useState('');
  const [fertAdv, setFertAdv] = useState('');
  const [fertLim, setFertLim] = useState('');
  const [fertPrec, setFertPrec] = useState('');

  // New Reference Band Edit
  const [editingBandId, setEditingBandId] = useState<string | null>(null);
  const [bandLow, setBandLow] = useState('');
  const [bandHigh, setBandHigh] = useState('');
  const [bandExcess, setBandExcess] = useState('');
  const [bandSource, setBandSource] = useState('');

  // New Crop Requirement Form
  const [reqCropId, setReqCropId] = useState('');
  const [reqSeason, setReqSeason] = useState('kharif');
  const [reqStage, setReqStage] = useState('basal');
  const [reqTargetN, setReqTargetN] = useState('100');
  const [reqTargetP, setReqTargetP] = useState('50');
  const [reqTargetK, setReqTargetK] = useState('40');
  const [reqSource, setReqSource] = useState('MPKV / ICAR Verified Guideline');

  const loadAll = async () => {
    setLoading(true);
    try {
      const [overview, cropsRes, fertRes, bandsRes, reqRes] = await Promise.all([
        fetchAdminOverview(),
        fetchCrops(),
        fetchFertilizers(),
        fetchReferenceBands(),
        fetchCropRequirements(),
      ]);
      setFarmers(overview.farmers);
      setTotalTests(overview.totalTests);
      setTotalRecs(overview.totalRecs);
      setLogs(overview.activityLogs);
      setCrops(cropsRes.data);
      setFertilizers(fertRes.data);
      setBands(bandsRes);
      setRequirements(reqRes);
      if (cropsRes.data[0] && !reqCropId) {
        setReqCropId(cropsRes.data[0].id);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load admin data.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAddCrop = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const created = (await adminManageResource({
        resource: 'crops',
        operation: 'create',
        payload: {
          slug: cropSlug.trim().toLowerCase().replace(/\s+/g, '-'),
          name_en: cropNameEn.trim(),
          name_mr: cropNameMr.trim() || cropNameEn.trim(),
          name_hi: cropNameHi.trim() || cropNameEn.trim(),
          category: cropCategory,
          supported_seasons: ['kharif', 'rabi'],
          optimal_ph_min: Number(cropPhMin),
          optimal_ph_max: Number(cropPhMax),
          is_active: true,
        },
      })) as Crop;
      setCrops((prev) => [...prev, created]);
      setCropSlug('');
      setCropNameEn('');
      setCropNameMr('');
      setCropNameHi('');
      showToast('Crop added via Admin Edge Function.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create crop.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCrop = async (id: string) => {
    setSaving(true);
    try {
      await adminManageResource({ resource: 'crops', operation: 'delete', id });
      setCrops((prev) => prev.filter((c) => c.id !== id));
      showToast('Crop deleted.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAddFertilizer = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const created = (await adminManageResource({
        resource: 'fertilizers',
        operation: 'create',
        payload: {
          slug: fertSlug.trim().toLowerCase().replace(/\s+/g, '-'),
          name_en: fertNameEn.trim(),
          name_mr: fertNameMr.trim() || fertNameEn.trim(),
          name_hi: fertNameHi.trim() || fertNameEn.trim(),
          category: fertCategory,
          n_percent: Number(fertN) || 0,
          p_percent: Number(fertP) || 0,
          k_percent: Number(fertK) || 0,
          is_organic: fertCategory === 'organic',
          application_considerations: fertApp.trim() || 'Follow crop-stage agronomic guidance.',
          advantages: fertAdv.trim() || 'Targeted nutrient supply.',
          limitations: fertLim.trim() || 'Requires soil-test alignment.',
          precautions: fertPrec.trim() || 'Store dry and avoid over-application.',
          is_active: true,
        },
      })) as Fertilizer;
      setFertilizers((prev) => [...prev, created]);
      setFertSlug('');
      setFertNameEn('');
      setFertNameMr('');
      setFertNameHi('');
      setFertApp('');
      setFertAdv('');
      setFertLim('');
      setFertPrec('');
      showToast('Fertilizer added to database.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create fertilizer.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteFertilizer = async (id: string) => {
    setSaving(true);
    try {
      await adminManageResource({ resource: 'fertilizers', operation: 'delete', id });
      setFertilizers((prev) => prev.filter((f) => f.id !== id));
      showToast('Fertilizer removed.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveBand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBandId) return;
    setSaving(true);
    try {
      const updated = (await adminManageResource({
        resource: 'fertilizer_reference_data',
        operation: 'update',
        id: editingBandId,
        payload: {
          low_threshold: Number(bandLow),
          medium_high_threshold: Number(bandHigh),
          excess_threshold: bandExcess ? Number(bandExcess) : null,
          reference_source: bandSource.trim(),
        },
      })) as FertilizerReferenceBand;
      setBands((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
      setEditingBandId(null);
      showToast('Reference threshold updated.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAddRequirement = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const created = (await adminManageResource({
        resource: 'crop_nutrient_requirements',
        operation: 'create',
        payload: {
          crop_id: reqCropId,
          season: reqSeason,
          growth_stage: reqStage,
          region: 'Maharashtra',
          n_method: 'alkaline_kmno4',
          p_method: 'olsen',
          k_method: 'ammonium_acetate',
          target_n_kg_ha: Number(reqTargetN),
          target_p_kg_ha: Number(reqTargetP),
          target_k_kg_ha: Number(reqTargetK),
          stage_n_share_pct: 50,
          stage_p_share_pct: 100,
          stage_k_share_pct: 100,
          reference_source: reqSource.trim(),
          verified: true,
        },
      })) as CropNutrientRequirement;
      setRequirements((prev) => [created, ...prev]);
      showToast('Crop nutrient baseline saved.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to add baseline.', 'error');
    } finally {
      setSaving(false);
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
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-agri-deep text-agri-yellow">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold text-agri-deep">
                Administrator Management Console
              </h1>
              <p className="text-xs text-slate-600">
                Server-verified admin control over crops, fertilizers, reference bands, and audit logs.
              </p>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['overview', 'Statistics'],
              ['farmers', 'Registered Farmers'],
              ['crops', 'Crops Database'],
              ['fertilizers', 'Fertilizer Database'],
              ['reference', 'Agronomic Reference Rules'],
              ['logs', 'Activity Audit Logs'],
            ] as [AdminTab, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
                tab === key
                  ? 'bg-agri-deep text-white'
                  : 'bg-white border border-emerald-200 text-slate-700 hover:bg-emerald-50'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Overview Tab */}
        {tab === 'overview' && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="agri-card p-5">
              <Users className="h-5 w-5 text-agri-emerald" />
              <p className="mt-2 text-xs font-bold text-slate-500">Registered Profiles</p>
              <p className="mt-1 text-3xl font-extrabold text-agri-deep">{farmers.length}</p>
            </div>
            <div className="agri-card p-5">
              <FlaskConical className="h-5 w-5 text-agri-emerald" />
              <p className="mt-2 text-xs font-bold text-slate-500">Total Soil Tests</p>
              <p className="mt-1 text-3xl font-extrabold text-agri-deep">{totalTests}</p>
            </div>
            <div className="agri-card p-5">
              <Activity className="h-5 w-5 text-amber-500" />
              <p className="mt-2 text-xs font-bold text-slate-500">Recommendations Issued</p>
              <p className="mt-1 text-3xl font-extrabold text-agri-deep">{totalRecs}</p>
            </div>
            <div className="agri-card p-5">
              <Database className="h-5 w-5 text-agri-emerald" />
              <p className="mt-2 text-xs font-bold text-slate-500">Verified Crop Rules</p>
              <p className="mt-1 text-3xl font-extrabold text-agri-deep">{requirements.length}</p>
            </div>
          </div>
        )}

        {/* Farmers Directory */}
        {tab === 'farmers' && (
          <div className="agri-card overflow-x-auto p-6">
            <h2 className="mb-4 text-base font-bold text-agri-deep">Registered Users</h2>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-emerald-100 text-slate-500">
                  <th className="py-2 pr-4">Name</th>
                  <th className="py-2 pr-4">Email</th>
                  <th className="py-2 pr-4">Location</th>
                  <th className="py-2 pr-4">Role</th>
                  <th className="py-2">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-50">
                {farmers.map((f) => (
                  <tr key={f.id}>
                    <td className="py-2.5 pr-4 font-bold text-agri-deep">{f.full_name}</td>
                    <td className="py-2.5 pr-4">{f.email}</td>
                    <td className="py-2.5 pr-4">
                      {f.village}, {f.district}, {f.state}
                    </td>
                    <td className="py-2.5 pr-4">
                      <span className="rounded bg-emerald-50 px-2 py-0.5 font-bold text-agri-forest">
                        {f.role}
                      </span>
                    </td>
                    <td className="py-2.5">{new Date(f.created_at).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Crops Management */}
        {tab === 'crops' && (
          <div className="grid gap-6 lg:grid-cols-12">
            <form onSubmit={handleAddCrop} className="agri-card p-6 lg:col-span-4 space-y-3 h-fit">
              <h2 className="flex items-center gap-2 text-base font-bold text-agri-deep">
                <Plus className="h-4 w-4" /> Add Configurable Crop
              </h2>
              <input
                type="text"
                required
                value={cropSlug}
                onChange={(e) => setCropSlug(e.target.value)}
                placeholder="Slug (e.g. sorghum)"
                className="agri-input"
              />
              <input
                type="text"
                required
                value={cropNameEn}
                onChange={(e) => setCropNameEn(e.target.value)}
                placeholder="English Name (e.g. Sorghum / Jowar)"
                className="agri-input"
              />
              <input
                type="text"
                value={cropNameMr}
                onChange={(e) => setCropNameMr(e.target.value)}
                placeholder="Marathi Name (ज्वारी)"
                className="agri-input"
              />
              <input
                type="text"
                value={cropNameHi}
                onChange={(e) => setCropNameHi(e.target.value)}
                placeholder="Hindi Name (ज्वार)"
                className="agri-input"
              />
              <select
                value={cropCategory}
                onChange={(e) => setCropCategory(e.target.value as Crop['category'])}
                className="agri-input"
              >
                <option value="cereal">Cereal</option>
                <option value="pulse">Pulse</option>
                <option value="oilseed">Oilseed</option>
                <option value="cash_crop">Cash Crop</option>
                <option value="vegetable">Vegetable</option>
                <option value="horticulture">Horticulture</option>
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  step="0.1"
                  value={cropPhMin}
                  onChange={(e) => setCropPhMin(e.target.value)}
                  className="agri-input"
                  placeholder="Min pH"
                />
                <input
                  type="number"
                  step="0.1"
                  value={cropPhMax}
                  onChange={(e) => setCropPhMax(e.target.value)}
                  className="agri-input"
                  placeholder="Max pH"
                />
              </div>
              <button type="submit" disabled={saving} className="agri-btn-primary w-full">
                Save Crop
              </button>
            </form>

            <div className="agri-card p-6 lg:col-span-8 space-y-3">
              <h2 className="text-base font-bold text-agri-deep">Configured Crops ({crops.length})</h2>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {crops.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between rounded-xl border border-emerald-100 p-3 text-xs"
                  >
                    <div>
                      <p className="font-bold text-agri-deep">
                        {c.name_en} ({c.name_mr})
                      </p>
                      <p className="text-slate-500">
                        {c.category} • pH {c.optimal_ph_min}–{c.optimal_ph_max}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteCrop(c.id)}
                      className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                      aria-label={`Delete ${c.name_en}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Fertilizers Tab */}
        {tab === 'fertilizers' && (
          <div className="grid gap-6 lg:grid-cols-12">
            <form onSubmit={handleAddFertilizer} className="agri-card p-6 lg:col-span-4 space-y-3 h-fit">
              <h2 className="flex items-center gap-2 text-base font-bold text-agri-deep">
                <Plus className="h-4 w-4" /> Add Configurable Fertilizer
              </h2>
              <input
                type="text"
                required
                value={fertSlug}
                onChange={(e) => setFertSlug(e.target.value)}
                placeholder="Slug (e.g. sop-0-0-50)"
                className="agri-input"
              />
              <input
                type="text"
                required
                value={fertNameEn}
                onChange={(e) => setFertNameEn(e.target.value)}
                placeholder="English Name (e.g. SOP 0-0-50)"
                className="agri-input"
              />
              <input
                type="text"
                value={fertNameMr}
                onChange={(e) => setFertNameMr(e.target.value)}
                placeholder="Marathi Name"
                className="agri-input"
              />
              <input
                type="text"
                value={fertNameHi}
                onChange={(e) => setFertNameHi(e.target.value)}
                placeholder="Hindi Name"
                className="agri-input"
              />
              <select
                value={fertCategory}
                onChange={(e) => setFertCategory(e.target.value as Fertilizer['category'])}
                className="agri-input"
              >
                <option value="nitrogenous">Nitrogenous</option>
                <option value="phosphatic">Phosphatic</option>
                <option value="potassic">Potassic</option>
                <option value="complex_npk">Complex NPK</option>
                <option value="organic">Organic</option>
                <option value="soil_amendment">Soil Amendment</option>
              </select>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  step="0.1"
                  value={fertN}
                  onChange={(e) => setFertN(e.target.value)}
                  placeholder="N %"
                  className="agri-input"
                />
                <input
                  type="number"
                  step="0.1"
                  value={fertP}
                  onChange={(e) => setFertP(e.target.value)}
                  placeholder="P %"
                  className="agri-input"
                />
                <input
                  type="number"
                  step="0.1"
                  value={fertK}
                  onChange={(e) => setFertK(e.target.value)}
                  placeholder="K %"
                  className="agri-input"
                />
              </div>
              <input
                type="text"
                value={fertApp}
                onChange={(e) => setFertApp(e.target.value)}
                placeholder="Application guidance"
                className="agri-input"
              />
              <input
                type="text"
                value={fertPrec}
                onChange={(e) => setFertPrec(e.target.value)}
                placeholder="Precautions"
                className="agri-input"
              />
              <button type="submit" disabled={saving} className="agri-btn-primary w-full">
                Save Fertilizer
              </button>
            </form>

            <div className="agri-card p-6 lg:col-span-8 space-y-3">
              <h2 className="text-base font-bold text-agri-deep">
                Active Fertilizer Catalog ({fertilizers.length})
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {fertilizers.map((f) => (
                  <div
                    key={f.id}
                    className="flex items-start justify-between gap-2 rounded-xl border border-emerald-100 p-4 text-xs"
                  >
                    <div className="space-y-1">
                      <p className="font-bold text-agri-deep">{f.name_en}</p>
                      <p className="text-slate-500">
                        Grade: {f.n_percent}-{f.p_percent}-{f.k_percent} ({f.category})
                      </p>
                      <p className="text-slate-600">{f.precautions}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteFertilizer(f.id)}
                      className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 shrink-0"
                      aria-label={`Delete ${f.name_en}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Reference Rules & Crop Requirements */}
        {tab === 'reference' && (
          <div className="space-y-6">
            <div className="agri-card p-6 space-y-4">
              <h2 className="text-base font-bold text-agri-deep">
                Soil-Test Rating Bands (Method-Specific Reference Data)
              </h2>
              <div className="space-y-3">
                {bands.map((b) => (
                  <div
                    key={b.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-100 p-3.5 text-xs"
                  >
                    <div>
                      <p className="font-bold text-agri-deep uppercase">
                        {b.parameter_name} • Method: {b.testing_method} ({b.unit})
                      </p>
                      <p className="text-slate-600">
                        Low &lt; {b.low_threshold} | Medium ≤ {b.medium_high_threshold} | Excess &gt;{' '}
                        {b.excess_threshold ?? 'N/A'} • {b.reference_source}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingBandId(b.id);
                        setBandLow(String(b.low_threshold ?? ''));
                        setBandHigh(String(b.medium_high_threshold ?? ''));
                        setBandExcess(String(b.excess_threshold ?? ''));
                        setBandSource(b.reference_source);
                      }}
                      className="agri-btn-secondary py-1.5 px-3 text-xs"
                    >
                      Edit Thresholds
                    </button>
                  </div>
                ))}
              </div>

              {editingBandId && (
                <form
                  onSubmit={handleSaveBand}
                  className="rounded-xl border border-emerald-300 bg-emerald-50/40 p-4 grid gap-3 sm:grid-cols-4"
                >
                  <input
                    type="number"
                    step="0.1"
                    value={bandLow}
                    onChange={(e) => setBandLow(e.target.value)}
                    placeholder="Low cutoff"
                    className="agri-input"
                  />
                  <input
                    type="number"
                    step="0.1"
                    value={bandHigh}
                    onChange={(e) => setBandHigh(e.target.value)}
                    placeholder="Medium upper"
                    className="agri-input"
                  />
                  <input
                    type="number"
                    step="0.1"
                    value={bandExcess}
                    onChange={(e) => setBandExcess(e.target.value)}
                    placeholder="Excess cutoff"
                    className="agri-input"
                  />
                  <input
                    type="text"
                    value={bandSource}
                    onChange={(e) => setBandSource(e.target.value)}
                    placeholder="Reference Source"
                    className="agri-input sm:col-span-3"
                  />
                  <div className="flex gap-2">
                    <button type="submit" disabled={saving} className="agri-btn-primary text-xs">
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingBandId(null)}
                      className="agri-btn-secondary text-xs"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>

            <div className="agri-card p-6 space-y-4">
              <h2 className="flex items-center gap-2 text-base font-bold text-agri-deep">
                <Sprout className="h-4 w-4" /> Add Verified Crop Nutrient Requirement
              </h2>
              <form onSubmit={handleAddRequirement} className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
                <select
                  value={reqCropId}
                  onChange={(e) => setReqCropId(e.target.value)}
                  className="agri-input"
                >
                  {crops.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name_en}
                    </option>
                  ))}
                </select>
                <select
                  value={reqSeason}
                  onChange={(e) => setReqSeason(e.target.value)}
                  className="agri-input"
                >
                  <option value="kharif">Kharif</option>
                  <option value="rabi">Rabi</option>
                  <option value="zaid">Zaid</option>
                </select>
                <select
                  value={reqStage}
                  onChange={(e) => setReqStage(e.target.value)}
                  className="agri-input"
                >
                  <option value="basal">Basal</option>
                  <option value="vegetative">Vegetative</option>
                  <option value="flowering">Flowering</option>
                  <option value="fruiting_pod">Fruiting / Pod</option>
                </select>
                <input
                  type="number"
                  value={reqTargetN}
                  onChange={(e) => setReqTargetN(e.target.value)}
                  placeholder="Target N kg/ha"
                  className="agri-input"
                />
                <input
                  type="number"
                  value={reqTargetP}
                  onChange={(e) => setReqTargetP(e.target.value)}
                  placeholder="Target P kg/ha"
                  className="agri-input"
                />
                <input
                  type="number"
                  value={reqTargetK}
                  onChange={(e) => setReqTargetK(e.target.value)}
                  placeholder="Target K kg/ha"
                  className="agri-input"
                />
                <input
                  type="text"
                  value={reqSource}
                  onChange={(e) => setReqSource(e.target.value)}
                  placeholder="Citation / Reference Source"
                  className="agri-input sm:col-span-4"
                />
                <button type="submit" disabled={saving} className="agri-btn-primary sm:col-span-2">
                  Add Verified Guideline
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Activity Logs */}
        {tab === 'logs' && (
          <div className="agri-card p-6 space-y-3">
            <h2 className="text-base font-bold text-agri-deep">Recent Activity Logs</h2>
            <div className="space-y-2 text-xs">
              {logs.map((log) => (
                <div
                  key={log.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-100 p-3"
                >
                  <div>
                    <span className="font-bold text-agri-deep">{log.action}</span> •{' '}
                    <span className="text-slate-500">
                      {log.actor_role} ({log.entity_type})
                    </span>
                  </div>
                  <span className="text-slate-500">{new Date(log.created_at).toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
