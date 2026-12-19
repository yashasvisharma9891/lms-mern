import { STATUS_BADGE_CLASSES } from '../utils/constants';

const StatusBadge = ({ status, className = '' }) => {
  const colorClasses =
    STATUS_BADGE_CLASSES[status] ||
    'bg-slate-100 text-slate-700 border-slate-200';

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${colorClasses} ${className}`}
    >
      {status || 'Unknown'}
    </span>
  );
};

export default StatusBadge;