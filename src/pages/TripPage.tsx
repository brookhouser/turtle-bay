import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useBay } from '../context/useBay'
import { tripPerson } from '../trip/access'
import { daysUntil, formatDay } from '../trip/dates'
import { buildDays, chargeEstimate, nightTotal, routeStops, schedule, statesCrossed, targetCompare } from '../trip/plan'
import { fallbackLegs, loadLegs } from '../trip/routing'
import {
  EditConflict,
  deleteRemoteDoc,
  replaceRemoteStops,
  saveDemoTrip,
  saveRemoteDoc,
  saveRemoteMeta,
  seedRemoteOnce,
  tripUsesFirebase,
  watchDemoTrip,
  watchRemoteTrip,
} from '../trip/store'
import { insertIdea, previewLongerPlan, suggestions } from '../trip/suggest'
import { PEOPLE, WEEKDAYS, type Leg, type PersonKey, type StopStatus, type StopType, type TripIdea, type TripState, type TripStop } from '../trip/types'
import './trip.css'

type Tab = 'route' | 'ideas' | 'family'

const STOP_TYPES: StopType[] = ['start', 'overnight', 'attraction', 'food', 'charging', 'finish']
const STATUSES: StopStatus[] = ['idea', 'planned', 'booked', 'maybe']

function blankStop(order: number): TripStop {
  return {
    id: `stop-${Date.now()}`,
    order,
    name: '',
    location: '',
    state: '',
    lat: null,
    lng: null,
    type: 'overnight',
    nights: 1,
    notes: '',
    links: [],
    closedWeekdays: [],
    status: 'idea',
    optional: false,
    included: true,
    fixedNights: null,
    hoursNote: '',
    updatedAt: Date.now(),
    updatedBy: '',
  }
}

function MapBoard({ stops }: { stops: TripStop[] }) {
  const points = stops.filter((stop) => stop.lat != null && stop.lng != null)
  const project = (lat: number, lng: number) => ({
    x: ((lng + 125) / 59) * 640,
    y: ((50 - lat) / 26) * 280,
  })
  const line = points.map((stop) => {
    const point = project(stop.lat!, stop.lng!)
    return `${point.x},${point.y}`
  }).join(' ')
  return (
    <svg className="trip-map" viewBox="0 0 640 280" role="img" aria-label="Route map with stops in order">
      <rect width="640" height="280" fill="#d7e4ea" />
      <path d="M40 70 L120 40 L210 55 L280 30 L360 48 L470 36 L560 70 L600 120 L560 190 L470 230 L360 210 L250 240 L140 210 L70 160 Z" fill="#f4efe4" stroke="#c9bba6" />
      {line ? <polyline points={line} fill="none" stroke="#6e2430" strokeWidth="3" /> : null}
      {points.map((stop, index) => {
        const point = project(stop.lat!, stop.lng!)
        return (
          <g key={stop.id}>
            <circle cx={point.x} cy={point.y} r="8" fill="#1c1915" />
            <text x={point.x} y={point.y - 12} textAnchor="middle" fontSize="11" fill="#1c1915">{index + 1}</text>
          </g>
        )
      })}
    </svg>
  )
}

