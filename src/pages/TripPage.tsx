import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useBay } from '../context/useBay'
import { tripPerson } from '../trip/access'
import { daysUntil, formatDay } from '../trip/dates'
import { buildDays, chargeEstimate, nightTotal, routeStops, schedule, statesCrossed, targetCompare } from '../trip/plan'
import { fallbackLegs, loadLegs } from '../trip/routing'
import { parseTripImport } from '../trip/seed'
import {
  EditConflict,
  deleteRemoteDoc,
  importRemoteTrip,
  replaceRemoteStops,
  saveDemoTrip,
  saveRemoteDoc,
  saveRemoteMeta,
  saveTripAccess,
  tripUsesFirebase,
  watchTripAccess,
  watchDemoTrip,
  watchRemoteTrip,
} from '../trip/store'
import { insertIdea, previewSketch, suggestions } from '../trip/suggest'
import { TripMap } from '../trip/TripMap'
import { PEOPLE, WEEKDAYS, type Leg, type PersonKey, type StopStatus, type StopType, type TripIdea, type TripState, type TripStop } from '../trip/types'
import './trip.css'

type Tab = 'route' | 'ideas' | 'family'

const STOP_TYPES: StopType[] = ['start', 'overnight', 'attraction', 'food', 'charging', 'finish']
const STATUSES: StopStatus[] = ['idea', 'planned', 'booked', 'maybe']
const TYPE_ICON: Record<StopType, string> = {
  start: '🏁',
  overnight: '🛏️',
  attraction: '⭐',
  food: '🍉',
  charging: '⚡',
  finish: '✈️',
}
const CREW: Record<PersonKey, { color: string; face: string }> = {
  kevin: { color: '#ff7a3d', face: '🦊' },
  beth: { color: '#8b5cf6', face: '🦉' },
  sam: { color: '#0ea5e9', face: '🐯' },
  wally: { color: '#14b8a6', face: '🐸' },
}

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

function Avatar({ person }: { person: PersonKey }) {
  const crew = CREW[person]
  const name = PEOPLE.find((item) => item.key === person)?.name ?? person
  return <span className="trip-avatar" style={{ background: crew.color }} title={name} aria-label={name}>{crew.face}</span>
}

