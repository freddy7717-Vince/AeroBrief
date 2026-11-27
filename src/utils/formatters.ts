import type { BriefingEvent, BriefingStatus, LogEventType } from '../types';

export const MONTH_NAMES_IT = [
  'Gennaio',
  'Febbraio',
  'Marzo',
  'Aprile',
  'Maggio',
  'Giugno',
  'Luglio',
  'Agosto',
  'Settembre',
  'Ottobre',
  'Novembre',
  'Dicembre',
];

export const WEEKDAYS_SHORT_IT = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];

export function formatDateIt(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatDateLongIt(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const dt = new Date(y, m - 1, d);
  const weekday = dt.toLocaleDateString('it-IT', { weekday: 'long' });
  const capitalized = weekday.charAt(0).toUpperCase() + weekday.slice(1);
  return `${capitalized} ${d} ${MONTH_NAMES_IT[m - 1]} ${y}`;
}

export function formatTimestampIt(isoTimestamp: string): string {
  const dt = new Date(isoTimestamp);
  if (Number.isNaN(dt.getTime())) return isoTimestamp;
  return dt.toLocaleString('it-IT', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getStatusLabel(status: BriefingStatus): string {
  switch (status) {
    case 'scheduled':
      return 'Programmato';
    case 'notified':
      return 'Notificato';
    case 'confirmed':
      return 'Confermato';
    case 'substitution_pending':
      return 'Sostituzione proposta';
    case 'completed':
      return 'Completato';
  }
}

export function getLogTypeLabel(type: LogEventType): string {
  switch (type) {
    case 'created':
      return 'Inserito';
    case 'notified':
      return 'Notifica';
    case 'confirmed':
      return 'Conferma';
    case 'substitution_proposed':
      return 'Proposta Sost.';
    case 'substitution_accepted':
      return 'Sost. Accettata';
    case 'substitution_declined':
      return 'Sost. Rifiutata';
    case 'completed':
      return 'Completato';
    case 'deleted':
      return 'Rimosso';
  }
}

export function buildShareUrl(memberId?: string): string {
  if (typeof window === 'undefined') return '';
  const url = new URL(window.location.origin + window.location.pathname);
  if (memberId) {
    url.searchParams.set('utente', memberId);
  }
  return url.toString();
}

export function buildInviteMessage(
  briefing: BriefingEvent,
  assigneeName: string,
  personalUrl: string
): string {
  return `Ciao ${assigneeName}, sei assegnato al briefing "${briefing.topic}" del ${formatDateIt(briefing.date)} alle ore ${briefing.time} (${briefing.location}). Apri il calendario condiviso per confermare la presenza o proporre autonomamente un sostituto: ${personalUrl}`;
}

export type DeadlineUrgencyLevel = 'none' | 'upcoming_soon' | 'imminent' | 'overdue';

export interface DeadlineUrgencyInfo {
  level: DeadlineUrgencyLevel;
  diffDays: number;
  label: string;
}

export function getDeadlineUrgency(
  briefing: BriefingEvent,
  referenceIsoDate: string
): DeadlineUrgencyInfo {
  if (briefing.status === 'completed') {
    return { level: 'none', diffDays: 999, label: '' };
  }

  const [ey, em, ed] = briefing.date.split('-').map(Number);
  const [ry, rm, rd] = referenceIsoDate.split('-').map(Number);
  if (!ey || !em || !ed || !ry || !rm || !rd) {
    return { level: 'none', diffDays: 999, label: '' };
  }

  const eventUtc = Date.UTC(ey, em - 1, ed);
  const refUtc = Date.UTC(ry, rm - 1, rd);
  const diffDays = Math.round((eventUtc - refUtc) / 86400000);

  if (diffDays < 0) {
    const absDays = Math.abs(diffDays);
    return {
      level: 'overdue',
      diffDays,
      label: absDays === 1 ? 'Scaduto da 1g' : `Scaduto da ${absDays}g`,
    };
  }
  if (diffDays === 0) {
    return { level: 'imminent', diffDays, label: 'Scade oggi' };
  }
  if (diffDays === 1) {
    return { level: 'imminent', diffDays, label: 'Domani' };
  }
  if (diffDays <= 3) {
    return { level: 'imminent', diffDays, label: `Tra ${diffDays}g` };
  }
  if (diffDays <= 10) {
    return { level: 'upcoming_soon', diffDays, label: `Tra ${diffDays}g` };
  }

  return { level: 'none', diffDays, label: '' };
}