export function TripPage() {
  const { ready, session, kid } = useBay()
  const person = tripPerson(session, kid)
  const [state, setState] = useState<TripState | null>(null)
  const [tab, setTab] = useState<Tab>('route')
  const [legs, setLegs] = useState<Map<string, Leg>>(new Map())
  const [routeNote, setRouteNote] = useState('Loading road miles.')
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<TripStop | null>(null)
  const [undoStop, setUndoStop] = useState<TripStop | null>(null)
  const [preview, setPreview] = useState<TripStop[] | null>(null)
  const [ideaDraft, setIdeaDraft] = useState('')
  const [commentDraft, setCommentDraft] = useState<Record<string, string>>({})
  const [checkDraft, setCheckDraft] = useState('')

  useEffect(() => {
    if (!person) return
    if (!tripUsesFirebase()) return watchDemoTrip(setState)
    let stop = () => {}
    void seedRemoteOnce(person).then(() => {
      stop = watchRemoteTrip(setState, setError)
    }).catch(() => setError('Could not open the shared trip. The trip rules need to be deployed before live sync works.'))
    return () => stop()
  }, [person])

  const shownStops = preview ?? state?.stops ?? []
  const planned = useMemo(() => (state ? schedule(shownStops, state.meta.startDate) : []), [state, shownStops])

  useEffect(() => {
    if (!state) return
    const stops = routeStops(preview ?? state.stops)
    setLegs(fallbackLegs(stops))
    setRouteNote('Showing a straight-line estimate while road miles load.')
    let cancelled = false
    void loadLegs(stops).then((next) => {
      if (cancelled) return
      setLegs(next)
      const road = [...next.values()].filter((leg) => leg.source === 'road').length
      setRouteNote(road === next.size && next.size > 0
        ? 'Road miles and times come from OSRM road routing.'
        : 'Some legs use a straight-line estimate because road routing did not answer.')
    })
    return () => {
      cancelled = true
    }
  }, [state, preview])

  if (!ready) return <p className="app-loading">Opening the trip...</p>
  if (!person) {
    return (
      <div className="trip">
        <div className="trip-wrap">
          <h1>Road trip</h1>
          <p>This planner is only for Kevin, Beth, Sam, and Wally.</p>
          <Link to="/portal">Back to the house</Link>
        </div>
      </div>
    )
  }
  if (!state) return <p className="app-loading">{error ?? 'Opening the trip...'}</p>

  const nights = nightTotal(shownStops)
  const days = buildDays(planned, legs)
  const notes = suggestions({ ...state, stops: shownStops }, legs)
  const countdown = daysUntil(state.meta.startDate)

  async function persistMeta(next: TripState['meta'], expected: number) {
    if (!tripUsesFirebase()) {
      saveDemoTrip({ ...state!, meta: next })
      setState({ ...state!, meta: next })
      return
    }
    await saveRemoteMeta(next, expected)
  }

  async function persistStop(stop: TripStop, expected?: number) {
    if (!tripUsesFirebase()) {
      const current = state!.stops.find((item) => item.id === stop.id)
      if (expected != null && current && current.updatedAt !== expected) throw new EditConflict()
      const stops = current ? state!.stops.map((item) => (item.id === stop.id ? stop : item)) : [...state!.stops, stop]
      const next = { ...state!, stops }
      saveDemoTrip(next)
      setState(next)
      return
    }
    await saveRemoteDoc('stops', stop.id, stop, expected)
  }

  async function persistIdea(idea: TripIdea, expected?: number) {
    if (!tripUsesFirebase()) {
      const current = state!.ideas.find((item) => item.id === idea.id)
      if (expected != null && current && current.updatedAt !== expected) throw new EditConflict()
      const ideas = current ? state!.ideas.map((item) => (item.id === idea.id ? idea : item)) : [...state!.ideas, idea]
      const next = { ...state!, ideas }
      saveDemoTrip(next)
      setState(next)
      return
    }
    await saveRemoteDoc('ideas', idea.id, idea, expected)
  }

  function stamp<T extends { updatedAt: number; updatedBy: string }>(item: T): T {
    return { ...item, updatedAt: Date.now(), updatedBy: person! }
  }

  return (
    <div className="trip">
      <div className="trip-wrap">
        <header className="trip-top">
          <div>
            <p className="trip-kicker">{PEOPLE.find((item) => item.key === person)?.name} is planning</p>
            <h1>Road trip</h1>
            <p className="trip-sub">{state.meta.vehicle}. Leaves {formatDay(state.meta.startDate)}.</p>
          </div>
          <Link className="trip-back" to="/portal">House</Link>
        </header>

        <section className="trip-stats" aria-label="Trip snapshot">
          <article><strong>{countdown > 0 ? countdown : 0}</strong><span>{countdown === 1 ? 'day to go' : 'days to go'}</span></article>
          <article><strong>{nights}</strong><span>nights on this plan</span></article>
          <article><strong>{statesCrossed(shownStops).length}</strong><span>states on the route</span></article>
        </section>

        <section className="trip-card">
          <h2>Night target</h2>
          <p>{targetCompare(nightTotal(state.stops), state.meta.targetMin, state.meta.targetMax)}</p>
          {preview ? <p>Preview shows {nights} nights. The saved route is unchanged until you apply it.</p> : null}
          <div className="trip-target">
            <label>Low <input type="number" min={1} max={40} value={state.meta.targetMin} onChange={(event) => {
              const targetMin = Number(event.target.value)
              void persistMeta(stamp({ ...state.meta, targetMin }), state.meta.updatedAt).catch((err: unknown) => setError(err instanceof Error ? err.message : 'Could not save the target.'))
            }} /></label>
            <label>High <input type="number" min={1} max={40} value={state.meta.targetMax} onChange={(event) => {
              const targetMax = Number(event.target.value)
              void persistMeta(stamp({ ...state.meta, targetMax }), state.meta.updatedAt).catch((err: unknown) => setError(err instanceof Error ? err.message : 'Could not save the target.'))
            }} /></label>
          </div>
          <p className="trip-quiet">Brunswick, Tilghman Island, and Cary stay at 2 nights.</p>
        </section>

        <div className="trip-tabs" role="tablist">
          {(['route', 'ideas', 'family'] as Tab[]).map((item) => (
            <button key={item} type="button" role="tab" aria-selected={tab === item} onClick={() => setTab(item)}>{item === 'route' ? 'Route' : item === 'ideas' ? 'Ideas' : 'Family'}</button>
          ))}
        </div>

        {error ? <p className="trip-error" role="alert">{error}</p> : null}

        {tab === 'route' ? (
          <>
            <section className="trip-card">
              <h2>Map</h2>
              <MapBoard stops={routeStops(shownStops)} />
              <p className="trip-quiet">Stops are numbered in driving order. This is a sketch map, not turn-by-turn directions.</p>
            </section>

            <section className="trip-card">
              <h2>Planning notes</h2>
              <p className="trip-quiet">These notes do not change the route. Dismiss one, or use the ideas board.</p>
              {notes.length === 0 ? <p>No open notes.</p> : notes.map((note) => (
                <article key={note.id} className="trip-note">
                  <strong>{note.title}</strong>
                  <p>{note.detail}</p>
                  <p className="trip-quiet">{note.verified ? 'Checked against a source or a road route.' : 'Not fully verified.'}</p>
                  <button type="button" onClick={() => {
                    void persistMeta(stamp({ ...state.meta, dismissed: [...state.meta.dismissed, note.id] }), state.meta.updatedAt).catch((err: unknown) => setError(err instanceof Error ? err.message : 'Could not dismiss that note.'))
                  }}>Dismiss</button>
                </article>
              ))}
              <div className="trip-actions">
                <button type="button" onClick={() => setPreview(previewLongerPlan(state.stops, state.ideas))}>Preview a 15 night sketch</button>
                {preview ? (
                  <>
                    <button type="button" onClick={() => {
                      const next = preview.map((stop) => stamp(stop))
                      if (!tripUsesFirebase()) {
                        const saved = { ...state, stops: next }
                        saveDemoTrip(saved)
                        setState(saved)
                      } else {
                        void replaceRemoteStops(next, person).catch(() => setError('Could not apply the preview.'))
                      }
                      setPreview(null)
                    }}>Apply this preview</button>
                    <button type="button" onClick={() => setPreview(null)}>Keep the saved route</button>
                  </>
                ) : null}
              </div>
              <p className="trip-quiet">The sketch adds Salt Lake City, Glenwood Springs, Iowa City, and a Sandusky night. It does not replace Kevin’s seed until someone applies it.</p>
            </section>

            <section className="trip-card">
              <div className="trip-row">
                <h2>Day by day</h2>
                <button type="button" onClick={() => setEditing(blankStop(state.stops.length + 1))}>Add stop</button>
              </div>
              <p className="trip-quiet">{routeNote} Charging counts are an estimate for a Cybertruck planning range of about 300 miles, not a Tesla route.</p>
              {undoStop ? (
                <p className="trip-undo">Removed {undoStop.name}. <button type="button" onClick={() => {
                  void persistStop(stamp({ ...undoStop, included: true })).then(() => setUndoStop(null)).catch(() => setError('Could not undo that remove.'))
                }}>Undo</button></p>
              ) : null}
              {days.map((day) => (
                <article key={day.date} className="trip-day">
                  <header>
                    <strong>{formatDay(day.date)}</strong>
                    <span>{day.miles} mi, {day.hours} hr{day.source === 'road' ? ', road' : day.source === 'none' ? '' : ', estimate'}</span>
                  </header>
                  {day.longDay ? <p className="trip-flag">Long driving day.</p> : null}
                  {day.closed.map((flag) => <p key={flag} className="trip-flag">{flag}</p>)}
                  {day.charges > 0 ? <p className="trip-quiet">About {day.charges} charging {day.charges === 1 ? 'stop' : 'stops'} this day, estimate only.</p> : null}
                  {day.stops.map((stop) => {
                    const next = planned[planned.findIndex((item) => item.id === stop.id) + 1]
                    const leg = next ? legs.get(`${stop.id}>${next.id}`) : null
                    return (
                      <div key={stop.id} className="trip-stop">
                        <div>
                          <strong>{stop.name}</strong>
                          <span>{stop.location} · {stop.type} · {stop.status}{stop.nights ? ` · ${stop.nights} ${stop.nights === 1 ? 'night' : 'nights'}` : ''}</span>
                          {stop.notes ? <p>{stop.notes}</p> : null}
                          {stop.hoursNote ? <p className="trip-quiet">{stop.hoursNote}</p> : null}
                          {stop.links.map((link) => <a key={link} href={link} target="_blank" rel="noreferrer">Official page</a>)}
                          {leg ? <p className="trip-quiet">Next leg: {leg.miles} mi, {leg.hours} hr, {leg.source === 'road' ? 'road routing' : 'estimate'}{chargeEstimate(leg.miles) ? `, about ${chargeEstimate(leg.miles)} charge stops estimated` : ''}.</p> : null}
                          <div className="trip-comments">
                            {state.comments.filter((comment) => comment.stopId === stop.id).map((comment) => (
                              <p key={comment.id}><strong>{PEOPLE.find((item) => item.key === comment.author)?.name}:</strong> {comment.text}</p>
                            ))}
                            <form onSubmit={(event) => {
                              event.preventDefault()
                              const text = (commentDraft[stop.id] ?? '').trim()
                              if (!text) return
                              const comment = { id: `comment-${Date.now()}`, stopId: stop.id, author: person, text, createdAt: Date.now() }
                              if (!tripUsesFirebase()) {
                                const saved = { ...state, comments: [...state.comments, comment] }
                                saveDemoTrip(saved)
                                setState(saved)
                              } else {
                                void saveRemoteDoc('comments', comment.id, comment).catch(() => setError('Could not save that comment.'))
                              }
                              setCommentDraft((current) => ({ ...current, [stop.id]: '' }))
                            }}>
                              <input value={commentDraft[stop.id] ?? ''} onChange={(event) => setCommentDraft((current) => ({ ...current, [stop.id]: event.target.value }))} placeholder="Add a comment" />
                              <button type="submit">Comment</button>
                            </form>
                          </div>
                        </div>
                        <div className="trip-stop-actions">
                          <button type="button" onClick={() => setEditing(stop)}>Edit</button>
                          <button type="button" onClick={() => moveStop(stop.id, -1)}>Up</button>
                          <button type="button" onClick={() => moveStop(stop.id, 1)}>Down</button>
                          {stop.optional ? (
                            <button type="button" onClick={() => void persistStop(stamp({ ...stop, included: !stop.included }), stop.updatedAt).catch((err: unknown) => setError(err instanceof Error ? err.message : 'Could not update Nashville.'))}>
                              {stop.included ? 'Leave off route' : 'Add to route'}
                            </button>
                          ) : null}
                          <button type="button" onClick={() => {
                            if (!window.confirm(`Remove ${stop.name} from the route?`)) return
                            setUndoStop(stop)
                            if (!tripUsesFirebase()) {
                              const saved = { ...state, stops: state.stops.filter((item) => item.id !== stop.id) }
                              saveDemoTrip(saved)
                              setState(saved)
                            } else {
                              void deleteRemoteDoc('stops', stop.id).catch(() => setError('Could not remove that stop.'))
                            }
                          }}>Remove</button>
                        </div>
                      </div>
                    )
                  })}
                </article>
              ))}
              {state.stops.filter((stop) => stop.optional && !stop.included).map((stop) => (
                <article key={stop.id} className="trip-note">
                  <strong>{stop.name} is a maybe</strong>
                  <p>{stop.notes}</p>
                  <button type="button" onClick={() => void persistStop(stamp({ ...stop, included: true }), stop.updatedAt).catch((err: unknown) => setError(err instanceof Error ? err.message : 'Could not add Nashville.'))}>Add Nashville to the route</button>
                </article>
              ))}
            </section>
          </>
        ) : null}

        {tab === 'ideas' ? (
          <section className="trip-card">
            <h2>Ideas board</h2>
            <p>Pitch a stop or an activity. Hype it, then promote it onto the route when the family wants it.</p>
            <form className="trip-inline" onSubmit={(event) => {
              event.preventDefault()
              const title = ideaDraft.trim()
              if (!title) return
              const idea: TripIdea = {
                id: `idea-${Date.now()}`,
                title,
                location: '',
                state: '',
                lat: null,
                lng: null,
                kind: 'attraction',
                nights: 0,
                notes: '',
                links: [],
                closedWeekdays: [],
                hoursNote: '',
                insertAfterId: null,
                votes: { [person]: true },
                status: 'open',
                updatedAt: Date.now(),
                updatedBy: person,
              }
              void persistIdea(idea).then(() => setIdeaDraft('')).catch(() => setError('Could not save that idea.'))
            }}>
              <input value={ideaDraft} onChange={(event) => setIdeaDraft(event.target.value)} placeholder="Pitch an idea" />
              <button type="submit">Add idea</button>
            </form>
            {state.ideas.filter((idea) => idea.status === 'open').map((idea) => {
              const hype = PEOPLE.filter((item) => idea.votes[item.key]).length
              return (
                <article key={idea.id} className="trip-note">
                  <strong>{idea.title}</strong>
                  <p>{idea.location}{idea.nights ? ` · ${idea.nights} night` : ''}</p>
                  <p>{idea.notes}</p>
                  {idea.hoursNote ? <p className="trip-quiet">{idea.hoursNote}</p> : null}
                  <p className="trip-quiet">{hype} hype {hype === 1 ? 'vote' : 'votes'}</p>
                  <div className="trip-actions">
                    <button type="button" onClick={() => {
                      const votes = { ...idea.votes, [person]: !idea.votes[person] }
                      void persistIdea(stamp({ ...idea, votes }), idea.updatedAt).catch((err: unknown) => setError(err instanceof Error ? err.message : 'Could not save that vote.'))
                    }}>{idea.votes[person] ? 'Remove my hype' : 'Hype this'}</button>
                    <button type="button" onClick={() => {
                      const nextStops = insertIdea(state.stops, idea).map((stop) => stop.id === `from-${idea.id}` ? stamp(stop) : stop)
                      if (!tripUsesFirebase()) {
                        const saved = { ...state, stops: nextStops, ideas: state.ideas.map((item) => item.id === idea.id ? stamp({ ...item, status: 'promoted' as const }) : item) }
                        saveDemoTrip(saved)
                        setState(saved)
                      } else {
                        void replaceRemoteStops(nextStops, person).then(() => persistIdea(stamp({ ...idea, status: 'promoted' }), idea.updatedAt)).catch(() => setError('Could not promote that idea.'))
                      }
                    }}>Add to route</button>
                  </div>
                </article>
              )
            })}
          </section>
        ) : null}

        {tab === 'family' ? (
          <>
            <section className="trip-card">
              <h2>States on the route</h2>
              <p>{statesCrossed(state.stops).join(', ') || 'None yet.'}</p>
            </section>
            <section className="trip-card">
              <h2>Road bingo</h2>
              <div className="trip-bingo">
                {state.bingo.map((cell) => (
                  <button key={cell.id} type="button" className={cell.done ? 'done' : ''} onClick={() => {
                    const next = stamp({ ...cell, done: !cell.done })
                    if (!tripUsesFirebase()) {
                      const saved = { ...state, bingo: state.bingo.map((item) => item.id === cell.id ? next : item) }
                      saveDemoTrip(saved)
                      setState(saved)
                    } else {
                      void saveRemoteDoc('bingo', cell.id, next, cell.updatedAt).catch((err: unknown) => setError(err instanceof Error ? err.message : 'Could not save bingo.'))
                    }
                  }}>{cell.text}</button>
                ))}
              </div>
            </section>
            <section className="trip-card">
              <h2>Packing and to-do</h2>
              {state.checks.map((item) => (
                <label key={item.id} className="trip-check">
                  <input type="checkbox" checked={item.done} onChange={() => {
                    const next = stamp({ ...item, done: !item.done })
                    if (!tripUsesFirebase()) {
                      const saved = { ...state, checks: state.checks.map((entry) => entry.id === item.id ? next : entry) }
                      saveDemoTrip(saved)
                      setState(saved)
                    } else {
                      void saveRemoteDoc('checks', item.id, next, item.updatedAt).catch((err: unknown) => setError(err instanceof Error ? err.message : 'Could not save the list.'))
                    }
                  }} />
                  {item.text}
                </label>
              ))}
              <form className="trip-inline" onSubmit={(event) => {
                event.preventDefault()
                const text = checkDraft.trim()
                if (!text) return
                const item = { id: `check-${Date.now()}`, text, done: false, updatedAt: Date.now(), updatedBy: person }
                if (!tripUsesFirebase()) {
                  const saved = { ...state, checks: [...state.checks, item] }
                  saveDemoTrip(saved)
                  setState(saved)
                } else {
                  void saveRemoteDoc('checks', item.id, item).catch(() => setError('Could not add that item.'))
                }
                setCheckDraft('')
              }}>
                <input value={checkDraft} onChange={(event) => setCheckDraft(event.target.value)} placeholder="Add a packing item or task" />
                <button type="submit">Add</button>
              </form>
            </section>
          </>
        ) : null}

        {editing ? (
          <StopEditor
            stop={editing}
            person={person}
            onClose={() => setEditing(null)}
            onSave={(stop) => {
              if (stop.fixedNights != null && stop.nights !== stop.fixedNights && person !== 'kevin' && person !== 'beth') {
                setError('Brunswick, Tilghman Island, and Cary stay at 2 nights unless a parent changes that.')
                return
              }
              void persistStop(stamp(stop), editing.updatedAt || undefined).then(() => setEditing(null)).catch((err: unknown) => setError(err instanceof Error ? err.message : 'Could not save that stop.'))
            }}
          />
        ) : null}
      </div>
    </div>
  )

  function moveStop(id: string, direction: number) {
    if (!state) return
    const ordered = state.stops.slice().sort((a, b) => a.order - b.order)
    const index = ordered.findIndex((stop) => stop.id === id)
    const swap = index + direction
    if (index < 0 || swap < 0 || swap >= ordered.length) return
    const next = ordered.slice()
    const current = next[index]!
    next[index] = next[swap]!
    next[swap] = current
    const renumbered = next.map((stop, position) => stamp({ ...stop, order: position + 1 }))
    if (!tripUsesFirebase()) {
      const saved = { ...state, stops: renumbered }
      saveDemoTrip(saved)
      setState(saved)
    } else {
      void replaceRemoteStops(renumbered, person!).catch(() => setError('Could not reorder the stops.'))
    }
  }
}

