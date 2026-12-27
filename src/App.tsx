import { Component, lazy, Suspense, useEffect, useState, type ErrorInfo, type ReactNode } from 'react'
import { GeneralHomeScreen } from './home/GeneralHomeScreen'
import { komsStore } from './services/komsStore'

const AdminPanel = lazy(() => import('./admin/AdminPanel'))
const StudentPanel = lazy(() => import('./student/StudentPanel'))

class AppErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('KOMS panel failed to render', error, info)
  }

  render() {
    if (this.state.failed) {
      return (
        <div className="app-state">
          <span>K</span>
          <h1>We couldn’t open this panel</h1>
          <p>Please refresh the page. If the issue continues, contact KOMS support.</p>
          <button onClick={() => window.location.reload()}>Reload panel</button>
        </div>
      )
    }
    return this.props.children
  }
}

export default function App() {
  const [session, setSession] = useState(komsStore.getSession())

  useEffect(() => {
    return komsStore.subscribe(() => {
      setSession(komsStore.getSession())
    })
  }, [])

  const hashAdmin = window.location.pathname.startsWith('/admin') || window.location.hash === '#admin'
  const isAdmin = session.role === 'admin' || hashAdmin
  const isStudent = session.role === 'student'

  return (
    <AppErrorBoundary>
      <Suspense
        fallback={
          <div className="app-state app-state--loading">
            <span>K</span>
            <i />
            <p>Opening Okinawa Shorin Ryu Portal…</p>
          </div>
        }
      >
        {isAdmin ? (
          <AdminPanel onSignOut={() => setSession(komsStore.getSession())} />
        ) : isStudent ? (
          <StudentPanel
            initialStudent={session.student}
            onSignOut={() => setSession(komsStore.getSession())}
          />
        ) : (
          <GeneralHomeScreen onLoginSuccess={() => setSession(komsStore.getSession())} />
        )}
      </Suspense>
    </AppErrorBoundary>
  )
}
