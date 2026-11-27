import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AuditLogEntry, BriefingEvent, Personnel } from '../types';
import {
  formatDateIt,
  formatTimestampIt,
  getLogTypeLabel,
  MONTH_NAMES_IT,
} from '../utils/formatters';

interface AuditLogViewProps {
  logs: AuditLogEntry[];
  briefings: BriefingEvent[];
  personnel: Personnel[];
  onSelectBriefingById: (briefingId: string) => void;
}

type LogFilter = 'all' | 'completed' | 'substitutions' | 'notifications';
type ChartViewMode = 'by_user' | 'monthly_trend';

interface CategoryChartDatum {
  category: string;
  completati: number;
  rimanenti: number;
  totale: number;
  rate: number;
}

interface UserRateDatum {
  name: string;
  shortName: string;
  rate: number;
  completed: number;
  assigned: number;
}

interface MonthlyTrendDatum {
  monthKey: string;
  label: string;
  rate: number;
  completed: number;
  assigned: number;
}

function formatMonthShort(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return ym;
  return `${MONTH_NAMES_IT[m - 1].slice(0, 3)} ${String(y).slice(2)}`;
}

function formatMonthFull(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return ym;
  return `${MONTH_NAMES_IT[m - 1]} ${y}`;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload?: CategoryChartDatum | UserRateDatum | MonthlyTrendDatum;
  }>;
}

function CategoryTooltip({ active, payload }: CustomTooltipProps) {
  const item = payload?.[0]?.payload as CategoryChartDatum | undefined;
  if (!active || !item) return null;
  return (
    <div className="bg-white border border-slate-200 rounded-lg px-3 py-2 shadow-sm text-xs space-y-1">
      <div className="font-semibold text-slate-900">{item.category}</div>
      <div className="text-emerald-700 font-mono tabular-nums">
        Completati: {item.completati} ({item.rate}%)
      </div>
      <div className="text-slate-600 font-mono tabular-nums">
        Da svolgere: {item.rimanenti} · Totale: {item.totale}
      </div>
    </div>
  );
}

function RateTooltip({ active, payload }: CustomTooltipProps) {
  const raw = payload?.[0]?.payload as (UserRateDatum & { label?: string }) | undefined;
  if (!active || !raw) return null;
  const title = raw.name || raw.label || '';
  return (
    <div className="bg-white border border-slate-200 rounded-lg px-3 py-2 shadow-sm text-xs space-y-1">
      <div className="font-semibold text-slate-900">{title}</div>
      <div className="text-blue-700 font-mono tabular-nums">
        Completamento: {raw.rate}%
      </div>
      <div className="text-slate-600 font-mono tabular-nums">
        Svolti: {raw.completed} / {raw.assigned} assegnati
      </div>
    </div>
  );
}

