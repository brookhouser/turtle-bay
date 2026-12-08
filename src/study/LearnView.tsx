import { useRef, useState } from 'react'
import type { StudyItem, SubjectPack } from './catalog'
import { applyAnswer, type StudyState } from './engine'
import { gradeItem } from './grade'
import {
  markTopicRead,
  reviewMisses,
  standingLabel,
  topicChecks,
  topicsFor,
  topicStanding,
  whyWrong,
  type LessonTopic,
} from './learn'
import { shuffledChoices } from './engine'
import { DiagramBoard } from './DiagramBoard'

const KIND: Record<StudyItem['type'], string> = {
  vocab: 'Vocabulary',
  short_answer: 'Short answer',
  multiple_choice: 'Multiple choice',
  fill_blank: 'Fill in the blank',
  ordering: 'Ordering',
  diagram: 'Label the diagram',
}

export function LearnView({
  pack,
  study,
  onStudy,
  onExit,
  readOnly = false,
}: {
  pack: SubjectPack
  study: StudyState
  onStudy: (next: StudyState) => void
  onExit: () => void
  readOnly?: boolean
}) {
  const topics = topicsFor(pack.id)
  const [topicId, setTopicId] = useState<string | null>(null)
  const [checking, setChecking] = useState(false)
  const [reviewing, setReviewing] = useState(false)
  const topic = topics.find((entry) => entry.id === topicId) ?? null
  const misses = reviewMisses(pack.items, study, pack.id)

  function openTopic(next: LessonTopic) {
    if (!readOnly) {
      const marked = markTopicRead(study, pack.id, next.id)
      if (marked !== study) onStudy(marked)
    }
    setTopicId(next.id)
    setChecking(false)
    setReviewing(false)
  }

  if (reviewing) {
    return (
      <Check
        title="Review my misses"
        items={misses}
        pack={pack}
        study={study}
        onStudy={onStudy}
        onExit={() => setReviewing(false)}
      />
    )
  }

  if (topic && checking) {
    return (
      <Check
        title={topic.title}
        items={topicChecks(topic, pack)}
        pack={pack}
        study={study}
        onStudy={onStudy}
        onExit={() => setChecking(false)}
      />
    )
  }

  if (topic) {
    return (
      <>
        <header className="study-top">
          <div>
            <p className="study-kicker">{standingLabel(topicStanding(topic, study))}</p>
            <h1>Learn</h1>
          </div>
          <button type="button" className="study-text-btn" onClick={() => setTopicId(null)}>Topics</button>
        </header>
        <article className="study-sheet">
          <h2 className="study-prompt">{topic.title}</h2>
          <ul className="study-points">
            {topic.points.map((point) => <li key={point}>{point}</li>)}
          </ul>
          {topic.terms.length > 0 ? (
            <div className="study-terms">
              {topic.terms.map((term) => (
                <p key={term.term}><strong>{term.term}.</strong> {term.meaning}</p>
              ))}
            </div>
          ) : null}
          {topic.examples.length > 0 ? (
            <div className="study-terms">
              {topic.examples.map((example) => (
                <p key={example.spanish}>{example.spanish} <span className="study-source">{example.english}</span></p>
              ))}
            </div>
          ) : null}
          <p className="study-note">{topic.hook}</p>
        </article>
        <button type="button" className="study-btn primary" onClick={() => setChecking(true)}>Check yourself</button>
      </>
    )
  }

  return (
    <>
      <header className="study-top">
        <div>
          <p className="study-kicker">{pack.title}</p>
          <h1>Learn</h1>
        </div>
        <button type="button" className="study-text-btn" onClick={onExit}>Desk</button>
      </header>
      <p className="study-quiet">Read the card, then check yourself on that topic only.</p>
      {misses.length > 0 ? (
        <button type="button" className="study-btn" onClick={() => setReviewing(true)}>Review my misses · {misses.length}</button>
      ) : null}
      <ol className="study-topics">
        {topics.map((entry, index) => (
          <li key={entry.id}>
            <button type="button" className="study-choice" onClick={() => openTopic(entry)}>
              <span className="study-source">{String(index + 1).padStart(2, '0')} · {entry.badge ? `${entry.badge} · ` : ''}{standingLabel(topicStanding(entry, study))}</span>
              {entry.title}
            </button>
          </li>
        ))}
      </ol>
    </>
  )
}

