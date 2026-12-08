import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { firebaseMode } from '../lib/env'
import { isPending, keyPoints, SUBJECTS, subjectById, type StudyItem, type SubjectPack } from './catalog'
import {
  applyAnswer,
  buildBoss,
  buildQueue,
  closeSession,
  formatDue,
  formatDuration,
  formatWhen,
  levelFor,
  POINTS_HIT,
  reviewCount,
  shuffledChoices,
  subjectReport,
  subjectState,
  type StudyState,
  type SubjectState,
} from './engine'
import { gradeItem } from './grade'
import { DiagramBoard } from './DiagramBoard'
import { LearnView } from './LearnView'
import { topicSummary } from './learn'
import { localStudyFor, persistStudy, readLocalStudy, SAM_EMAIL, watchStudy } from './store'
import './study.css'

const KIND: Record<StudyItem['type'], string> = {
  vocab: 'Vocabulary',
  short_answer: 'Short answer',
  multiple_choice: 'Multiple choice',
  fill_blank: 'Fill in the blank',
  ordering: 'Ordering',
  diagram: 'Label the diagram',
}

export function StudyPage({ role, email, name, readOnly = false }: { role: 'sam' | 'parent'; email: string; name: string; readOnly?: boolean }) {
  const [rows, setRows] = useState<StudyState[]>(() => (firebaseMode() ? [] : readLocalStudy()))
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!firebaseMode()) return
    return watchStudy(setRows, setError)
  }, [])

  if (role === 'parent') {
    return <ParentDesk rows={rows.filter((row) => row.email === SAM_EMAIL)} error={error} />
  }
  return <SamDesk email={email} name={name} readOnly={readOnly} remote={rows.find((row) => row.email === email) ?? null} />
}

