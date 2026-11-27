import type {
  AppNotification,
  AppState,
  AuditLogEntry,
  BriefingCategory,
  BriefingEvent,
  Personnel,
} from '../src/types.ts';

export const COORDINATOR_ID = 'coordinatore';

export const SEED_PERSONNEL: Personnel[] = [
  { id: COORDINATOR_ID, name: 'Coordinatore Gruppo', rank: 'COORD.', surname: 'Gruppo', specialty: 'Coordinamento', isCoordinator: true },
  { id: 'cap-galleri', name: 'CAP. GALLERI', rank: 'CAP.', surname: 'GALLERI', specialty: 'Emergenze' },
  { id: 'm2-lamberti', name: 'M2 LAMBERTI', rank: 'M2', surname: 'LAMBERTI', specialty: 'Impianti' },
  { id: 'cap-cantoni', name: 'CAP. CANTONI', rank: 'CAP.', surname: 'CANTONI', specialty: 'Emergenze' },
  { id: 'm2-taddeo', name: 'M2 TADDEO', rank: 'M2', surname: 'TADDEO', specialty: 'Impianti' },
  { id: 'ten-fiume', name: 'TEN. FIUME', rank: 'TEN.', surname: 'FIUME', specialty: 'Emergenze' },
  { id: 'm2-napolitano', name: 'M2 NAPOLITANO', rank: 'M2', surname: 'NAPOLITANO', specialty: 'Impianti' },
  { id: 'sten-volpe', name: 'STEN. VOLPE', rank: 'STEN.', surname: 'VOLPE', specialty: 'Emergenze' },
  { id: 'm2-salzillo', name: 'M2 SALZILLO', rank: 'M2', surname: 'SALZILLO', specialty: 'Impianti' },
  { id: 'sten-monforte', name: 'STEN. MONFORTE', rank: 'STEN.', surname: 'MONFORTE', specialty: 'Emergenze' },
  { id: 'ac-piacentini', name: 'AC PIACENTINI', rank: 'AC', surname: 'PIACENTINI', specialty: 'Impianti' },
  { id: 'cap-piccirillo', name: 'CAP. PICCIRILLO', rank: 'CAP.', surname: 'PICCIRILLO', specialty: 'Emergenze' },
  { id: 'ac-manglaviti', name: 'AC MANGLAVITI', rank: 'AC', surname: 'MANGLAVITI', specialty: 'Impianti' },
  { id: 'cap-tufano', name: 'CAP. TUFANO', rank: 'CAP.', surname: 'TUFANO', specialty: 'Emergenze' },
  { id: 'ac-ruzzi', name: 'AC RUZZI', rank: 'AC', surname: 'RUZZI', specialty: 'Impianti' },
  { id: 'cap-matrone', name: 'CAP. MATRONE', rank: 'CAP.', surname: 'MATRONE', specialty: 'Emergenze' },
  { id: 'ac-carannante', name: 'AC CARANNANTE', rank: 'AC', surname: 'CARANNANTE', specialty: 'Impianti' },
  { id: 'cap-sandhu', name: 'CAP. SANDHU', rank: 'CAP.', surname: 'SANDHU', specialty: 'Emergenze' },
  { id: 'm2-turino', name: 'M2 TURINO', rank: 'M2', surname: 'TURINO', specialty: 'Impianti' },
  { id: 'cap-fraschini', name: 'CAP. FRASCHINI', rank: 'CAP.', surname: 'FRASCHINI', specialty: 'Emergenze' },
  { id: 'm2-caputo', name: 'M2 CAPUTO', rank: 'M2', surname: 'CAPUTO', specialty: 'Impianti' },
  { id: 'cap-bucchioni', name: 'CAP. BUCCHIONI', rank: 'CAP.', surname: 'BUCCHIONI', specialty: 'Emergenze' },
  { id: 'sten-tombari', name: 'STEN. TOMBARI', rank: 'STEN.', surname: 'TOMBARI', specialty: 'Emergenze' },
  { id: 'cap-monteleone', name: 'CAP. MONTELEONE', rank: 'CAP.', surname: 'MONTELEONE', specialty: 'Emergenze' },
];

interface RawPdfRow {
  date: string; // YYYY-MM-DD
  personId: string;
  topic: string;
  category: BriefingCategory;
}

