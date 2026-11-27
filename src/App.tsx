import { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, X } from 'lucide-react';
import { TopBar, type ActiveTab } from './components/TopBar';
import { WorkspaceBar } from './components/WorkspaceBar';
import { CalendarView } from './components/CalendarView';
import { NotificationsView } from './components/NotificationsView';
import { AuditLogView } from './components/AuditLogView';
import { PersonnelView } from './components/PersonnelView';
import { BriefingDetailDrawer } from './components/BriefingDetailDrawer';
import { CreateBriefingModal } from './components/CreateBriefingModal';
import { ShareModal } from './components/ShareModal';
import { useBriefingStore } from './hooks/useBriefingStore';
import type { AppNotification, BriefingCategory } from './types';

export default function App() {
  const {
    state,
    loading,
    error,
    activeUserId,
    setActiveUserId,
    refresh,
    createBriefing,
    notifyBriefing,
    respondBriefing,
    completeBriefing,
    deleteBriefing,
    addPersonnel,
    markNotificationsRead,
    sendDailyDigest,
    updateDailyDigestSettings,
  } = useBriefingStore();

  const [activeTab, setActiveTab] = useState<ActiveTab>('calendar');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | BriefingCategory>('all');
  const [selectedBriefingId, setSelectedBriefingId] = useState<string | null>(null);
  const [drawerInitialMode, setDrawerInitialMode] = useState<'idle' | 'substitute'>('idle');
  const [createInitialDate, setCreateInitialDate] = useState<string | undefined>(undefined);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [liveToast, setLiveToast] = useState<AppNotification | null>(null);

  const lastSeenNotifIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!state || state.notifications.length === 0) return;
    const latest = state.notifications[0];
    if (lastSeenNotifIdRef.current === null) {
      lastSeenNotifIdRef.current = latest.id;
      return;
    }
    if (latest.id !== lastSeenNotifIdRef.current) {
      lastSeenNotifIdRef.current = latest.id;
      setLiveToast(latest);
      const timer = window.setTimeout(() => {
        setLiveToast((curr) => (curr?.id === latest.id ? null : curr));
      }, 9000);
      return () => window.clearTimeout(timer);
    }
  }, [state]);

  const personMap = useMemo(() => {
    const map = new Map<string, string>();
    if (state) {
      for (const p of state.personnel) {
        map.set(p.id, p.name);
      }
    }
    return map;
  }, [state]);

  const filteredBriefings = useMemo(() => {
    if (!state) return [];
    const q = searchQuery.trim().toLowerCase();
    return state.briefings.filter((b) => {
      if (categoryFilter !== 'all' && b.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      const speakerName = (personMap.get(b.currentAssigneeId) ?? '').toLowerCase();
      const origName = (personMap.get(b.originalAssigneeId) ?? '').toLowerCase();
      return (
        b.topic.toLowerCase().includes(q) ||
        speakerName.includes(q) ||
        origName.includes(q) ||
        b.date.includes(q)
      );
    });
  }, [state, searchQuery, categoryFilter, personMap]);

  const unreadCount = useMemo(() => {
    if (!state) return 0;
    return state.notifications.filter(
      (n) => n.recipientId === activeUserId && !n.read
    ).length;
  }, [state, activeUserId]);

  const selectedBriefing = useMemo(() => {
    if (!state || !selectedBriefingId) return null;
    return state.briefings.find((b) => b.id === selectedBriefingId) ?? null;
  }, [state, selectedBriefingId]);

  const openBriefingDetails = (id: string) => {
    setDrawerInitialMode('idle');
    setSelectedBriefingId(id);
  };

  const openNominateSubstitute = (id: string) => {
    setDrawerInitialMode('substitute');
    setSelectedBriefingId(id);
  };

  if (loading && !state) {
    return (
      <div className="min-h-screen bg-slate-50">
        <div className="h-16 bg-white border-b border-slate-200" />
        <div className="max-w-[1440px] mx-auto px-6 py-8 space-y-6">
          <div className="h-10 w-72 bg-slate-200/70 rounded-lg animate-pulse" />
          <div className="h-[520px] bg-white border border-slate-200 rounded-xl animate-pulse" />
        </div>
      </div>
    );
  }

  if (error && !state) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 max-w-md w-full space-y-4">
          <h1 className="text-lg font-semibold text-slate-900">
            Impossibile caricare il calendario
          </h1>
          <p className="text-sm text-slate-600">{error}</p>
          <button
            type="button"
            onClick={refresh}
            className="px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
          >
            Riprova connessione
          </button>
        </div>
      </div>
    );
  }

  if (!state) return null;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <TopBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        unreadCount={unreadCount}
        onNewBriefing={() => {
          setCreateInitialDate(undefined);
          setShowCreateModal(true);
        }}
      />

      <WorkspaceBar
        personnel={state.personnel}
        activeUserId={activeUserId}
        onSelectUser={setActiveUserId}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        categoryFilter={categoryFilter}
        onCategoryFilterChange={setCategoryFilter}
        onOpenShare={() => setShowShareModal(true)}
      />

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6">
        {activeTab === 'calendar' && (
          <CalendarView
            briefings={filteredBriefings}
            personnel={state.personnel}
            notifications={state.notifications}
            logs={state.logs}
            activeUserId={activeUserId}
            onSelectBriefing={(b) => openBriefingDetails(b.id)}
            onNominateSubstitute={(b) => openNominateSubstitute(b.id)}
            onCreateOnDate={(isoDate) => {
              setCreateInitialDate(isoDate);
              setShowCreateModal(true);
            }}
            onNavigateTab={(t) => setActiveTab(t)}
          />
        )}

        {activeTab === 'notifications' && (
          <NotificationsView
            notifications={state.notifications}
            briefings={state.briefings}
            personnel={state.personnel}
            dailyDigest={state.dailyDigest}
            activeUserId={activeUserId}
            onSelectBriefing={(b) => openBriefingDetails(b.id)}
            onNominateSubstitute={(b) => openNominateSubstitute(b.id)}
            onMarkRead={markNotificationsRead}
            onRespond={respondBriefing}
            onComplete={completeBriefing}
            onSendDailyDigest={sendDailyDigest}
            onUpdateDigestSettings={updateDailyDigestSettings}
          />
        )}

        {activeTab === 'log' && (
          <AuditLogView
            logs={state.logs}
            briefings={state.briefings}
            personnel={state.personnel}
            onSelectBriefingById={(id) => openBriefingDetails(id)}
          />
        )}

        {activeTab === 'personnel' && (
          <PersonnelView
            personnel={state.personnel}
            briefings={state.briefings}
            activeUserId={activeUserId}
            onSwitchUser={(id) => {
              setActiveUserId(id);
              setActiveTab('calendar');
            }}
            onAddPersonnel={addPersonnel}
          />
        )}
      </main>

      {selectedBriefing && (
        <BriefingDetailDrawer
          briefing={selectedBriefing}
          allBriefings={state.briefings}
          personnel={state.personnel}
          logs={state.logs}
          activeUserId={activeUserId}
          initialMode={drawerInitialMode}
          onClose={() => setSelectedBriefingId(null)}
          onNotify={notifyBriefing}
          onRespond={respondBriefing}
          onComplete={completeBriefing}
          onDelete={deleteBriefing}
        />
      )}

      {showCreateModal && (
        <CreateBriefingModal
          personnel={state.personnel}
          activeUserId={activeUserId}
          initialDate={createInitialDate}
          onClose={() => setShowCreateModal(false)}
          onCreate={createBriefing}
        />
      )}

      {showShareModal && (
        <ShareModal
          personnel={state.personnel}
          onClose={() => setShowShareModal(false)}
        />
      )}

      {/* Live Notification Toast */}
      {liveToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-[60] w-full max-w-sm bg-white border border-slate-200 rounded-xl shadow-lg p-4 space-y-2"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-blue-700">
              <Bell className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                Notifica per {personMap.get(liveToast.recipientId) ?? liveToast.recipientId}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setLiveToast(null)}
              aria-label="Chiudi notifica"
              className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="text-sm font-semibold text-slate-900">{liveToast.title}</div>
          <p className="text-xs text-slate-600 leading-relaxed">{liveToast.message}</p>
          <div className="pt-1 flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setActiveUserId(liveToast.recipientId);
                setActiveTab('notifications');
                setLiveToast(null);
              }}
              className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
            >
              Apri notifica come destinatario →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
