import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Bell,
  CalendarClock,
  Check,
  CheckCircle2,
  Send,
  UserCheck,
} from 'lucide-react';
import type {
  AppNotification,
  BriefingEvent,
  DailyDigestConfig,
  Personnel,
} from '../types';
import type { RespondBriefingPayload } from '../hooks/useBriefingStore';
import { formatDateIt, formatTimestampIt } from '../utils/formatters';

interface NotificationsViewProps {
  notifications: AppNotification[];
  briefings: BriefingEvent[];
  personnel: Personnel[];
  dailyDigest?: DailyDigestConfig;
  activeUserId: string;
  onSelectBriefing: (briefing: BriefingEvent) => void;
  onNominateSubstitute: (briefing: BriefingEvent) => void;
  onMarkRead: (recipientId: string, notificationId?: string) => Promise<unknown>;
  onRespond: (briefingId: string, payload: RespondBriefingPayload) => Promise<unknown>;
  onComplete: (briefingId: string, actorId: string, notes?: string) => Promise<unknown>;
  onSendDailyDigest: (options?: {
    targetDate?: string;
    actorId?: string;
    force?: boolean;
  }) => Promise<{ sentCount: number; targetDate: string; recipients: string[] }>;
  onUpdateDigestSettings: (enabled: boolean, sendHour: number) => Promise<unknown>;
}

