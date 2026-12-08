import type { StudyItem } from './catalog'

export function DiagramBoard({
  item,
  value,
  onChange,
}: {
  item: StudyItem
  value: string[]
  onChange: (next: string[]) => void
}) {
  const slots = item.slots ?? []
  const used = new Set(value.filter(Boolean))
  const bank = (item.choices ?? []).filter((choice) => !used.has(choice))
  const active = value.findIndex((entry) => !entry)

  function place(choice: string) {
    const index = value.findIndex((entry) => !entry)
    if (index < 0) return
    const next = [...value]
    next[index] = choice
    onChange(next)
  }

  function clear(index: number) {
    const next = [...value]
    next[index] = ''
    onChange(next)
  }

  return (
    <div className="diagram-wrap">
      <div className={`diagram diagram-${item.diagram ?? 'plant'}`}>
        <DiagramArt kind={item.diagram ?? 'plant'} />
        {slots.map((slot, index) => (
          <button
            key={`${slot.answer}-${index}`}
            type="button"
            className={value[index] ? 'diagram-pin is-on' : active === index ? 'diagram-pin is-next' : 'diagram-pin'}
            style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
            onClick={() => clear(index)}
          >
            {value[index] || String(index + 1)}
          </button>
        ))}
      </div>
      <div className="study-remaining">
        {bank.map((choice) => (
          <button key={choice} type="button" className="study-choice" onClick={() => place(choice)}>
            {choice}
          </button>
        ))}
      </div>
      <p className="study-quiet">Tap a word to fill the next number. Tap a number to clear it.</p>
    </div>
  )
}

function DiagramArt({ kind }: { kind: string }) {
  if (kind === 'animal') {
    return (
      <svg viewBox="0 0 320 220" aria-hidden="true">
        <ellipse cx="160" cy="112" rx="120" ry="78" fill="#1b1916" stroke="#f3efe6" strokeWidth="3" />
        <circle cx="128" cy="100" r="28" fill="none" stroke="#d7c08a" strokeWidth="2" />
        <circle cx="128" cy="100" r="8" fill="#d7c08a" />
        <ellipse cx="214" cy="142" rx="22" ry="12" fill="none" stroke="#d7c08a" strokeWidth="2" />
      </svg>
    )
  }
  if (kind === 'cycle') {
    return (
      <svg viewBox="0 0 320 220" aria-hidden="true">
        <rect x="28" y="48" width="110" height="120" rx="8" fill="#1b1916" stroke="#7dcea0" strokeWidth="2" />
        <rect x="182" y="48" width="110" height="120" rx="8" fill="#1b1916" stroke="#d7c08a" strokeWidth="2" />
        <path d="M138 88 H182 M182 132 H138" fill="none" stroke="#8d887e" strokeWidth="2" />
        <text x="83" y="112" textAnchor="middle" fill="#f3efe6" fontSize="11">photosynthesis</text>
        <text x="237" y="112" textAnchor="middle" fill="#f3efe6" fontSize="11">respiration</text>
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 320 220" aria-hidden="true">
      <rect x="24" y="18" width="272" height="184" rx="18" fill="none" stroke="#d7c08a" strokeWidth="8" />
      <rect x="42" y="36" width="236" height="148" rx="12" fill="#1b1916" stroke="#f3efe6" strokeWidth="2" />
      <ellipse cx="168" cy="118" rx="62" ry="40" fill="none" stroke="#c6a15a" strokeWidth="2" />
      <circle cx="96" cy="92" r="22" fill="none" stroke="#f3efe6" strokeWidth="2" />
      <ellipse cx="230" cy="86" rx="28" ry="14" fill="#243028" stroke="#7dcea0" strokeWidth="2" />
      <ellipse cx="96" cy="156" rx="20" ry="11" fill="none" stroke="#d7c08a" strokeWidth="2" />
    </svg>
  )
}
