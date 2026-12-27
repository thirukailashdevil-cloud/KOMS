import { useState } from 'react'
import { assetConfig } from '../config/assets'
import { devDojo, devEvents } from '../data/devSampleData'
import type { Student } from '../models/koms'
import { komsStore } from '../services/komsStore'
import { Icon, type StudentIconName } from '../student/components/Icon'
import { ManagedImage } from '../student/components/ManagedImage'
import './home.css'

interface GeneralHomeScreenProps {
  onLoginSuccess: () => void
}

export function GeneralHomeScreen({ onLoginSuccess }: GeneralHomeScreenProps) {
  const [activeTab, setActiveTab] = useState<'home' | 'dojos' | 'belts' | 'student-login' | 'admin-login'>('home')
  
  // Student Login state
  const [userId, setUserId] = useState('')
  const [password, setPassword] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  // Admin Login state
  const [adminPassword, setAdminPassword] = useState('')
  const [adminError, setAdminError] = useState('')

  const students = komsStore.getStudents()

  function handleStudentLogin(e?: React.FormEvent) {
    if (e) e.preventDefault()
    setErrorMsg('')
    setSuccessMsg('')

    if (!userId.trim()) {
      setErrorMsg('Please enter your Student Name or Member ID.')
      return
    }
    if (!password.trim()) {
      setErrorMsg('Please enter your Date of Birth as password.')
      return
    }

    const res = komsStore.loginStudent(userId, password)
    if (res.success) {
      setSuccessMsg(res.message)
      setTimeout(() => {
        onLoginSuccess()
      }, 500)
    } else {
      setErrorMsg(res.message)
    }
  }

  function handleAdminLogin(e: React.FormEvent) {
    e.preventDefault()
    setAdminError('')
    const res = komsStore.loginAdmin(adminPassword)
    if (res.success) {
      onLoginSuccess()
    } else {
      setAdminError(res.message)
    }
  }

  function quickFillStudent(s: Student) {
    setUserId(s.name)
    setPassword(s.dateOfBirth)
    setErrorMsg('')
  }

  return (
    <div className="home-shell">
      {/* Top Header with Corner Logo */}
      <header className="home-topbar">
        <div className="home-brand">
          <img src={assetConfig.logo} alt="KOMS Logo" className="home-corner-logo" />
          <div className="home-brand-text">
            <strong>KOMS</strong>
            <small>Okinawa Shorin Ryu India</small>
          </div>
        </div>

        <nav className="home-nav-tabs">
          <button
            className={activeTab === 'home' ? 'active' : ''}
            onClick={() => setActiveTab('home')}
          >
            <Icon name="home" size={16} />
            <span>Home</span>
          </button>
          <button
            className={activeTab === 'dojos' ? 'active' : ''}
            onClick={() => setActiveTab('dojos')}
          >
            <Icon name="dojo" size={16} />
            <span>Dojos</span>
          </button>
          <button
            className={activeTab === 'belts' ? 'active' : ''}
            onClick={() => setActiveTab('belts')}
          >
            <Icon name="belt" size={16} />
            <span>Belts</span>
          </button>
          <button
            className={activeTab === 'student-login' ? 'active is-primary' : 'is-primary'}
            onClick={() => setActiveTab('student-login')}
          >
            <Icon name="user" size={16} />
            <span>Student Login</span>
          </button>
          <button
            className={activeTab === 'admin-login' ? 'active' : ''}
            onClick={() => setActiveTab('admin-login')}
          >
            <Icon name="shield" size={16} />
            <span>Sensei Admin</span>
          </button>
        </nav>
      </header>

      {/* Main Content Area */}
      <main className="home-content">
        {/* TAB 1: Home & Events */}
        {activeTab === 'home' && (
          <section className="home-tab-pane">
            <div className="home-hero">
              <ManagedImage src={assetConfig.dashboardBanner} alt="Karate training" fallback="KOMS" />
              <div className="home-hero-overlay" />
              <div className="home-hero-text">
                <span className="home-badge">Traditional Okinawan Martial Arts</span>
                <h1>Okinawa Shorin Ryu Karate Do — India</h1>
                <p>
                  Discipline, technique, and moral strength for young karatekas across Chennai dojos.
                </p>
                <div className="home-hero-actions">
                  <button
                    className="home-btn home-btn--primary"
                    onClick={() => setActiveTab('student-login')}
                  >
                    <Icon name="user" size={17} />
                    Student Portal Login
                  </button>
                  <button
                    className="home-btn home-btn--secondary"
                    onClick={() => setActiveTab('dojos')}
                  >
                    <Icon name="dojo" size={17} />
                    Explore Our Dojos
                  </button>
                </div>
              </div>
            </div>

            {/* Upcoming Events Section */}
            <div className="home-section-head">
              <div>
                <span>Official Dojo Calendar</span>
                <h2>Upcoming Tournaments & Events</h2>
              </div>
            </div>

            <div className="home-event-grid">
              {devEvents.map((evt) => (
                <article className="home-event-card" key={evt.id}>
                  <div className="home-event-badge">Upcoming</div>
                  <span className="home-event-date">
                    <Icon name="calendar" size={15} />
                    {evt.date}
                  </span>
                  <h3>{evt.title}</h3>
                  <p>{evt.description}</p>
                  <small>
                    <Icon name="location" size={14} />
                    {evt.location}
                  </small>
                </article>
              ))}
            </div>

            {/* Quick Login Callout */}
            <div className="home-cta-box">
              <div>
                <h3>Already registered with Okinawa Shorin Ryu India?</h3>
                <p>Access your training schedule, attendance records, digital QR pass, and belt progress.</p>
              </div>
              <button
                className="home-btn home-btn--primary"
                onClick={() => setActiveTab('student-login')}
              >
                Sign In With Date of Birth
              </button>
            </div>
          </section>
        )}

        {/* TAB 2: Dojos Showcase */}
        {activeTab === 'dojos' && (
          <section className="home-tab-pane">
            <div className="home-section-head">
              <div>
                <span>Affiliated Headquarters & Branches</span>
                <h2>Chennai Training Centers</h2>
              </div>
            </div>

            <div className="home-dojo-hero-card">
              <img src={devDojo.banner?.url || assetConfig.dojoBanner} alt={devDojo.name} />
              <div className="home-dojo-hero-info">
                <span className="home-badge">Headquarters</span>
                <h2>{devDojo.name}</h2>
                <p>
                  <Icon name="location" size={15} />
                  {devDojo.address}
                </p>
                <p style={{ marginTop: '6px' }}>
                  <Icon name="phone" size={15} />
                  Contact: {devDojo.phone} · Chief Instructors: {devDojo.instructor}
                </p>
              </div>
            </div>

            <div className="home-branch-grid">
              {[
                { name: 'New Perungalathur Central Dojo', addr: 'No: 13, Velu St, M.K.B Nagar, Chennai - 600063', lead: 'Sensei B. Mathan' },
                { name: 'Old Perungalathur Branch', addr: '3/24, Ranganagar, Nehru Street, Chennai - 600063', lead: 'Sensei R. Ravikanth' },
                { name: 'Mudichur Training Center', addr: '4/444, Gangai Street, Ranga Nagar, Mudichur, Chennai - 600048', lead: 'Senior Training Team' },
                { name: 'West Tambaram Center', addr: 'CTO Colony 2nd Street, Lakshmipuram, West Tambaram - 600045', lead: 'Senior Dan Instructors' },
                { name: 'Madhanapuram Branch', addr: 'No: 1, Kurinji Nagar 1st Cross, Madhanapuram, Chennai - 600063', lead: 'Dojo Instructor Council' },
              ].map((b) => (
                <div className="home-branch-card" key={b.name}>
                  <strong>{b.name}</strong>
                  <p>{b.addr}</p>
                  <small>
                    <Icon name="user" size={14} />
                    Instructor: {b.lead}
                  </small>
                </div>
              ))}
            </div>

            {/* Dojo Kun */}
            <div className="home-dojokun-card">
              <h3>Dojo Kun — The Five Precepts of Karate (道場訓)</h3>
              <ol>
                <li>Seek perfection of character (人格完成に努むること)</li>
                <li>Be faithful and sincere (誠の道を守ること)</li>
                <li>Endeavor to excel and persevere (努力の精神を養うこと)</li>
                <li>Respect etiquette and seniors (礼儀を重んずること)</li>
                <li>Refrain from violent behavior (血気の勇を戒むること)</li>
              </ol>
            </div>
          </section>
        )}

        {/* TAB 3: Karate Belts & Progression Animation */}
        {activeTab === 'belts' && (
          <section className="home-tab-pane">
            <div className="home-section-head">
              <div>
                <span>Martial Arts Ranking Syllabus</span>
                <h2>Karate Belt Hierarchy & Animation</h2>
                <p>Authentic Okinawan Shorin Ryu Kyu to Dan progression with requirements.</p>
              </div>
            </div>

            <div className="home-belts-list">
              {[
                { kyu: '10th & 9th Kyu', name: 'White Belt (白帯 - Shiro Obi)', color: '#FFFFFF', border: '1px solid #ccc', text: '#121212', kata: 'Junbi Undo, Stances (Zenkutsu / Shiko)', desc: 'Purity, blank canvas, fundamental stances, balance, and etiquette.' },
                { kyu: '8th Kyu', name: 'Yellow Belt (黄帯 - Kiiro Obi)', color: '#FACC15', text: '#121212', kata: 'Fukyugata Ichi, Gedan Barai, Jodan Uke', desc: 'First beam of light, basic blocks, front kicks, and counter punches.' },
                { kyu: '7th Kyu', name: 'Orange Belt (橙帯 - Daidaiiro Obi)', color: '#FB923C', text: '#FFFFFF', kata: 'Fukyugata Ni, Neko Ashi Dachi', desc: 'Growing warmth and strength, stance shifting, and five-step partner drills.' },
                { kyu: '6th Kyu', name: 'Green Belt (緑帯 - Midori Obi)', color: '#16A34A', text: '#FFFFFF', kata: 'Pinan Shodan, Basic Kumite Sparring', desc: 'Deepening roots, side kicks, defensive evasion, and target accuracy.' },
                { kyu: '5th Kyu', name: 'Blue Belt (青帯 - Aoiro Obi)', color: '#2563EB', text: '#FFFFFF', kata: 'Pinan Nidan, Intermediate Sparring', desc: 'Skyward expansion, fluid combinations, sweeping blocks, and rhythm.' },
                { kyu: '4th Kyu', name: 'Purple Belt (紫帯 - Murasakiiro Obi)', color: '#9333EA', text: '#FFFFFF', kata: 'Pinan Sandan, Counter Offense', desc: 'Transitions of dusk, close-quarter strikes, wrist releases, and breathing.' },
                { kyu: '3rd–1st Kyu', name: 'Brown Belt (茶帯 - Chairo Obi)', color: '#854D0E', text: '#FFFFFF', kata: 'Pinan Yondan / Godan, Naihanchi Shodan', desc: 'Earth and ripening harvest, power generation, advanced Bunkai applications.' },
                { kyu: '1st Dan (Shodan)', name: 'Black Belt (黒帯 - Kuro Obi)', color: '#121212', border: '1px solid #c8a951', text: '#FACC15', kata: 'Passai Dai, Kusanku, Kobudo Weapons', desc: 'Mastery of basics, physical and spiritual embodiment of Shorin Ryu tradition.' },
              ].map((b, idx) => (
                <div className="home-belt-card" key={b.name} style={{ animationDelay: `${idx * 0.08}s` }}>
                  <div
                    className="home-belt-strap"
                    style={{ background: b.color, color: b.text, border: b.border || 'none' }}
                  >
                    <span className="home-belt-knot" />
                    <strong>{b.kyu}</strong>
                    <span className="home-belt-tip">KOMS</span>
                  </div>
                  <div className="home-belt-info">
                    <h4>{b.name}</h4>
                    <p>{b.desc}</p>
                    <small><strong>Key Syllabus:</strong> {b.kata}</small>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* TAB 4: Student Login Panel */}
        {activeTab === 'student-login' && (
          <section className="home-tab-pane">
            <div className="home-login-container">
              <div className="home-login-card">
                <div className="home-login-head">
                  <img src={assetConfig.logo} alt="KOMS" className="home-login-logo" />
                  <h2>Student Portal Sign In</h2>
                  <p>
                    Enter your registered <strong>Student Name</strong> as User ID and your{' '}
                    <strong>Date of Birth</strong> as Password.
                  </p>
                </div>

                {errorMsg && (
                  <div className="home-alert home-alert--error">
                    <Icon name="alert" size={16} />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {successMsg && (
                  <div className="home-alert home-alert--success">
                    <Icon name="check" size={16} />
                    <span>{successMsg}</span>
                  </div>
                )}

                <form onSubmit={handleStudentLogin} className="home-form">
                  <label>
                    <span>User ID (Student Full Name or Member ID)</span>
                    <input
                      type="text"
                      value={userId}
                      onChange={(e) => setUserId(e.target.value)}
                      placeholder="e.g. M.P. Niranjana Sri or KOMS-2026-001"
                      required
                    />
                  </label>

                  <label>
                    <span>Password (Date of Birth)</span>
                    <input
                      type="text"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="e.g. 30.10.2019 or 04/08/2016"
                      required
                    />
                    <small style={{ color: '#888', marginTop: '3px', fontSize: '10px' }}>
                      Tip: Enter exactly as in your admission form (e.g. 30.10.2019 or 04/08/2016)
                    </small>
                  </label>

                  <button type="submit" className="home-btn home-btn--primary" style={{ width: '100%', marginTop: '10px' }}>
                    Sign In to Student Workspace
                  </button>
                </form>

                {/* Quick Student Filler for Testing */}
                <div className="home-quick-fill">
                  <div className="home-quick-fill-title">
                    <span>⚡ Quick Test Login (16 Registered Students)</span>
                    <small>Tap any student to auto-fill their credentials:</small>
                  </div>
                  <div className="home-chips-scroll">
                    {students.map((s) => (
                      <button
                        type="button"
                        key={s.id}
                        className="home-student-chip"
                        onClick={() => quickFillStudent(s)}
                      >
                        <img
                          src={s.avatar?.url || assetConfig.studentAvatar}
                          alt={s.name}
                          onError={(e) => { (e.currentTarget as HTMLImageElement).src = assetConfig.logo }}
                        />
                        <div>
                          <strong>{s.name}</strong>
                          <small>DOB: {s.dateOfBirth}</small>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* TAB 5: Sensei Admin Login */}
        {activeTab === 'admin-login' && (
          <section className="home-tab-pane">
            <div className="home-login-container">
              <div className="home-login-card">
                <div className="home-login-head">
                  <div className="home-admin-badge-icon">
                    <Icon name="shield" size={32} />
                  </div>
                  <h2>Sensei Administration Access</h2>
                  <p>Authorized access for Okinawa Shorin Ryu dojo instructors and officials.</p>
                </div>

                {adminError && (
                  <div className="home-alert home-alert--error">
                    <Icon name="alert" size={16} />
                    <span>{adminError}</span>
                  </div>
                )}

                <form onSubmit={handleAdminLogin} className="home-form">
                  <label>
                    <span>Admin Security Password</span>
                    <input
                      type="password"
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      placeholder="Enter administrator password"
                      required
                    />
                    <small style={{ color: '#888', marginTop: '3px', fontSize: '10px' }}>
                      Default preview password: <code>sensei</code> or <code>admin</code>
                    </small>
                  </label>

                  <button type="submit" className="home-btn home-btn--primary" style={{ width: '100%', marginTop: '10px' }}>
                    Access Dojo Administration
                  </button>
                </form>
              </div>
            </div>
          </section>
        )}
      </main>

      {/* Mobile Bottom Navigation for Android Viewport */}
      <nav className="home-mobile-nav">
        <button
          className={activeTab === 'home' ? 'active' : ''}
          onClick={() => setActiveTab('home')}
        >
          <Icon name="home" size={18} />
          <span>Home</span>
        </button>
        <button
          className={activeTab === 'dojos' ? 'active' : ''}
          onClick={() => setActiveTab('dojos')}
        >
          <Icon name="dojo" size={18} />
          <span>Dojos</span>
        </button>
        <button
          className={activeTab === 'belts' ? 'active' : ''}
          onClick={() => setActiveTab('belts')}
        >
          <Icon name="belt" size={18} />
          <span>Belts</span>
        </button>
        <button
          className={activeTab === 'student-login' ? 'active' : ''}
          onClick={() => setActiveTab('student-login')}
        >
          <Icon name="user" size={18} />
          <span>Login</span>
        </button>
        <button
          className={activeTab === 'admin-login' ? 'active' : ''}
          onClick={() => setActiveTab('admin-login')}
        >
          <Icon name="shield" size={18} />
          <span>Admin</span>
        </button>
      </nav>
    </div>
  )
}
