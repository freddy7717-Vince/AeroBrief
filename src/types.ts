export type BriefingCategory = 'emergenza' | 'impianto';

export type BriefingStatus =
  | 'scheduled'
  | 'notified'
  | 'confirmed'
  | 'substitution_pending'
  | 'completed';

export type LogEventType =
  | 'created'
  | 'notified'
  | 'confirmed'
  | 'substitution_proposed'
  | 'substitution_accepted'
  | 'substitution_declined'
  | 'completed'
  | 'deleted';

export interface Personnel {
  id: string;
  name: string;
  rank: string;
  surname: string;
  specialty: 'Emergenze' | 'Impianti' | 'Coordinamento';
  isCoordinator?: boolean;
}

export interface BriefingEvent {
  id: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  topic: string;
  category: BriefingCategory;
  location: string;
  notes?: string;
  originalAssigneeId: string;
  currentAssigneeId: string;
  proposedSubstituteId?: string | null;
  substitutionReason?: string | null;
  status: BriefingStatus;
  notifiedAt?: string | null;
  confirmedAt?: string | null;
  completedAt?: string | null;
  completedById?: string | null;
  completionNotes?: string | null;
  createdAt: string;
  updatedAt: string;
}

export type NotificationType =
  | 'assignment'
  | 'substitution_request'
  | 'substitution_confirmed'
  | 'substitution_declined'
  | 'completion_report'
  | 'daily_digest';

export interface AppNotification {
  id: string;
  recipientId: string;
  briefingId: string;
  type: NotificationType;
  title: string;
  message: string;
  digestDate?: string | null;
  read: boolean;
  resolved: boolean;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  briefingId: string;
  briefingDate: string;
  briefingTopic: string;
  eventType: LogEventType;
  actorId: string;
  actorName: string;
  targetId?: string | null;
  targetName?: string | null;
  summary: string;
  details?: string | null;
  timestamp: string;
}

export interface DailyDigestConfig {
  enabled: boolean;
  sendHour: number;
  lastRunDate: string | null;
  lastRunAt: string | null;
  lastSentCount: number;
}

export interface AppState {
  personnel: Personnel[];
  briefings: BriefingEvent[];
  notifications: AppNotification[];
  logs: AuditLogEntry[];
  dailyDigest?: DailyDigestConfig;
  updatedAt: string;
}
