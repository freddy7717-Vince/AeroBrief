import { useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  Bell,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Hourglass,
  List,
  Plus,
} from 'lucide-react';
import type {
  AppNotification,
  AuditLogEntry,
  BriefingEvent,
  Personnel,
} from '../types';
import {
  formatDateIt,
  formatTimestampIt,
  getDeadlineUrgency,
  MONTH_NAMES_IT,
  WEEKDAYS_SHORT_IT,
  type DeadlineUrgencyInfo,
} from '../utils/formatters';
import { StatusLabel } from './StatusLabel';

interface CalendarViewProps {
  briefings: BriefingEvent[];
  personnel: Personnel[];
  notifications: AppNotification[];
  logs: AuditLogEntry[];
  activeUserId: string;
  onSelectBriefing: (briefing: BriefingEvent) => void;
  onNominateSubstitute: (briefing: BriefingEvent) => void;
  onCreateOnDate: (isoDate: string) => void;
  onNavigateTab: (tab: 'notifications' | 'log') => void;
}

function DeadlineIndicator({ urgency }: { urgency: DeadlineUrgencyInfo }) {
  if (urgency.level === 'none') return null;

  if (urgency.level === 'overdue') {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-700 whitespace-nowrap">
        <AlertOctagon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{urgency.label}</span>
      </span>
    );
  }

  if (urgency.level === 'imminent') {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700 whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{urgency.label}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 whitespace-nowrap">
      <Hourglass className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{urgency.label}</span>
    </span>
  );
}

