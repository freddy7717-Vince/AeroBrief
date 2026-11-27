import express from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import { buildInitialState, COORDINATOR_ID } from './server/seedData.ts';
import type {
  AppNotification,
  AppState,
  AuditLogEntry,
  BriefingCategory,
  BriefingEvent,
  Personnel,
} from './src/types.ts';

const PORT = 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'briefings-store.json');

function normalizeState(parsed: AppState): AppState {
  if (!parsed.dailyDigest) {
    parsed.dailyDigest = {
      enabled: true,
      sendHour: 8,
      lastRunDate: null,
      lastRunAt: null,
      lastSentCount: 0,
    };
  }
  return parsed;
}

function ensureStoreFile(): AppState {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    const initial = normalizeState(buildInitialState());
    fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as AppState;
    if (!parsed || !Array.isArray(parsed.briefings) || !Array.isArray(parsed.personnel)) {
      throw new Error('Invalid store format');
    }
    return normalizeState(parsed);
  } catch {
    const fallback = normalizeState(buildInitialState());
    fs.writeFileSync(STORE_PATH, JSON.stringify(fallback, null, 2), 'utf8');
    return fallback;
  }
}

let state: AppState = ensureStoreFile();

function persistState() {
  state.updatedAt = new Date().toISOString();
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

function makeId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

function sanitizeStr(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function formatDateIt(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function getPerson(id: string): Personnel | undefined {
  return state.personnel.find((p) => p.id === id);
}

function appendLog(entry: Omit<AuditLogEntry, 'id' | 'timestamp'> & { timestamp?: string }) {
  const log: AuditLogEntry = {
    ...entry,
    id: makeId('log'),
    timestamp: entry.timestamp ?? new Date().toISOString(),
  };
  state.logs.unshift(log);
  if (state.logs.length > 500) {
    state.logs = state.logs.slice(0, 500);
  }
  return log;
}

function pushNotification(notif: Omit<AppNotification, 'id' | 'createdAt' | 'read' | 'resolved'>) {
  const item: AppNotification = {
    ...notif,
    id: makeId('notif'),
    read: false,
    resolved: false,
    createdAt: new Date().toISOString(),
  };
  state.notifications.unshift(item);
  if (state.notifications.length > 300) {
    state.notifications = state.notifications.slice(0, 300);
  }
  return item;
}

function resolveBriefingNotificationsFor(briefingId: string, recipientId?: string) {
  for (const n of state.notifications) {
    if (n.briefingId === briefingId && (!recipientId || n.recipientId === recipientId)) {
      n.resolved = true;
      n.read = true;
    }
  }
}

const app = express();
app.use(express.json({ limit: '256kb' }));

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

function broadcastState(eventName: string, detail?: Record<string, unknown>) {
  const payload = JSON.stringify({
    type: eventName,
    detail: detail ?? null,
    state,
  });
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  }
}

wss.on('connection', (socket) => {
  socket.send(JSON.stringify({ type: 'state:init', state }));
});

// Health & State routes
app.get('/api/state', (_req, res) => {
  res.json(state);
});

// Create a new briefing event & optionally notify assignee immediately
app.post('/api/briefings', (req, res) => {
  const date = sanitizeStr(req.body?.date, 10);
  const time = sanitizeStr(req.body?.time, 5) || '08:30';
  const topic = sanitizeStr(req.body?.topic, 160);
  const rawCategory = sanitizeStr(req.body?.category, 20);
  const category: BriefingCategory = rawCategory === 'impianto' ? 'impianto' : 'emergenza';
  const location = sanitizeStr(req.body?.location, 100) || 'Sala Briefing Operazioni';
  const notes = sanitizeStr(req.body?.notes, 500);
  const assigneeId = sanitizeStr(req.body?.assigneeId, 64);
  const actorId = sanitizeStr(req.body?.actorId, 64) || COORDINATOR_ID;
  const notifyImmediately = req.body?.notifyImmediately !== false;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    res.status(400).json({ error: 'Data non valida (formato richiesto YYYY-MM-DD).' });
    return;
  }
  if (!topic) {
    res.status(400).json({ error: 'Inserisci argomento o titolo del briefing.' });
    return;
  }
  const assignee = getPerson(assigneeId);
  if (!assignee || assignee.isCoordinator) {
    res.status(400).json({ error: 'Seleziona un membro del personale valido.' });
    return;
  }
  const actor = getPerson(actorId) ?? getPerson(COORDINATOR_ID)!;

  const now = new Date().toISOString();
  const briefing: BriefingEvent = {
    id: makeId('br'),
    date,
    time: /^\d{2}:\d{2}$/.test(time) ? time : '08:30',
    topic,
    category,
    location,
    notes: notes || undefined,
    originalAssigneeId: assignee.id,
    currentAssigneeId: assignee.id,
    proposedSubstituteId: null,
    substitutionReason: null,
    status: notifyImmediately ? 'notified' : 'scheduled',
    notifiedAt: notifyImmediately ? now : null,
    confirmedAt: null,
    completedAt: null,
    completedById: null,
    completionNotes: null,
    createdAt: now,
    updatedAt: now,
  };

  state.briefings.push(briefing);
  state.briefings.sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));

  appendLog({
    briefingId: briefing.id,
    briefingDate: briefing.date,
    briefingTopic: briefing.topic,
    eventType: 'created',
    actorId: actor.id,
    actorName: actor.name,
    targetId: assignee.id,
    targetName: assignee.name,
    summary: `Briefing inserito per ${assignee.name}`,
    details: `${formatDateIt(briefing.date)} alle ${briefing.time} · ${briefing.location}`,
    timestamp: now,
  });

  if (notifyImmediately) {
    pushNotification({
      recipientId: assignee.id,
      briefingId: briefing.id,
      type: 'assignment',
      title: `Nuovo Briefing · ${formatDateIt(briefing.date)}`,
      message: `Sei stato assegnato al briefing "${briefing.topic}" alle ore ${briefing.time} (${briefing.location}). Conferma la presenza o proponi autonomamente un sostituto.`,
    });

    appendLog({
      briefingId: briefing.id,
      briefingDate: briefing.date,
      briefingTopic: briefing.topic,
      eventType: 'notified',
      actorId: actor.id,
      actorName: actor.name,
      targetId: assignee.id,
      targetName: assignee.name,
      summary: `Notifica inviata a ${assignee.name}`,
      details: 'Convocazione diretta inviata alla creazione evento.',
      timestamp: now,
    });
  }

  persistState();
  broadcastState('briefing:created', { briefingId: briefing.id });
  res.status(201).json({ briefing, state });
});