// Complete 47-row schedule extracted faithfully from Briefing_emergenza_Impianti_34530db8.pdf
const RAW_PDF_BRIEFINGS: RawPdfRow[] = [
  { date: '2026-09-18', personId: 'cap-galleri', topic: 'APU BAY FIRE IN FLIGHT', category: 'emergenza' },
  { date: '2026-09-25', personId: 'm2-lamberti', topic: 'Impianto carburante', category: 'impianto' },
  { date: '2026-10-30', personId: 'cap-cantoni', topic: 'ENGINE BAY FIRE IN FLIGHT + TEC', category: 'emergenza' },
  { date: '2026-11-06', personId: 'm2-taddeo', topic: 'Impianto idraulico', category: 'impianto' },
  { date: '2026-11-13', personId: 'ten-fiume', topic: 'FUMES, SMOKE AND/OR FIRE IN COCKPIT/CABIN', category: 'emergenza' },
  { date: '2026-11-20', personId: 'm2-napolitano', topic: 'Impianto rotori e trasmissione', category: 'impianto' },
  { date: '2026-11-27', personId: 'sten-volpe', topic: 'TRIPLE ENGINE FAILURE IN FLIGHT', category: 'emergenza' },
  { date: '2026-12-04', personId: 'm2-salzillo', topic: 'Impianto APU', category: 'impianto' },
  { date: '2026-12-11', personId: 'sten-monforte', topic: 'ENGINE FAIL IN FLIGHT + TEC', category: 'emergenza' },
  { date: '2026-12-18', personId: 'ac-piacentini', topic: 'Impianto avionica e comunicazioni', category: 'impianto' },
  { date: '2027-01-08', personId: 'cap-piccirillo', topic: 'DOUBLE ENGINE FAIL IN FLIGHT', category: 'emergenza' },
  { date: '2027-01-15', personId: 'ac-manglaviti', topic: 'Impianto condizionamento/ventilazione', category: 'impianto' },
  { date: '2027-01-22', personId: 'cap-tufano', topic: 'ELECTRICAL ISOLATION PROCEDURE', category: 'emergenza' },
  { date: '2027-01-29', personId: 'ac-ruzzi', topic: 'Impianto motore', category: 'impianto' },
  { date: '2027-02-05', personId: 'cap-matrone', topic: 'ENGINE OIL PRESS LOW', category: 'emergenza' },
  { date: '2027-02-12', personId: 'ac-carannante', topic: 'Impianto carrello', category: 'impianto' },
  { date: '2027-02-19', personId: 'cap-sandhu', topic: 'MGB & IGB OIL PRESS LOW', category: 'emergenza' },
  { date: '2027-02-26', personId: 'm2-turino', topic: 'Impianto anti-incendio/estinguente', category: 'impianto' },
  { date: '2027-03-26', personId: 'cap-fraschini', topic: 'MGB OIL TEMP HIGH', category: 'emergenza' },
  { date: '2027-04-02', personId: 'm2-caputo', topic: 'Impianto elettrico', category: 'impianto' },
  { date: '2027-04-09', personId: 'cap-bucchioni', topic: 'FAILURE OF RIPS', category: 'emergenza' },
  { date: '2027-04-16', personId: 'm2-taddeo', topic: 'Impianto idraulico', category: 'impianto' },
  { date: '2027-04-23', personId: 'sten-tombari', topic: 'TAIL ROTOR FAILURES', category: 'emergenza' },
  { date: '2027-04-30', personId: 'm2-lamberti', topic: 'Impianto carburante', category: 'impianto' },
  { date: '2027-05-07', personId: 'cap-monteleone', topic: 'DOUBLE AC GEN FAILURE', category: 'emergenza' },
  { date: '2027-05-14', personId: 'm2-napolitano', topic: 'Impianto rotori e trasmissione', category: 'impianto' },
  { date: '2027-05-21', personId: 'cap-galleri', topic: 'SEVERE VIBRATION', category: 'emergenza' },
  { date: '2027-05-28', personId: 'm2-salzillo', topic: 'Impianto APU', category: 'impianto' },
  { date: '2027-06-04', personId: 'cap-piccirillo', topic: 'FLYING CONTROL MALFUNCTION + COLLECTIVE STIFF', category: 'emergenza' },
  { date: '2027-06-11', personId: 'ac-piacentini', topic: 'Impianto avionica e comunicazioni', category: 'impianto' },
  { date: '2027-06-18', personId: 'cap-tufano', topic: 'LIGHTNING STRIKE', category: 'emergenza' },
  { date: '2027-06-25', personId: 'ac-manglaviti', topic: 'Impianto condizionamento/ventilazione', category: 'impianto' },
  { date: '2027-07-02', personId: 'cap-cantoni', topic: 'MALFUNCTION OF ENGINE BLEED', category: 'emergenza' },
  { date: '2027-07-09', personId: 'ac-ruzzi', topic: 'Impianto motore', category: 'impianto' },
  { date: '2027-07-16', personId: 'ten-fiume', topic: 'ASSOCIATED GENERATOR DISCONNECTED FROM BUSBAR', category: 'emergenza' },
  { date: '2027-07-23', personId: 'ac-carannante', topic: 'Impianto carrello', category: 'impianto' },
  { date: '2027-07-30', personId: 'sten-monforte', topic: 'AMS MISMATCH', category: 'emergenza' },
  { date: '2027-08-06', personId: 'm2-turino', topic: 'Impianto anti-incendio/estinguente', category: 'impianto' },
  { date: '2027-08-13', personId: 'sten-volpe', topic: 'ACSR COMPUTER FAILURE', category: 'emergenza' },
  { date: '2027-08-20', personId: 'm2-caputo', topic: 'Impianto elettrico', category: 'impianto' },
  { date: '2027-08-27', personId: 'cap-matrone', topic: 'MALFUNCTION OF ANY THE SWITCHES FEEDING THE AFCS', category: 'emergenza' },
  { date: '2027-09-03', personId: 'm2-taddeo', topic: 'Impianto idraulico', category: 'impianto' },
  { date: '2027-09-10', personId: 'cap-sandhu', topic: 'SEVERE ICING DETECTED', category: 'emergenza' },
  { date: '2027-09-17', personId: 'm2-lamberti', topic: 'Impianto carburante', category: 'impianto' },
  { date: '2027-09-24', personId: 'cap-fraschini', topic: 'APU BAY FIRE ON GROUND', category: 'emergenza' },
  { date: '2027-10-01', personId: 'm2-napolitano', topic: 'Impianto rotori e trasmissione', category: 'impianto' },
  { date: '2027-10-08', personId: 'cap-bucchioni', topic: 'ENGINE BAY FIRE ON GROUND', category: 'emergenza' },
];

