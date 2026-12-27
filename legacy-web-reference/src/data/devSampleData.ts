import { assetConfig } from '../config/assets'
import type {
  Announcement,
  AttendanceRecord,
  BeltProgress,
  Dojo,
  FeeRecord,
  KomsEvent,
  Membership,
  Student,
  TrainingSession,
} from '../models/koms'

/**
 * SANITISED LEGACY REFERENCE STUB
 * Original student PII parsed from `student data.docx` was moved to `_private-local/`
 * and excluded from version control and production builds.
 */
export const devDojo: Dojo = {
  id: 'dojo-ref-hq',
  name: 'Okinawa Shorin Ryu Karate Do - India',
  address: 'Chennai Headquarters (see Supabase dojos table in production)',
  phone: 'Configured in production database',
  email: 'Configured in production database',
  instructor: 'Assigned Sensei (configured in database)',
  description:
    'Traditional Okinawan Shorin Ryu Karate Do organisation reference profile.',
  logo: { id: 'dojo-logo-01', url: assetConfig.logo, alt: 'KOMS Logo' },
}

export const devStudents: Student[] = []
export const devEvents: KomsEvent[] = []
export const devAnnouncements: Announcement[] = []
export const devSchedule: TrainingSession[] = []
export const devFees: FeeRecord[] = []
export const devAttendance: AttendanceRecord[] = []
export const devMembership: Membership = {
  id: 'mem-ref',
  status: 'pending',
  plan: 'Standard Annual',
  startDate: '',
  renewalDate: '',
}
export const devBelt: BeltProgress = {
  currentRank: 'White Belt · 10th Kyu',
  nextRank: 'Yellow Belt · 8th Kyu',
  progressPercent: 0,
  awardedDate: '',
  requirements: [],
}
