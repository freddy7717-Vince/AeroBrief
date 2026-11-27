import { useState } from 'react';
import { Bell, X } from 'lucide-react';
import type { BriefingCategory, Personnel } from '../types';
import type { CreateBriefingPayload } from '../hooks/useBriefingStore';

interface CreateBriefingModalProps {
  personnel: Personnel[];
  activeUserId: string;
  initialDate?: string;
  onClose: () => void;
  onCreate: (payload: CreateBriefingPayload) => Promise<unknown>;
}

export function CreateBriefingModal({
  personnel,
  activeUserId,
  initialDate,
  onClose,
  onCreate,
}: CreateBriefingModalProps) {
  const members = personnel.filter((p) => !p.isCoordinator);
  const [date, setDate] = useState(initialDate || '2026-12-04');
  const [time, setTime] = useState('08:30');
  const [topic, setTopic] = useState('');
  const [category, setCategory] = useState<BriefingCategory>('emergenza');
  const [assigneeId, setAssigneeId] = useState(members[0]?.id || '');
  const [location, setLocation] = useState('Sala Briefing Operazioni');
  const [notes, setNotes] = useState('');
  const [notifyImmediately, setNotifyImmediately] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onCreate({
        date,
        time,
        topic,
        category,
        location,
        notes,
        assigneeId,
        notifyImmediately,
        actorId: activeUserId,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore durante la creazione');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-briefing-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg shadow-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 id="create-briefing-title" className="text-lg font-semibold text-slate-900">
            Nuovo Briefing di Gruppo
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi finestra"
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="br-date" className="block text-xs font-medium text-slate-700 mb-1.5">
                Data
              </label>
              <input
                id="br-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label htmlFor="br-time" className="block text-xs font-medium text-slate-700 mb-1.5">
                Ora
              </label>
              <input
                id="br-time"
                type="time"
                required
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div>
            <label htmlFor="br-topic" className="block text-xs font-medium text-slate-700 mb-1.5">
              Argomento / Emergenza / Impianto
            </label>
            <input
              id="br-topic"
              type="text"
              required
              maxLength={160}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Es. APU BAY FIRE IN FLIGHT oppure Impianto idraulico"
              className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="br-category" className="block text-xs font-medium text-slate-700 mb-1.5">
                Categoria
              </label>
              <select
                id="br-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as BriefingCategory)}
                className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="emergenza">Emergenza</option>
                <option value="impianto">Impianto</option>
              </select>
            </div>

            <div>
              <label htmlFor="br-assignee" className="block text-xs font-medium text-slate-700 mb-1.5">
                Personale interessato
              </label>
              <select
                id="br-assignee"
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.specialty})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="br-location" className="block text-xs font-medium text-slate-700 mb-1.5">
              Luogo / Sala
            </label>
            <input
              id="br-location"
              type="text"
              maxLength={100}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label htmlFor="br-notes" className="block text-xs font-medium text-slate-700 mb-1.5">
              Note operative (opzionale)
            </label>
            <textarea
              id="br-notes"
              rows={2}
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Indicazioni su documentazione, checklist o aula..."
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <label className="flex items-start gap-3 p-3 bg-slate-50 border border-slate-200 rounded-lg cursor-pointer">
            <input
              type="checkbox"
              checked={notifyImmediately}
              onChange={(e) => setNotifyImmediately(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
            />
            <span className="text-sm text-slate-700">
              <span className="font-medium text-slate-900 inline-flex items-center gap-1.5">
                <Bell className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                Notifica subito l'interessato
              </span>
              <span className="block text-xs text-slate-500 mt-0.5">
                Invia la convocazione in tempo reale sul profilo selezionato e registra l'invio nel log.
              </span>
            </span>
          </label>

          <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            >
              Annulla
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
            >
              {submitting ? 'Salvataggio...' : 'Salva e Inserisci'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