export function TripPage() {
  const { ready, session, kid, kids } = useBay()
  const person = tripPerson(session, kid)
  const parent = person === 'kevin' || person === 'beth'
  const [state, setState] = useState<TripState | null>(null)
  const [missing, setMissing] = useState(false)
  const [tab, setTab] = useState<Tab>('route')
  const [legs, setLegs] = useState<Map<string, Leg>>(new Map())
  const [routeNote, setRouteNote] = useState('Loading road miles.')
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<TripStop | null>(null)
  const [openStop, setOpenStop] = useState<string | null>(null)
  const [undoStop, setUndoStop] = useState<TripStop | null>(null)
  const [preview, setPreview] = useState<TripStop[] | null>(null)
  const [ideaDraft, setIdeaDraft] = useState('')
  const [commentDraft, setCommentDraft] = useState<Record<string, string>>({})
  const [checkDraft, setCheckDraft] = useState('')
  const [notesOpen, setNotesOpen] = useState(false)
  const [picked, setPicked] = useState<string | null>(null)
  const [approved, setApproved] = useState<string[]>([])

  useEffect(() => {
    if (!person) return
    if (!tripUsesFirebase()) return watchDemoTrip(setState)
    setMissing(true)
    return watchRemoteTrip((next) => {
      setMissing(false)
      setState(next)
    }, setError)
  }, [person])

  useEffect(() => {
    if (!person) return
    return watchTripAccess(setApproved, setError)
  }, [person])

  const shownStops = preview ?? state?.stops ?? []
  const planned = useMemo(() => (state ? schedule(shownStops, state.meta.startDate) : []), [state, shownStops])
  const mapStops = useMemo(() => routeStops(shownStops), [shownStops])

  useEffect(() => {
    if (!state) return
    const stops = routeStops(preview ?? state.stops)
    setLegs(fallbackLegs(stops))
    setRouteNote('Straight-line estimate while road miles load.')
    let cancelled = false
    void loadLegs(stops).then((next) => {
      if (cancelled) return
      setLegs(next)
      const road = [...next.values()].filter((leg) => leg.source === 'road').length
      setRouteNote(road === next.size && next.size > 0 ? 'Road miles from OSRM.' : 'Some legs are straight-line estimates.')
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
          <p>This planner is only for our family.</p>
          <Link to="/portal">Back to the house</Link>
        </div>
      </div>
    )
  }

  async function importFile(file: File) {
    if (!parent || !person) return
    try {
      const parsed = parseTripImport(JSON.parse(await file.text()))
      if (!tripUsesFirebase()) {
        saveDemoTrip(parsed)
        setState(parsed)
      } else {
        await importRemoteTrip(parsed, person)
      }
      setMissing(false)
      setPreview(null)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load that trip file.')
    }
  }

  if (!state) {
    return (
      <div className="trip">
        <div className="trip-wrap">
          <h1>Road trip</h1>
          <p>{missing ? 'No trip is loaded yet.' : (error ?? 'Opening the trip...')}</p>
          {parent ? (
            <label className="trip-import">
              Load the trip file
              <input type="file" accept="application/json" onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) void importFile(file)
              }} />
            </label>
          ) : <p>Ask a parent to load the trip.</p>}
          {error ? <p className="trip-error" role="alert">{error}</p> : null}
        </div>
      </div>
    )
  }

  const nights = nightTotal(shownStops)
  const days = buildDays(planned, legs, state.meta.chargeRangeMiles)
  const notes = suggestions({ ...state, stops: shownStops }, legs)
  const countdown = daysUntil(state.meta.startDate)
  const bingoDone = state.bingo.filter((cell) => cell.done).length
  const checkDone = state.checks.filter((item) => item.done).length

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
        <header className="trip-hero">
          <div>
            <p className="trip-kicker">Family road trip</p>
            <h1>{state.meta.title}</h1>
            <p>{state.meta.vehicle}. We leave {formatDay(state.meta.startDate)}.</p>
          </div>
          <div className="trip-crew" aria-label="Family">
            {PEOPLE.map((item) => <Avatar key={item.key} person={item.key} />)}
            <Link className="trip-back" to="/portal">House</Link>
          </div>
        </header>

        <section className="trip-stats" aria-label="Trip snapshot">
          <article><strong>{countdown > 0 ? countdown : 0}</strong><span>days to go</span></article>
          <article><strong>{nights}</strong><span>nights</span></article>
          <article><strong>{statesCrossed(shownStops).length}</strong><span>states</span></article>
          <article><strong>{state.meta.targetMin}-{state.meta.targetMax}</strong><span>night target</span></article>
        </section>
        <p className="trip-compare">{targetCompare(nightTotal(state.stops), state.meta.targetMin, state.meta.targetMax)}</p>
        {preview ? <p className="trip-compare">Preview shows {nights} nights. The saved route stays put until you apply it.</p> : null}

        <div className="trip-tabs" role="tablist">
          {(['route', 'ideas', 'family'] as Tab[]).map((item) => (
            <button key={item} type="button" role="tab" aria-selected={tab === item} onClick={() => setTab(item)}>
              {item === 'route' ? 'Route' : item === 'ideas' ? 'Ideas' : 'Family'}
            </button>
          ))}
        </div>

        {error ? <p className="trip-error" role="alert">{error}</p> : null}

        {tab === 'route' ? (
          <>
            <TripMap stops={mapStops} onPick={setPicked} />
            {picked ? <p className="trip-picked">{mapStops.find((stop) => stop.id === picked)?.name}</p> : null}

            <section className="trip-notes">
              <button type="button" className="trip-notes-toggle" onClick={() => setNotesOpen((open) => !open)}>
                {notes.length} planning {notes.length === 1 ? 'note' : 'notes'}
              </button>
              {notesOpen ? notes.map((note) => (
                <article key={note.id}>
                  <strong>{note.title}</strong>
                  <p>{note.detail}</p>
                  <button type="button" onClick={() => {
                    void persistMeta(stamp({ ...state.meta, dismissed: [...state.meta.dismissed, note.id] }), state.meta.updatedAt).catch((err: unknown) => setError(err instanceof Error ? err.message : 'Could not dismiss that note.'))
                  }}>Dismiss</button>
                </article>
              )) : null}
              <div className="trip-actions">
                {state.meta.sketchIdeaIds.length > 0 ? (
                  <button type="button" onClick={() => setPreview(previewSketch(state.stops, state.ideas, state.meta.sketchIdeaIds))}>Preview the extra-night sketch</button>
                ) : null}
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
                    }}>Apply sketch</button>
                    <button type="button" onClick={() => setPreview(null)}>Keep saved route</button>
                  </>
                ) : null}
                <button type="button" onClick={() => setEditing(blankStop(state.stops.length + 1))}>Add stop</button>
              </div>
            </section>

            <p className="trip-quiet">{routeNote} Charge counts use a {state.meta.chargeRangeMiles} mile planning range. That is an estimate.</p>
            {undoStop ? (
              <p className="trip-undo">Removed {undoStop.name}. <button type="button" onClick={() => {
                void persistStop(stamp({ ...undoStop, included: true })).then(() => setUndoStop(null)).catch(() => setError('Could not undo that remove.'))
              }}>Undo</button></p>
            ) : null}

            <ol className="trip-timeline">
              {days.map((day) => {
                const dayNotes = notes.filter((note) => note.date === day.date)
                return (
                  <li key={day.date} className="trip-day">
                    <header>
                      <strong>{formatDay(day.date)}</strong>
                      <span>{day.miles} mi · {day.hours} hr</span>
                    </header>
                    {day.longDay ? <p className="trip-flag">Long driving day</p> : null}
                    {day.closed.map((flag) => <p key={flag} className="trip-flag">{flag}</p>)}
                    {dayNotes.map((note) => <p key={note.id} className="trip-flag">{note.title}: {note.detail}</p>)}
                    {day.charges > 0 ? <p className="trip-quiet">About {day.charges} charge {day.charges === 1 ? 'stop' : 'stops'}, estimate only.</p> : null}
                    {day.stops.map((stop) => {
                      const next = planned[planned.findIndex((item) => item.id === stop.id) + 1]
                      const leg = next ? legs.get(`${stop.id}>${next.id}`) : null
                      const menu = openStop === stop.id
                      return (
                        <article key={stop.id} className={`trip-stop ${picked === stop.id ? 'picked' : ''}`}>
                          <button type="button" className="trip-stop-main" onClick={() => setOpenStop(menu ? null : stop.id)}>
                            <span className="trip-type" aria-hidden="true">{TYPE_ICON[stop.type]}</span>
                            <span>
                              <strong>{stop.name}</strong>
                              <small>{stop.location}{stop.nights ? ` · ${stop.nights} night${stop.nights === 1 ? '' : 's'}` : ''}</small>
                            </span>
                          </button>
                          {stop.notes ? <p>{stop.notes}</p> : null}
                          {leg ? <p className="trip-quiet">Next: {leg.miles} mi, {leg.hours} hr{chargeEstimate(leg.miles, state.meta.chargeRangeMiles) ? `, about ${chargeEstimate(leg.miles, state.meta.chargeRangeMiles)} charges estimated` : ''}</p> : null}
                          {menu ? (
                            <div className="trip-stop-actions">
                              <button type="button" onClick={() => setEditing(stop)}>Edit</button>
                              <button type="button" onClick={() => moveStop(stop.id, -1)}>Up</button>
                              <button type="button" onClick={() => moveStop(stop.id, 1)}>Down</button>
                              {stop.optional ? (
                                <button type="button" onClick={() => void persistStop(stamp({ ...stop, included: !stop.included }), stop.updatedAt).catch((err: unknown) => setError(err instanceof Error ? err.message : 'Could not update that stop.'))}>
                                  {stop.included ? 'Leave off route' : 'Add to route'}
                                </button>
                              ) : null}
                              <button type="button" onClick={() => {
                                if (!window.confirm(`Remove ${stop.name}?`)) return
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
                          ) : null}
                          <div className="trip-comments">
                            {state.comments.filter((comment) => comment.stopId === stop.id).map((comment) => (
                              <p key={comment.id}><Avatar person={comment.author} /> {comment.text}</p>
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
                              <input value={commentDraft[stop.id] ?? ''} onChange={(event) => setCommentDraft((current) => ({ ...current, [stop.id]: event.target.value }))} placeholder="Say something" />
                              <button type="submit">Send</button>
                            </form>
                          </div>
                        </article>
                      )
                    })}
                  </li>
                )
              })}
            </ol>
            {state.stops.filter((stop) => stop.optional && !stop.included).map((stop) => (
              <article key={stop.id} className="trip-maybe">
                <strong>{stop.name} is a maybe</strong>
                <p>{stop.notes}</p>
                <button type="button" onClick={() => void persistStop(stamp({ ...stop, included: true }), stop.updatedAt).catch((err: unknown) => setError(err instanceof Error ? err.message : 'Could not add that stop.'))}>Add to the route</button>
              </article>
            ))}
          </>
        ) : null}

        {tab === 'ideas' ? (
          <section className="trip-ideas">
            <h2>Pitch board</h2>
            <p>Got a stop or a silly side quest? Put it here and hype the ones you want.</p>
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
              <input value={ideaDraft} onChange={(event) => setIdeaDraft(event.target.value)} placeholder="I want to..." />
              <button type="submit">Pitch it</button>
            </form>
            {state.ideas.filter((idea) => idea.status === 'open').map((idea) => {
              const fans = PEOPLE.filter((item) => idea.votes[item.key])
              return (
                <article key={idea.id} className={`trip-idea ${idea.votes[person] ? 'hyped' : ''}`}>
                  <strong>{idea.title}</strong>
                  <p>{idea.notes || idea.location}</p>
                  <div className="trip-fans">
                    {fans.map((fan) => <Avatar key={fan.key} person={fan.key} />)}
                    <span>{fans.length} hype</span>
                  </div>
                  <div className="trip-actions">
                    <button type="button" className="trip-hype" onClick={() => {
                      const votes = { ...idea.votes, [person]: !idea.votes[person] }
                      void persistIdea(stamp({ ...idea, votes }), idea.updatedAt).catch((err: unknown) => setError(err instanceof Error ? err.message : 'Could not save that vote.'))
                    }}>{idea.votes[person] ? 'Hyped!' : 'Hype this'}</button>
                    <button type="button" onClick={() => {
                      const nextStops = insertIdea(state.stops, idea).map((stop) => stop.id === `from-${idea.id}` ? stamp(stop) : stop)
                      if (!tripUsesFirebase()) {
                        const saved = { ...state, stops: nextStops, ideas: state.ideas.map((item) => item.id === idea.id ? stamp({ ...item, status: 'promoted' as const }) : item) }
                        saveDemoTrip(saved)
                        setState(saved)
                      } else {
                        void replaceRemoteStops(nextStops, person).then(() => persistIdea(stamp({ ...idea, status: 'promoted' }), idea.updatedAt)).catch(() => setError('Could not add that idea.'))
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
            <section className="trip-game">
              <h2>Road bingo</h2>
              <p>{bingoDone} of {state.bingo.length} squares. Tap one when it happens.</p>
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
                  }}>{cell.done ? '★ ' : ''}{cell.text}</button>
                ))}
              </div>
            </section>
            <section className="trip-game">
              <h2>Pack and do</h2>
              <p>{checkDone} of {state.checks.length} done.</p>
              <div className="trip-meter" aria-hidden="true"><span style={{ width: `${state.checks.length ? (checkDone / state.checks.length) * 100 : 0}%` }} /></div>
              {state.checks.map((item) => (
                <label key={item.id} className={`trip-check ${item.done ? 'done' : ''}`}>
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
                <input value={checkDraft} onChange={(event) => setCheckDraft(event.target.value)} placeholder="Add a packing item" />
                <button type="submit">Add</button>
              </form>
            </section>
            <section className="trip-game">
              <h2>States we cross</h2>
              <div className="trip-states">{statesCrossed(state.stops).map((code) => <span key={code}>{code}</span>)}</div>
            </section>
            {parent ? (
              <section className="trip-game">
                <h2>Approve a kid bay</h2>
                <p>Wally’s PIN login only opens the trip after a parent approves that bay. A kid cannot approve their own bay.</p>
                {kids.length === 0 ? <p>No kid bays are loaded yet.</p> : kids.map((bay) => {
                  const on = approved.includes(bay.id)
                  return (
                    <div key={bay.id} className="trip-approve">
                      <span>{bay.nickname || 'Kid bay'}</span>
                      <button type="button" onClick={() => {
                        const next = on ? approved.filter((id) => id !== bay.id) : [...approved, bay.id]
                        void saveTripAccess(next).then(() => setApproved(next)).catch(() => setError('Could not save that approval.'))
                      }}>{on ? 'Approved' : 'Approve'}</button>
                    </div>
                  )
                })}
              </section>
            ) : null}
            {parent ? (
              <label className="trip-import">
                Replace with a trip file
                <input type="file" accept="application/json" onChange={(event) => {
                  const file = event.target.files?.[0]
                  if (file) void importFile(file)
                }} />
              </label>
            ) : null}
            <details className="trip-target">
              <summary>Night target</summary>
              <label>Low <input type="number" min={1} max={40} value={state.meta.targetMin} onChange={(event) => {
                void persistMeta(stamp({ ...state.meta, targetMin: Number(event.target.value) }), state.meta.updatedAt).catch((err: unknown) => setError(err instanceof Error ? err.message : 'Could not save the target.'))
              }} /></label>
              <label>High <input type="number" min={1} max={40} value={state.meta.targetMax} onChange={(event) => {
                void persistMeta(stamp({ ...state.meta, targetMax: Number(event.target.value) }), state.meta.updatedAt).catch((err: unknown) => setError(err instanceof Error ? err.message : 'Could not save the target.'))
              }} /></label>
            </details>
          </>
        ) : null}

        {editing ? (
          <StopEditor
            stop={editing}
            person={person}
            onClose={() => setEditing(null)}
            onSave={(stop) => {
              if (stop.fixedNights != null && stop.nights !== stop.fixedNights && !parent) {
                setError(`${stop.name} stays at ${stop.fixedNights} nights unless a parent changes that.`)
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
      <form onSubmit={(event) => {
        event.preventDefault()
        onSave({
          ...draft,
          state: draft.state || draft.location.split(',').pop()?.trim().slice(0, 2).toUpperCase() || '',
        })
      }}>
        <h2>{stop.name ? 'Edit stop' : 'Add stop'}</h2>
        <label>Name <input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} required /></label>
        <label>Place <input value={draft.location} onChange={(event) => setDraft({ ...draft, location: event.target.value })} required /></label>
        <label>State <input value={draft.state} maxLength={2} onChange={(event) => setDraft({ ...draft, state: event.target.value.toUpperCase() })} /></label>
        <label>Kind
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
        <label>Links <textarea value={draft.links.join('\n')} onChange={(event) => setDraft({ ...draft, links: event.target.value.split('\n').map((line) => line.trim()).filter(Boolean) })} /></label>
        <fieldset>
          <legend>Closed days</legend>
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