export function AuditLogView({
  logs,
  briefings,
  personnel,
  onSelectBriefingById,
}: AuditLogViewProps) {
  const [filter, setFilter] = useState<LogFilter>('all');
  const [chartMode, setChartMode] = useState<ChartViewMode>('by_user');
  const [selectedMonth, setSelectedMonth] = useState<string>('2026-11');
  const [selectedUserId, setSelectedUserId] = useState<string>('all');

  const members = useMemo(
    () => personnel.filter((p) => !p.isCoordinator),
    [personnel]
  );

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    for (const b of briefings) {
      if (b.date.length >= 7) {
        set.add(b.date.slice(0, 7));
      }
    }
    return Array.from(set).sort();
  }, [briefings]);

  const stats = useMemo(() => {
    const total = briefings.length;
    const completed = briefings.filter((b) => b.status === 'completed').length;
    const substitutions = briefings.filter(
      (b) =>
        b.originalAssigneeId !== b.currentAssigneeId ||
        b.status === 'substitution_pending'
    ).length;
    const upcoming = briefings.filter((b) => b.status !== 'completed').length;
    return { total, completed, substitutions, upcoming };
  }, [briefings]);

  // Chart 1 data: Completed & remaining briefings by category
  const categoryData = useMemo<CategoryChartDatum[]>(() => {
    const emergenze = briefings.filter((b) => b.category === 'emergenza');
    const impianti = briefings.filter((b) => b.category === 'impianto');

    const buildRow = (label: string, list: BriefingEvent[]): CategoryChartDatum => {
      const completati = list.filter((b) => b.status === 'completed').length;
      const totale = list.length;
      const rimanenti = Math.max(0, totale - completati);
      const rate = totale > 0 ? Math.round((completati / totale) * 100) : 0;
      return { category: label, completati, rimanenti, totale, rate };
    };

    return [
      buildRow('Emergenza', emergenze),
      buildRow('Impianto', impianti),
    ];
  }, [briefings]);

  // Chart 2A data: Completion rate (%) per user for selected month (or overall)
  const userRateData = useMemo<UserRateDatum[]>(() => {
    const scoped =
      selectedMonth === 'all'
        ? briefings
        : briefings.filter((b) => b.date.startsWith(selectedMonth));

    const map = new Map<string, { completed: number; assigned: number }>();
    for (const b of scoped) {
      const entry = map.get(b.currentAssigneeId) ?? { completed: 0, assigned: 0 };
      entry.assigned += 1;
      if (b.status === 'completed') {
        entry.completed += 1;
      }
      map.set(b.currentAssigneeId, entry);
    }

    const rows: UserRateDatum[] = [];
    for (const m of members) {
      const counts = map.get(m.id);
      if (!counts || counts.assigned === 0) continue;
      rows.push({
        name: m.name,
        shortName: m.surname,
        completed: counts.completed,
        assigned: counts.assigned,
        rate: Math.round((counts.completed / counts.assigned) * 100),
      });
    }

    return rows.sort((a, b) => b.rate - a.rate || b.completed - a.completed);
  }, [briefings, members, selectedMonth]);

  // Chart 2B data: Monthly completion rate (%) trend for all users or selected user
  const monthlyTrendData = useMemo<MonthlyTrendDatum[]>(() => {
    const scoped =
      selectedUserId === 'all'
        ? briefings
        : briefings.filter((b) => b.currentAssigneeId === selectedUserId);

    const byMonth = new Map<string, { completed: number; assigned: number }>();
    for (const b of scoped) {
      const ym = b.date.slice(0, 7);
      const entry = byMonth.get(ym) ?? { completed: 0, assigned: 0 };
      entry.assigned += 1;
      if (b.status === 'completed') {
        entry.completed += 1;
      }
      byMonth.set(ym, entry);
    }

    return Array.from(byMonth.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([monthKey, counts]) => ({
        monthKey,
        label: formatMonthShort(monthKey),
        completed: counts.completed,
        assigned: counts.assigned,
        rate: counts.assigned > 0 ? Math.round((counts.completed / counts.assigned) * 100) : 0,
      }));
  }, [briefings, selectedUserId]);

  const filteredLogs = useMemo(() => {
    switch (filter) {
      case 'completed':
        return logs.filter((l) => l.eventType === 'completed');
      case 'substitutions':
        return logs.filter((l) =>
          ['substitution_proposed', 'substitution_accepted', 'substitution_declined'].includes(
            l.eventType
          )
        );
      case 'notifications':
        return logs.filter((l) =>
          ['notified', 'confirmed', 'created'].includes(l.eventType)
        );
      default:
        return logs;
    }
  }, [logs, filter]);

  const exportCsv = () => {
    const escapeCsv = (val: string | null | undefined) => {
      const str = (val ?? '').replace(/"/g, '""');
      return `"${str}"`;
    };
    const header = [
      'Timestamp',
      'Tipo Evento',
      'Data Briefing',
      'Argomento',
      'Autore',
      'Destinatario',
      'Riepilogo',
      'Dettagli',
    ].join(',');
    const rows = filteredLogs.map((l) =>
      [
        escapeCsv(formatTimestampIt(l.timestamp)),
        escapeCsv(getLogTypeLabel(l.eventType)),
        escapeCsv(formatDateIt(l.briefingDate)),
        escapeCsv(l.briefingTopic),
        escapeCsv(l.actorName),
        escapeCsv(l.targetName),
        escapeCsv(l.summary),
        escapeCsv(l.details),
      ].join(',')
    );
    const csvContent = [header, ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `aerobrief-log-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* 4-column unboxed KPI strip */}
      <div className="bg-white border border-slate-200 rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Briefing in Calendario</div>
          <div className="mt-1 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {stats.total}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Briefing Completati</div>
          <div className="mt-1 text-2xl font-semibold text-emerald-700 font-mono tabular-nums">
            {stats.completed}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Sostituzioni Autonome</div>
          <div className="mt-1 text-2xl font-semibold text-amber-700 font-mono tabular-nums">
            {stats.substitutions}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Da Svolgere</div>
          <div className="mt-1 text-2xl font-semibold text-blue-700 font-mono tabular-nums">
            {stats.upcoming}
          </div>
        </div>
      </div>

      {/* Recharts Summary Panel */}
      <section
        aria-label="Riepilogo analitico completamento briefing"
        className="bg-white border border-slate-200 rounded-xl grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 overflow-hidden"
      >
        {/* Chart 1: Completed by Category */}
        <div className="lg:col-span-5 p-6 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 font-display">
                Completati per Categoria
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Confronto tra briefing svolti e programmati
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-600 shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600" aria-hidden="true" />
                <span>Completati</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-slate-200" aria-hidden="true" />
                <span>Rimanenti</span>
              </span>
            </div>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={categoryData}
                margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
                barSize={44}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="category"
                  tick={{ fill: '#334155', fontSize: 12 }}
                  axisLine={{ stroke: '#e2e8f0' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<CategoryTooltip />} cursor={{ fill: '#f8fafc' }} />
                <Bar dataKey="completati" stackId="cat" fill="#16a34a" radius={[0, 0, 4, 4]} />
                <Bar dataKey="rimanenti" stackId="cat" fill="#e2e8f0" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="pt-3 border-t border-slate-100 grid grid-cols-2 gap-4 text-xs">
            {categoryData.map((row) => (
              <div key={row.category} className="flex items-center justify-between">
                <span className="text-slate-600 font-medium">{row.category}</span>
                <span className="font-mono tabular-nums text-slate-900">
                  {row.completati}/{row.totale} ({row.rate}%)
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Chart 2: Monthly Completion Rate per User */}
        <div className="lg:col-span-7 p-6 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 font-display">
                Tasso di Completamento Mensile per Utente
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {chartMode === 'by_user'
                  ? 'Percentuale di completamento per ciascun relatore nel periodo'
                  : 'Andamento percentuale mese per mese per il profilo scelto'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="Modalità grafico utenti"
                className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg"
              >
                <button
                  type="button"
                  onClick={() => setChartMode('by_user')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    chartMode === 'by_user'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Per Utente
                </button>
                <button
                  type="button"
                  onClick={() => setChartMode('monthly_trend')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    chartMode === 'monthly_trend'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Trend Mensile
                </button>
              </div>

              {chartMode === 'by_user' ? (
                <select
                  aria-label="Seleziona mese"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="h-8 px-2.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="all">Tutti i mesi</option>
                  {availableMonths.map((ym) => (
                    <option key={ym} value={ym}>
                      {formatMonthFull(ym)}
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  aria-label="Seleziona utente"
                  value={selectedUserId}
                  onChange={(e) => setSelectedUserId(e.target.value)}
                  className="h-8 px-2.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="all">Tutti gli utenti</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          <div className="h-64 w-full">
            {chartMode === 'by_user' ? (
              userRateData.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-slate-500">
                  Nessun briefing programmato per il mese selezionato.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={userRateData}
                    margin={{ top: 8, right: 8, left: -16, bottom: 24 }}
                    barSize={24}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis
                      dataKey="shortName"
                      interval={0}
                      angle={-30}
                      textAnchor="end"
                      height={48}
                      tick={{ fill: '#334155', fontSize: 10 }}
                      axisLine={{ stroke: '#e2e8f0' }}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[0, 100]}
                      tickFormatter={(v) => `${v}%`}
                      tick={{ fill: '#64748b', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip content={<RateTooltip />} cursor={{ fill: '#f8fafc' }} />
                    <Bar dataKey="rate" radius={[4, 4, 0, 0]}>
                      {userRateData.map((entry) => (
                        <Cell
                          key={entry.name}
                          fill={entry.rate === 100 ? '#16a34a' : entry.rate > 0 ? '#1d4ed8' : '#cbd5e1'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )
            ) : monthlyTrendData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500">
                Nessun dato mensile disponibile per l'utente selezionato.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={monthlyTrendData}
                  margin={{ top: 8, right: 8, left: -16, bottom: 12 }}
                  barSize={24}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#334155', fontSize: 11 }}
                    axisLine={{ stroke: '#e2e8f0' }}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tickFormatter={(v) => `${v}%`}
                    tick={{ fill: '#64748b', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<RateTooltip />} cursor={{ fill: '#f8fafc' }} />
                  <Bar dataKey="rate" radius={[4, 4, 0, 0]}>
                    {monthlyTrendData.map((entry) => (
                      <Cell
                        key={entry.monthKey}
                        fill={entry.rate === 100 ? '#16a34a' : entry.rate > 0 ? '#1d4ed8' : '#cbd5e1'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </section>

      {/* Main Audit Log Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-lg font-semibold text-slate-900 font-display">
              Log Integrato Automatico
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Registro in tempo reale di completamenti, sostituzioni autonome tra colleghi e notifiche.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              role="group"
              aria-label="Filtra eventi del log"
              className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
            >
              {(
                [
                  { id: 'all', label: 'Tutti' },
                  { id: 'completed', label: 'Completamenti' },
                  { id: 'substitutions', label: 'Sostituzioni' },
                  { id: 'notifications', label: 'Notifiche & Conferme' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    filter === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Esporta CSV</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          {filteredLogs.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Nessuna voce presente nel log per il filtro selezionato.
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Data / Ora Log</th>
                  <th className="py-3 px-4">Evento</th>
                  <th className="py-3 px-4">Data Briefing</th>
                  <th className="py-3 px-4">Aggiornamento</th>
                  <th className="py-3 px-4">Dettagli</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredLogs.map((entry) => {
                  const isCompleted = entry.eventType === 'completed';
                  const isSub =
                    entry.eventType === 'substitution_accepted' ||
                    entry.eventType === 'substitution_proposed';
                  return (
                    <tr
                      key={entry.id}
                      onClick={() => onSelectBriefingById(entry.briefingId)}
                      className="hover:bg-slate-50 cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-500 whitespace-nowrap">
                        {formatTimestampIt(entry.timestamp)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`text-xs font-medium ${
                            isCompleted
                              ? 'text-emerald-700'
                              : isSub
                                ? 'text-amber-700'
                                : 'text-slate-700'
                          }`}
                        >
                          {getLogTypeLabel(entry.eventType)}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                        {formatDateIt(entry.briefingDate)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{entry.summary}</div>
                        <div className="text-xs text-slate-500 truncate max-w-md">
                          {entry.briefingTopic}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 max-w-sm">
                        {entry.details || '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