// Send or resend notification to assignee (or proposed substitute)
app.post('/api/briefings/:id/notify', (req, res) => {
  const briefing = state.briefings.find((b) => b.id === req.params.id);
  if (!briefing) {
    res.status(404).json({ error: 'Briefing non trovato.' });
    return;
  }
  if (briefing.status === 'completed') {
    res.status(400).json({ error: 'Il briefing è già stato completato.' });
    return;
  }

  const actorId = sanitizeStr(req.body?.actorId, 64) || COORDINATOR_ID;
  const customMessage = sanitizeStr(req.body?.message, 300);
  const actor = getPerson(actorId) ?? getPerson(COORDINATOR_ID)!;

  const targetId =
    briefing.status === 'substitution_pending' && briefing.proposedSubstituteId
      ? briefing.proposedSubstituteId
      : briefing.currentAssigneeId;
  const target = getPerson(targetId);
  if (!target) {
    res.status(400).json({ error: 'Destinatario non valido.' });
    return;
  }

  const now = new Date().toISOString();
  briefing.notifiedAt = now;
  if (briefing.status === 'scheduled') {
    briefing.status = 'notified';
  }
  briefing.updatedAt = now;

  pushNotification({
    recipientId: target.id,
    briefingId: briefing.id,
    type: briefing.status === 'substitution_pending' ? 'substitution_request' : 'assignment',
    title:
      briefing.status === 'substitution_pending'
        ? `Richiesta Sostituzione · ${formatDateIt(briefing.date)}`
        : `Promemoria Briefing · ${formatDateIt(briefing.date)}`,
    message:
      customMessage ||
      `Sei convocato per il briefing "${briefing.topic}" del ${formatDateIt(briefing.date)} ore ${briefing.time} (${briefing.location}).`,
  });

  appendLog({
    briefingId: briefing.id,
    briefingDate: briefing.date,
    briefingTopic: briefing.topic,
    eventType: 'notified',
    actorId: actor.id,
    actorName: actor.name,
    targetId: target.id,
    targetName: target.name,
    summary: `Notifica inviata a ${target.name}`,
    details: customMessage || `Promemoria briefing per il ${formatDateIt(briefing.date)}`,
    timestamp: now,
  });

  persistState();
  broadcastState('briefing:notified', { briefingId: briefing.id });
  res.json({ briefing, state });
});

