import React, { useEffect, useState } from 'react';
import { Edit2, MapPin, Plus, Trash2 } from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { useTranslation } from '../i18n';
import { createFarm, deleteFarm, fetchFarmerFarms, updateFarm } from '../services/apiService';
import {
  IRRIGATION_LABELS,
  MAHARASHTRA_DISTRICTS,
  SOIL_TYPE_LABELS,
} from '../data/referenceCatalog';
import type { AreaUnit, Farm, IrrigationType, SoilType } from '../types/domain';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { ConfirmDialog } from '../components/ConfirmDialog';

export function FarmsPage() {
  const { t, language } = useTranslation();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [farms, setFarms] = useState<Farm[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingFarmId, setEditingFarmId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Farm | null>(null);

  const [farmName, setFarmName] = useState('');
  const [village, setVillage] = useState('');
  const [district, setDistrict] = useState('Pune');
  const [stateName, setStateName] = useState('Maharashtra');
  const [landArea, setLandArea] = useState('2.5');
  const [areaUnit, setAreaUnit] = useState<AreaUnit>('acre');
  const [soilType, setSoilType] = useState<SoilType>('black_cotton');
  const [irrigationType, setIrrigationType] = useState<IrrigationType | ''>('drip');

  useEffect(() => {
    let active = true;
    async function load() {
      if (!user) {
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const list = await fetchFarmerFarms(user.id);
        if (active) setFarms(list);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to load farms.', 'error');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [showToast, user]);

  const resetForm = () => {
    setEditingFarmId(null);
    setFarmName('');
    setVillage('');
    setDistrict('Pune');
    setStateName('Maharashtra');
    setLandArea('2.5');
    setAreaUnit('acre');
    setSoilType('black_cotton');
    setIrrigationType('drip');
  };

  const handleEdit = (farm: Farm) => {
    setEditingFarmId(farm.id);
    setFarmName(farm.farm_name);
    setVillage(farm.village);
    setDistrict(farm.district);
    setStateName(farm.state);
    setLandArea(String(farm.land_area));
    setAreaUnit(farm.area_unit);
    setSoilType(farm.soil_type);
    setIrrigationType(farm.irrigation_type ?? '');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const areaNum = Number(landArea);
    if (!farmName.trim() || !village.trim() || !Number.isFinite(areaNum) || areaNum <= 0) {
      showToast('Please enter valid farm name, village, and positive land area.', 'error');
      return;
    }

    const payload = {
      farm_name: farmName.trim(),
      village: village.trim(),
      district,
      state: stateName.trim() || 'Maharashtra',
      land_area: areaNum,
      area_unit: areaUnit,
      soil_type: soilType,
      irrigation_type: irrigationType || null,
    };

    setSaving(true);
    try {
      if (!user) return;

      if (editingFarmId) {
        const updated = await updateFarm(editingFarmId, payload);
        setFarms((prev) => prev.map((f) => (f.id === updated.id ? updated : f)));
        showToast('Farm updated successfully.', 'success');
      } else {
        const created = await createFarm(user.id, payload);
        setFarms((prev) => [created, ...prev]);
        showToast('Farm registered successfully.', 'success');
      }
      resetForm();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save farm.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await deleteFarm(deleteTarget.id);
      setFarms((prev) => prev.filter((f) => f.id !== deleteTarget.id));
      showToast('Farm deleted.', 'info');
      setDeleteTarget(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-6xl space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-agri-deep">{t.nav.farms}</h1>
          <p className="text-sm text-slate-600">
            Register multiple plots with soil type, district, land area, and irrigation metadata.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Farm Registration Form */}
          <form onSubmit={handleSubmit} className="agri-card p-6 lg:col-span-5 space-y-4 h-fit">
            <h2 className="flex items-center gap-2 text-base font-bold text-agri-deep">
              <Plus className="h-4 w-4" />
              {editingFarmId ? 'Edit Farm Plot' : 'Register New Farm Plot'}
            </h2>

            <div>
              <label className="block text-xs font-bold text-slate-700">Farm Name *</label>
              <input
                type="text"
                required
                value={farmName}
                onChange={(e) => setFarmName(e.target.value)}
                className="agri-input mt-1"
                placeholder="e.g. North Canal Plot"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700">{t.auth.village} *</label>
                <input
                  type="text"
                  required
                  value={village}
                  onChange={(e) => setVillage(e.target.value)}
                  className="agri-input mt-1"
                  placeholder="e.g. Sinnar"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700">{t.auth.district} *</label>
                <select
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="agri-input mt-1"
                >
                  {MAHARASHTRA_DISTRICTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700">{t.soilForm.landArea} *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.05"
                  max="10000"
                  required
                  value={landArea}
                  onChange={(e) => setLandArea(e.target.value)}
                  className="agri-input mt-1"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700">{t.soilForm.areaUnit} *</label>
                <select
                  value={areaUnit}
                  onChange={(e) => setAreaUnit(e.target.value as AreaUnit)}
                  className="agri-input mt-1"
                >
                  <option value="acre">{t.common.acre}</option>
                  <option value="hectare">{t.common.hectare}</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700">{t.soilForm.soilType} *</label>
              <select
                value={soilType}
                onChange={(e) => setSoilType(e.target.value as SoilType)}
                className="agri-input mt-1"
              >
                {Object.entries(SOIL_TYPE_LABELS).map(([key, labels]) => (
                  <option key={key} value={key}>
                    {labels[language]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700">Irrigation Type (Optional)</label>
              <select
                value={irrigationType}
                onChange={(e) => setIrrigationType(e.target.value as IrrigationType | '')}
                className="agri-input mt-1"
              >
                <option value="">Not specified</option>
                {Object.entries(IRRIGATION_LABELS).map(([key, labels]) => (
                  <option key={key} value={key}>
                    {labels[language]}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex gap-2 pt-2">
              <button type="submit" disabled={saving} className="agri-btn-primary flex-1">
                {saving ? t.common.loading : editingFarmId ? 'Update Farm' : 'Save Farm'}
              </button>
              {editingFarmId && (
                <button type="button" onClick={resetForm} className="agri-btn-secondary">
                  {t.common.cancel}
                </button>
              )}
            </div>
          </form>

          {/* Registered Farms List */}
          <div className="lg:col-span-7 space-y-4">
            {loading ? (
              <LoadingSpinner />
            ) : farms.length === 0 ? (
              <div className="agri-card p-10 text-center text-sm text-slate-500">
                No farms registered yet. Add your first plot using the form.
              </div>
            ) : (
              farms.map((farm) => (
                <div
                  key={farm.id}
                  className="agri-card flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-agri-emerald" />
                      <h3 className="text-base font-bold text-agri-deep">{farm.farm_name}</h3>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      {farm.village}, {farm.district}, {farm.state}
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-2 text-[11px] font-semibold">
                      <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-agri-forest border border-emerald-200">
                        {farm.land_area} {farm.area_unit === 'acre' ? t.common.acre : t.common.hectare}
                      </span>
                      <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-slate-700">
                        {SOIL_TYPE_LABELS[farm.soil_type]?.[language] ?? farm.soil_type}
                      </span>
                      {farm.irrigation_type && (
                        <span className="rounded-lg bg-sky-50 px-2.5 py-1 text-sky-800">
                          {IRRIGATION_LABELS[farm.irrigation_type]?.[language] ?? farm.irrigation_type}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleEdit(farm)}
                      className="rounded-xl border border-emerald-200 p-2 text-agri-deep hover:bg-emerald-50"
                      aria-label={`Edit ${farm.farm_name}`}
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(farm)}
                      className="rounded-xl border border-rose-200 p-2 text-rose-600 hover:bg-rose-50"
                      aria-label={`Delete ${farm.farm_name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={t.common.confirmDelete}
        message={`Deleting "${deleteTarget?.farm_name}" will also remove associated soil tests and recommendations.`}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
        busy={saving}
      />
    </DashboardLayout>
  );
}
