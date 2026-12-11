import { Loader2 } from 'lucide-react';
import { useTranslation } from '../i18n';

export function LoadingSpinner({ label }: { label?: string }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-12 text-agri-deep">
      <Loader2 className="h-8 w-8 animate-spin text-agri-emerald" />
      <p className="text-sm font-medium text-slate-600">{label || t.common.loading}</p>
    </div>
  );
}
