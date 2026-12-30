import { useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { APP_NAME } from './config'
import { AppShell } from './components/Shell'
import { BayProvider } from './context/BayContext'
import { useBay } from './context/useBay'
import { CarePage } from './pages/CarePage'
import { ChoresPage } from './pages/ChoresPage'
import { ChallengesPage } from './pages/ChallengesPage'
import { HabitatPage } from './pages/HabitatPage'
import { HomePage } from './pages/HomePage'
import { LessonPage } from './pages/LessonPage'
import { LoginPage } from './pages/LoginPage'
import { PortalPage } from './pages/PortalPage'
import { isPortalHost } from './lib/host'
import { NamePage } from './pages/NamePage'
import { ParentPage } from './pages/ParentPage'
import { StudyRoute } from './study/StudyRoute'
import { TripPage } from './pages/TripPage'
import { ShopPage } from './pages/ShopPage'
import { SpellingPage } from './pages/SpellingPage'
import type { ReactNode } from 'react'

function KidGate({ children, named = false }: { children: ReactNode; named?: boolean }) {
  const { ready, session, kid } = useBay()
  if (!ready) return <p className="app-loading">Opening the bay...</p>
  if (!session || session.role !== 'kid' || !kid) return <Navigate to="/" replace />
  const needsName = kid.focus !== 'rewards' && !kid.turtle.named
  if (named && needsName) return <Navigate to="/name" replace />
  if (!named && !needsName) return <Navigate to="/home" replace />
  return children
}

function ParentGate({ children }: { children: ReactNode }) {
  const { ready, session } = useBay()
  if (!ready) return <p className="app-loading">Opening the bay...</p>
  if (!session || session.role !== 'parent') return <Navigate to="/" replace />
  return children
}

function RoutesView() {
  useEffect(() => {
    document.title = APP_NAME
  }, [])

  return (
    <Routes>
      <Route path="/" element={isPortalHost() ? <PortalPage /> : <LoginPage />} />
      <Route path="/portal" element={<PortalPage />} />
      <Route path="/name" element={<KidGate><NamePage /></KidGate>} />
      <Route path="/home" element={<KidGate named><AppShell><HomePage /></AppShell></KidGate>} />
      <Route path="/chores" element={<KidGate named><AppShell><ChoresPage /></AppShell></KidGate>} />
      <Route path="/challenges" element={<KidGate named><AppShell><ChallengesPage /></AppShell></KidGate>} />
      <Route path="/lesson/:lessonId" element={<KidGate named><LessonPage /></KidGate>} />
      <Route path="/custom/:challengeId" element={<KidGate named><LessonPage /></KidGate>} />
      <Route path="/spelling" element={<KidGate named><SpellingPage /></KidGate>} />
      <Route path="/spelling/:challengeId" element={<KidGate named><SpellingPage /></KidGate>} />
      <Route path="/shop" element={<KidGate named><AppShell><ShopPage /></AppShell></KidGate>} />
      <Route path="/care" element={<KidGate named><AppShell><CarePage /></AppShell></KidGate>} />
      <Route path="/habitat" element={<KidGate named><AppShell><HabitatPage /></AppShell></KidGate>} />
      <Route path="/parent" element={<ParentGate><ParentPage /></ParentGate>} />
      <Route path="/study" element={<StudyRoute />} />
      <Route path="/trip" element={<TripPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

function routerBasename(): string {
  const base = import.meta.env.BASE_URL
  if (!base || base === '/') return ''
  return base.endsWith('/') ? base.slice(0, -1) : base
}

export default function App() {
  return (
    <BrowserRouter basename={routerBasename()}>
      <BayProvider>
        <RoutesView />
      </BayProvider>
    </BrowserRouter>
  )
}
