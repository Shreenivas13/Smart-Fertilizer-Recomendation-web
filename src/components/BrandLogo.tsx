import { Sprout } from 'lucide-react';
import { useTranslation } from '../i18n';

export function BrandLogo({ dark = false }: { dark?: boolean }) {
  const { t } = useTranslation();
  return (
    <div className="inline-flex items-center gap-2.5">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-agri-deep text-agri-yellow shadow-sm ring-2 ring-emerald-200/70">
        <Sprout className="h-5 w-5" />
      </div>
      <div className="leading-tight">
        <div className={`text-base font-extrabold tracking-tight ${dark ? 'text-white' : 'text-agri-deep'}`}>
          {t.brand.name}
        </div>
        <div className={`text-[11px] font-medium ${dark ? 'text-emerald-200' : 'text-slate-500'}`}>
          {t.brand.tagline}
        </div>
      </div>
    </div>
  );
}