function Check({
  title,
  items,
  pack,
  study,
  onStudy,
  onExit,
}: {
  title: string
  items: StudyItem[]
  pack: SubjectPack
  study: StudyState
  onStudy: (next: StudyState) => void
  onExit: () => void
}) {
  const studyRef = useRef(study)
  const reasked = useRef(new Set<string>())
  const [queue, setQueue] = useState(items)
  const [index, setIndex] = useState(0)
  const [phase, setPhase] = useState<'ask' | 'reveal' | 'done'>('ask')
  const [draft, setDraft] = useState('')
  const [order, setOrder] = useState<string[]>([])
  const [picked, setPicked] = useState<string | null>(null)
  const [hintOn, setHintOn] = useState(false)
  const [hit, setHit] = useState(false)
  const [labels, setLabels] = useState<string[]>([])
  const item = queue[index]
  const choices = item ? shuffledChoices(item) : []

  function reset() {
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
    const applied = applyAnswer(studyRef.current, pack.id, item, correct, Date.now())
    studyRef.current = applied.study
    onStudy(applied.study)
    if (!correct && !reasked.current.has(item.id)) {
      reasked.current.add(item.id)
      setQueue((current) => [...current, item])
    }
    setHit(correct)
    setPhase('reveal')
  }

  function next() {
    if (index + 1 < queue.length) {
      setIndex((value) => value + 1)
      reset()
      return
    }
    setPhase('done')
  }

  if (items.length === 0) {
    return (
      <section className="study-recap">
        <h2>No misses waiting</h2>
        <button type="button" className="study-btn primary" onClick={onExit}>Back</button>
      </section>
    )
  }

  if (phase === 'done' || !item) {
    return (
      <section className="study-recap">
        <p className="study-kicker">{title}</p>
        <h2>Check done</h2>
        <p className="study-quiet">A miss comes back once in this round, and stays in Review my misses until it is right twice.</p>
        <button type="button" className="study-btn primary" onClick={onExit}>Back</button>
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
          <p className="study-kicker">{title}</p>
          <h1>Check</h1>
        </div>
        <button type="button" className="study-text-btn" onClick={onExit}>Back</button>
      </header>
      <p className="study-meta">{index + 1} / {queue.length}</p>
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
                  <button type="button" className="study-order is-on" onClick={() => setOrder(order.filter((_, entry) => entry !== choiceIndex))}>
                    {choiceIndex + 1}. {choice}
                  </button>
                </li>
              ))}
            </ol>
            <div className="study-remaining">
              {choices.filter((choice) => !order.includes(choice)).map((choice) => (
                <button key={choice} type="button" className="study-choice" onClick={() => setOrder([...order, choice])}>{choice}</button>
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
            <textarea className="study-field" rows={item.type === 'fill_blank' ? 2 : 4} value={draft} onChange={(event) => setDraft(event.target.value)} />
          </label>
        ) : null}
        {phase === 'ask' ? (
          <div className="study-actions">
            <button type="button" className="study-btn" onClick={() => setHintOn(true)}>Hint</button>
            <button type="button" className="study-btn primary" disabled={!canCheck} onClick={() => reveal(item.type === 'diagram' ? slotValues : item.type === 'ordering' ? order : item.type === 'multiple_choice' ? picked ?? '' : draft)}>
              Check
            </button>
          </div>
        ) : (
          <div aria-live="polite">
            <p className={hit ? 'study-result is-hit' : 'study-result is-miss'}>{hit ? 'Correct' : 'Not yet'}</p>
            <p>{whyWrong(item, hit)}</p>
            <p className="study-kicker">Lesson answer</p>
            <p>{item.answer}</p>
            <button type="button" className="study-btn primary" onClick={next}>Next</button>
          </div>
        )}
        {hintOn && item.hint ? <p className="study-note">{item.hint}</p> : null}
      </article>
    </>
  )
}
