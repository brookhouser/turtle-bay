import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { useBay } from '../context/useBay'
import { familyAccount } from '../family/roster'
import { StudyPage } from './StudyPage'
import { SAM_EMAIL } from './store'
import './study.css'

export function StudyRoute() {
  const { ready, session, kid } = useBay()
  const [params] = useSearchParams()
  if (!ready) return <p className="app-loading">Opening the bay...</p>
  if (!session) return <Navigate to="/" replace />
  if (session.role === 'parent') {
    const parentName = familyAccount(session.email)?.name ?? 'Parent'
    const as = params.get('as')
    if (as === 'sam') return <StudyPage role="sam" email={SAM_EMAIL} name="Sam" readOnly />
    if (as === 'me') return <StudyPage role="sam" email={session.email} name={parentName} />
    return <StudyPage role="parent" email={session.email} name={parentName} />
  }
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