// Assignee or substitute responds autonomously (confirm / propose substitute / accept / decline)
app.post('/api/briefings/:id/respond', (req, res) => {
  const briefing = state.briefings.find((b) => b.id === req.params.id);
  if (!briefing) {
    res.status(404).json({ error: 'Briefing non trovato.' });
    return;
  }
  if (briefing.status === 'completed') {
    res.status(400).json({ error: 'Il briefing è già completato.' });
    return;
  }

  const action = sanitizeStr(req.body?.action, 40);
  const actorId = sanitizeStr(req.body?.actorId, 64) || briefing.currentAssigneeId;
  const actor = getPerson(actorId);
  if (!actor) {
    res.status(400).json({ error: 'Utente non riconosciuto.' });
    return;
  }

  const now = new Date().toISOString();

  if (action === 'confirm') {
    briefing.status = 'confirmed';
    briefing.confirmedAt = now;
    briefing.proposedSubstituteId = null;
    briefing.updatedAt = now;
    resolveBriefingNotificationsFor(briefing.id, briefing.currentAssigneeId);

    appendLog({
      briefingId: briefing.id,
      briefingDate: briefing.date,
      briefingTopic: briefing.topic,
      eventType: 'confirmed',
      actorId: actor.id,
      actorName: actor.name,
      summary: `${actor.name} ha confermato la presenza`,
      details: `Briefing confermato per il ${formatDateIt(briefing.date)} alle ${briefing.time}`,
      timestamp: now,
    });

    persistState();
    broadcastState('briefing:confirmed', { briefingId: briefing.id });
    res.json({ briefing, state });
    return;
  }

  if (action === 'propose_substitute') {
    const substituteId = sanitizeStr(req.body?.substituteId, 64);
    const reason = sanitizeStr(req.body?.reason, 240) || 'Indisponibilità operativa';
    const immediateTransfer = Boolean(req.body?.immediateTransfer);
    const substitute = getPerson(substituteId);

    if (!substitute || substitute.isCoordinator) {
      res.status(400).json({ error: 'Seleziona un collega sostituto valido.' });
      return;
    }
    if (substitute.id === briefing.currentAssigneeId) {
      res.status(400).json({ error: 'Il sostituto deve essere diverso dal titolare attuale.' });
      return;
    }

    const previousPerson = getPerson(briefing.currentAssigneeId);
    resolveBriefingNotificationsFor(briefing.id, briefing.currentAssigneeId);

    if (immediateTransfer) {
      briefing.currentAssigneeId = substitute.id;
      briefing.proposedSubstituteId = null;
      briefing.substitutionReason = reason;
      briefing.status = 'confirmed';
      briefing.confirmedAt = now;
      briefing.notifiedAt = now;
      briefing.updatedAt = now;

      pushNotification({
        recipientId: substitute.id,
        briefingId: briefing.id,
        type: 'substitution_confirmed',
        title: `Sostituzione assegnata · ${formatDateIt(briefing.date)}`,
        message: `${previousPerson?.name ?? actor.name} ti ha trasferito il briefing "${briefing.topic}" del ${formatDateIt(briefing.date)} ore ${briefing.time} (già concordato: ${reason}).`,
      });

      appendLog({
        briefingId: briefing.id,
        briefingDate: briefing.date,
        briefingTopic: briefing.topic,
        eventType: 'substitution_accepted',
        actorId: actor.id,
        actorName: actor.name,
        targetId: substitute.id,
        targetName: substitute.name,
        summary: `Cambio diretto autonomo: ${previousPerson?.name ?? actor.name} → ${substitute.name}`,
        details: `Motivo: ${reason} (senza passaggio dal coordinatore)`,
        timestamp: now,
      });
    } else {
      briefing.proposedSubstituteId = substitute.id;
      briefing.substitutionReason = reason;
      briefing.status = 'substitution_pending';
      briefing.notifiedAt = now;
      briefing.updatedAt = now;

      pushNotification({
        recipientId: substitute.id,
        briefingId: briefing.id,
        type: 'substitution_request',
        title: `Proposta di Sostituzione · ${formatDateIt(briefing.date)}`,
        message: `${previousPerson?.name ?? actor.name} non può partecipare e ti propone come sostituto per "${briefing.topic}" (${formatDateIt(briefing.date)} ore ${briefing.time}). Motivo: ${reason}. Accetta o indica un altro collega direttamente.`,
      });

      appendLog({
        briefingId: briefing.id,
        briefingDate: briefing.date,
        briefingTopic: briefing.topic,
        eventType: 'substitution_proposed',
        actorId: actor.id,
        actorName: actor.name,
        targetId: substitute.id,
        targetName: substitute.name,
        summary: `Sostituzione proposta: ${previousPerson?.name ?? actor.name} → ${substitute.name}`,
        details: `Motivo: ${reason} · In attesa di conferma diretta del sostituto`,
        timestamp: now,
      });
    }

    persistState();
    broadcastState('briefing:substitution_proposed', { briefingId: briefing.id });
    res.json({ briefing, state });
    return;
  }

  if (action === 'accept_substitution') {
    if (!briefing.proposedSubstituteId) {
      res.status(400).json({ error: 'Nessuna proposta di sostituzione attiva per questo briefing.' });
      return;
    }

    const substitute = getPerson(briefing.proposedSubstituteId);
    const previousPerson = getPerson(briefing.currentAssigneeId);
    if (!substitute) {
      res.status(400).json({ error: 'Sostituto proposto non trovato.' });
      return;
    }

    resolveBriefingNotificationsFor(briefing.id, substitute.id);
    briefing.currentAssigneeId = substitute.id;
    briefing.proposedSubstituteId = null;
    briefing.status = 'confirmed';
    briefing.confirmedAt = now;
    briefing.updatedAt = now;

    if (previousPerson) {
      pushNotification({
        recipientId: previousPerson.id,
        briefingId: briefing.id,
        type: 'substitution_confirmed',
        title: `Sostituzione confermata · ${formatDateIt(briefing.date)}`,
        message: `${substitute.name} ha accettato la sostituzione per "${briefing.topic}" del ${formatDateIt(briefing.date)}. Il calendario è stato aggiornato automaticamente.`,
      });
    }

    appendLog({
      briefingId: briefing.id,
      briefingDate: briefing.date,
      briefingTopic: briefing.topic,
      eventType: 'substitution_accepted',
      actorId: substitute.id,
      actorName: substitute.name,
      targetId: previousPerson?.id ?? null,
      targetName: previousPerson?.name ?? null,
      summary: `${substitute.name} ha accettato la sostituzione di ${previousPerson?.name ?? 'collega'}`,
      details: `Passaggio completato autonomamente tra colleghi senza intervento del coordinatore.`,
      timestamp: now,
    });

    persistState();
    broadcastState('briefing:substitution_accepted', { briefingId: briefing.id });
    res.json({ briefing, state });
    return;
  }

  if (action === 'decline_substitution') {
    if (!briefing.proposedSubstituteId) {
      res.status(400).json({ error: 'Nessuna proposta di sostituzione attiva.' });
      return;
    }

    const declinedBy = getPerson(briefing.proposedSubstituteId);
    const originalCurrent = getPerson(briefing.currentAssigneeId);
    const nextSubstituteId = sanitizeStr(req.body?.nextSubstituteId, 64);
    const declineReason = sanitizeStr(req.body?.reason, 240) || 'Impossibilitato a sostituire';

    if (declinedBy) {
      resolveBriefingNotificationsFor(briefing.id, declinedBy.id);
    }

    // Peer-to-peer forward chain: the substitute can immediately pass to another colleague
    if (nextSubstituteId) {
      const nextSub = getPerson(nextSubstituteId);
      if (!nextSub || nextSub.isCoordinator || nextSub.id === briefing.currentAssigneeId || nextSub.id === declinedBy?.id) {
        res.status(400).json({ error: 'Collega successivo non valido.' });
        return;
      }

      briefing.proposedSubstituteId = nextSub.id;
      briefing.substitutionReason = declineReason;
      briefing.status = 'substitution_pending';
      briefing.notifiedAt = now;
      briefing.updatedAt = now;

      pushNotification({
        recipientId: nextSub.id,
        briefingId: briefing.id,
        type: 'substitution_request',
        title: `Proposta di Sostituzione · ${formatDateIt(briefing.date)}`,
        message: `${declinedBy?.name ?? actor.name} non è disponibile e propone te come sostituto per "${briefing.topic}" (${formatDateIt(briefing.date)} ore ${briefing.time}).`,
      });

      appendLog({
        briefingId: briefing.id,
        briefingDate: briefing.date,
        briefingTopic: briefing.topic,
        eventType: 'substitution_proposed',
        actorId: declinedBy?.id ?? actor.id,
        actorName: declinedBy?.name ?? actor.name,
        targetId: nextSub.id,
        targetName: nextSub.name,
        summary: `${declinedBy?.name ?? actor.name} ha inoltrato la sostituzione a ${nextSub.name}`,
        details: `Motivo: ${declineReason}`,
        timestamp: now,
      });
    } else {
      briefing.proposedSubstituteId = null;
      briefing.status = 'notified';
      briefing.updatedAt = now;

      if (originalCurrent) {
        pushNotification({
          recipientId: originalCurrent.id,
          briefingId: briefing.id,
          type: 'substitution_declined',
          title: `Sostituzione rifiutata · ${formatDateIt(briefing.date)}`,
          message: `${declinedBy?.name ?? 'Il collega'} non può sostituirti per "${briefing.topic}" (${declineReason}). Seleziona un altro collega sostituto.`,
        });
      }

      appendLog({
        briefingId: briefing.id,
        briefingDate: briefing.date,
        briefingTopic: briefing.topic,
        eventType: 'substitution_declined',
        actorId: declinedBy?.id ?? actor.id,
        actorName: declinedBy?.name ?? actor.name,
        targetId: originalCurrent?.id ?? null,
        targetName: originalCurrent?.name ?? null,
        summary: `${declinedBy?.name ?? actor.name} non può sostituire ${originalCurrent?.name ?? ''}`,
        details: `Motivo: ${declineReason}`,
        timestamp: now,
      });
    }

    persistState();
    broadcastState('briefing:substitution_declined', { briefingId: briefing.id });
    res.json({ briefing, state });
    return;
  }

  res.status(400).json({ error: 'Azione non supportata.' });
});

