import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';
import { Bar, Line } from 'react-chartjs-2';
import type { Crop, SoilTest } from '../types/domain';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
  Filler,
);

export function NutrientBarChart({
  soilTest,
  crop,
}: {
  soilTest: SoilTest;
  crop?: Crop | null;
}) {
  const nVerified = soilTest.n_method === 'alkaline_kmno4';
  const pVerified = soilTest.p_method === 'olsen' || soilTest.p_method === 'bray_1';
  const kVerified = soilTest.k_method === 'ammonium_acetate';
  const allVerified = nVerified && pVerified && kVerified;

  // Reference upper bounds only plotted when methods are verified
  const pLowRef = soilTest.p_method === 'bray_1' ? 15 : 10;
  const pHighRef = soilTest.p_method === 'bray_1' ? 35 : 25;

  const datasets = [
    {
      label: 'Measured Soil Test (kg/ha)',
      data: [soilTest.nitrogen_kg_ha, soilTest.phosphorus_kg_ha, soilTest.potassium_kg_ha],
      backgroundColor: ['#166534', '#22C55E', '#EAB308'],
      borderRadius: 8,
    },
  ];

  if (allVerified) {
    datasets.push(
      {
        label: 'ICAR Reference Low Cutoff (kg/ha)',
        data: [280, pLowRef, 120],
        backgroundColor: ['rgba(148, 163, 184, 0.35)', 'rgba(148, 163, 184, 0.35)', 'rgba(148, 163, 184, 0.35)'],
        borderRadius: 8,
      },
      {
        label: 'ICAR Reference Medium Upper Limit (kg/ha)',
        data: [560, pHighRef, 280],
        backgroundColor: ['rgba(16, 185, 129, 0.25)', 'rgba(16, 185, 129, 0.25)', 'rgba(16, 185, 129, 0.25)'],
        borderRadius: 8,
      },
    );
  }

  return (
    <div className="space-y-3">
      <div className="h-72 w-full">
        <Bar
          data={{
            labels: [
              `Nitrogen (${soilTest.n_method})`,
              `Phosphorus (${soilTest.p_method})`,
              `Potassium (${soilTest.k_method})`,
            ],
            datasets,
          }}
          options={{
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } },
            },
            scales: {
              y: {
                beginAtZero: true,
                title: { display: true, text: 'kg/ha' },
              },
            },
          }}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-agri-mist px-3 py-2 text-xs text-slate-600 border border-emerald-100">
        <span>
          Soil pH: <strong className="text-agri-deep">{soilTest.soil_ph}</strong>
          {crop ? ` (Crop optimal window: ${crop.optimal_ph_min}–${crop.optimal_ph_max})` : ''}
        </span>
        {!allVerified && (
          <span className="font-semibold text-amber-800">
            Reference thresholds omitted: one or more extraction methods are unverified for direct kg/ha comparison.
          </span>
        )}
      </div>
    </div>
  );
}

export function PhComparisonBarChart({
  soilPh,
  crop,
}: {
  soilPh: number;
  crop?: Crop | null;
}) {
  const optMin = crop?.optimal_ph_min ?? 6.0;
  const optMax = crop?.optimal_ph_max ?? 7.5;

  return (
    <div className="h-56 w-full">
      <Bar
        data={{
          labels: ['Crop Optimal Min pH', 'Measured Soil pH', 'Crop Optimal Max pH'],
          datasets: [
            {
              label: 'pH (1:2.5 Soil-Water)',
              data: [optMin, soilPh, optMax],
              backgroundColor: [
                'rgba(22, 163, 74, 0.35)',
                soilPh < 5.5 || soilPh > 8.5
                  ? '#DC2626'
                  : soilPh < optMin || soilPh > optMax
                    ? '#D97706'
                    : '#16A34A',
                'rgba(22, 163, 74, 0.35)',
              ],
              borderRadius: 8,
            },
          ],
        }}
        options={{
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            y: {
              min: 3.5,
              max: 10,
              title: { display: true, text: 'pH Scale' },
            },
          },
        }}
      />
    </div>
  );
}

export function HistoricalSoilTrendChart({ soilTests }: { soilTests: SoilTest[] }) {
  const ordered = [...soilTests]
    .sort((a, b) => new Date(a.tested_at).getTime() - new Date(b.tested_at).getTime())
    .slice(-10);

  if (ordered.length === 0) {
    return (
      <div className="flex h-60 items-center justify-center rounded-xl border border-dashed border-emerald-200 bg-agri-mist text-sm text-slate-500">
        No soil-test records available yet for trend visualization.
      </div>
    );
  }

  return (
    <div className="h-72 w-full">
      <Line
        data={{
          labels: ordered.map((t) => {
            const d = new Date(t.tested_at);
            return `${d.toLocaleDateString()} (${t.crops?.name_en || 'Crop'})`;
          }),
          datasets: [
            {
              label: 'Nitrogen (kg/ha)',
              data: ordered.map((t) => t.nitrogen_kg_ha),
              borderColor: '#14532D',
              backgroundColor: 'rgba(20, 83, 45, 0.12)',
              tension: 0.3,
              fill: true,
            },
            {
              label: 'Phosphorus (kg/ha)',
              data: ordered.map((t) => t.phosphorus_kg_ha),
              borderColor: '#16A34A',
              backgroundColor: 'rgba(22, 163, 74, 0.12)',
              tension: 0.3,
            },
            {
              label: 'Potassium (kg/ha)',
              data: ordered.map((t) => t.potassium_kg_ha),
              borderColor: '#CA8A04',
              backgroundColor: 'rgba(234, 179, 8, 0.12)',
              tension: 0.3,
            },
          ],
        }}
        options={{
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } },
          },
          scales: {
            y: {
              beginAtZero: true,
              title: { display: true, text: 'Nutrient (kg/ha)' },
            },
          },
        }}
      />
    </div>
  );
}
