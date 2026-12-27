import { devAnnouncements, devDojo, devEvents, devFees, devSchedule, devStudents } from '../data/devSampleData'
import type { Announcement, AttendanceRecord, FeeRecord, KomsEvent, Student, TrainingSession } from '../models/koms'

export interface DojoHoliday {
  id: string
  title: string
  date: string
  description: string
  dojoBranch: string
}

export interface UserSession {
  role: 'guest' | 'student' | 'admin'
  student?: Student
}

const STORAGE_KEYS = {
  STUDENTS: 'koms_students_v2',
  ATTENDANCE: 'koms_attendance_v2',
  SCHEDULE: 'koms_schedule_v2',
  HOLIDAYS: 'koms_holidays_v2',
  FEES: 'koms_fees_v2',
  SESSION: 'koms_session_v2',
  ANNOUNCEMENTS: 'koms_announcements_v2',
}

// Initial sample holidays for Chennai dojos
const initialHolidays: DojoHoliday[] = [
  {
    id: 'hol-1',
    title: 'Diwali Dojo Holiday',
    date: '31 Oct 2026 – 02 Nov 2026',
    description: 'Evening classes suspended. Morning fitness drills only.',
    dojoBranch: 'All Chennai Branches',
  },
  {
    id: 'hol-2',
    title: 'Dojo Annual Tatami Maintenance',
    date: '15 Nov 2026',
    description: 'Tatami mat sanitization & equipment inspection.',
    dojoBranch: 'New Perungalathur Central Dojo',
  },
]

class KomsStore {
  private students: Student[] = []
  private attendanceMap: Record<string, AttendanceRecord[]> = {}
  private schedule: TrainingSession[] = []
  private holidays: DojoHoliday[] = []
  private feeMap: Record<string, FeeRecord[]> = {}
  private announcements: Announcement[] = []
  private session: UserSession = { role: 'guest' }
  private listeners: Set<() => void> = new Set()

  constructor() {
    this.load()
  }

  private load() {
    try {
      const storedStudents = localStorage.getItem(STORAGE_KEYS.STUDENTS)
      this.students = storedStudents ? JSON.parse(storedStudents) : devStudents

      const storedSched = localStorage.getItem(STORAGE_KEYS.SCHEDULE)
      this.schedule = storedSched ? JSON.parse(storedSched) : devSchedule

      const storedHolidays = localStorage.getItem(STORAGE_KEYS.HOLIDAYS)
      this.holidays = storedHolidays ? JSON.parse(storedHolidays) : initialHolidays

      const storedAnnounce = localStorage.getItem(STORAGE_KEYS.ANNOUNCEMENTS)
      this.announcements = storedAnnounce ? JSON.parse(storedAnnounce) : devAnnouncements

      const storedSession = localStorage.getItem(STORAGE_KEYS.SESSION)
      this.session = storedSession ? JSON.parse(storedSession) : { role: 'guest' }

      const storedAtt = localStorage.getItem(STORAGE_KEYS.ATTENDANCE)
      if (storedAtt) {
        this.attendanceMap = JSON.parse(storedAtt)
      } else {
        // Initialize attendance map for all students
        this.attendanceMap = {}
        for (const s of this.students) {
          this.attendanceMap[s.id] = [
            { id: `att-${s.id}-1`, date: '21 Oct 2026', className: 'Shorin Ryu Kata & Stances', instructor: 'Sensei B. Mathan', status: 'present' },
            { id: `att-${s.id}-2`, date: '19 Oct 2026', className: 'Basics & Kihon Drills', instructor: 'Sensei R. Ravikanth', status: 'present' },
            { id: `att-${s.id}-3`, date: '16 Oct 2026', className: 'Kumite Footwork & Conditioning', instructor: 'Sensei B. Mathan', status: 'present' },
            { id: `att-${s.id}-4`, date: '14 Oct 2026', className: 'Fukyugata Kata Mastery', instructor: 'Sensei R. Ravikanth', status: 'present' },
            { id: `att-${s.id}-5`, date: '12 Oct 2026', className: 'Open Mat Sparring', instructor: 'Sensei B. Mathan', status: 'late' },
          ]
        }
      }

      const storedFees = localStorage.getItem(STORAGE_KEYS.FEES)
      if (storedFees) {
        this.feeMap = JSON.parse(storedFees)
      } else {
        this.feeMap = {}
        for (const s of this.students) {
          this.feeMap[s.id] = [
            {
              id: `fee-${s.id}-01`,
              label: `Admission Entrance Fee (${s.name})`,
              amount: s.entranceFee || 1000,
              dueDate: s.joiningDate || '04 Jul 2026',
              paidDate: s.joiningDate || '04 Jul 2026',
              status: 'paid',
            },
            ...devFees.slice(1).map(f => ({ ...f, id: `${f.id}-${s.id}` })),
          ]
        }
      }
    } catch {
      this.students = devStudents
      this.schedule = devSchedule
      this.holidays = initialHolidays
      this.announcements = devAnnouncements
      this.session = { role: 'guest' }
    }
  }