// Mark briefing as completed -> automatically logs completion & notifies Coordinator
app.post('/api/briefings/:id/complete', (req, res) => {
  const briefing = state.briefings.find((b) => b.id === req.params.id);
  if (!briefing) {
    res.status(404).json({ error: 'Briefing non trovato.' });
    return;
  }
  if (briefing.status === 'completed') {
    res.status(400).json({ error: 'Il briefing risulta già completato.' });
    return;
  }

  const actorId = sanitizeStr(req.body?.actorId, 64) || briefing.currentAssigneeId;
  const completionNotes = sanitizeStr(req.body?.completionNotes, 500);
  const actor = getPerson(actorId) ?? getPerson(briefing.currentAssigneeId);
  const speaker = getPerson(briefing.currentAssigneeId);
  const original = getPerson(briefing.originalAssigneeId);

  const now = new Date().toISOString();
  briefing.status = 'completed';
  briefing.completedAt = now;
  briefing.completedById = speaker?.id ?? actor?.id ?? briefing.currentAssigneeId;
  briefing.completionNotes = completionNotes || 'Briefing svolto e registrato nel log operativo.';
  briefing.proposedSubstituteId = null;
  briefing.updatedAt = now;

  resolveBriefingNotificationsFor(briefing.id);

  const wasSubstituted = briefing.originalAssigneeId !== briefing.currentAssigneeId;
  const speakerName = speaker?.name ?? actor?.name ?? briefing.currentAssigneeId;

  // Automatic notification to Coordinator on briefing completion
  pushNotification({
    recipientId: COORDINATOR_ID,
    briefingId: briefing.id,
    type: 'completion_report',
    title: `Briefing completato · ${formatDateIt(briefing.date)}`,
    message: wasSubstituted
      ? `"${briefing.topic}" completato da ${speakerName} (in sostituzione di ${original?.name ?? ''}). Log aggiornato automaticamente.`
      : `"${briefing.topic}" completato da ${speakerName}. Log aggiornato automaticamente.`,
  });

  appendLog({
    briefingId: briefing.id,
    briefingDate: briefing.date,
    briefingTopic: briefing.topic,
    eventType: 'completed',
    actorId: speaker?.id ?? actorId,
    actorName: speakerName,
    targetId: wasSubstituted ? original?.id ?? null : null,
    targetName: wasSubstituted ? original?.name ?? null : null,
    summary: wasSubstituted
      ? `Briefing completato da ${speakerName} (sostituto di ${original?.name ?? ''})`
      : `Briefing completato da ${speakerName}`,
    details: briefing.completionNotes,
    timestamp: now,
  });

  persistState();
  broadcastState('briefing:completed', { briefingId: briefing.id });
  res.json({ briefing, state });
});

