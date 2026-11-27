import { Plus } from 'lucide-react';

export type ActiveTab = 'calendar' | 'notifications' | 'log' | 'personnel';

interface TopBarProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  unreadCount: number;
  onNewBriefing: () => void;
}

export function TopBar({
  activeTab,
  onTabChange,
  unreadCount,
  onNewBriefing,
}: TopBarProps) {
  const navItems: { id: ActiveTab; label: string }[] = [
    { id: 'calendar', label: 'Calendario' },
    {
      id: 'notifications',
      label: unreadCount > 0 ? `Notifiche (${unreadCount})` : 'Notifiche',
    },
    { id: 'log', label: 'Log Integrato' },
    { id: 'personnel', label: 'Personale' },
  ];

  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => onTabChange('calendar')}
          className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 font-display focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
        >
          AeroBrief
        </button>

        <nav
          aria-label="Navigazione principale"
          className="flex items-center gap-5 sm:gap-7 overflow-x-auto"
        >
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded ${
                  isActive
                    ? 'text-blue-700'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[13px] h-0.5 bg-blue-700"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={onNewBriefing}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Nuovo Briefing</span>
          </button>
        </div>
      </div>
    </header>
  );
}