function SamDesk({ email, name, remote, readOnly = false }: { email: string; name: string; remote: StudyState | null; readOnly?: boolean }) {
  const [study, setStudy] = useState<StudyState>(() => localStudyFor(email, name))
  const [view, setView] = useState<'desk' | 'learn' | 'session' | 'extras' | 'written' | 'cards'>('desk')
  const [sessionPool, setSessionPool] = useState<'all' | 'vocab'>('all')
  const [subjectId, setSubjectId] = useState(SUBJECTS.find((subject) => subject.items.length > 0)?.id ?? SUBJECTS[0].id)
  const [saveNote, setSaveNote] = useState<string | null>(null)
  const current = remote && remote.updatedAt > study.updatedAt ? remote : study

  function commit(next: StudyState) {
    if (readOnly || next.email.toLowerCase() !== email.toLowerCase()) return
    setStudy(next)
    void persistStudy(next)
      .then((where) => {
        if (where === 'skipped') setSaveNote('Not saved. This sign-in cannot write that progress.')
        else if (where === 'local' && firebaseMode()) setSaveNote('Saved on this phone. Firestore has not accepted it yet.')
        else setSaveNote(null)
      })
      .catch(() => setSaveNote('Saved on this phone. Firestore has not accepted it yet.'))
  }

  const subject = subjectById(subjectId) ?? SUBJECTS[0]
  const state = subjectState(current, subject.id)
  const report = subjectReport(subject.items, state)
  const totals = SUBJECTS.reduce(
    (sum, pack) => {
      const row = subjectState(current, pack.id)
      return { points: sum.points + row.points, streak: Math.max(sum.streak, row.dayStreak) }
    },
    { points: 0, streak: 0 },
  )

  return (
    <div className="study-app">
      <div className="study-wrap">
        {view === 'desk' ? (
          <>
            {readOnly ? <p className="study-note">Viewing as Sam. Nothing here is saved to his progress.</p> : null}
            {!readOnly && email !== SAM_EMAIL ? <p className="study-note">This is your progress. Sam’s record stays as it is.</p> : null}
            <header className="study-top">
              <div>
                <p className="study-kicker">{readOnly || email === SAM_EMAIL ? `${name} · 7th grade` : name}</p>
                <h1>Study</h1>
                <div className="study-rule" />
              </div>
              <Link className="study-text-btn" to={email === SAM_EMAIL && !readOnly ? '/home' : '/study'}>{email === SAM_EMAIL && !readOnly ? 'Chores' : 'Parent view'}</Link>
            </header>
            <section className="study-stats" aria-label="Progress">
              <div className="study-stat"><strong>{levelFor(totals.points)}</strong><span>Level</span></div>
              <div className="study-stat"><strong>{totals.points}</strong><span>Points</span></div>
              <div className="study-stat"><strong>{totals.streak}</strong><span>Day streak</span></div>
            </section>
            {SUBJECTS.map((pack) => {
              const packState = subjectState(current, pack.id)
              const packReport = subjectReport(pack.items, packState)
              const due = reviewCount(pack.items, packState, current.updatedAt)
              const waiting = pack.items.length === 0
              return (
                <article key={pack.id} className={waiting ? 'study-card is-waiting' : 'study-card'}>
                  <p className="study-kicker">{pack.due ? formatDue(pack.due) : 'Realidades 1'}</p>
                  <h2>{pack.title}</h2>
                  {waiting ? (
                    <p>{pack.note || 'Waiting on the unit pages.'}</p>
                  ) : (
                    <>
                      {pack.id === 'history_ch15_16' && pack.written.length > 0 ? <p>The test is 3 short answers, about 3 sentences each, and 1 longer answer.</p> : null}
                      {pack.id === 'science_bio' ? <p>Most important topics come first. The test is Thursday, December 10.</p> : null}
                      <p>{packReport.mastered} mastered · {pack.items.length} in the session{due > 0 ? ` · ${due} to review` : ''}</p>
                      <div className="study-actions">
                        <button type="button" className="study-btn primary" onClick={() => { setSubjectId(pack.id); setView('learn') }}>
                          Learn
                        </button>
                        <button type="button" className="study-btn" onClick={() => { setSubjectId(pack.id); setSessionPool('all'); setView('session') }}>
                          Test practice
                        </button>
                        {pack.id === 'science_bio' ? (
                          <>
                            <button type="button" className="study-btn" onClick={() => { setSubjectId(pack.id); setView('cards') }}>
                              Vocab cards · {pack.items.filter((item) => item.type === 'vocab').length}
                            </button>
                            <button type="button" className="study-btn" onClick={() => { setSubjectId(pack.id); setSessionPool('vocab'); setView('session') }}>
                              Vocab quiz
                            </button>
                          </>
                        ) : null}
                        {pack.written.length > 0 ? (
                          <button type="button" className="study-btn" onClick={() => { setSubjectId(pack.id); setView('written') }}>
                            Written practice · {pack.written.length}
                          </button>
                        ) : null}
                        {pack.extras.length > 0 ? (
                          <button type="button" className="study-btn" onClick={() => { setSubjectId(pack.id); setView('extras') }}>
                            Off the test · {pack.extras.length}
                          </button>
                        ) : null}
                      </div>
                    </>
                  )}
                </article>
              )
            })}
            {saveNote ? <p className="study-note" role="status">{saveNote}</p> : null}
            <p className="study-quiet">Sessions use on-test items. Missed ones come back first.</p>
          </>
        ) : null}
        {view === 'learn' ? (
          <LearnView pack={subject} study={current} onStudy={commit} onExit={() => setView('desk')} readOnly={readOnly} />
        ) : null}
        {view === 'extras' ? <Extras pack={subject} onBack={() => setView('desk')} /> : null}
        {view === 'written' ? (
          <Written key={subject.id} pack={subject} study={current} onStudy={commit} onExit={() => setView('desk')} />
        ) : null}
        {view === 'cards' ? (
          <VocabCards items={subject.items.filter((item) => item.type === 'vocab')} onExit={() => setView('desk')} />
        ) : null}
        {view === 'session' ? (
          <Session
            key={`${subject.id}-${sessionPool}`}
            pack={subject}
            pool={sessionPool === 'vocab' ? subject.items.filter((item) => item.type === 'vocab') : subject.items}
            study={current}
            mastered={report.mastered}
            onStudy={commit}
            onExit={() => setView('desk')}
          />
        ) : null}
      </div>
    </div>
  )
}