// Delete / cancel a briefing
app.delete('/api/briefings/:id', (req, res) => {
  const idx = state.briefings.findIndex((b) => b.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Briefing non trovato.' });
    return;
  }
  const [removed] = state.briefings.splice(idx, 1);
  state.notifications = state.notifications.filter((n) => n.briefingId !== removed.id);

  const actorId = sanitizeStr(req.query?.actorId, 64) || COORDINATOR_ID;
  const actor = getPerson(actorId) ?? getPerson(COORDINATOR_ID)!;

  appendLog({
    briefingId: removed.id,
    briefingDate: removed.date,
    briefingTopic: removed.topic,
    eventType: 'deleted',
    actorId: actor.id,
    actorName: actor.name,
    summary: `Briefing rimosso dal calendario (${formatDateIt(removed.date)})`,
    details: removed.topic,
  });

  persistState();
  broadcastState('briefing:deleted', { briefingId: removed.id });
  res.json({ ok: true, state });
});

// Add new personnel member
app.post('/api/personnel', (req, res) => {
  const rank = sanitizeStr(req.body?.rank, 20).toUpperCase();
  const surname = sanitizeStr(req.body?.surname, 50).toUpperCase();
  const rawSpecialty = sanitizeStr(req.body?.specialty, 20);
  const specialty: Personnel['specialty'] =
    rawSpecialty === 'Impianti' ? 'Impianti' : 'Emergenze';

  if (!rank || !surname) {
    res.status(400).json({ error: 'Grado e cognome sono obbligatori.' });
    return;
  }

  const cleanId = `${rank.toLowerCase().replace(/[^a-z0-9]/g, '')}-${surname.toLowerCase().replace(/[^a-z0-9]/g, '')}`;
  if (!cleanId || state.personnel.some((p) => p.id === cleanId)) {
    res.status(400).json({ error: 'Nominativo già presente in elenco.' });
    return;
  }

  const member: Personnel = {
    id: cleanId,
    name: `${rank} ${surname}`,
    rank,
    surname,
    specialty,
  };

  state.personnel.push(member);
  persistState();
  broadcastState('personnel:added', { memberId: member.id });
  res.status(201).json({ member, state });
});

