import { useCallback, useEffect, useRef, useState } from 'react';
import type { AppState, BriefingCategory } from '../types';

const PROFILE_STORAGE_KEY = 'aerobrief_active_user_id';

export interface CreateBriefingPayload {
  date: string;
  time: string;
  topic: string;
  category: BriefingCategory;
  location: string;
  notes?: string;
  assigneeId: string;
  notifyImmediately: boolean;
  actorId: string;
}

export interface RespondBriefingPayload {
  action: 'confirm' | 'propose_substitute' | 'accept_substitution' | 'decline_substitution';
  actorId: string;
  substituteId?: string;
  nextSubstituteId?: string;
  reason?: string;
  immediateTransfer?: boolean;
}

export function useBriefingStore() {
  const [state, setState] = useState<AppState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [wsConnected, setWsConnected] = useState(false);

  const [activeUserId, setActiveUserIdState] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const fromUrl = params.get('utente');
      if (fromUrl) {
        sessionStorage.setItem(PROFILE_STORAGE_KEY, fromUrl);
        return fromUrl;
      }
      const saved = sessionStorage.getItem(PROFILE_STORAGE_KEY);
      if (saved) return saved;
    }
    return 'coordinatore';
  });

  const setActiveUserId = useCallback((id: string) => {
    setActiveUserIdState(id);
    if (typeof window !== 'undefined') {
      sessionStorage.setItem(PROFILE_STORAGE_KEY, id);
      const url = new URL(window.location.href);
      if (id === 'coordinatore') {
        url.searchParams.delete('utente');
      } else {
        url.searchParams.set('utente', id);
      }
      window.history.replaceState({}, '', url.toString());
    }
  }, []);

  const fetchState = useCallback(async () => {
    try {
      const res = await fetch('/api/state');
      if (!res.ok) throw new Error('Errore nel caricamento del calendario');
      const data = (await res.json()) as AppState;
      setState(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connessione al server non riuscita');
    } finally {
      setLoading(false);
    }
  }, []);

  const reconnectTimerRef = useRef<number | null>(null);

  useEffect(() => {
    fetchState();

    let ws: WebSocket | null = null;
    let disposed = false;

    const connectWs = () => {
      if (disposed || typeof window === 'undefined') return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws`;
      ws = new WebSocket(wsUrl);

      ws.onopen = () => {
        setWsConnected(true);
      };

      ws.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data);
          if (parsed?.state) {
            setState(parsed.state as AppState);
          }
        } catch {
          // Ignore malformed ws messages
        }
      };

      ws.onclose = () => {
        setWsConnected(false);
        if (!disposed) {
          reconnectTimerRef.current = window.setTimeout(connectWs, 3000);
        }
      };

      ws.onerror = () => {
        ws?.close();
      };
    };

    connectWs();

    // Periodic fallback sync in case proxies buffer WebSocket frames
    const pollId = window.setInterval(() => {
      fetchState();
    }, 20000);

    return () => {
      disposed = true;
      window.clearInterval(pollId);
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      ws?.close();
    };
  }, [fetchState]);

  const postJson = useCallback(async <T,>(url: string, body?: unknown, method = 'POST'): Promise<T> => {
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error || 'Operazione non riuscita');
    }
    if (data?.state) {
      setState(data.state as AppState);
    }
    return data as T;
  }, []);

  const createBriefing = useCallback(
    (payload: CreateBriefingPayload) => postJson('/api/briefings', payload),
    [postJson]
  );

  const notifyBriefing = useCallback(
    (briefingId: string, actorId: string, message?: string) =>
      postJson(`/api/briefings/${encodeURIComponent(briefingId)}/notify`, { actorId, message }),
    [postJson]
  );

  const respondBriefing = useCallback(
    (briefingId: string, payload: RespondBriefingPayload) =>
      postJson(`/api/briefings/${encodeURIComponent(briefingId)}/respond`, payload),
    [postJson]
  );

  const completeBriefing = useCallback(
    (briefingId: string, actorId: string, completionNotes?: string) =>
      postJson(`/api/briefings/${encodeURIComponent(briefingId)}/complete`, {
        actorId,
        completionNotes,
      }),
    [postJson]
  );

  const deleteBriefing = useCallback(
    (briefingId: string, actorId: string) =>
      postJson(`/api/briefings/${encodeURIComponent(briefingId)}?actorId=${encodeURIComponent(actorId)}`, undefined, 'DELETE'),
    [postJson]
  );

  const addPersonnel = useCallback(
    (rank: string, surname: string, specialty: 'Emergenze' | 'Impianti') =>
      postJson('/api/personnel', { rank, surname, specialty }),
    [postJson]
  );

  const markNotificationsRead = useCallback(
    (recipientId: string, notificationId?: string) =>
      postJson('/api/notifications/read', { recipientId, notificationId }),
    [postJson]
  );

  const sendDailyDigest = useCallback(
    (options?: { targetDate?: string; actorId?: string; force?: boolean }) =>
      postJson<{ sentCount: number; targetDate: string; recipients: string[] }>(
        '/api/notifications/daily-digest',
        options ?? {}
      ),
    [postJson]
  );

  const updateDailyDigestSettings = useCallback(
    (enabled: boolean, sendHour: number) =>
      postJson('/api/notifications/daily-digest/settings', { enabled, sendHour }),
    [postJson]
  );

  return {
    state,
    loading,
    error,
    wsConnected,
    activeUserId,
    setActiveUserId,
    refresh: fetchState,
    createBriefing,
    notifyBriefing,
    respondBriefing,
    completeBriefing,
    deleteBriefing,
    addPersonnel,
    markNotificationsRead,
    sendDailyDigest,
    updateDailyDigestSettings,
  };
}