function Extras({ pack, onBack }: { pack: SubjectPack; onBack: () => void }) {
  return (
    <>
      <header className="study-top">
        <div>
          <p className="study-kicker">Not on the test</p>
          <h1>Extras</h1>
          <div className="study-rule" />
        </div>
        <button type="button" className="study-text-btn" onClick={onBack}>Desk</button>
      </header>
      <p className="study-quiet">Mongol and Yuan items, unit geography, and the unlisted primary source. They stay out of the session and the boss round.</p>
      {pack.extras.map((item) => (
        <article key={item.id} className="study-sheet">
          <p className="study-kicker">{KIND[item.type]}</p>
          <p className="study-prompt">{item.prompt}</p>
          <p>{item.answer}</p>
          <p>{item.explanation}</p>
          <p className="study-source">{item.source}</p>
        </article>
      ))}
    </>
  )
}

function VocabCards({ items, onExit }: { items: StudyItem[]; onExit: () => void }) {
  const [index, setIndex] = useState(0)
  const [shown, setShown] = useState(false)
  const card = items[index]
  if (!card) return <button type="button" className="study-btn" onClick={onExit}>Back</button>
  const word = card.prompt.replace(/^Define:\s*/, '')
  return (
    <>
      <header className="study-top">
        <div>
          <p className="study-kicker">{index + 1} / {items.length}</p>
          <h1>Cards</h1>
        </div>
        <button type="button" className="study-text-btn" onClick={onExit}>Desk</button>
      </header>
      <article className="study-sheet">
        <p className="study-prompt">{word}</p>
        {shown ? <p>{card.answer}</p> : <p className="study-quiet">Tap to show the meaning.</p>}
        <div className="study-actions">
          <button type="button" className="study-btn" onClick={() => setShown((value) => !value)}>{shown ? 'Hide' : 'Show'}</button>
          <button type="button" className="study-btn primary" onClick={() => { setIndex((value) => (value + 1) % items.length); setShown(false) }}>Next</button>
        </div>
      </article>
    </>
  )
}

