import {
  ArrowLeftRight,
  Bell,
  CalendarClock,
  CheckCircle2,
  UserCheck,
} from 'lucide-react';
import type { BriefingStatus } from '../types';
import { getStatusLabel } from '../utils/formatters';

interface StatusLabelProps {
  status: BriefingStatus;
  compact?: boolean;
}

export function StatusLabel({ status, compact = false }: StatusLabelProps) {
  const iconClass = compact ? 'w-3.5 h-3.5 shrink-0' : 'w-4 h-4 shrink-0';

  switch (status) {
    case 'completed':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
          <CheckCircle2 className={iconClass} aria-hidden="true" />
          <span>{getStatusLabel(status)}</span>
        </span>
      );
    case 'confirmed':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 whitespace-nowrap">
          <UserCheck className={iconClass} aria-hidden="true" />
          <span>{getStatusLabel(status)}</span>
        </span>
      );
    case 'substitution_pending':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap">
          <ArrowLeftRight className={iconClass} aria-hidden="true" />
          <span>{getStatusLabel(status)}</span>
        </span>
      );
    case 'notified':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-700 whitespace-nowrap">
          <Bell className={iconClass} aria-hidden="true" />
          <span>{getStatusLabel(status)}</span>
        </span>
      );
    case 'scheduled':
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 whitespace-nowrap">
          <CalendarClock className={iconClass} aria-hidden="true" />
          <span>{getStatusLabel(status)}</span>
        </span>
      );
  }
}
