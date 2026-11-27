import { useMemo, useState } from 'react';
import { Check, Copy, Plus, UserPlus } from 'lucide-react';
import type { BriefingEvent, Personnel } from '../types';
import { buildShareUrl } from '../utils/formatters';

interface PersonnelViewProps {
  personnel: Personnel[];
  briefings: BriefingEvent[];
  activeUserId: string;
  onSwitchUser: (id: string) => void;
  onAddPersonnel: (
    rank: string,
    surname: string,
    specialty: 'Emergenze' | 'Impianti'
  ) => Promise<unknown>;
}

export function PersonnelView({
  personnel,
  briefings,
  activeUserId,
  onSwitchUser,
  onAddPersonnel,
}: PersonnelViewProps) {
  const [showAdd, setShowAdd] = useState(false);
  const [rank, setRank] = useState('CAP.');
  const [surname, setSurname] = useState('');
  const [specialty, setSpecialty] = useState<'Emergenze' | 'Impianti'>('Emergenze');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const members = useMemo(
    () => personnel.filter((p) => !p.isCoordinator),
    [personnel]
  );

  const statsByPerson = useMemo(() => {
    const map = new Map<
      string,
      { assigned: number; completed: number; substitutedIn: number }
    >();
    for (const m of members) {
      map.set(m.id, { assigned: 0, completed: 0, substitutedIn: 0 });
    }
    for (const b of briefings) {
      const s = map.get(b.currentAssigneeId);
      if (s) {
        s.assigned += 1;
        if (b.status === 'completed') s.completed += 1;
        if (b.originalAssigneeId !== b.currentAssigneeId) s.substitutedIn += 1;
      }
    }
    return map;
  }, [members, briefings]);

  const handleCopyPersonalLink = async (id: string) => {
    try {
      await navigator.clipboard.writeText(buildShareUrl(id));
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onAddPersonnel(rank, surname, specialty);
      setSurname('');
      setShowAdd(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore aggiunta nominativo');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold text-slate-900 font-display">
            Personale Abilitato ({members.length})
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Elenco nominativo estratto dal calendario ufficiale. Condividi il link personale o cambia profilo attivo.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
        >
          <UserPlus className="w-4 h-4" aria-hidden="true" />
          <span>Aggiungi nominativo</span>
        </button>
      </div>

      {showAdd && (
        <form
          onSubmit={handleAdd}
          className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-end gap-3"
        >
          <div>
            <label htmlFor="new-rank" className="block text-xs font-medium text-slate-700 mb-1">
              Grado
            </label>
            <input
              id="new-rank"
              type="text"
              required
              maxLength={20}
              value={rank}
              onChange={(e) => setRank(e.target.value)}
              placeholder="Es. CAP."
              className="h-9 w-28 px-3 text-sm bg-white border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="new-surname" className="block text-xs font-medium text-slate-700 mb-1">
              Cognome
            </label>
            <input
              id="new-surname"
              type="text"
              required
              maxLength={50}
              value={surname}
              onChange={(e) => setSurname(e.target.value)}
              placeholder="Es. ROSSI"
              className="h-9 w-48 px-3 text-sm bg-white border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label htmlFor="new-spec" className="block text-xs font-medium text-slate-700 mb-1">
              Area Briefing
            </label>
            <select
              id="new-spec"
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value as 'Emergenze' | 'Impianti')}
              className="h-9 px-3 text-sm bg-white border border-slate-200 rounded-lg"
            >
              <option value="Emergenze">Emergenze</option>
              <option value="Impianti">Impianti</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Aggiungi</span>
          </button>
          {error && <span className="text-xs text-red-700">{error}</span>}
        </form>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
              <th className="py-3 px-4">Nominativo</th>
              <th className="py-3 px-4">Area</th>
              <th className="py-3 px-4 text-right">Assegnati</th>
              <th className="py-3 px-4 text-right">Completati</th>
              <th className="py-3 px-4 text-right">Sostituzioni</th>
              <th className="py-3 px-4 text-right">Azioni</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {members.map((m) => {
              const s = statsByPerson.get(m.id) ?? {
                assigned: 0,
                completed: 0,
                substitutedIn: 0,
              };
              const isActive = activeUserId === m.id;
              return (
                <tr key={m.id} className={isActive ? 'bg-blue-50/40' : 'hover:bg-slate-50'}>
                  <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                    {m.name}
                    {isActive && (
                      <span className="ml-2 text-xs font-normal text-blue-700">
                        · Profilo attivo
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                    {m.specialty}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                    {s.assigned}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700">
                    {s.completed}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-700">
                    {s.substitutedIn}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onSwitchUser(m.id)}
                        className="px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50 rounded-md cursor-pointer"
                      >
                        Usa profilo
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopyPersonalLink(m.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-md cursor-pointer"
                      >
                        {copiedId === m.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                            <span>Copiato</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Copia link</span>
                          </>
                        )}
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
