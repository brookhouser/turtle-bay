import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useBay } from '../context/useBay'
import { FAMILY_ACCOUNTS, familyAccount } from '../family/roster'
import { SAM_EMAIL } from '../study/store'
import './portal.css'

type Tile = { href: string; title: string; detail: string }

function tilesFor(role: 'parent' | 'kid', email: string, focus: string | undefined): Tile[] {
  if (role === 'parent') {
    return [
      { href: '/trip', title: 'Road trip', detail: 'Plan the family drive together. Route, ideas, and the packing list.' },
      { href: '/study', title: 'Study', detail: 'Sam’s desk, a read-only look at his progress, or your own copy.' },
      { href: '/parent#bays', title: 'Turtle Bay', detail: 'Wally’s pet, coins, and the bays.' },
      { href: '/parent#chores', title: 'Chores', detail: 'Routines, tasks, and rewards.' },
      { href: '/parent', title: 'Parent dashboard', detail: 'How the bays are doing, and the next drill.' },
    ]
  }
  if (email === SAM_EMAIL || focus === 'rewards') {
    return [
      { href: '/trip', title: 'Road trip', detail: 'The family route, ideas, and bingo.' },
      { href: '/study', title: 'Study', detail: 'History for Friday, and Spanish 4A.' },
      { href: '/home', title: 'Chores', detail: 'Today, rewards, and assignments.' },
    ]
  }
  return [
    { href: '/trip', title: 'Road trip', detail: 'Stops, ideas, and the countdown.' },
    { href: '/home', title: 'Turtle Bay', detail: 'Your turtle, coins, and the bay.' },
    { href: '/chores', title: 'Chores', detail: 'What is checked off today.' },
  ]
}

export function PortalPage() {
  const { ready, session, kid, mode, bootError, signInAccount, signOutBay } = useBay()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (!ready) return <p className="app-loading">Opening the house...</p>

  const signedIn = Boolean(session)
  const email = session?.role === 'parent' ? session.email : kid?.googleEmail || ''
  const person = familyAccount(email)
  const tiles = session ? tilesFor(session.role, email, kid?.focus) : []

  return (
    <div className="portal">
      <div className="portal-wrap">
        <header className="portal-top">
          <div>
            <p className="portal-kicker">{signedIn ? person?.name ?? 'Signed in' : 'Brookhouser'}</p>
            <h1>Home</h1>
            <div className="portal-rule" />
          </div>
          {signedIn ? (
            <button type="button" className="portal-text" onClick={() => void signOutBay()}>Sign out</button>
          ) : null}
        </header>
        {signedIn ? (
          <section className="portal-grid" aria-label="Family apps">
            {tiles.map((tile) => (
              <Link key={tile.href + tile.title} className="portal-tile" to={tile.href}>
                <strong>{tile.title}</strong>
                <span>{tile.detail}</span>
              </Link>
            ))}
          </section>
        ) : (
          <>
            <p>Sign in with Google. Each person sees the rooms that are theirs.</p>
            <div className="portal-sign" aria-label="Family sign in">
              {FAMILY_ACCOUNTS.map((account) => (
                <button
                  key={account.email}
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setBusy(true)
                    setError(null)
                    void signInAccount(mode === 'firebase' ? undefined : account.email).then((message) => {
                      setBusy(false)
                      if (message) setError(message)
                    })
                  }}
                >
                  {account.name}
                </button>
              ))}
            </div>
            <p className="portal-quiet">{mode === 'firebase' ? 'Sam’s first Google sign-in may wait for a parent to approve it in Family Link.' : 'Demo sign-in stands in for Google on this computer.'}</p>
          </>
        )}
        {error || bootError ? <p className="portal-note" role="alert">{error || bootError}</p> : null}
      </div>
    </div>
  )
}
