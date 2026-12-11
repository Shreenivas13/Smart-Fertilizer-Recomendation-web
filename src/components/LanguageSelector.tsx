import { Globe } from 'lucide-react';
import { useTranslation } from '../i18n';
import type { Language } from '../types/domain';

const LANG_OPTIONS: { code: Language; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'mr', label: 'मराठी' },
  { code: 'hi', label: 'हिन्दी' },
];

export function LanguageSelector({ compact = false }: { compact?: boolean }) {
  const { language, setLanguage } = useTranslation();

  return (
    <div className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-2.5 py-1.5 text-xs font-medium text-agri-charcoal shadow-sm">
      <Globe className="h-3.5 w-3.5 text-agri-emerald" aria-hidden="true" />
      <label htmlFor="language-select" className="sr-only">
        Select language
      </label>
      <select
        id="language-select"
        value={language}
        onChange={(e) => setLanguage(e.target.value as Language)}
        className="bg-transparent text-xs font-semibold text-agri-deep focus:outline-none cursor-pointer"
        aria-label="Language Selector"
      >
        {LANG_OPTIONS.map((opt) => (
          <option key={opt.code} value={opt.code}>
            {compact ? opt.code.toUpperCase() : opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}