function Session({
  pack,
  pool,
  study,
  mastered,
  onStudy,
  onExit,
}: {
  pack: SubjectPack
  pool: StudyItem[]
  study: StudyState
  mastered: number
  onStudy: (next: StudyState) => void
  onExit: () => void
}) {
  const studyRef = useRef(study)
  const [startedAt] = useState(() => Date.now())
  const [queue, setQueue] = useState(() => buildQueue(pool, subjectState(study, pack.id), startedAt))
  const [index, setIndex] = useState(0)
  const [boss, setBoss] = useState(false)
  const [phase, setPhase] = useState<'ask' | 'reveal' | 'offer' | 'recap'>('ask')
  const [draft, setDraft] = useState('')
  const [order, setOrder] = useState<string[]>([])
  const [picked, setPicked] = useState<string | null>(null)
  const [hintOn, setHintOn] = useState(false)
  const [labels, setLabels] = useState<string[]>([])
  const [hit, setHit] = useState(false)
  const [gained, setGained] = useState(0)
  const [log, setLog] = useState<{ hit: boolean; gained: number; boss: boolean }[]>([])
  const [recapStudy, setRecapStudy] = useState<StudyState | null>(null)
  const [bossCount, setBossCount] = useState(0)
  const logRef = useRef(log)
  const closed = useRef(false)

  const item = queue[index]
  const choices = item ? shuffledChoices(item) : []
  const state = subjectState(recapStudy ?? study, pack.id)

  function resetEntry() {
    setDraft('')
    setOrder([])
    setPicked(null)
    setHintOn(false)
    setLabels([])
    setPhase('ask')
  }

  function reveal(answer: string | string[]) {
    if (!item || phase !== 'ask') return
    const correct = gradeItem(item, answer)
    const applied = applyAnswer(studyRef.current, pack.id, item, correct, Date.now(), boss)
    studyRef.current = applied.study
    onStudy(applied.study)
    const entry = { hit: correct, gained: applied.gained, boss }
    logRef.current = [...logRef.current, entry]
    setLog(logRef.current)
    setHit(correct)
    setGained(applied.gained)
    setPhase('reveal')
  }

  function finish() {
    if (closed.current) return
    closed.current = true
    const entries = logRef.current
    const next = closeSession(studyRef.current, {
      subjectId: pack.id,
      answered: entries.length,
      correct: entries.filter((entry) => entry.hit).length,
      points: entries.reduce((sum, entry) => sum + entry.gained, 0),
      durationMs: Date.now() - startedAt,
      boss: entries.some((entry) => entry.boss),
      now: Date.now(),
    })
    studyRef.current = next
    onStudy(next)
    setRecapStudy(next)
    setPhase('recap')
  }

  function next() {
    if (index + 1 < queue.length) {
      setIndex((value) => value + 1)
      resetEntry()
      return
    }
    const misses = buildBoss(pool, subjectState(studyRef.current, pack.id))
    if (!boss && misses.length > 0) {
      setBossCount(misses.length)
      setPhase('offer')
      return
    }
    finish()
  }

  function startBoss() {
    const upcoming = buildBoss(pool, subjectState(studyRef.current, pack.id))
    setQueue(upcoming)
    setIndex(0)
    setBoss(true)
    resetEntry()
  }

  function leave() {
    if (logRef.current.length === 0) onExit()
    else finish()
  }

  if (phase === 'recap' && recapStudy) {
    const entries = log
    const correct = entries.filter((entry) => entry.hit).length
    const points = entries.reduce((sum, entry) => sum + entry.gained, 0)
    const latest = subjectState(recapStudy, pack.id)
    return (
      <section className="study-recap">
        <p className="study-kicker">{pack.title}</p>
        <h2>Session</h2>
        <p>{correct} of {entries.length} · +{points} points</p>
        <p>Level {levelFor(latest.points)} · day streak {latest.dayStreak} · best run {latest.bestStreak}</p>
        <p>{subjectReport(pool, latest).mastered} of {pool.length} mastered.</p>
        <p className="study-quiet">Missed items come back first next time.</p>
        <button type="button" className="study-btn primary" onClick={onExit}>Back to the desk</button>
      </section>
    )
  }

  if (phase === 'offer') {
    return (
      <section className="study-recap">
        <p className="study-kicker">Boss round</p>
        <h2>{bossCount === 1 ? 'One miss' : `${bossCount} misses`}</h2>
        <p>Items you missed. Double points.</p>
        <div className="study-actions">
          <button type="button" className="study-btn primary" onClick={startBoss}>Start</button>
          <button type="button" className="study-btn" onClick={finish}>Skip</button>
        </div>
      </section>
    )
  }

  if (!item) {
    return (
      <section className="study-recap">
        <h2>Nothing queued</h2>
        <button type="button" className="study-btn primary" onClick={onExit}>Back to the desk</button>
      </section>
    )
  }

  const slotValues = item.type === 'diagram'
    ? (labels.length === (item.slots?.length ?? 0) ? labels : Array(item.slots?.length ?? 0).fill(''))
    : []
  const canCheck = item.type === 'diagram'
    ? slotValues.length > 0 && slotValues.every(Boolean)
    : item.type === 'ordering'
      ? order.length === choices.length
      : item.type === 'multiple_choice'
        ? Boolean(picked)
        : draft.trim().length > 0

  return (
    <>
      <header className="study-top">
        <div>
          <p className="study-kicker">{boss ? 'Boss · double points' : pack.title}</p>
          <h1>{boss ? 'Boss' : 'Study'}</h1>
        </div>
        <button type="button" className="study-text-btn" onClick={leave}>End</button>
      </header>
      <div className="study-progress" aria-hidden="true"><span style={{ width: `${(index / queue.length) * 100}%` }} /></div>
      <p className="study-meta">{index + 1} / {queue.length} · {state.points} pts · run {state.runStreak}</p>
      <article className="study-sheet">
        <p className="study-kicker">{KIND[item.type]}</p>
        <p className="study-prompt">{item.prompt}</p>
        {phase === 'ask' && item.type === 'multiple_choice' ? (
          <div className="study-choices">
            {choices.map((choice) => (
              <button key={choice} type="button" className={picked === choice ? 'study-choice is-on' : 'study-choice'} onClick={() => setPicked(choice)}>
                {choice}
              </button>
            ))}
          </div>
        ) : null}
        {phase === 'ask' && item.type === 'ordering' ? (
          <>
            <ol className="study-order-picked">
              {order.map((choice, choiceIndex) => (
                <li key={choice}>
                  <button
                    type="button"
                    className="study-order is-on"
                    onClick={() => setOrder(order.filter((_, entry) => entry !== choiceIndex))}
                  >
                    {choiceIndex + 1}. {choice}
                  </button>
                </li>
              ))}
            </ol>
            <div className="study-remaining">
              {choices.filter((choice) => !order.includes(choice)).map((choice) => (
                <button key={choice} type="button" className="study-choice" onClick={() => setOrder([...order, choice])}>
                  {choice}
                </button>
              ))}
            </div>
          </>
        ) : null}
        {phase === 'ask' && item.type === 'diagram' ? (
          <DiagramBoard item={item} value={slotValues} onChange={setLabels} />
        ) : null}
        {phase === 'ask' && item.type !== 'multiple_choice' && item.type !== 'ordering' && item.type !== 'diagram' ? (
          <label className="study-quiet">
            Your answer
            <textarea
              className="study-field"
              rows={item.type === 'fill_blank' ? 2 : 4}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
            />
          </label>
        ) : null}
        {phase === 'ask' ? (
          <div className="study-actions">
            {item.hint ? <button type="button" className="study-btn" onClick={() => setHintOn(true)}>Hint</button> : null}
            <button type="button" className="study-btn primary" disabled={!canCheck} onClick={() => reveal(item.type === 'diagram' ? slotValues : item.type === 'ordering' ? order : item.type === 'multiple_choice' ? picked ?? '' : draft)}>
              Check
            </button>
          </div>
        ) : (
          <div aria-live="polite">
            <p className={hit ? 'study-result is-hit' : 'study-result is-miss'}>{hit ? `Correct${gained ? ` · +${gained}` : ''}` : 'Not yet'}</p>
            <p className="study-kicker">Textbook</p>
            <p>{item.answer}</p>
            <p>{item.explanation}</p>
            <p className="study-source">{item.source}</p>
            <button type="button" className="study-btn primary" onClick={next}>Next</button>
          </div>
        )}
        {hintOn && item.hint ? <p className="study-note">{item.hint}</p> : null}
      </article>
      <p className="study-quiet">{mastered} mastered before this session</p>
    </>
  )
}