// Mark notifications read
app.post('/api/notifications/read', (req, res) => {
  const notificationId = sanitizeStr(req.body?.notificationId, 64);
  const recipientId = sanitizeStr(req.body?.recipientId, 64);

  let changed = false;
  for (const n of state.notifications) {
    if (notificationId && n.id === notificationId && !n.read) {
      n.read = true;
      changed = true;
    } else if (!notificationId && recipientId && n.recipientId === recipientId && !n.read) {
      n.read = true;
      changed = true;
    }
  }

  if (changed) {
    persistState();
    broadcastState('notifications:read');
  }

  res.json({ ok: true, state });
});

function getLocalIsoDate(offsetDays = 0): string {
  const dt = new Date();
  dt.setDate(dt.getDate() + offsetDays);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function runDailyTomorrowDigest(options: {
  targetDate?: string;
  force?: boolean;
  actorId?: string;
}) {
  const targetDate =
    options.targetDate && /^\d{4}-\d{2}-\d{2}$/.test(options.targetDate)
      ? options.targetDate
      : getLocalIsoDate(1);
  const force = Boolean(options.force);
  const actor = getPerson(options.actorId || COORDINATOR_ID) ?? getPerson(COORDINATOR_ID)!;

  if (!state.dailyDigest) {
    state.dailyDigest = {
      enabled: true,
      sendHour: 8,
      lastRunDate: null,
      lastRunAt: null,
      lastSentCount: 0,
    };
  }

  if (!force && state.dailyDigest.lastRunDate === targetDate) {
    return { sentCount: 0, skipped: true, targetDate, recipients: [] as string[] };
  }

  const upcoming = state.briefings
    .filter((b) => b.date === targetDate && b.status !== 'completed')
    .sort((a, b) => a.time.localeCompare(b.time));

  const grouped = new Map<string, BriefingEvent[]>();
  for (const b of upcoming) {
    const list = grouped.get(b.currentAssigneeId) ?? [];
    list.push(b);
    grouped.set(b.currentAssigneeId, list);
  }

  const now = new Date().toISOString();
  const recipients: string[] = [];

  for (const [personId, list] of grouped.entries()) {
    const person = getPerson(personId);
    if (!person || person.isCoordinator) continue;

    if (!force) {
      const alreadyNotifiedToday = state.notifications.some(
        (n) =>
          n.type === 'daily_digest' &&
          n.recipientId === personId &&
          n.digestDate === targetDate
      );
      if (alreadyNotifiedToday) continue;
    }

    const summaryLines = list
      .map((item) => `ore ${item.time} "${item.topic}" (${item.location})`)
      .join(' · ');

    pushNotification({
      recipientId: person.id,
      briefingId: list[0].id,
      type: 'daily_digest',
      digestDate: targetDate,
      title:
        list.length === 1
          ? `Riepilogo giornaliero · Briefing domani ${formatDateIt(targetDate)}`
          : `Riepilogo giornaliero · ${list.length} briefing domani ${formatDateIt(targetDate)}`,
      message: `Promemoria per domani ${formatDateIt(targetDate)}: ${summaryLines}. Conferma la presenza o nomina autonomamente un sostituto se sei impossibilitato.`,
    });

    for (const item of list) {
      item.notifiedAt = now;
      if (item.status === 'scheduled') {
        item.status = 'notified';
      }
      item.updatedAt = now;
    }

    appendLog({
      briefingId: list[0].id,
      briefingDate: targetDate,
      briefingTopic: list.map((b) => b.topic).join(' / '),
      eventType: 'notified',
      actorId: actor.id,
      actorName: actor.name,
      targetId: person.id,
      targetName: person.name,
      summary: `Riepilogo giornaliero inviato a ${person.name}`,
      details: `${list.length} briefing previsti per domani ${formatDateIt(targetDate)}`,
      timestamp: now,
    });

    recipients.push(person.name);
  }

  state.dailyDigest.lastRunDate = targetDate;
  state.dailyDigest.lastRunAt = now;
  state.dailyDigest.lastSentCount = recipients.length;

  persistState();
  broadcastState('notifications:daily_digest', { targetDate, sentCount: recipients.length });

  return { sentCount: recipients.length, skipped: false, targetDate, recipients };
}

// Send daily summary notification to all users with briefings scheduled for the next day
app.post('/api/notifications/daily-digest', (req, res) => {
  const rawDate = sanitizeStr(req.body?.targetDate, 10);
  const targetDate = rawDate && /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : undefined;
  const actorId = sanitizeStr(req.body?.actorId, 64) || COORDINATOR_ID;
  const force = req.body?.force !== false;

  const result = runDailyTomorrowDigest({ targetDate, force, actorId });
  res.json({ ...result, state });
});

// Update daily digest automation schedule settings
app.post('/api/notifications/daily-digest/settings', (req, res) => {
  const enabled = Boolean(req.body?.enabled);
  const rawHour = Number(req.body?.sendHour);
  const sendHour =
    Number.isInteger(rawHour) && rawHour >= 0 && rawHour <= 23 ? rawHour : 8;

  if (!state.dailyDigest) {
    state.dailyDigest = {
      enabled,
      sendHour,
      lastRunDate: null,
      lastRunAt: null,
      lastSentCount: 0,
    };
  } else {
    state.dailyDigest.enabled = enabled;
    state.dailyDigest.sendHour = sendHour;
  }

  persistState();
  broadcastState('notifications:daily_digest_settings');
  res.json({ dailyDigest: state.dailyDigest, state });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`AeroBrief server running on http://0.0.0.0:${PORT}`);

    // Daily automatic check for next-day briefing summary notifications
    const checkDailyDigestSchedule = () => {
      if (!state.dailyDigest?.enabled) return;
      const nowHour = new Date().getHours();
      if (nowHour >= state.dailyDigest.sendHour) {
        const tomorrowIso = getLocalIsoDate(1);
        if (state.dailyDigest.lastRunDate !== tomorrowIso) {
          runDailyTomorrowDigest({ targetDate: tomorrowIso, force: false, actorId: COORDINATOR_ID });
        }
      }
    };

    setTimeout(checkDailyDigestSchedule, 3000);
    setInterval(checkDailyDigestSchedule, 60000);
  });
}

startServer();
