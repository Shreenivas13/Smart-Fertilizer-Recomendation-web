import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Leaf, Search } from 'lucide-react';
import { PublicLayout } from '../layouts/PublicLayout';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { useAuth } from '../contexts/AuthContext';
import { useTranslation } from '../i18n';
import { fetchFertilizers } from '../services/apiService';
import { FERTILIZERS_CATALOG_FALLBACK } from '../data/referenceCatalog';
import type { Fertilizer } from '../types/domain';
import { getLocalizedFertilizerName } from '../utils/labels';
import { LoadingSpinner } from '../components/LoadingSpinner';

export function FertilizerLibraryPage() {
  const { t, language } = useTranslation();
  const { user } = useAuth();

  const [fertilizers, setFertilizers] = useState<Fertilizer[]>(FERTILIZERS_CATALOG_FALLBACK);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  useEffect(() => {
    let active = true;
    fetchFertilizers()
      .then((res) => {
        if (active) setFertilizers(res.data);
      })
      .catch(() => {
        if (active) setFertilizers(FERTILIZERS_CATALOG_FALLBACK);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    return fertilizers.filter((f) => {
      if (categoryFilter === 'organic' && !f.is_organic) return false;
      if (
        categoryFilter !== 'all' &&
        categoryFilter !== 'organic' &&
        f.category !== categoryFilter
      ) {
        return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        const text = `${f.name_en} ${f.name_mr} ${f.name_hi} ${f.advantages} ${f.suitable_crops.join(
          ' ',
        )}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [categoryFilter, fertilizers, search]);

  const content = (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-agri-deep sm:text-3xl">
            <BookOpen className="h-6 w-6 text-agri-emerald" />
            {t.nav.fertilizerLibrary}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Reference profiles for mineral, complex, and organic nutrient sources including precautions and organic alternatives.
          </p>
        </div>
      </div>

      {/* Search and Category Filter */}
      <div className="agri-card p-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`${t.common.search} Urea, DAP, SSP, Vermicompost, crop...`}
            className="agri-input pl-9"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="agri-input sm:w-56"
          aria-label="Filter fertilizer category"
        >
          <option value="all">All Categories</option>
          <option value="nitrogenous">Nitrogenous</option>
          <option value="phosphatic">Phosphatic</option>
          <option value="potassic">Potassic</option>
          <option value="complex_npk">Complex NPK</option>
          <option value="organic">Organic / Bio-amendment</option>
        </select>
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : filtered.length === 0 ? (
        <div className="agri-card p-10 text-center text-sm text-slate-500">
          No fertilizers matched your search filter.
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {filtered.map((fert) => {
            const orgAlt = fert.organic_alternative_slug
              ? fertilizers.find((x) => x.slug === fert.organic_alternative_slug)
              : null;

            return (
              <div key={fert.id} className="agri-card p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-extrabold text-agri-deep">
                      {getLocalizedFertilizerName(fert, language)}
                    </h2>
                    <p className="text-xs font-semibold text-slate-500">
                      N-P-K Grade: {fert.n_percent}% - {fert.p_percent}% - {fert.k_percent}%
                      {fert.secondary_nutrients && fert.secondary_nutrients !== 'None'
                        ? ` • ${fert.secondary_nutrients}`
                        : ''}
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      fert.is_organic
                        ? 'bg-emerald-100 text-emerald-900'
                        : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    {fert.is_organic && <Leaf className="h-3 w-3" />}
                    {fert.is_organic ? 'Organic' : fert.category.replace('_', ' ').toUpperCase()}
                  </span>
                </div>

                <div className="grid gap-2.5 text-xs text-slate-700">
                  <div>
                    <span className="font-bold text-agri-deep">Main Uses & Application: </span>
                    {fert.application_considerations}
                  </div>
                  <div>
                    <span className="font-bold text-agri-deep">Advantages: </span>
                    {fert.advantages}
                  </div>
                  <div>
                    <span className="font-bold text-amber-800">Limitations: </span>
                    {fert.limitations}
                  </div>
                  <div className="rounded-xl bg-rose-50/70 border border-rose-100 p-3 text-rose-900">
                    <span className="font-bold">Precautions: </span>
                    {fert.precautions}
                  </div>
                  {orgAlt && (
                    <div className="rounded-xl bg-emerald-50 border border-emerald-100 p-3 text-emerald-900">
                      <span className="font-bold">Complementary Organic Option: </span>
                      {getLocalizedFertilizerName(orgAlt, language)}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  return user ? (
    <DashboardLayout>{content}</DashboardLayout>
  ) : (
    <PublicLayout>{content}</PublicLayout>
  );
}