export function buildInitialState(): AppState {
  const personMap = new Map<string, Personnel>();
  for (const p of SEED_PERSONNEL) {
    personMap.set(p.id, p);
  }

  const briefings: BriefingEvent[] = [];
  const notifications: AppNotification[] = [];
  const logs: AuditLogEntry[] = [];

  const referenceNow = '2026-11-26T08:00:00.000Z';

  RAW_PDF_BRIEFINGS.forEach((row, index) => {
    const id = `br-${row.date}-${index + 1}`;
    const person = personMap.get(row.personId);
    const personName = person?.name ?? row.personId;
    const isPast = row.date < '2026-11-26';
    const isNextImminent = row.date === '2026-11-27';
    const isDecemberFirst = row.date === '2026-12-04';

    const status = isPast
      ? 'completed'
      : isNextImminent || isDecemberFirst
        ? 'notified'
        : 'scheduled';

    const createdAt = '2026-09-10T09:00:00.000Z';
    const completedAt = isPast ? `${row.date}T09:15:00.000Z` : null;
    const notifiedAt = isPast || isNextImminent || isDecemberFirst ? `${row.date}T07:30:00.000Z` : null;

    const event: BriefingEvent = {
      id,
      date: row.date,
      time: '08:30',
      topic: row.topic,
      category: row.category,
      location: 'Sala Briefing Operazioni',
      notes: 'Pianificazione ufficiale da calendario Emergenza / Impianti',
      originalAssigneeId: row.personId,
      currentAssigneeId: row.personId,
      proposedSubstituteId: null,
      substitutionReason: null,
      status,
      notifiedAt,
      confirmedAt: isPast ? `${row.date}T07:45:00.000Z` : null,
      completedAt,
      completedById: isPast ? row.personId : null,
      completionNotes: isPast ? 'Briefing svolto regolarmente come da programma.' : null,
      createdAt,
      updatedAt: completedAt || notifiedAt || createdAt,
    };

    briefings.push(event);

    if (isPast) {
      logs.push({
        id: `log-comp-${id}`,
        briefingId: id,
        briefingDate: row.date,
        briefingTopic: row.topic,
        eventType: 'completed',
        actorId: row.personId,
        actorName: personName,
        summary: `Briefing completato da ${personName}`,
        details: 'Briefing svolto regolarmente come da programma.',
        timestamp: completedAt!,
      });
    }

    if (isNextImminent || isDecemberFirst) {
      const notifTime = '2026-11-26T07:50:00.000Z';
      notifications.push({
        id: `notif-init-${id}`,
        recipientId: row.personId,
        briefingId: id,
        type: 'assignment',
        title: `Convocazione Briefing · ${row.date.split('-').reverse().join('/')}`,
        message: `Sei assegnato al briefing "${row.topic}" delle ore 08:30 (Sala Briefing Operazioni). Conferma la presenza o proponi autonomamente un sostituto.`,
        read: false,
        resolved: false,
        createdAt: notifTime,
      });

      logs.push({
        id: `log-notif-${id}`,
        briefingId: id,
        briefingDate: row.date,
        briefingTopic: row.topic,
        eventType: 'notified',
        actorId: COORDINATOR_ID,
        actorName: 'Coordinatore Gruppo',
        targetId: row.personId,
        targetName: personName,
        summary: `Notifica inviata a ${personName}`,
        details: `Promemoria automatico per il briefing del ${row.date.split('-').reverse().join('/')}`,
        timestamp: notifTime,
      });
    }
  });

  // Sort logs newest first
  logs.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  notifications.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return {
    personnel: [...SEED_PERSONNEL],
    briefings,
    notifications,
    logs,
    dailyDigest: {
      enabled: true,
      sendHour: 8,
      lastRunDate: null,
      lastRunAt: null,
      lastSentCount: 0,
    },
    updatedAt: referenceNow,
  };
}