function getDefaultTomorrowIso(): string {
  const dt = new Date();
  dt.setDate(dt.getDate() + 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

export function NotificationsView({
  notifications,
  briefings,
  personnel,
  dailyDigest,
  activeUserId,
  onSelectBriefing,
  onNominateSubstitute,
  onMarkRead,
  onRespond,
  onComplete,
  onSendDailyDigest,
  onUpdateDigestSettings,
}: NotificationsViewProps) {
  const [showAllTeam, setShowAllTeam] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [targetDate, setTargetDate] = useState<string>(() => getDefaultTomorrowIso());
  const [sendingDigest, setSendingDigest] = useState(false);
  const [digestFeedback, setDigestFeedback] = useState<string | null>(null);

  const personMap = useMemo(
    () => new Map(personnel.map((p) => [p.id, p])),
    [personnel]
  );
  const briefingMap = useMemo(
    () => new Map(briefings.map((b) => [b.id, b])),
    [briefings]
  );

  const isCoordinator = activeUserId === 'coordinatore';
  const visible = useMemo(() => {
    if (isCoordinator && showAllTeam) return notifications;
    return notifications.filter((n) => n.recipientId === activeUserId);
  }, [notifications, activeUserId, isCoordinator, showAllTeam]);

  const unreadInView = visible.filter((n) => !n.read).length;

  const targetDaySummary = useMemo(() => {
    const list = briefings.filter(
      (b) => b.date === targetDate && b.status !== 'completed'
    );
    const uniqueUsers = new Set(list.map((b) => b.currentAssigneeId));
    return {
      briefingsCount: list.length,
      usersCount: uniqueUsers.size,
      userNames: Array.from(uniqueUsers)
        .map((id) => personMap.get(id)?.name ?? id)
        .join(', '),
    };
  }, [briefings, targetDate, personMap]);

  const handleAction = async (notifId: string, fn: () => Promise<unknown>) => {
    setBusyId(notifId);
    try {
      await fn();
    } finally {
      setBusyId(null);
    }
  };

  const handleSendDigest = async () => {
    setSendingDigest(true);
    setDigestFeedback(null);
    try {
      const res = await onSendDailyDigest({
        targetDate,
        actorId: activeUserId,
        force: true,
      });
      if (res.sentCount === 0) {
        setDigestFeedback(
          `Nessun briefing attivo previsto per il ${formatDateIt(res.targetDate)}.`
        );
      } else {
        setDigestFeedback(
          `Riepilogo giornaliero inviato a ${res.sentCount} ${
            res.sentCount === 1 ? 'utente' : 'utenti'
          } (${res.recipients.join(', ')}) per il ${formatDateIt(res.targetDate)}.`
        );
      }
    } finally {
      setSendingDigest(false);
    }
  };

  const digestEnabled = dailyDigest?.enabled ?? true;
  const digestHour = dailyDigest?.sendHour ?? 8;

  return (
    <div className="space-y-6">
      {/* Daily Next-Day Summary Notification Control Panel */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <h2 className="text-sm font-semibold text-slate-900 font-display flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-blue-700" aria-hidden="true" />
              <span>Riepilogo Giornaliero Automatico (Giorno Successivo)</span>
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Invia una notifica riepilogativa a tutti gli utenti con briefing previsti il giorno seguente.
              {targetDaySummary.briefingsCount > 0 ? (
                <>
                  {' '}
                  Per il <span className="font-mono tabular-nums font-medium">{formatDateIt(targetDate)}</span>:{' '}
                  <span className="font-medium text-slate-900">
                    {targetDaySummary.briefingsCount}{' '}
                    {targetDaySummary.briefingsCount === 1 ? 'briefing' : 'briefing'} ({targetDaySummary.userNames})
                  </span>
                  .
                </>
              ) : (
                <>
                  {' '}
                  Nessun briefing in programma per il{' '}
                  <span className="font-mono tabular-nums">{formatDateIt(targetDate)}</span>.
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={digestEnabled}
                onChange={(e) => onUpdateDigestSettings(e.target.checked, digestHour)}
                className="w-4 h-4 rounded border-slate-300 text-blue-600"
              />
              <span>Automatico alle</span>
            </label>
            <select
              aria-label="Orario invio automatico riepilogo"
              value={digestHour}
              disabled={!digestEnabled}
              onChange={(e) =>
                onUpdateDigestSettings(digestEnabled, Number(e.target.value))
              }
              className="h-9 px-2.5 text-xs font-mono bg-white border border-slate-200 rounded-lg disabled:opacity-50"
            >
              {[7, 8, 9, 12, 17, 18, 20].map((h) => (
                <option key={h} value={h}>
                  {String(h).padStart(2, '0')}:00
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
            <label htmlFor="digest-target-date" className="font-medium text-slate-700">
              Giorno target:
            </label>
            <input
              id="digest-target-date"
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              className="h-8 px-2.5 text-xs font-mono bg-white border border-slate-200 rounded-lg"
            />
            {dailyDigest?.lastRunAt && (
              <span>
                Ultimo invio: <span className="font-mono tabular-nums">{formatTimestampIt(dailyDigest.lastRunAt)}</span>{' '}
                ({dailyDigest.lastSentCount} {dailyDigest.lastSentCount === 1 ? 'utente' : 'utenti'})
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={sendingDigest}
            onClick={handleSendDigest}
            className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <Send className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {sendingDigest
                ? 'Invio in corso...'
                : `Invia riepilogo (${formatDateIt(targetDate)})`}
            </span>
          </button>
        </div>

        {digestFeedback && (
          <div className="p-3 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg">
            {digestFeedback}
          </div>
        )}
      </section>

      {/* Main Notifications List */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-lg font-semibold text-slate-900 font-display">
              Centro Notifiche · {personMap.get(activeUserId)?.name}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Convocazioni, riepiloghi giornalieri, richieste di sostituzione autonome e avvisi di completamento.
            </p>
          </div>

          <div className="flex items-center gap-3">
            {isCoordinator && (
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showAllTeam}
                  onChange={(e) => setShowAllTeam(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-blue-600"
                />
                <span>Mostra tutte le notifiche del gruppo</span>
              </label>
            )}
            {unreadInView > 0 && (
              <button
                type="button"
                onClick={() => onMarkRead(activeUserId)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Segna tutte come lette</span>
              </button>
            )}
          </div>
        </div>

        {visible.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <Bell className="w-8 h-8 text-slate-300 mx-auto" aria-hidden="true" />
            <p className="text-sm font-medium text-slate-900">
              Nessuna notifica per questo profilo
            </p>
            <p className="text-xs text-slate-500">
              Quando viene inserito un briefing, inviato il riepilogo giornaliero o proposta una sostituzione, gli avvisi appaiono qui in tempo reale.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-200">
            {visible.map((n) => {
              const b = briefingMap.get(n.briefingId);
              const recipient = personMap.get(n.recipientId);
              const isBusy = busyId === n.id;
              return (
                <li
                  key={n.id}
                  className={`p-5 transition-colors ${
                    n.read ? 'bg-white' : 'bg-blue-50/35'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1 max-w-2xl">
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span className="font-medium text-slate-700">
                          Destinatario: {recipient?.name ?? n.recipientId}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {formatTimestampIt(n.createdAt)}
                        </span>
                        {n.type === 'daily_digest' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-indigo-700">
                              Riepilogo giornaliero
                            </span>
                          </>
                        )}
                        {!n.read && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-blue-700">Non letta</span>
                          </>
                        )}
                      </div>
                      <h3 className="text-sm font-semibold text-slate-900">{n.title}</h3>
                      <p className="text-sm text-slate-600 leading-relaxed">{n.message}</p>
                      {b && (
                        <div className="text-xs text-slate-500 pt-1">
                          Briefing del {formatDateIt(b.date)} · {b.topic}
                        </div>
                      )}
                    </div>

                    {b && (
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {b.status !== 'completed' &&
                          (n.type === 'assignment' || n.type === 'daily_digest') &&
                          b.status !== 'confirmed' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                handleAction(n.id, () =>
                                  onRespond(b.id, {
                                    action: 'confirm',
                                    actorId: n.recipientId,
                                  })
                                )
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
                            >
                              <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Conferma</span>
                            </button>
                          )}

                        {b.status === 'substitution_pending' &&
                          n.type === 'substitution_request' &&
                          b.proposedSubstituteId === n.recipientId && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                handleAction(n.id, () =>
                                  onRespond(b.id, {
                                    action: 'accept_substitution',
                                    actorId: n.recipientId,
                                  })
                                )
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
                            >
                              <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Accetta sostituzione</span>
                            </button>
                          )}

                        {b.status !== 'completed' && (
                          <button
                            type="button"
                            onClick={() => {
                              if (!n.read) {
                                onMarkRead(n.recipientId, n.id);
                              }
                              onNominateSubstitute(b);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 hover:bg-amber-100 rounded-lg cursor-pointer"
                          >
                            <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Nomina sostituto</span>
                          </button>
                        )}

                        {b.status !== 'completed' && !isCoordinator && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              handleAction(n.id, () =>
                                onComplete(b.id, n.recipientId)
                              )
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-lg cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Segna completato</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            if (!n.read) {
                              onMarkRead(n.recipientId, n.id);
                            }
                            onSelectBriefing(b);
                          }}
                          className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
                        >
                          Dettagli
                        </button>
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