  private save() {
    try {
      localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(this.students))
      localStorage.setItem(STORAGE_KEYS.SCHEDULE, JSON.stringify(this.schedule))
      localStorage.setItem(STORAGE_KEYS.HOLIDAYS, JSON.stringify(this.holidays))
      localStorage.setItem(STORAGE_KEYS.ATTENDANCE, JSON.stringify(this.attendanceMap))
      localStorage.setItem(STORAGE_KEYS.FEES, JSON.stringify(this.feeMap))
      localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(this.session))
      localStorage.setItem(STORAGE_KEYS.ANNOUNCEMENTS, JSON.stringify(this.announcements))
    } catch {
      // Ignore storage errors in restricted contexts
    }
    this.notify()
  }

  public subscribe(cb: () => void) {
    this.listeners.add(cb)
    return () => {
      this.listeners.delete(cb)
    }
  }

  private notify() {
    this.listeners.forEach((cb) => cb())
  }

  // Getters
  public getStudents(): Student[] {
    return this.students
  }

  public getStudent(id: string): Student | undefined {
    return this.students.find((s) => s.id === id)
  }

  public getSession(): UserSession {
    return this.session
  }

  public getSchedule(): TrainingSession[] {
    return this.schedule
  }

  public getHolidays(): DojoHoliday[] {
    return this.holidays
  }

  public getAnnouncements(): Announcement[] {
    return this.announcements
  }

  public getAttendance(studentId: string): AttendanceRecord[] {
    return this.attendanceMap[studentId] || []
  }

  public getFees(studentId: string): FeeRecord[] {
    return this.feeMap[studentId] || []
  }

  // Authentication
  public normalizeDob(val: string): string {
    return val.replace(/[^0-9]/g, '')
  }

  public loginStudent(nameOrId: string, dobPassword: string): { success: boolean; message: string; student?: Student } {
    const query = nameOrId.trim().toLowerCase()
    const cleanPass = this.normalizeDob(dobPassword)

    const found = this.students.find((s) => {
      const matchName = s.name.toLowerCase().includes(query) || query.includes(s.name.toLowerCase())
      const matchId = s.memberId.toLowerCase() === query || s.id.toLowerCase() === query
      return matchName || matchId
    })

    if (!found) {
      return { success: false, message: 'No student found with that name or Member ID.' }
    }

    const studentDobClean = this.normalizeDob(found.dateOfBirth)
    if (cleanPass !== studentDobClean && dobPassword.trim() !== found.dateOfBirth.trim()) {
      return {
        success: false,
        message: `Incorrect password. Password must be the Date of Birth (e.g. ${found.dateOfBirth}).`,
      }
    }

    this.session = { role: 'student', student: found }
    this.save()
    return { success: true, message: `Welcome back, ${found.name}!`, student: found }
  }

  public loginAdmin(password: string): { success: boolean; message: string } {
    const clean = password.trim().toLowerCase()
    if (clean === 'sensei' || clean === 'admin' || clean === 'koms2026') {
      this.session = { role: 'admin' }
      this.save()
      return { success: true, message: 'Welcome, Sensei.' }
    }
    return { success: false, message: 'Incorrect Admin password. (Default is "sensei" or "koms2026")' }
  }

  public logout() {
    this.session = { role: 'guest' }
    this.save()
  }

  // Admin Attendance Taking
  public markAttendance(studentId: string, status: 'present' | 'late' | 'absent', className = 'Okinawa Shorin Ryu Batch') {
    const today = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
    const records = this.attendanceMap[studentId] || []
    
    // Check if attendance already recorded today for this session
    const existingIndex = records.findIndex((r) => r.date === today)
    if (existingIndex >= 0) {
      records[existingIndex].status = status
    } else {
      records.unshift({
        id: `att-${studentId}-${Date.now()}`,
        date: today,
        className,
        instructor: 'Sensei B. Mathan',
        status,
      })
    }
    this.attendanceMap[studentId] = [...records]
    this.save()
  }

  public markBatchAttendance(status: 'present' | 'late' | 'absent') {
    for (const s of this.students) {
      this.markAttendance(s.id, status)
    }
  }

  // QR Scanning
  public scanQrPass(rawToken: string): { success: boolean; message: string; student?: Student; status?: string } {
    const token = rawToken.trim()
    const student = this.students.find(
      (s) =>
        token.includes(s.memberId) ||
        token.includes(s.id) ||
        token.toLowerCase().includes(s.name.toLowerCase()) ||
        s.memberId.toLowerCase() === token.toLowerCase()
    )

    if (!student) {
      return { success: false, message: `Invalid pass token: "${token}". Student not recognized.` }
    }

    // Mark student present
    this.markAttendance(student.id, 'present', 'Dojo Tatami Check-In (QR Pass)')
    return {
      success: true,
      message: `Pass Verified! Attendance recorded as Present for ${student.name} (${student.memberId}).`,
      student,
      status: 'VERIFIED_ACTIVE',
    }
  }

  // Schedule & Holidays
  public addScheduleSession(session: Omit<TrainingSession, 'id'>) {
    const newSession: TrainingSession = {
      ...session,
      id: `sch-${Date.now()}`,
    }
    this.schedule = [...this.schedule, newSession]
    this.save()
  }

  public deleteScheduleSession(id: string) {
    this.schedule = this.schedule.filter((s) => s.id !== id)
    this.save()
  }

  public addHoliday(holiday: Omit<DojoHoliday, 'id'>) {
    const newHoliday: DojoHoliday = {
      ...holiday,
      id: `hol-${Date.now()}`,
    }
    this.holidays = [newHoliday, ...this.holidays]
    this.save()
  }

  public deleteHoliday(id: string) {
    this.holidays = this.holidays.filter((h) => h.id !== id)
    this.save()
  }

  // Fee management
  public recordPayment(studentId: string, label: string, amount: number) {
    const today = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
    const records = this.feeMap[studentId] || []
    records.unshift({
      id: `fee-${studentId}-${Date.now()}`,
      label,
      amount,
      dueDate: today,
      paidDate: today,
      status: 'paid',
    })
    this.feeMap[studentId] = [...records]
    this.save()
  }

  // Profile update
  public updateStudent(studentId: string, patch: Partial<Student>) {
    this.students = this.students.map((s) => (s.id === studentId ? { ...s, ...patch } : s))
    if (this.session.student?.id === studentId) {
      this.session.student = { ...this.session.student, ...patch }
    }
    this.save()
  }
}

export const komsStore = new KomsStore()
