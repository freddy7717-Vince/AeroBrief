import { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  MapPin,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import type { AuditLogEntry, BriefingEvent, Personnel } from '../types';
import type { RespondBriefingPayload } from '../hooks/useBriefingStore';
import {
  buildInviteMessage,
  buildShareUrl,
  formatDateLongIt,
  formatTimestampIt,
  getLogTypeLabel,
} from '../utils/formatters';
import { StatusLabel } from './StatusLabel';

interface BriefingDetailDrawerProps {
  briefing: BriefingEvent;
  allBriefings: BriefingEvent[];
  personnel: Personnel[];
  logs: AuditLogEntry[];
  activeUserId: string;
  initialMode?: 'idle' | 'substitute';
  onClose: () => void;
  onNotify: (briefingId: string, actorId: string, message?: string) => Promise<unknown>;
  onRespond: (briefingId: string, payload: RespondBriefingPayload) => Promise<unknown>;
  onComplete: (briefingId: string, actorId: string, notes?: string) => Promise<unknown>;
  onDelete: (briefingId: string, actorId: string) => Promise<unknown>;
}

export function BriefingDetailDrawer({
  briefing,
  allBriefings,
  personnel,
  logs,
  activeUserId,
  initialMode = 'idle',
  onClose,
  onNotify,
  onRespond,
  onComplete,
  onDelete,
}: BriefingDetailDrawerProps) {
  const personMap = new Map(personnel.map((p) => [p.id, p]));
  const currentAssignee = personMap.get(briefing.currentAssigneeId);
  const originalAssignee = personMap.get(briefing.originalAssigneeId);
  const proposedSub = briefing.proposedSubstituteId
    ? personMap.get(briefing.proposedSubstituteId)
    : undefined;

  const isSubstituted = briefing.originalAssigneeId !== briefing.currentAssigneeId;
  const members = personnel.filter((p) => !p.isCoordinator);

  const [mode, setMode] = useState<'idle' | 'substitute' | 'decline' | 'complete' | 'delete'>(
    briefing.status === 'completed' ? 'idle' : initialMode
  );
  const [substituteId, setSubstituteId] = useState<string>(() => {
    const firstAvailable = members.find(
      (m) =>
        m.id !== briefing.currentAssigneeId &&
        m.specialty === (briefing.category === 'impianto' ? 'Impianti' : 'Emergenze')
    );
    return (
      firstAvailable?.id ||
      members.find((m) => m.id !== briefing.currentAssigneeId)?.id ||
      ''
    );
  });

  useEffect(() => {
    setMode(briefing.status === 'completed' ? 'idle' : initialMode);
    setFeedback(null);
    setError(null);
  }, [briefing.id, briefing.status, initialMode]);
  const [reason, setReason] = useState('');
  const [immediateTransfer, setImmediateTransfer] = useState(false);
  const [nextSubstituteId, setNextSubstituteId] = useState('');
  const [completionNotes, setCompletionNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);

  const briefingLogs = logs.filter((l) => l.briefingId === briefing.id);

  // Colleagues busy on the same date
  const busyOnDate = new Set(
    allBriefings
      .filter((b) => b.date === briefing.date && b.id !== briefing.id)
      .map((b) => b.currentAssigneeId)
  );

  const availableCandidates = members.filter((m) => m.id !== briefing.currentAssigneeId);

  const runAction = async (fn: () => Promise<unknown>, successMsg: string) => {
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      await fn();
      setFeedback(successMsg);
      setMode('idle');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore durante l\'operazione');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyInvite = async () => {
    const target = proposedSub ?? currentAssignee;
    if (!target) return;
    const msg = buildInviteMessage(briefing, target.name, buildShareUrl(target.id));
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-briefing-title"
    >
      <div className="bg-white w-full max-w-xl h-full border-l border-slate-200 shadow-xl flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span>{briefing.category === 'emergenza' ? 'Emergenza' : 'Impianto'}</span>
              <span aria-hidden="true">·</span>
              <StatusLabel status={briefing.status} compact />
            </div>
            <h2
              id="drawer-briefing-title"
              className="mt-1 text-lg font-semibold text-slate-900 leading-snug"
            >
              {briefing.topic}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi pannello"
            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {error && (
            <div className="p-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg">
              {error}
            </div>
          )}
          {feedback && (
            <div className="p-3 text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg">
              {feedback}
            </div>
          )}

          {/* Metadata summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-6 border-b border-slate-200">
            <div className="space-y-1">
              <div className="text-xs text-slate-500 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Data prevista</span>
              </div>
              <p className="text-sm font-medium text-slate-900">
                {formatDateLongIt(briefing.date)}
              </p>
            </div>

            <div className="space-y-1">
              <div className="text-xs text-slate-500 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Orario e luogo</span>
              </div>
              <p className="text-sm font-medium text-slate-900 font-mono tabular-nums">
                {briefing.time}{' '}
                <span className="font-sans font-normal text-slate-600">
                  · {briefing.location}
                </span>
              </p>
            </div>

            <div className="space-y-1">
              <div className="text-xs text-slate-500">Relatore attuale</div>
              <p className="text-sm font-semibold text-slate-900">
                {currentAssignee?.name ?? briefing.currentAssigneeId}
              </p>
              {isSubstituted && (
                <p className="text-xs text-amber-700">
                  Sostituzione autonoma (titolare iniziale: {originalAssignee?.name})
                </p>
              )}
            </div>

            {briefing.status === 'substitution_pending' && proposedSub && (
              <div className="space-y-1">
                <div className="text-xs text-amber-700 font-medium">
                  Sostituto proposto (in attesa risposta)
                </div>
                <p className="text-sm font-semibold text-slate-900">{proposedSub.name}</p>
                {briefing.substitutionReason && (
                  <p className="text-xs text-slate-600">Motivo: {briefing.substitutionReason}</p>
                )}
              </div>
            )}

            {briefing.notes && (
              <div className="sm:col-span-2 space-y-1">
                <div className="text-xs text-slate-500">Note</div>
                <p className="text-sm text-slate-700">{briefing.notes}</p>
              </div>
            )}

            {briefing.status === 'completed' && (
              <div className="sm:col-span-2 p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg space-y-1">
                <div className="text-xs font-medium text-emerald-800 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  <span>
                    Completato il {briefing.completedAt ? formatTimestampIt(briefing.completedAt) : ''}
                  </span>
                </div>
                {briefing.completionNotes && (
                  <p className="text-sm text-emerald-900">{briefing.completionNotes}</p>
                )}
              </div>
            )}
          </div>

          {/* Primary Workflow Controls */}
          {briefing.status !== 'completed' && (
            <div className="space-y-4 pb-6 border-b border-slate-200">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  Azioni Operative
                </h3>
                <button
                  type="button"
                  onClick={handleCopyInvite}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer"
                >
                  {copiedInvite ? (
                    <>
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Messaggio copiato</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copia invito diretto</span>
                    </>
                  )}
                </button>
              </div>

              {briefing.status === 'substitution_pending' && proposedSub && (
                <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-lg space-y-3">
                  <p className="text-sm text-amber-950">
                    <span className="font-semibold">{currentAssignee?.name}</span> ha proposto{' '}
                    <span className="font-semibold">{proposedSub.name}</span> come sostituto senza passare dal coordinatore.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        runAction(
                          () =>
                            onRespond(briefing.id, {
                              action: 'accept_substitution',
                              actorId: proposedSub.id,
                            }),
                          `Sostituzione accettata: ${proposedSub.name} è ora il relatore ufficiale.`
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
                    >
                      <UserCheck className="w-4 h-4" aria-hidden="true" />
                      <span>Accetta sostituzione ({proposedSub.name})</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setMode(mode === 'decline' ? 'idle' : 'decline')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg cursor-pointer"
                    >
                      <span>Rifiuta / Passa ad altro collega</span>
                    </button>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                {briefing.status !== 'confirmed' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runAction(
                        () =>
                          onRespond(briefing.id, {
                            action: 'confirm',
                            actorId:
                              activeUserId === 'coordinatore'
                                ? briefing.currentAssigneeId
                                : activeUserId,
                          }),
                        'Presenza confermata e registrata nel log.'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer"
                  >
                    <UserCheck className="w-4 h-4" aria-hidden="true" />
                    <span>Conferma presenza</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setMode(mode === 'substitute' ? 'idle' : 'substitute')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-amber-800 bg-amber-50 border border-amber-200 hover:bg-amber-100 rounded-lg transition-colors cursor-pointer"
                >
                  <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
                  <span>Non posso · Proponi sostituto</span>
                </button>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    runAction(
                      () => onNotify(briefing.id, activeUserId),
                      'Notifica inviata al destinatario.'
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                >
                  <Bell className="w-4 h-4" aria-hidden="true" />
                  <span>Notifica interessato</span>
                </button>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setMode(mode === 'complete' ? 'idle' : 'complete')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-lg transition-colors cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  <span>Segna come completato</span>
                </button>
              </div>

              {/* Inline Substitute Proposal Form */}
              {mode === 'substitute' && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    runAction(
                      () =>
                        onRespond(briefing.id, {
                          action: 'propose_substitute',
                          actorId:
                            activeUserId === 'coordinatore'
                              ? briefing.currentAssigneeId
                              : activeUserId,
                          substituteId,
                          reason,
                          immediateTransfer,
                        }),
                      immediateTransfer
                        ? 'Sostituzione diretta completata senza passare dal coordinatore.'
                        : 'Proposta inviata direttamente al collega sostituto.'
                    );
                  }}
                  className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3"
                >
                  <div className="text-xs font-semibold text-slate-900">
                    Proponi sostituto autonomo (nessuna approvazione coordinatore richiesta)
                  </div>

                  <div>
                    <label
                      htmlFor="sub-select"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Seleziona collega sostituto
                    </label>
                    <select
                      id="sub-select"
                      value={substituteId}
                      onChange={(e) => setSubstituteId(e.target.value)}
                      className="w-full h-9 px-3 text-sm bg-white border border-slate-200 rounded-lg"
                    >
                      {availableCandidates.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} · {m.specialty}
                          {busyOnDate.has(m.id) ? ' (già impegnato in questa data)' : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="sub-reason"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Motivazione
                    </label>
                    <input
                      id="sub-reason"
                      type="text"
                      maxLength={200}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="Es. Impegno di volo, licenza, servizio fuori sede"
                      className="w-full h-9 px-3 text-sm bg-white border border-slate-200 rounded-lg"
                    />
                  </div>

                  <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={immediateTransfer}
                      onChange={(e) => setImmediateTransfer(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded border-slate-300 text-blue-600"
                    />
                    <span>
                      Sostituzione già concordata verbalmente: riassegna subito il calendario e notifica il collega.
                    </span>
                  </label>

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setMode('idle')}
                      className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-200 rounded-md cursor-pointer"
                    >
                      Annulla
                    </button>
                    <button
                      type="submit"
                      disabled={busy}
                      className="px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md cursor-pointer"
                    >
                      {immediateTransfer ? 'Riassegna subito' : 'Invia proposta al collega'}
                    </button>
                  </div>
                </form>
              )}

              {/* Inline Decline / Forward Form */}
              {mode === 'decline' && proposedSub && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    runAction(
                      () =>
                        onRespond(briefing.id, {
                          action: 'decline_substitution',
                          actorId: proposedSub.id,
                          nextSubstituteId: nextSubstituteId || undefined,
                          reason,
                        }),
                      nextSubstituteId
                        ? 'Richiesta inoltrata direttamente al collega successivo.'
                        : 'Rifiuto registrato; il titolare è stato avvisato.'
                    );
                  }}
                  className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3"
                >
                  <div className="text-xs font-semibold text-slate-900">
                    Rifiuta o inoltra direttamente a un altro collega
                  </div>
                  <div>
                    <label
                      htmlFor="next-sub-select"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Inoltra direttamente a un altro collega (opzionale)
                    </label>
                    <select
                      id="next-sub-select"
                      value={nextSubstituteId}
                      onChange={(e) => setNextSubstituteId(e.target.value)}
                      className="w-full h-9 px-3 text-sm bg-white border border-slate-200 rounded-lg"
                    >
                      <option value="">Rimanda al titolare attuale ({currentAssignee?.name})</option>
                      {availableCandidates
                        .filter((m) => m.id !== proposedSub.id)
                        .map((m) => (
                          <option key={m.id} value={m.id}>
                            Inoltra a {m.name} ({m.specialty})
                          </option>
                        ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="decline-reason"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Motivo
                    </label>
                    <input
                      id="decline-reason"
                      type="text"
                      maxLength={200}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="Es. Turno concomitante"
                      className="w-full h-9 px-3 text-sm bg-white border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setMode('idle')}
                      className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-200 rounded-md cursor-pointer"
                    >
                      Annulla
                    </button>
                    <button
                      type="submit"
                      disabled={busy}
                      className="px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md cursor-pointer"
                    >
                      Conferma invio
                    </button>
                  </div>
                </form>
              )}

              {/* Inline Complete Form */}
              {mode === 'complete' && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    runAction(
                      () =>
                        onComplete(
                          briefing.id,
                          activeUserId === 'coordinatore'
                            ? briefing.currentAssigneeId
                            : activeUserId,
                          completionNotes
                        ),
                      'Briefing completato. Log integrato e notifica al coordinatore aggiornati automaticamente.'
                    );
                  }}
                  className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-lg space-y-3"
                >
                  <div className="text-xs font-semibold text-emerald-950">
                    Registra completamento briefing (aggiorna automaticamente il Log Integrato)
                  </div>
                  <div>
                    <label
                      htmlFor="comp-notes"
                      className="block text-xs font-medium text-emerald-900 mb-1"
                    >
                      Note di fine briefing (opzionale)
                    </label>
                    <textarea
                      id="comp-notes"
                      rows={2}
                      maxLength={400}
                      value={completionNotes}
                      onChange={(e) => setCompletionNotes(e.target.value)}
                      placeholder="Es. Svolto regolarmente con tutto il personale di linea."
                      className="w-full px-3 py-2 text-sm bg-white border border-emerald-200 rounded-lg"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setMode('idle')}
                      className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-emerald-100 rounded-md cursor-pointer"
                    >
                      Annulla
                    </button>
                    <button
                      type="submit"
                      disabled={busy}
                      className="px-3.5 py-1.5 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-md cursor-pointer"
                    >
                      Conferma completamento
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* Briefing Audit Trail */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Cronologia Evento (Log)
            </h3>
            {briefingLogs.length === 0 ? (
              <p className="text-xs text-slate-500">
                Nessun aggiornamento registrato per questo briefing.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                {briefingLogs.map((entry) => (
                  <li key={entry.id} className="p-3 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-slate-900">{entry.summary}</span>
                      <span className="font-mono text-slate-500 tabular-nums shrink-0">
                        {formatTimestampIt(entry.timestamp)}
                      </span>
                    </div>
                    <div className="text-slate-500 flex items-center gap-2">
                      <span>{getLogTypeLabel(entry.eventType)}</span>
                      {entry.details && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{entry.details}</span>
                        </>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Footer Delete Control */}
        <div className="px-6 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-4">
          <div className="text-xs text-slate-500 flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{briefing.location}</span>
          </div>

          {mode !== 'delete' ? (
            <button
              type="button"
              onClick={() => setMode('delete')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-red-700 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Rimuovi evento</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-xs text-red-700 font-medium">Confermi?</span>
              <button
                type="button"
                onClick={() => setMode('idle')}
                className="px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-200 rounded cursor-pointer"
              >
                No
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  await onDelete(briefing.id, activeUserId);
                  onClose();
                }}
                className="px-2.5 py-1 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded cursor-pointer"
              >
                Elimina
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