function TopicLine({ subjectId, study }: { subjectId: string; study: StudyState }) {
  const topics = topicSummary(subjectId, study)
  return (
    <p>
      Topics {topics.mastered} mastered · {topics.practicing} practicing · {topics.learned} learned
      {topics.names.length > 0 ? ` · still practicing ${topics.names.join(', ')}` : ''}
    </p>
  )
}

function WrittenLine({ pack, state }: { pack: SubjectPack; state: SubjectState }) {
  const scored = pack.written.filter((item) => !isPending(item))
  const done = subjectReport(scored, state).mastered
  const pending = pack.written.length - scored.length
  return <p>Written practice {done} of {scored.length}{pending ? ` · ${pending} pending` : ''}</p>
}

function Written({
  pack,
  study,
  onStudy,
  onExit,
}: {
  pack: SubjectPack
  study: StudyState
  onStudy: (next: StudyState) => void
  onExit: () => void
}) {
  const questions = pack.written
  const studyRef = useRef(study)
  const [startedAt] = useState(() => Date.now())
  const closed = useRef(false)
  const logRef = useRef<{ hit: boolean; gained: number }[]>([])
  const [index, setIndex] = useState(0)
  const [phase, setPhase] = useState<'draft' | 'mark' | 'saved' | 'recap'>('draft')
  const [draft, setDraft] = useState('')
  const [checked, setChecked] = useState<boolean[]>([])
  const [lastGain, setLastGain] = useState(0)
  const [summary, setSummary] = useState<{ correct: number; earned: number; answered: number } | null>(null)
  const scored = useRef(false)
  const item = questions[index]
  const points = item ? keyPoints(item) : []
  const pending = item ? isPending(item) : false

  function finish() {
    if (closed.current) return
    closed.current = true
    const entries = logRef.current
    if (entries.length === 0) {
      onExit()
      return
    }
    const next = closeSession(studyRef.current, {
      subjectId: pack.id,
      answered: entries.length,
      correct: entries.filter((entry) => entry.hit).length,
      points: entries.reduce((sum, entry) => sum + entry.gained, 0),
      durationMs: Date.now() - startedAt,
      boss: false,
      now: Date.now(),
    })
    studyRef.current = next
    onStudy(next)
    setSummary({
      answered: entries.length,
      correct: entries.filter((entry) => entry.hit).length,
      earned: entries.reduce((sum, entry) => sum + entry.gained, 0),
    })
    setPhase('recap')
  }

  function advance() {
    if (index + 1 < questions.length) {
      setIndex((value) => value + 1)
      setDraft('')
      setChecked([])
      setLastGain(0)
      scored.current = false
      setPhase('draft')
      return
    }
    finish()
  }

  function saveScore() {
    if (!item || pending || scored.current) return
    scored.current = true
    const marked = points.filter((_, pointIndex) => checked[pointIndex]).length
    const hit = points.length > 0 && marked === points.length
    const award = points.length === 0 ? 0 : Math.round((POINTS_HIT * marked) / points.length)
    const applied = applyAnswer(studyRef.current, pack.id, item, hit, Date.now(), false, { award, masterOnHit: true })
    studyRef.current = applied.study
    onStudy(applied.study)
    logRef.current = [...logRef.current, { hit, gained: applied.gained }]
    setLastGain(applied.gained)
    setPhase('saved')
  }

  if (!item) {
    return (
      <section className="study-recap">
        <h2>No written questions</h2>
        <button type="button" className="study-btn primary" onClick={onExit}>Back to the desk</button>
      </section>
    )
  }

  if (phase === 'recap' && summary) {
    return (
      <section className="study-recap">
        <p className="study-kicker">{pack.title}</p>
        <h2>Written</h2>
        <p>{summary.correct} of {summary.answered} covered every key point · +{summary.earned}</p>
        <p className="study-quiet">A full set of points counts. A partial one comes back.</p>
        <button type="button" className="study-btn primary" onClick={onExit}>Back to the desk</button>
      </section>
    )
  }

  return (
    <>
      <header className="study-top">
        <div>
          <p className="study-kicker">Written practice</p>
          <h1>Write</h1>
        </div>
        <button type="button" className="study-text-btn" onClick={finish}>End</button>
      </header>
      <p className="study-meta">{index + 1} / {questions.length}{pack.id === 'history_ch15_16' ? ' · about 3 sentences, except the longer one on the test' : ''}</p>
      <article className="study-sheet">
        <p className="study-prompt">{item.prompt}</p>
        {pending ? (
          <>
            <p className="study-note">Pending. The poem was not in the shared files, so there is no model answer yet.</p>
            <p>{item.explanation}</p>
            <button type="button" className="study-btn primary" onClick={advance}>Next</button>
          </>
        ) : phase === 'draft' ? (
          <>
            <label className="study-quiet">
              Your answer
              <textarea className="study-field" rows={6} value={draft} onChange={(event) => setDraft(event.target.value)} />
            </label>
            <button type="button" className="study-btn primary" disabled={draft.trim().length === 0} onClick={() => setPhase('mark')}>
              Show the model
            </button>
          </>
        ) : (
          <div aria-live="polite">
            <p className="study-kicker">Your answer</p>
            <p>{draft}</p>
            <p className="study-kicker">Model answer</p>
            <p>{item.answer}</p>
            <p className="study-kicker">Key points</p>
            <div className="study-choices">
              {points.map((point, pointIndex) => (
                <button
                  key={point}
                  type="button"
                  className={checked[pointIndex] ? 'study-choice is-on' : 'study-choice'}
                  aria-pressed={Boolean(checked[pointIndex])}
                  disabled={phase === 'saved'}
                  onClick={() => setChecked((current) => {
                    const next = [...current]
                    next[pointIndex] = !next[pointIndex]
                    return next
                  })}
                >
                  {point}
                </button>
              ))}
            </div>
            <p className="study-note">{phase === 'saved' ? `Saved · +${lastGain}` : 'Mark the points your answer covered.'}</p>
            <div className="study-actions">
              {phase === 'saved' ? (
                <button type="button" className="study-btn primary" onClick={advance}>Next</button>
              ) : (
                <button type="button" className="study-btn primary" onClick={saveScore}>Save score</button>
              )}
            </div>
          </div>
        )}
      </article>
    </>
  )
}

