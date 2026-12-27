export type Id = string

export interface ImageReference {
  id: Id
  url: string
  alt: string
  storageKey?: string
}

export interface Student {
  id: Id
  name: string
  memberId: string
  email: string
  phone: string
  dateOfBirth: string
  emergencyContact: string
  avatar?: ImageReference
  dojoId: Id
  age?: string | number
  joiningDate?: string
  gender?: 'Male' | 'Female' | 'Other'
  bloodGroup?: string
  fatherName?: string
  motherName?: string
  whatsapp?: string
  alternatePhone?: string
  address?: string
  entranceFee?: number
  rank?: string
  status?: 'active' | 'inactive' | 'pending'
}

export interface Dojo {
  id: Id
  name: string
  address: string
  phone: string
  email: string
  instructor: string
  description: string
  logo?: ImageReference
  banner?: ImageReference
}

export interface Membership {
  id: Id
  status: 'active' | 'expired' | 'pending'
  plan: string
  startDate: string
  renewalDate: string
}

export interface BeltProgress {
  currentRank: string
  nextRank: string
  progressPercent: number
  awardedDate: string
  requirements: { label: string; complete: boolean }[]
}

export interface AttendanceRecord {
  id: Id
  date: string
  className: string
  instructor: string
  status: 'present' | 'absent' | 'late'
}

export interface FeeRecord {
  id: Id
  label: string
  amount: number
  dueDate: string
  status: 'paid' | 'due' | 'overdue'
  paidDate?: string
}

export interface TrainingSession {
  id: Id
  title: string
  day: string
  startTime: string
  endTime: string
  instructor: string
  level: string
}

export interface Announcement {
  id: Id
  title: string
  body: string
  publishedAt: string
  category: string
}

export interface KomsEvent {
  id: Id
  title: string
  date: string
  location: string
  description: string
  eligibility: string
  image?: ImageReference
}

export interface StudentDashboard {
  student: Student
  dojo: Dojo
  membership: Membership
  belt: BeltProgress
  attendanceRate: number
  upcomingSessions: TrainingSession[]
  announcements: Announcement[]
  events: KomsEvent[]
}
