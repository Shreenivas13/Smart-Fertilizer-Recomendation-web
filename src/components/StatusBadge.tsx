import type { IndicatorColor } from '../types/domain';
import { getIndicatorClasses } from '../utils/labels';

export function StatusBadge({
  color,
  label,
}: {
  color: IndicatorColor;
  label: string;
}) {
  const styles = getIndicatorClasses(color);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles.bg} ${styles.text} ${styles.border}`}
    >
      <span className={`h-2 w-2 rounded-full ${styles.dot}`} />
      {label}
    </span>
  );
}