function StopEditor({ stop, person, onClose, onSave }: { stop: TripStop; person: PersonKey; onClose: () => void; onSave: (stop: TripStop) => void }) {
  const [draft, setDraft] = useState(stop)
  const locked = draft.fixedNights != null && person !== 'kevin' && person !== 'beth'
  return (
    <div className="trip-modal" role="dialog" aria-label="Edit stop">
      <form className="trip-card" onSubmit={(event) => {
        event.preventDefault()
        onSave({
          ...draft,
          links: draft.links,
          state: draft.state || draft.location.split(',').pop()?.trim().slice(0, 2).toUpperCase() || '',
        })
      }}>
        <h2>{stop.name ? 'Edit stop' : 'Add stop'}</h2>
        <label>Name <input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} required /></label>
        <label>Location <input value={draft.location} onChange={(event) => setDraft({ ...draft, location: event.target.value })} required /></label>
        <label>State <input value={draft.state} maxLength={2} onChange={(event) => setDraft({ ...draft, state: event.target.value.toUpperCase() })} /></label>
        <label>Type
          <select value={draft.type} onChange={(event) => setDraft({ ...draft, type: event.target.value as StopType })}>
            {STOP_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
          </select>
        </label>
        <label>Nights <input type="number" min={0} max={14} value={draft.nights} disabled={locked} onChange={(event) => setDraft({ ...draft, nights: Number(event.target.value) })} /></label>
        <label>Status
          <select value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value as StopStatus })}>
            {STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
          </select>
        </label>
        <label>Notes <textarea value={draft.notes} onChange={(event) => setDraft({ ...draft, notes: event.target.value })} /></label>
        <label>Links, one per line <textarea value={draft.links.join('\n')} onChange={(event) => setDraft({ ...draft, links: event.target.value.split('\n').map((line) => line.trim()).filter(Boolean) })} /></label>
        <fieldset>
          <legend>Closed weekdays</legend>
          {WEEKDAYS.map((day, index) => (
            <label key={day} className="trip-check">
              <input type="checkbox" checked={draft.closedWeekdays.includes(index)} onChange={() => {
                const closedWeekdays = draft.closedWeekdays.includes(index) ? draft.closedWeekdays.filter((item) => item !== index) : [...draft.closedWeekdays, index]
                setDraft({ ...draft, closedWeekdays })
              }} />
              {day}
            </label>
          ))}
        </fieldset>
        <div className="trip-actions">
          <button type="submit">Save</button>
          <button type="button" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </div>
  )
}
