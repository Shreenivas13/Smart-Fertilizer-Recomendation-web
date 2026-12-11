import { Droplets, FlaskConical, Leaf, RefreshCw, ShieldCheck, Sprout } from 'lucide-react';
import { PublicLayout } from '../layouts/PublicLayout';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { useAuth } from '../contexts/AuthContext';
import { useTranslation } from '../i18n';

export function SoilHealthGuidancePage() {
  const { t } = useTranslation();
  const { user } = useAuth();

  const sections = [
    {
      title: 'Organic Matter Management (Soil Organic Carbon)',
      icon: Leaf,
      summary:
        'Soil Organic Carbon improves aggregation, water infiltration, cation exchange capacity (CEC), and microbial diversity — particularly vital in semi-arid Maharashtra Vertisols.',
      points: [
        'Incorporate well-decomposed crop residues rather than burning stubbles after harvest.',
        'Maintain Soil Organic Carbon alongside chemical NPK fertilization through Integrated Nutrient Management (INM).',
      ],
    },
    {
      title: 'Compost & Vermicompost Usage Information',
      icon: Sprout,
      summary:
        'Compost and vermicompost provide slow-release nutrients and humic compounds while buffering soil pH.',
      points: [
        'Ensure Farmyard Manure (FYM) or compost is fully decomposed (dark, crumbly, earthy odor) before soil incorporation.',
        'Apply organic manures 2–3 weeks before sowing during primary tillage so microbial mineralization begins ahead of crop demand.',
      ],
    },
    {
      title: 'Crop Rotation & Legume Integration',
      icon: RefreshCw,
      summary:
        'Rotating high-nutrient-demand cereals or cotton with legumes breaks pest cycles and diversifies root zones.',
      points: [
        'Rotate Cotton/Maize/Wheat with Soybean, Chickpea (Gram), or Pigeon Pea (Tur) to support biological nitrogen fixation.',
        'Deep-rooted pulses help retrieve leached nutrients from sub-surface layers.',
      ],
    },
    {
      title: 'Green Manuring',
      icon: Leaf,
      summary:
        'Growing fast-biomass leguminous crops and incorporating them before flowering enriches topsoil nitrogen and organic matter.',
      points: [
        'Sunnhemp (Tag) and Dhaincha are widely adapted green manure species in irrigated and assured-rainfall pockets.',
        'Incorporate succulent green biomass into moist soil ~45 days after sowing ahead of main crop planting.',
      ],
    },
    {
      title: 'Soil Testing Importance & Sampling Discipline',
      icon: FlaskConical,
      summary:
        'Laboratory soil testing prevents blind spending on unneeded nutrients and helps diagnose pH or salinity problems early.',
      points: [
        'Collect 8–10 zig-zag composite cores per uniform field block at 15 cm (6 inch) plough depth, avoiding bunds or manure heaps.',
        'Always verify which extraction method the laboratory used (e.g., Olsen P vs Bray-1 P) before interpreting numerical thresholds.',
      ],
    },
    {
      title: 'Balanced Nutrient Management & Irrigation Considerations',
      icon: Droplets,
      summary:
        'Water management directly controls nutrient availability, leaching loss, and root zone salinity.',
      points: [
        'Split Nitrogen applications around active crop growth stages instead of single heavy basal doses.',
        'Avoid flood irrigation immediately after urea broadcasting; maintain moderate soil moisture so nutrients stay in the root zone.',
      ],
    },
  ];

  const content = (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-agri-deep to-agri-forest p-6 text-white shadow-soft sm:p-8">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-agri-yellow">
          <ShieldCheck className="h-4 w-4" />
          Educational Agronomy Guide
        </div>
        <h1 className="mt-2 text-2xl font-extrabold sm:text-3xl">{t.nav.soilGuidance}</h1>
        <p className="mt-2 max-w-3xl text-sm text-emerald-100">
          Evidence-aligned educational practices for sustainable soil fertility, organic carbon stewardship, and responsible fertilizer use. These practices complement — and never replace — site-specific laboratory soil testing.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {sections.map((sec) => {
          const Icon = sec.icon;
          return (
            <div key={sec.title} className="agri-card p-6 space-y-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-agri-deep">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="text-base font-extrabold text-agri-deep">{sec.title}</h2>
              </div>
              <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">{sec.summary}</p>
              <ul className="space-y-2 pt-1 text-xs text-slate-700">
                {sec.points.map((pt) => (
                  <li key={pt} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-agri-emerald" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );

  return user ? (
    <DashboardLayout>{content}</DashboardLayout>
  ) : (
    <PublicLayout>{content}</PublicLayout>
  );
}
