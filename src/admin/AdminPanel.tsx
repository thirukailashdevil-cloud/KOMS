import { useEffect, useMemo, useRef, useState } from 'react'
import { assetConfig } from '../config/assets'
import { devDojo } from '../data/devSampleData'
import type { Student, TrainingSession } from '../models/koms'
import { komsStore, type DojoHoliday } from '../services/komsStore'
import './admin.css'

type AdminTab =
  | 'Dashboard'
  | 'Attendance'
  | 'Schedule'
  | 'Scanner'
  | 'Students'
  | 'Belts'
  | 'Fees'
  | 'Dojo'

export default function AdminPanel({ onSignOut }: { onSignOut?: () => void }) {
  const [activeTab, setActiveTab] = useState<AdminTab>('Dashboard')
  const [menuOpen, setMenuOpen] = useState(false)
  const [storeTick, setStoreTick] = useState(0)

  // Subscribe to komsStore changes
  useEffect(() => {
    return komsStore.subscribe(() => setStoreTick((t) => t + 1))
  }, [])

  const students = komsStore.getStudents()
  const schedule = komsStore.getSchedule()
  const holidays = komsStore.getHolidays()

  // Modals state
  const [addClassOpen, setAddClassOpen] = useState(false)
  const [addHolidayOpen, setAddHolidayOpen] = useState(false)
  const [recordFeeOpen, setRecordFeeOpen] = useState(false)

  // Scanner state
  const [scanToken, setScanToken] = useState('KOMS-PASS:KOMS-2026-001')
  const [scanResult, setScanResult] = useState<{
    success: boolean
    message: string
    student?: Student
    status?: string
  } | null>(null)

  // Class session form state
  const [newClassDay, setNewClassDay] = useState('Monday')
  const [newClassStart, setNewClassStart] = useState('6:00 PM')
  const [newClassEnd, setNewClassEnd] = useState('7:15 PM')
  const [newClassTitle, setNewClassTitle] = useState('Shorin Ryu Kihon & Kata')
  const [newClassInstructor, setNewClassInstructor] = useState('Sensei B. Mathan')
  const [newClassLevel, setNewClassLevel] = useState('All Ranks')

  // Holiday form state
  const [newHolidayTitle, setNewHolidayTitle] = useState('')
  const [newHolidayDate, setNewHolidayDate] = useState('')
  const [newHolidayDesc, setNewHolidayDesc] = useState('')

  // Fee payment form state
  const [selectedStudentForFee, setSelectedStudentForFee] = useState(students[0]?.id || '')
  const [feeLabel, setFeeLabel] = useState('Quarterly Dojo Tuition')
  const [feeAmount, setFeeAmount] = useState('3000')

  // Toast
  const [toast, setToast] = useState('')

  function showToast(msg: string) {
    setToast(msg)
    setTimeout(() => setToast(''), 2500)
  }

  function handleMarkAttendance(studentId: string, status: 'present' | 'late' | 'absent') {
    komsStore.markAttendance(studentId, status)
    showToast(`Marked ${status.toUpperCase()} for student.`)
  }

  function handleBatchAttendance(status: 'present' | 'late' | 'absent') {
    komsStore.markBatchAttendance(status)
    showToast(`Marked ALL students as ${status.toUpperCase()}.`)
  }

  function handleScanPass(tokenToScan?: string) {
    const t = tokenToScan || scanToken
    const res = komsStore.scanQrPass(t)
    setScanResult(res)
    if (res.success) {
      showToast(`Pass Verified: ${res.student?.name} marked Present!`)
    }
  }

  function handleAddClass(e: React.FormEvent) {
    e.preventDefault()
    komsStore.addScheduleSession({
      day: newClassDay,
      startTime: newClassStart,
      endTime: newClassEnd,
      title: newClassTitle,
      instructor: newClassInstructor,
      level: newClassLevel,
    })
    setAddClassOpen(false)
    showToast('New training session scheduled & published to Student Panel!')
  }

  function handleAddHoliday(e: React.FormEvent) {
    e.preventDefault()
    if (!newHolidayTitle || !newHolidayDate) return
    komsStore.addHoliday({
      title: newHolidayTitle,
      date: newHolidayDate,
      description: newHolidayDesc || 'Dojo session suspended.',
      dojoBranch: 'All Chennai Branches',
    })
    setAddHolidayOpen(false)
    setNewHolidayTitle('')
    setNewHolidayDate('')
    setNewHolidayDesc('')
    showToast('Dojo leave / holiday date registered!')
  }

  function handleRecordFee(e: React.FormEvent) {
    e.preventDefault()
    const amt = parseFloat(feeAmount) || 1000
    komsStore.recordPayment(selectedStudentForFee, feeLabel, amt)
    setRecordFeeOpen(false)
    showToast('Payment recorded & official voucher generated!')
  }

  // Attendance stats for today
  const today = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
  const attendanceStats = useMemo(() => {
    let present = 0
    let late = 0
    let absent = 0
    students.forEach((s) => {
      const records = komsStore.getAttendance(s.id)
      const todayRec = records.find((r) => r.date === today)
      if (todayRec) {
        if (todayRec.status === 'present') present++
        else if (todayRec.status === 'late') late++
        else if (todayRec.status === 'absent') absent++
      }
    })
    return { present, late, absent, total: students.length }
  }, [students, storeTick, today])

  return (
    <div className="admin-shell">
      {/* Mobile Overlay */}
      {menuOpen && (
        <button
          className="admin-overlay"
          onClick={() => setMenuOpen(false)}
          aria-label="Close sidebar"
        />
      )}

      {/* Sidebar Navigation */}
      <aside className={`admin-sidebar ${menuOpen ? 'is-open' : ''}`}>
        <div className="admin-brand">
          <img src={assetConfig.logo} alt="KOMS Logo" className="admin-corner-logo" />
          <div>
            <strong>KOMS SENSEI</strong>
            <small>Dojo Operations Admin</small>
          </div>
          <button
            className="admin-sidebar-close"
            onClick={() => setMenuOpen(false)}
            aria-label="Close menu"
          >
            ✕
          </button>
        </div>

        <nav className="admin-nav">
          {[
            { id: 'Dashboard', label: 'Admin Dashboard', icon: '⚡' },
            { id: 'Attendance', label: 'Attendance Taking', icon: '📋' },
            { id: 'Schedule', label: 'Schedule & Holidays', icon: '📅' },
            { id: 'Scanner', label: 'QR Pass Scanner', icon: '🔍' },
            { id: 'Students', label: 'Student Registry (16)', icon: '🥋' },
            { id: 'Belts', label: 'Belts & Syllabus', icon: '🎖' },
            { id: 'Fees', label: 'Fee Management', icon: '💳' },
            { id: 'Dojo', label: 'Dojo Information', icon: '🏛' },
          ].map((item) => (
            <button
              key={item.id}
              className={activeTab === item.id ? 'active' : ''}
              onClick={() => {
                setActiveTab(item.id as AdminTab)
                setMenuOpen(false)
              }}
            >
              <span className="admin-nav-icon">{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="admin-sidebar-foot">
          <button
            className="admin-signout-btn"
            onClick={() => {
              komsStore.logout()
              if (onSignOut) onSignOut()
              else window.location.href = '/'
            }}
          >
            🚪 Sign Out of Admin
          </button>
          <small>Okinawa Shorin Ryu Karate Do</small>
        </div>
      </aside>

      {/* Main Admin Area */}
      <main className="admin-main">
        {/* Top Header */}
        <header className="admin-topbar">
          <div className="admin-topbar-left">
            <button
              className="admin-menu-btn"
              onClick={() => setMenuOpen(true)}
              aria-label="Toggle navigation menu"
            >
              ☰
            </button>
            <img src={assetConfig.logo} alt="KOMS" className="admin-corner-logo" />
            <strong className="admin-page-title">{activeTab}</strong>
          </div>

          <div className="admin-topbar-right">
            <button
              className="admin-top-action-btn"
              onClick={() => setActiveTab('Scanner')}
              title="Open QR Pass Scanner"
            >
              🔍 Scan Pass
            </button>
            <button
              className="admin-signout-top"
              onClick={() => {
                komsStore.logout()
                if (onSignOut) onSignOut()
                else window.location.href = '/'
              }}
            >
              Logout
            </button>
          </div>
        </header>

        {/* Content Container */}
        <div className="admin-content">
          {/* TAB 1: DASHBOARD */}
          {activeTab === 'Dashboard' && (
            <section className="admin-tab-pane">
              <div className="admin-heading">
                <div>
                  <span className="admin-eyebrow">Dojo Overview</span>
                  <h1>Good morning, Sensei</h1>
                  <p>Operational control center for Okinawa Shorin Ryu Karate Do - India.</p>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    className="admin-btn admin-btn--primary"
                    onClick={() => setActiveTab('Attendance')}
                  >
                    Take Attendance Now
                  </button>
                  <button
                    className="admin-btn admin-btn--secondary"
                    onClick={() => setActiveTab('Scanner')}
                  >
                    Scan Student Pass
                  </button>
                </div>
              </div>

              {/* Stats Grid */}
              <div className="admin-stat-grid">
                <div className="admin-stat-card">
                  <span className="admin-stat-icon">🥋</span>
                  <div>
                    <strong>{students.length}</strong>
                    <small>Enrolled Students</small>
                  </div>
                </div>
                <div className="admin-stat-card">
                  <span className="admin-stat-icon" style={{ background: '#eaf7ef', color: '#16a34a' }}>✓</span>
                  <div>
                    <strong>{attendanceStats.present}</strong>
                    <small>Present Today ({today})</small>
                  </div>
                </div>
                <div className="admin-stat-card">
                  <span className="admin-stat-icon" style={{ background: '#fef3c7', color: '#92400e' }}>⏱</span>
                  <div>
                    <strong>{schedule.length}</strong>
                    <small>Weekly Scheduled Batches</small>
                  </div>
                </div>
                <div className="admin-stat-card">
                  <span className="admin-stat-icon" style={{ background: '#fee2e2', color: '#b5121b' }}>📅</span>
                  <div>
                    <strong>{holidays.length}</strong>
                    <small>Upcoming Dojo Holidays</small>
                  </div>
                </div>
              </div>

              {/* Quick Actions Panel */}
              <div className="admin-card" style={{ marginBottom: '18px' }}>
                <div className="admin-card-head">
                  <h2>Sensei Quick Actions</h2>
                </div>
                <div className="admin-quick-actions">
                  <button onClick={() => setActiveTab('Attendance')}>
                    <span>📋</span>
                    <div>
                      <strong>Take Class Attendance</strong>
                      <small>Mark present/late/absent for 16 students</small>
                    </div>
                  </button>
                  <button onClick={() => setAddClassOpen(true)}>
                    <span>➕</span>
                    <div>
                      <strong>Schedule New Batch</strong>
                      <small>Set class days, timings, and sensei</small>
                    </div>
                  </button>
                  <button onClick={() => setAddHolidayOpen(true)}>
                    <span>🏖</span>
                    <div>
                      <strong>Set Dojo Holiday / Leave</strong>
                      <small>Inform students of dojo closure</small>
                    </div>
                  </button>
                  <button onClick={() => setRecordFeeOpen(true)}>
                    <span>💳</span>
                    <div>
                      <strong>Record Fee Payment</strong>
                      <small>Issue payment voucher to student</small>
                    </div>
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* TAB 2: ATTENDANCE TAKING PANEL */}
          {activeTab === 'Attendance' && (
            <section className="admin-tab-pane">
              <div className="admin-heading">
                <div>
                  <span className="admin-eyebrow">Real-Time Roll Call</span>
                  <h1>Take Class Attendance</h1>
                  <p>
                    Session: <strong>{today}</strong> · Okinawa Shorin Ryu Tatami Batch
                  </p>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    className="admin-btn admin-btn--primary"
                    onClick={() => handleBatchAttendance('present')}
                  >
                    ✓ Mark All Present
                  </button>
                  <button
                    className="admin-btn admin-btn--secondary"
                    onClick={() => handleBatchAttendance('absent')}
                  >
                    Clear All
                  </button>
                </div>
              </div>

              {/* Attendance Tally Pill */}
              <div className="admin-attendance-tally">
                <div className="admin-tally-pill" style={{ color: '#16a34a', background: '#eaf7ef' }}>
                  <strong>{attendanceStats.present}</strong> Present
                </div>
                <div className="admin-tally-pill" style={{ color: '#ca8a04', background: '#fef9c3' }}>
                  <strong>{attendanceStats.late}</strong> Late
                </div>
                <div className="admin-tally-pill" style={{ color: '#b5121b', background: '#fee2e2' }}>
                  <strong>{attendanceStats.absent}</strong> Absent
                </div>
                <div className="admin-tally-pill">
                  Total Enrolled: <strong>{students.length}</strong>
                </div>
              </div>

              {/* Student Attendance List */}
              <div className="admin-student-list">
                {students.map((student) => {
                  const records = komsStore.getAttendance(student.id)
                  const todayRec = records.find((r) => r.date === today)
                  const currentStatus = todayRec ? todayRec.status : 'unmarked'

                  return (
                    <article className="admin-attendance-row" key={student.id}>
                      <img
                        src={student.avatar?.url || assetConfig.studentAvatar}
                        alt={student.name}
                        className="admin-student-avatar"
                        onError={(e) => {
                          ;(e.currentTarget as HTMLImageElement).src = assetConfig.logo
                        }}
                      />
                      <div className="admin-attendance-info">
                        <strong>{student.name}</strong>
                        <small>
                          {student.memberId} · {student.age} · {student.bloodGroup} ·{' '}
                          <span style={{ color: '#b5121b', fontWeight: 600 }}>{student.rank}</span>
                        </small>
                      </div>

                      <div className="admin-status-btn-group">
                        <button
                          className={`admin-status-btn admin-status-btn--present ${currentStatus === 'present' ? 'is-active' : ''}`}
                          onClick={() => handleMarkAttendance(student.id, 'present')}
                        >
                          ✓ Present
                        </button>
                        <button
                          className={`admin-status-btn admin-status-btn--late ${currentStatus === 'late' ? 'is-active' : ''}`}
                          onClick={() => handleMarkAttendance(student.id, 'late')}
                        >
                          ⏱ Late
                        </button>
                        <button
                          className={`admin-status-btn admin-status-btn--absent ${currentStatus === 'absent' ? 'is-active' : ''}`}
                          onClick={() => handleMarkAttendance(student.id, 'absent')}
                        >
                          ✕ Absent
                        </button>
                      </div>
                    </article>
                  )
                })}
              </div>
            </section>
          )}

          {/* TAB 3: TRAINING SCHEDULE & HOLIDAYS */}
          {activeTab === 'Schedule' && (
            <section className="admin-tab-pane">
              <div className="admin-heading">
                <div>
                  <span className="admin-eyebrow">Class Planning & Holidays</span>
                  <h1>Weekly Schedule & Leave Days</h1>
                  <p>Schedule classes and announce dojo holiday dates synchronized with the Student Panel.</p>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    className="admin-btn admin-btn--primary"
                    onClick={() => setAddClassOpen(true)}
                  >
                    ➕ Schedule Class
                  </button>
                  <button
                    className="admin-btn admin-btn--secondary"
                    onClick={() => setAddHolidayOpen(true)}
                  >
                    🏖 Set Dojo Holiday
                  </button>
                </div>
              </div>

              {/* Dojo Holidays / Leaves Section */}
              <div className="admin-card" style={{ marginBottom: '20px' }}>
                <div className="admin-card-head">
                  <h2>Registered Dojo Holidays & Leaves ({holidays.length})</h2>
                </div>
                <div className="admin-holiday-list">
                  {holidays.map((hol) => (
                    <div className="admin-holiday-item" key={hol.id}>
                      <span className="admin-holiday-badge">🏖 Dojo Closure</span>
                      <div>
                        <strong>{hol.title}</strong>
                        <p>{hol.description}</p>
                        <small>📅 {hol.date} · {hol.dojoBranch}</small>
                      </div>
                      <button
                        className="admin-delete-btn"
                        onClick={() => {
                          komsStore.deleteHoliday(hol.id)
                          showToast('Holiday removed.')
                        }}
                        title="Remove holiday"
                      >
                        🗑
                      </button>
                    </div>
                  ))}
                  {holidays.length === 0 && (
                    <p style={{ padding: '16px', color: '#888', margin: 0, fontSize: '12px' }}>
                      No holiday dates currently set. Regular weekly training active.
                    </p>
                  )}
                </div>
              </div>

              {/* Weekly Class Batches */}
              <div className="admin-card">
                <div className="admin-card-head">
                  <h2>Weekly Training Batches ({schedule.length})</h2>
                </div>
                <div className="admin-schedule-list">
                  {schedule.map((item) => (
                    <div className="admin-schedule-item" key={item.id}>
                      <div className="admin-schedule-time">
                        <small>{item.day}</small>
                        <strong>{item.startTime}</strong>
                        <span style={{ fontSize: '9px', color: '#888' }}>{item.endTime}</span>
                      </div>
                      <div className="admin-schedule-details">
                        <span className="admin-level-badge">{item.level}</span>
                        <h3>{item.title}</h3>
                        <p>Instructor: {item.instructor} · Main Tatami Hall</p>
                      </div>
                      <button
                        className="admin-delete-btn"
                        onClick={() => {
                          komsStore.deleteScheduleSession(item.id)
                          showToast('Training session removed.')
                        }}
                        title="Delete class"
                      >
                        🗑
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* TAB 4: QR PASS SCANNER */}
          {activeTab === 'Scanner' && (
            <section className="admin-tab-pane">
              <div className="admin-heading">
                <div>
                  <span className="admin-eyebrow">Dojo Pass Verification</span>
                  <h1>QR Pass Scanner</h1>
                  <p>Scan a student's digital QR pass to verify membership and record immediate attendance.</p>
                </div>
              </div>

              <div className="admin-scanner-layout">
                <div className="admin-card admin-scanner-card">
                  <div className="admin-camera-box">
                    <div className="admin-camera-reticle">
                      <span className="corner c-tl" />
                      <span className="corner c-tr" />
                      <span className="corner c-bl" />
                      <span className="corner c-br" />
                      <div className="admin-scan-laser" />
                    </div>
                    <p>Place student digital pass inside frame</p>
                  </div>

                  {/* Manual / Simulated Scan Form */}
                  <div style={{ marginTop: '16px', display: 'grid', gap: '10px' }}>
                    <label style={{ fontSize: '11px', fontWeight: 600 }}>
                      Quick Scan Simulation (Choose Student to Scan Pass):
                      <select
                        style={{ width: '100%', minHeight: '42px', marginTop: '6px', padding: '0 10px', borderRadius: '8px', border: '1px solid #ccc' }}
                        value={scanToken}
                        onChange={(e) => {
                          setScanToken(e.target.value)
                          handleScanPass(e.target.value)
                        }}
                      >
                        {students.map((s) => (
                          <option key={s.id} value={`KOMS-PASS:${s.memberId}`}>
                            {s.name} ({s.memberId} - {s.rank})
                          </option>
                        ))}
                      </select>
                    </label>

                    <div style={{ display: 'flex', gap: '8px' }}>
                      <input
                        type="text"
                        value={scanToken}
                        onChange={(e) => setScanToken(e.target.value)}
                        placeholder="Enter pass token e.g. KOMS-PASS:KOMS-2026-001"
                        style={{ flex: 1, minHeight: '44px', padding: '0 12px', borderRadius: '10px', border: '1px solid #ccc' }}
                      />
                      <button
                        className="admin-btn admin-btn--primary"
                        onClick={() => handleScanPass()}
                      >
                        Verify & Check In
                      </button>
                    </div>
                  </div>

                  {/* Scan Result Confirmation Banner */}
                  {scanResult && (
                    <div
                      className={`admin-scan-result ${scanResult.success ? 'is-success' : 'is-error'}`}
                    >
                      {scanResult.success && scanResult.student ? (
                        <div style={{ display: 'flex', gap: '14px', alignItems: 'center' }}>
                          <img
                            src={scanResult.student.avatar?.url || assetConfig.studentAvatar}
                            alt={scanResult.student.name}
                            style={{ width: '50px', height: '50px', borderRadius: '50%', objectFit: 'cover', border: '2px solid #16a34a' }}
                          />
                          <div>
                            <div style={{ fontSize: '11px', fontWeight: 700, color: '#16a34a', textTransform: 'uppercase' }}>
                              ✓ PASS VERIFIED · ATTENDANCE RECORDED
                            </div>
                            <strong style={{ fontSize: '15px', display: 'block', color: '#121212' }}>
                              {scanResult.student.name}
                            </strong>
                            <small style={{ color: '#676b73' }}>
                              ID: {scanResult.student.memberId} · {scanResult.student.rank} · {scanResult.student.bloodGroup}
                            </small>
                          </div>
                        </div>
                      ) : (
                        <div>
                          <strong>✕ Verification Failed</strong>
                          <p style={{ margin: '4px 0 0 0', fontSize: '11px' }}>{scanResult.message}</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Verification Guidelines */}
                <div className="admin-card" style={{ padding: '20px' }}>
                  <h3 style={{ margin: '0 0 10px 0', fontSize: '14px' }}>Dojo Pass Verification Policy</h3>
                  <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '11px', color: '#676b73', display: 'grid', gap: '8px' }}>
                    <li>Validates student membership term (July 2026 – July 2027).</li>
                    <li>Ensures ₹1,000 official entrance admission fee was received.</li>
                    <li>Synchronizes check-in timestamps with the master student registry.</li>
                    <li>Student attendance rate updates in their own mobile portal in real time.</li>
                  </ul>
                </div>
              </div>
            </section>
          )}

          {/* TAB 5: STUDENT REGISTRY */}
          {activeTab === 'Students' && (
            <section className="admin-tab-pane">
              <div className="admin-heading">
                <div>
                  <span className="admin-eyebrow">Dojo Registry</span>
                  <h1>Registered Students ({students.length})</h1>
                  <p>Official student admission profiles extracted from Okinawa Shorin Ryu admission records.</p>
                </div>
              </div>

              <div className="admin-student-grid">
                {students.map((s) => (
                  <div className="admin-student-card" key={s.id}>
                    <img
                      src={s.avatar?.url || assetConfig.studentAvatar}
                      alt={s.name}
                      className="admin-registry-avatar"
                      onError={(e) => {
                        ;(e.currentTarget as HTMLImageElement).src = assetConfig.logo
                      }}
                    />
                    <div className="admin-registry-details">
                      <strong>{s.name}</strong>
                      <span className="admin-registry-id">{s.memberId}</span>
                      <p>
                        <strong>Rank:</strong> {s.rank || 'White Belt'}
                      </p>
                      <p>
                        <strong>Age / DOB:</strong> {s.age} · {s.dateOfBirth}
                      </p>
                      <p>
                        <strong>Blood Group:</strong> {s.bloodGroup}
                      </p>
                      <p>
                        <strong>Guardian:</strong> {s.fatherName || s.motherName}
                      </p>
                      <p>
                        <strong>Mobile:</strong> {s.phone} {s.whatsapp && `(WA: ${s.whatsapp})`}
                      </p>
                      <p className="admin-registry-address">
                        <strong>Address:</strong> {s.address}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* TAB 6: BELTS & SYLLABUS */}
          {activeTab === 'Belts' && (
            <section className="admin-tab-pane">
              <div className="admin-heading">
                <div>
                  <span className="admin-eyebrow">Grading & Promotion</span>
                  <h1>Karate Belts & Syllabus Ranking</h1>
                  <p>Authentic Okinawa Shorin Ryu belt hierarchy with colors, katas, and requirements.</p>
                </div>
              </div>

              <div className="admin-belt-hierarchy">
                {[
                  { rank: 'White Belt (10th & 9th Kyu)', color: '#FFFFFF', border: '2px solid #ccc', text: '#121212', kata: 'Junbi Undo, Zenkutsu / Shiko Dachi', desc: 'Beginning student. Emphasizes etiquette, bow (Rei), and basic stance discipline.' },
                  { rank: 'Yellow Belt (8th Kyu)', color: '#FACC15', text: '#121212', kata: 'Fukyugata Ichi, Jodan Uke, Gedan Barai', desc: 'First colored belt. Foundation in fundamental blocking and straight punch delivery.' },
                  { rank: 'Orange Belt (7th Kyu)', color: '#FB923C', text: '#FFFFFF', kata: 'Fukyugata Ni, Neko Ashi Dachi (Cat Stance)', desc: 'Transitioning stances and five-step continuous defense counters.' },
                  { rank: 'Green Belt (6th Kyu)', color: '#16A34A', text: '#FFFFFF', kata: 'Pinan Shodan, Mae-Geri / Yoko-Geri', desc: 'Developing strong roots. Introduction to light contact target sparring.' },
                  { rank: 'Blue Belt (5th Kyu)', color: '#2563EB', text: '#FFFFFF', kata: 'Pinan Nidan, Five-Step Kumite Drills', desc: 'Expanding horizon, rhythm, fluid transitions, and counter-striking.' },
                  { rank: 'Purple Belt (4th Kyu)', color: '#9333EA', text: '#FFFFFF', kata: 'Pinan Sandan, Combination Defenses', desc: 'Deepening tactical awareness, infighting, joint locking, and breathing.' },
                  { rank: 'Brown Belt (3rd–1st Kyu)', color: '#854D0E', text: '#FFFFFF', kata: 'Pinan Yondan, Pinan Godan, Naihanchi', desc: 'Senior student rank. Practical Bunkai mastery and assistant teaching.' },
                  { rank: 'Black Belt (1st Dan - Shodan)', color: '#121212', border: '2px solid #c8a951', text: '#FACC15', kata: 'Passai Dai, Kusanku, Okinawan Kobudo', desc: 'Full Dan grade. Embodying moral character, technical mastery, and dojo leadership.' },
                ].map((b) => (
                  <div className="admin-belt-row" key={b.rank}>
                    <div
                      className="admin-belt-strap-preview"
                      style={{ background: b.color, color: b.text, border: b.border || 'none' }}
                    >
                      <strong>{b.rank.split(' ')[0]}</strong>
                    </div>
                    <div style={{ flex: 1 }}>
                      <strong style={{ fontSize: '13px', display: 'block', color: '#121212' }}>{b.rank}</strong>
                      <p style={{ margin: '2px 0 4px', fontSize: '11px', color: '#676b73' }}>{b.desc}</p>
                      <small style={{ color: '#b5121b', fontSize: '10px' }}><strong>Syllabus Kata:</strong> {b.kata}</small>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* TAB 7: FEE MANAGEMENT */}
          {activeTab === 'Fees' && (
            <section className="admin-tab-pane">
              <div className="admin-heading">
                <div>
                  <span className="admin-eyebrow">Financial Tracking</span>
                  <h1>Dojo Fee Management</h1>
                  <p>Track offline tuition settlements and ₹1,000 entrance admission fees.</p>
                </div>
                <button
                  className="admin-btn admin-btn--primary"
                  onClick={() => setRecordFeeOpen(true)}
                >
                  ➕ Record Fee Payment
                </button>
              </div>

              <div className="admin-card">
                <div className="admin-card-head">
                  <h2>Student Fee Summary</h2>
                </div>
                <div className="admin-fee-table">
                  <div className="admin-fee-header">
                    <span>Student</span>
                    <span>Entrance Fee (₹1,000)</span>
                    <span>Latest Transaction</span>
                    <span>Status</span>
                  </div>
                  {students.map((s) => {
                    const fees = komsStore.getFees(s.id)
                    const latest = fees[0]
                    return (
                      <div className="admin-fee-row" key={s.id}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <img
                            src={s.avatar?.url || assetConfig.studentAvatar}
                            alt={s.name}
                            style={{ width: '28px', height: '28px', borderRadius: '50%', objectFit: 'cover' }}
                          />
                          <div>
                            <strong>{s.name}</strong>
                            <small style={{ display: 'block', color: '#888' }}>{s.memberId}</small>
                          </div>
                        </div>
                        <span style={{ color: '#16a34a', fontWeight: 700 }}>₹1,000 (Settled)</span>
                        <div>
                          <strong>{latest ? latest.label : 'Tuition'}</strong>
                          <small style={{ display: 'block', color: '#888' }}>
                            ₹{latest ? latest.amount.toLocaleString('en-IN') : '0'} · {latest?.paidDate || latest?.dueDate}
                          </small>
                        </div>
                        <span className="admin-paid-pill">PAID</span>
                      </div>
                    )
                  })}
                </div>
              </div>
            </section>
          )}

          {/* TAB 8: DOJO INFORMATION */}
          {activeTab === 'Dojo' && (
            <section className="admin-tab-pane">
              <div className="admin-heading">
                <div>
                  <span className="admin-eyebrow">Assigned Headquarters</span>
                  <h1>{devDojo.name}</h1>
                  <p>{devDojo.address}</p>
                </div>
              </div>

              <div className="admin-card" style={{ padding: '24px' }}>
                <h3 style={{ margin: '0 0 12px 0' }}>Dojo Branch Directory & Phone Lines</h3>
                <div style={{ display: 'grid', gap: '10px', fontSize: '12px' }}>
                  <div style={{ padding: '12px', background: '#fafafa', borderRadius: '8px' }}>
                    <strong>Headquarters:</strong> No: 13, Velu St, M.K.B Nagar, New Perungalathur, Chennai - 600063<br />
                    <strong>Phones:</strong> +91 96001 03987 / +91 97908 97178<br />
                    <strong>Instructors:</strong> Sensei B. Mathan & Sensei R. Ravikanth
                  </div>
                </div>
              </div>
            </section>
          )}
        </div>
      </main>

      {/* ===================================================================
          ADMIN MODALS
          =================================================================== */}

      {/* Modal: Schedule Class */}
      {addClassOpen && (
        <div className="admin-modal-backdrop" onClick={() => setAddClassOpen(false)}>
          <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <h2>Schedule New Training Class</h2>
              <button onClick={() => setAddClassOpen(false)}>✕</button>
            </div>
            <form onSubmit={handleAddClass} className="admin-modal-body">
              <label>
                <span>Training Day</span>
                <select value={newClassDay} onChange={(e) => setNewClassDay(e.target.value)}>
                  {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </label>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <label>
                  <span>Start Time</span>
                  <input value={newClassStart} onChange={(e) => setNewClassStart(e.target.value)} required />
                </label>
                <label>
                  <span>End Time</span>
                  <input value={newClassEnd} onChange={(e) => setNewClassEnd(e.target.value)} required />
                </label>
              </div>

              <label>
                <span>Class Title / Focus Drills</span>
                <input value={newClassTitle} onChange={(e) => setNewClassTitle(e.target.value)} required />
              </label>

              <label>
                <span>Assigned Sensei / Instructor</span>
                <input value={newClassInstructor} onChange={(e) => setNewClassInstructor(e.target.value)} required />
              </label>

              <label>
                <span>Belt Level Eligibility</span>
                <input value={newClassLevel} onChange={(e) => setNewClassLevel(e.target.value)} required />
              </label>

              <div className="admin-modal-actions">
                <button type="button" className="admin-btn admin-btn--secondary" onClick={() => setAddClassOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="admin-btn admin-btn--primary">
                  Publish Class Schedule
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Set Dojo Holiday */}
      {addHolidayOpen && (
        <div className="admin-modal-backdrop" onClick={() => setAddHolidayOpen(false)}>
          <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <h2>Set Dojo Leave / Holiday Date</h2>
              <button onClick={() => setAddHolidayOpen(false)}>✕</button>
            </div>
            <form onSubmit={handleAddHoliday} className="admin-modal-body">
              <label>
                <span>Holiday / Leave Occasion</span>
                <input
                  value={newHolidayTitle}
                  onChange={(e) => setNewHolidayTitle(e.target.value)}
                  placeholder="e.g. Diwali Break / Pongal Vacation"
                  required
                />
              </label>

              <label>
                <span>Dates of Closure</span>
                <input
                  value={newHolidayDate}
                  onChange={(e) => setNewHolidayDate(e.target.value)}
                  placeholder="e.g. 31 Oct 2026 – 02 Nov 2026"
                  required
                />
              </label>

              <label>
                <span>Description / Guidance for Students</span>
                <textarea
                  rows={3}
                  value={newHolidayDesc}
                  onChange={(e) => setNewHolidayDesc(e.target.value)}
                  placeholder="e.g. Regular evening classes suspended. Self-practice kata recommended."
                />
              </label>

              <div className="admin-modal-actions">
                <button type="button" className="admin-btn admin-btn--secondary" onClick={() => setAddHolidayOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="admin-btn admin-btn--primary">
                  Save Holiday
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Record Fee */}
      {recordFeeOpen && (
        <div className="admin-modal-backdrop" onClick={() => setRecordFeeOpen(false)}>
          <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <h2>Record Student Fee Payment</h2>
              <button onClick={() => setRecordFeeOpen(false)}>✕</button>
            </div>
            <form onSubmit={handleRecordFee} className="admin-modal-body">
              <label>
                <span>Select Student</span>
                <select
                  value={selectedStudentForFee}
                  onChange={(e) => setSelectedStudentForFee(e.target.value)}
                >
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.memberId})
                    </option>
                  ))}
                </select>
              </label>

              <label>
                <span>Fee Description</span>
                <input
                  value={feeLabel}
                  onChange={(e) => setFeeLabel(e.target.value)}
                  placeholder="e.g. Quarterly Dojo Tuition / Uniform Fee"
                  required
                />
              </label>

              <label>
                <span>Amount Paid (₹)</span>
                <input
                  type="number"
                  value={feeAmount}
                  onChange={(e) => setFeeAmount(e.target.value)}
                  required
                />
              </label>

              <div className="admin-modal-actions">
                <button type="button" className="admin-btn admin-btn--secondary" onClick={() => setRecordFeeOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="admin-btn admin-btn--primary">
                  Confirm & Issue Voucher
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="admin-toast">
          <span>{toast}</span>
        </div>
      )}
    </div>
  )
}