export function CalendarView({
  briefings,
  personnel,
  notifications,
  logs,
  activeUserId,
  onSelectBriefing,
  onNominateSubstitute,
  onCreateOnDate,
  onNavigateTab,
}: CalendarViewProps) {
  const todayIso = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, []);

  const initialYear = Number(todayIso.slice(0, 4)) || 2026;
  const initialMonth = (Number(todayIso.slice(5, 7)) || 11) - 1;

  const [viewYear, setViewYear] = useState(initialYear);
  const [viewMonth, setViewMonth] = useState(initialMonth);
  const [displayMode, setDisplayMode] = useState<'month' | 'list'>('month');
  const [onlyUrgent, setOnlyUrgent] = useState(false);

  const personMap = useMemo(
    () => new Map(personnel.map((p) => [p.id, p])),
    [personnel]
  );

  const activeUser = personMap.get(activeUserId);

  const urgencyById = useMemo(() => {
    const map = new Map<string, DeadlineUrgencyInfo>();
    for (const b of briefings) {
      map.set(b.id, getDeadlineUrgency(b, todayIso));
    }
    return map;
  }, [briefings, todayIso]);

  const deadlineCounts = useMemo(() => {
    let overdue = 0;
    let imminent = 0;
    let upcomingSoon = 0;
    for (const u of urgencyById.values()) {
      if (u.level === 'overdue') overdue++;
      else if (u.level === 'imminent') imminent++;
      else if (u.level === 'upcoming_soon') upcomingSoon++;
    }
    return {
      overdue,
      imminent,
      upcomingSoon,
      totalAlert: overdue + imminent + upcomingSoon,
    };
  }, [urgencyById]);

  const visibleBriefings = useMemo(() => {
    if (!onlyUrgent) return briefings;
    return briefings.filter((b) => {
      const u = urgencyById.get(b.id);
      return u && u.level !== 'none';
    });
  }, [briefings, onlyUrgent, urgencyById]);

  const briefingsByDate = useMemo(() => {
    const map = new Map<string, BriefingEvent[]>();
    for (const b of visibleBriefings) {
      const list = map.get(b.date) ?? [];
      list.push(b);
      map.set(b.date, list);
    }
    return map;
  }, [visibleBriefings]);

  const calendarDays = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const startWeekday = (firstDay.getDay() + 6) % 7; // Monday = 0
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    const cells: { isoDate: string; dayNumber: number; inMonth: boolean }[] = [];

    const prevMonthLastDay = new Date(viewYear, viewMonth, 0).getDate();
    for (let i = startWeekday - 1; i >= 0; i--) {
      const d = prevMonthLastDay - i;
      const dt = new Date(viewYear, viewMonth - 1, d);
      const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ isoDate: iso, dayNumber: d, inMonth: false });
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ isoDate: iso, dayNumber: d, inMonth: true });
    }

    const targetCount = cells.length <= 35 ? 35 : 42;
    let nextDay = 1;
    while (cells.length < targetCount) {
      const dt = new Date(viewYear, viewMonth + 1, nextDay);
      const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(nextDay).padStart(2, '0')}`;
      cells.push({ isoDate: iso, dayNumber: nextDay, inMonth: false });
      nextDay++;
    }

    return cells;
  }, [viewYear, viewMonth]);

  const shiftMonth = (delta: number) => {
    const dt = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(dt.getFullYear());
    setViewMonth(dt.getMonth());
  };

  const jumpToCurrent = () => {
    setViewYear(initialYear);
    setViewMonth(initialMonth);
  };

  const activeNotifications = useMemo(
    () =>
      notifications
        .filter((n) => n.recipientId === activeUserId && !n.resolved)
        .slice(0, 4),
    [notifications, activeUserId]
  );

  const upcomingBriefings = useMemo(
    () =>
      briefings
        .filter((b) => b.status !== 'completed')
        .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time))
        .slice(0, 5),
    [briefings]
  );

  const recentLogs = useMemo(() => logs.slice(0, 5), [logs]);

  const getEventCardClasses = (
    ev: BriefingEvent,
    urgency: DeadlineUrgencyInfo,
    isMine: boolean
  ) => {
    if (ev.status === 'completed') {
      return 'bg-emerald-50/60 border-emerald-200 hover:bg-emerald-50';
    }
    if (urgency.level === 'overdue') {
      return 'bg-red-50/85 border-red-300 hover:bg-red-50';
    }
    if (urgency.level === 'imminent') {
      return 'bg-rose-50/80 border-rose-300 hover:bg-rose-50';
    }
    if (urgency.level === 'upcoming_soon' || ev.status === 'substitution_pending') {
      return 'bg-amber-50/75 border-amber-200 hover:bg-amber-50';
    }
    if (isMine) {
      return 'bg-blue-50/70 border-blue-300 hover:bg-blue-50';
    }
    return 'bg-slate-50 border-slate-200 hover:bg-slate-100';
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Main Calendar Workspace (Left 8 cols) */}
      <section className="xl:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <h1 className="text-lg font-semibold text-slate-900 font-display min-w-[165px]">
              {MONTH_NAMES_IT[viewMonth]} {viewYear}
            </h1>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="Mese precedente"
                className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg border border-slate-200 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={jumpToCurrent}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg border border-slate-200 cursor-pointer"
              >
                Oggi
              </button>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="Mese successivo"
                className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg border border-slate-200 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div
            role="group"
            aria-label="Modalità vista calendario"
            className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
          >
            <button
              type="button"
              onClick={() => setDisplayMode('month')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                displayMode === 'month'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Mese</span>
            </button>
            <button
              type="button"
              onClick={() => setDisplayMode('list')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                displayMode === 'list'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <List className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Elenco ({visibleBriefings.length})</span>
            </button>
          </div>
        </div>

        {/* Visual Deadline Awareness Strip */}
        <div className="px-5 py-2.5 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-4 text-slate-700">
            <span className="font-medium text-slate-900">Scadenze imminenti:</span>
            <span className="inline-flex items-center gap-1.5 text-red-700 font-medium tabular-nums">
              <AlertOctagon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{deadlineCounts.overdue} scaduti</span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-rose-700 font-medium tabular-nums">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{deadlineCounts.imminent} entro 3 giorni</span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-amber-700 font-medium tabular-nums">
              <Hourglass className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{deadlineCounts.upcomingSoon} entro 10 giorni</span>
            </span>
          </div>

          <button
            type="button"
            onClick={() => setOnlyUrgent((prev) => !prev)}
            className={`px-3 py-1 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
              onlyUrgent
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            {onlyUrgent
              ? `Mostra tutti (${briefings.length})`
              : `Filtra in scadenza (${deadlineCounts.totalAlert})`}
          </button>
        </div>

        {displayMode === 'month' ? (
          <div>
            <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50">
              {WEEKDAYS_SHORT_IT.map((day) => (
                <div
                  key={day}
                  className="py-2.5 px-2 text-center text-xs font-medium text-slate-500"
                >
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 divide-x divide-y divide-slate-200">
              {calendarDays.map((cell) => {
                const dayEvents = briefingsByDate.get(cell.isoDate) ?? [];
                const isToday = cell.isoDate === todayIso;
                return (
                  <div
                    key={cell.isoDate}
                    className={`min-h-[136px] p-2 flex flex-col justify-between transition-colors group ${
                      cell.inMonth ? 'bg-white' : 'bg-slate-50/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 mb-1.5">
                      <span
                        className={`text-xs font-mono tabular-nums px-1.5 py-0.5 rounded ${
                          isToday
                            ? 'bg-blue-700 text-white font-semibold'
                            : cell.inMonth
                              ? 'text-slate-700 font-medium'
                              : 'text-slate-400'
                        }`}
                      >
                        {cell.dayNumber}
                      </span>
                      <button
                        type="button"
                        onClick={() => onCreateOnDate(cell.isoDate)}
                        aria-label={`Aggiungi briefing il ${formatDateIt(cell.isoDate)}`}
                        className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded transition-opacity cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="space-y-1.5 flex-1">
                      {dayEvents.map((ev) => {
                        const speaker = personMap.get(ev.currentAssigneeId);
                        const proposedSub = ev.proposedSubstituteId
                          ? personMap.get(ev.proposedSubstituteId)
                          : undefined;
                        const isMine =
                          ev.currentAssigneeId === activeUserId ||
                          ev.proposedSubstituteId === activeUserId;
                        const urgency = urgencyById.get(ev.id) ?? {
                          level: 'none',
                          diffDays: 999,
                          label: '',
                        };
                        return (
                          <div
                            key={ev.id}
                            className={`w-full rounded-lg border transition-colors ${getEventCardClasses(
                              ev,
                              urgency,
                              isMine
                            )}`}
                          >
                            <button
                              type="button"
                              onClick={() => onSelectBriefing(ev)}
                              className="w-full text-left p-2 cursor-pointer"
                            >
                              <div className="flex items-center justify-between gap-1 text-[11px] font-mono tabular-nums text-slate-500">
                                <span>{ev.time}</span>
                                <span>
                                  {ev.category === 'emergenza' ? 'EMERG.' : 'IMP.'}
                                </span>
                              </div>
                              <div className="mt-0.5 text-xs font-semibold text-slate-900 truncate">
                                {speaker?.name ?? ev.currentAssigneeId}
                              </div>
                              <div className="text-[11px] text-slate-600 line-clamp-2 leading-tight mt-0.5">
                                {ev.topic}
                              </div>
                              {proposedSub && (
                                <div className="mt-1 text-[11px] font-medium text-amber-800 truncate">
                                  Notifica → {proposedSub.name}
                                </div>
                              )}
                              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1">
                                <StatusLabel status={ev.status} compact />
                                <DeadlineIndicator urgency={urgency} />
                              </div>
                            </button>

                            {ev.status !== 'completed' && (
                              <div className="px-2 pb-1.5 pt-1 border-t border-slate-200/70">
                                <button
                                  type="button"
                                  onClick={() => onNominateSubstitute(ev)}
                                  className="w-full inline-flex items-center justify-center gap-1 py-1 text-[11px] font-medium text-amber-800 hover:text-amber-950 hover:bg-amber-100/70 rounded transition-colors cursor-pointer"
                                >
                                  <ArrowLeftRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                                  <span>Nomina sostituto</span>
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            {visibleBriefings.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <p className="text-sm font-medium text-slate-900">
                  Nessun briefing corrisponde ai filtri attuali
                </p>
                <p className="text-xs text-slate-500">
                  Modifica la ricerca o disattiva il filtro scadenze per vedere l'intero calendario.
                </p>
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="py-3 px-4">Data / Ora</th>
                    <th className="py-3 px-4">Scadenza</th>
                    <th className="py-3 px-4">Personale</th>
                    <th className="py-3 px-4">Argomento</th>
                    <th className="py-3 px-4">Stato</th>
                    <th className="py-3 px-4 text-right">Azioni</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {visibleBriefings.map((ev) => {
                    const speaker = personMap.get(ev.currentAssigneeId);
                    const orig = personMap.get(ev.originalAssigneeId);
                    const proposedSub = ev.proposedSubstituteId
                      ? personMap.get(ev.proposedSubstituteId)
                      : undefined;
                    const substituted = ev.originalAssigneeId !== ev.currentAssigneeId;
                    const urgency = urgencyById.get(ev.id) ?? {
                      level: 'none',
                      diffDays: 999,
                      label: '',
                    };
                    return (
                      <tr
                        key={ev.id}
                        className="hover:bg-slate-50 transition-colors"
                      >
                        <td
                          onClick={() => onSelectBriefing(ev)}
                          className="py-3 px-4 font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap cursor-pointer"
                        >
                          {formatDateIt(ev.date)} · {ev.time}
                        </td>
                        <td
                          onClick={() => onSelectBriefing(ev)}
                          className="py-3 px-4 whitespace-nowrap cursor-pointer"
                        >
                          {urgency.level === 'none' ? (
                            <span className="text-xs text-slate-400">—</span>
                          ) : (
                            <DeadlineIndicator urgency={urgency} />
                          )}
                        </td>
                        <td
                          onClick={() => onSelectBriefing(ev)}
                          className="py-3 px-4 cursor-pointer"
                        >
                          <div className="font-medium text-slate-900 whitespace-nowrap">
                            {speaker?.name ?? ev.currentAssigneeId}
                          </div>
                          {substituted && (
                            <div className="text-xs text-amber-700">
                              Sostituisce {orig?.name}
                            </div>
                          )}
                          {proposedSub && (
                            <div className="text-xs text-amber-700">
                              Notifica inviata a {proposedSub.name}
                            </div>
                          )}
                        </td>
                        <td
                          onClick={() => onSelectBriefing(ev)}
                          className="py-3 px-4 text-slate-700 max-w-xs truncate cursor-pointer"
                        >
                          <div>{ev.topic}</div>
                          <div className="text-xs text-slate-500">
                            {ev.category === 'emergenza' ? 'Emergenza' : 'Impianto'}
                          </div>
                        </td>
                        <td
                          onClick={() => onSelectBriefing(ev)}
                          className="py-3 px-4 whitespace-nowrap cursor-pointer"
                        >
                          <StatusLabel status={ev.status} compact />
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            {ev.status !== 'completed' && (
                              <button
                                type="button"
                                onClick={() => onNominateSubstitute(ev)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 hover:bg-amber-100 rounded-md cursor-pointer"
                              >
                                <ArrowLeftRight className="w-3 h-3" aria-hidden="true" />
                                <span>Nomina sostituto</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onSelectBriefing(ev)}
                              className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-md cursor-pointer"
                            >
                              Dettagli
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}
      </section>

      {/* Right Rail (4 cols) */}
      <aside className="xl:col-span-4 space-y-6">
        {/* Active Notifications Card */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Bell className="w-4 h-4 text-blue-700" aria-hidden="true" />
              <span>Avvisi per {activeUser?.name ?? 'Profilo'}</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab('notifications')}
              className="text-xs font-medium text-blue-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Apri tutto</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {activeNotifications.length === 0 ? (
            <p className="text-xs text-slate-500 leading-relaxed">
              Nessuna azione pendente per questo profilo. Seleziona un collega o nomina un sostituto su qualsiasi briefing per visualizzare subito la notifica.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {activeNotifications.map((n) => {
                const targetBriefing = briefings.find((b) => b.id === n.briefingId);
                return (
                  <li key={n.id} className="py-3 first:pt-0 last:pb-0 space-y-1.5">
                    <div className="text-xs font-semibold text-slate-900">{n.title}</div>
                    <p className="text-xs text-slate-600 leading-relaxed">{n.message}</p>
                    {targetBriefing && (
                      <div className="flex items-center gap-3 pt-0.5">
                        <button
                          type="button"
                          onClick={() => onSelectBriefing(targetBriefing)}
                          className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
                        >
                          Gestisci evento →
                        </button>
                        {targetBriefing.status !== 'completed' && (
                          <button
                            type="button"
                            onClick={() => onNominateSubstitute(targetBriefing)}
                            className="text-xs font-medium text-amber-700 hover:underline cursor-pointer"
                          >
                            Nomina sostituto
                          </button>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Upcoming Briefings with Deadline Alerts */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900">
            Prossimi Briefing in Agenda
          </h2>
          <ul className="divide-y divide-slate-100">
            {upcomingBriefings.map((b) => {
              const speaker = personMap.get(b.currentAssigneeId);
              const urgency = urgencyById.get(b.id) ?? {
                level: 'none',
                diffDays: 999,
                label: '',
              };
              return (
                <li key={b.id} className="py-3 first:pt-0 last:pb-0 space-y-2">
                  <button
                    type="button"
                    onClick={() => onSelectBriefing(b)}
                    className="w-full text-left hover:bg-slate-50 -mx-2 px-2 py-1 rounded-lg transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono tabular-nums text-slate-500">
                        {formatDateIt(b.date)} · {b.time}
                      </span>
                      <div className="flex items-center gap-2">
                        <DeadlineIndicator urgency={urgency} />
                        <StatusLabel status={b.status} compact />
                      </div>
                    </div>
                    <div className="mt-1 text-sm font-medium text-slate-900">
                      {speaker?.name}
                    </div>
                    <div className="text-xs text-slate-600 truncate">{b.topic}</div>
                  </button>

                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onNominateSubstitute(b)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 hover:text-amber-900 cursor-pointer"
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Nomina sostituto</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectBriefing(b)}
                      className="text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      Dettagli →
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Recent Integrated Log Preview */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">
              Log Integrato · Ultimi Aggiornamenti
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab('log')}
              className="text-xs font-medium text-blue-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Log completo</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <ul className="divide-y divide-slate-100">
            {recentLogs.map((log) => (
              <li key={log.id} className="py-2.5 first:pt-0 last:pb-0 space-y-0.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-900">
                    {log.summary}
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                    {formatTimestampIt(log.timestamp)}
                  </span>
                </div>
                <div className="text-xs text-slate-500 truncate">
                  {formatDateIt(log.briefingDate)} · {log.briefingTopic}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
}

