import { Search, Share2, UserCheck } from 'lucide-react';
import type { BriefingCategory, Personnel } from '../types';

interface WorkspaceBarProps {
  personnel: Personnel[];
  activeUserId: string;
  onSelectUser: (id: string) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  categoryFilter: 'all' | BriefingCategory;
  onCategoryFilterChange: (value: 'all' | BriefingCategory) => void;
  onOpenShare: () => void;
}

export function WorkspaceBar({
  personnel,
  activeUserId,
  onSelectUser,
  searchQuery,
  onSearchChange,
  categoryFilter,
  onCategoryFilterChange,
  onOpenShare,
}: WorkspaceBarProps) {
  const coordinator = personnel.find((p) => p.isCoordinator);
  const members = personnel.filter((p) => !p.isCoordinator);

  return (
    <div className="bg-slate-50 border-b border-slate-200">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <label
            htmlFor="active-profile-select"
            className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 whitespace-nowrap"
          >
            <UserCheck className="w-4 h-4 text-slate-500" aria-hidden="true" />
            <span>Profilo attivo:</span>
          </label>
          <select
            id="active-profile-select"
            value={activeUserId}
            onChange={(e) => onSelectUser(e.target.value)}
            className="h-9 px-3 text-sm font-medium text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            {coordinator && (
              <option value={coordinator.id}>{coordinator.name} (Gestione)</option>
            )}
            <optgroup label="Personale Briefing">
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} · {m.specialty}
                </option>
              ))}
            </optgroup>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Cerca argomento o nome..."
              aria-label="Cerca briefing per argomento o nominativo"
              className="h-9 pl-9 pr-3 w-56 sm:w-64 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div
            role="group"
            aria-label="Filtra per tipologia"
            className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg"
          >
            {(
              [
                { id: 'all', label: 'Tutti' },
                { id: 'emergenza', label: 'Emergenza' },
                { id: 'impianto', label: 'Impianto' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onCategoryFilterChange(opt.id)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  categoryFilter === opt.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onOpenShare}
            className="inline-flex items-center gap-2 h-9 px-3.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <Share2 className="w-4 h-4 text-slate-500" aria-hidden="true" />
            <span>Condividi Web App</span>
          </button>
        </div>
      </div>
    </div>
  );
}