function ParentDesk({ rows, error }: { rows: StudyState[]; error: string | null }) {
  const people = rows.length > 0 ? rows : [{ email: SAM_EMAIL, name: 'Sam', updatedAt: 0, subjects: {} }]
  return (
    <div className="study-app">
      <div className="study-wrap parent">
        <header className="study-top">
          <div>
            <p className="study-kicker">Parent view</p>
            <h1>Study</h1>
            <div className="study-rule" />
          </div>
          <Link className="study-text-btn" to="/portal">Portal</Link>
        </header>
        {error ? <p className="study-note" role="alert">{error}</p> : null}
        <div className="study-actions">
          <Link className="study-btn" to="/study?as=sam">View as Sam</Link>
          <Link className="study-btn primary" to="/study?as=me">Study myself</Link>
        </div>
        {people.map((person) => (
          <section key={person.email} className="study-parent-grid">
            {SUBJECTS.map((pack) => {
              const state = subjectState(person, pack.id)
              const report = subjectReport(pack.items, state)
              const last = state.recent[0]
              return (
                <article key={pack.id} className="study-card">
                  <p className="study-kicker">{person.name} · {pack.due ? formatDue(pack.due) : 'Realidades 1'}</p>
                  <h2>{pack.title}</h2>
                  {pack.items.length === 0 && pack.written.length === 0 ? (
                    <p>{pack.note || 'No items yet.'}</p>
                  ) : (
                    <>
                      <p>{report.mastered} mastered · {report.missed} still missed · {report.total} practice items</p>
                      {pack.written.length > 0 ? <WrittenLine pack={pack} state={state} /> : null}
                      {pack.extras.length > 0 ? <p>{pack.extras.length} off the test, kept out of practice.</p> : null}
                      <TopicLine subjectId={pack.id} study={person} />
                      <p>{state.sessions} sessions · {formatDuration(state.timeMs)} · day streak {state.dayStreak} · best run {state.bestStreak}</p>
                      <p>Level {levelFor(state.points)} · {state.points} points</p>
                      <div className="study-bars">
                        {report.weakest.length === 0 ? <p>No answers yet, so there is no weak topic.</p> : report.weakest.map((topic) => (
                          <div key={topic.topic} className="study-bar">
                            <p>{topic.topic}</p>
                            <small>{Math.round(topic.accuracy * 100)}%</small>
                            <div className="study-track" aria-hidden="true"><span style={{ width: `${Math.round(topic.accuracy * 100)}%` }} /></div>
                          </div>
                        ))}
                      </div>
                      {last ? <p className="study-source">Last session {formatWhen(last.at)} · {last.correct}/{last.answered}</p> : <p className="study-source">No session yet.</p>}
                    </>
                  )}
                </article>
              )
            })}
          </section>
        ))}
      </div>
    </div>
  )
}
