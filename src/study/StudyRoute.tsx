import { Link, Navigate } from 'react-router-dom'
import { useBay } from '../context/useBay'
import { StudyPage } from './StudyPage'
import { SAM_EMAIL } from './store'
import './study.css'

export function StudyRoute() {
  const { ready, session, kid } = useBay()
  if (!ready) return <p className="app-loading">Opening the bay...</p>
  if (!session) return <Navigate to="/" replace />
  if (session.role === 'parent') return <StudyPage role="parent" email={session.email} name="Parent" />
  if (!kid) return <Navigate to="/" replace />
  const sam = kid.googleEmail === SAM_EMAIL || kid.nickname.trim().toLowerCase() === 'sam'
  if (!sam) {
    return (
      <div className="study-app">
        <div className="study-wrap">
          <p className="study-kicker">Study</p>
          <h1 className="study-prompt">This desk is Sam’s.</h1>
          <Link className="study-text-btn" to="/home">Back</Link>
        </div>
      </div>
    )
  }
  return <StudyPage role="sam" email={kid.googleEmail || SAM_EMAIL} name={kid.nickname || 'Sam'} />
}
