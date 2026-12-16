import { useState, useEffect, useRef, type ReactNode } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock3,
  Flag,
  Grid2X2,
  X,
  XCircle,
} from 'lucide-react'
import {
  counts,
  label,
  ongoing,
  recommendations,
  status,
  type Attempt,
  type Content,
  type Item,
} from '../shared/game.ts'
import { topic } from '../shared/topics.ts'
import { send, start, useStore, type Model } from './store.ts'
import { elapsed, Mark, Meter, nextSet } from './Dashboard.tsx'

export function Modal({
  title,
  children,
  close,
}: {
  title: string
  children: ReactNode
  close: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={close}
      aria-label={title}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="dialogBody">
        <div className="between">
          <h2>{title}</h2>
          <button className="square" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
function Clock({ deadline, offset }: { deadline: number; offset: number }) {
  const [, tick] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 500)
    return () => clearInterval(timer)
  }, [])
  const seconds = Math.max(0, Math.ceil((deadline - offset - Date.now()) / 1000))
  return (
    <span className={'timer ' + (seconds < 60 ? 'urgent' : '')}>
      <Clock3 />
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
    </span>
  )
}
const optionText = (q: Content, id?: string) => q.options.find((o) => o.id === id)?.text ?? 'No answer'
function Explanation({ item, q }: { item: Item; q: Content }) {
  const correct = status(item) === 'Correct'
  return (
    <div className={'feedback ' + (correct ? 'good' : 'bad')} role="status">
      <strong>
        {correct ? <CheckCircle2 /> : <XCircle />}
        {status(item)}
        {item.guess ? ' · Guessed' : ''}
        {item.flag ? ' · Flagged' : ''}
      </strong>
      <p>
        <b>Your answer</b> — {optionText(q, item.choice)}
      </p>
      <p>
        <b>Correct answer</b> — {optionText(q, item.feedback!.answer)}
      </p>
      <div>{item.feedback!.why}</div>
    </div>
  )
}
export function Practice({ a, model }: { a: Attempt; model: Model }) {
  const { busy } = useStore()
  const [modal, setModal] = useState<'submit' | 'grid' | null>(null)
  const { items, pos, mode, id } = a,
    i = items[pos],
    q = model.questions[i.id]
  const mock = mode === 'mock',
    checked = !!i.feedback,
    last = pos === items.length - 1
  const done = items.filter((it) => (mock ? it.choice : it.feedback)).length
  const base = { attempt: id, pos }
  const move = (to: number) => {
    setModal(null)
    void send({ ...base, type: 'move', to })
  }
  const select = (choice: string) => {
    if (!checked) void send({ ...base, type: 'select', choice })
  }
  const next = () => (last ? setModal('submit') : move(pos + 1))
  const primary = () =>
    mock || checked ? next() : i.choice ? void send({ ...base, type: 'check' }) : undefined
  const blank = items.filter((x) => !x.choice).length
  const flags = items.filter((x) => x.flag).length
  const unchecked = items.filter((x) => x.choice && !x.feedback).length
  useEffect(() => {
    const handle = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey || e.repeat)
        return
      if (/^[1-4]$/.test(e.key) && !checked) {
        e.preventDefault()
        select(i.order[Number(e.key) - 1])
      }
      if (e.key === 'Enter' && !(e.target as HTMLElement)?.closest?.('button,a,summary')) {
        e.preventDefault()
        primary()
      }
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  })
  const stem = useRef<HTMLHeadingElement>(null)
  const feedback = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (checked) feedback.current?.scrollIntoView?.({ block: 'nearest' })
  }, [checked])
  useEffect(() => {
    stem.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [pos])
  return (
    <div className="quizWrap">
      <div className="between quizTitle">
        <strong>
          {topic(mode) ? (
            <a href={'#topic/' + mode} title="Topic link and one-minute recap">
              {label(mode)}
            </a>
          ) : (
            label(mode)
          )}
        </strong>
        {a.deadline && <Clock deadline={a.deadline} offset={model.offset} />}
        <button className="textBtn" onClick={() => setModal('submit')}>
          {mock ? 'Submit mock' : 'Finish quiz'}
        </button>
      </div>
      <section className="panel quiz">
        <div className="between">
          <button className="questionCount" onClick={() => setModal('grid')}>
            <Grid2X2 />
            Question {pos + 1} of {items.length}
          </button>
          <div className="tools">
            {mock && (
              <button
                aria-pressed={!!i.flag}
                className={i.flag ? 'active' : ''}
                onClick={() => send({ ...base, type: 'flag' })}
              >
                <Flag fill={i.flag ? 'currentColor' : 'none'} />
                {i.flag ? 'Flagged' : 'Flag'}
              </button>
            )}
            <Mark s={model.state} id={q.id} />
          </div>
        </div>
        <Meter value={done} total={items.length} />
        {!topic(mode) && <div className="eyebrow">{topic(q.topic).name}</div>}
        <h2 id="stem" tabIndex={-1} ref={stem}>
          {q.stem}
        </h2>
        <div role="radiogroup" aria-labelledby="stem" className="options">
          {i.order.map((oid, index) => {
            const selected = oid === i.choice,
              correct = oid === i.feedback?.answer
            return (
              <label
                className={
                  'option ' +
                  (checked ? 'locked ' : '') +
                  (selected ? 'selected ' : '') +
                  (correct ? 'right' : checked && selected ? 'wrong' : '')
                }
                key={oid}
              >
                <input
                  type="radio"
                  name={i.id}
                  checked={selected}
                  disabled={checked}
                  onChange={() => select(oid)}
                />
                <span className="number">{index + 1}</span>
                <span>{optionText(q, oid)}</span>
                {correct ? (
                  <CheckCircle2 />
                ) : checked && selected ? (
                  <XCircle />
                ) : (
                  <span className="radio" />
                )}
              </label>
            )
          })}
        </div>
        <div className="between underOptions">
          <label>
            <input
              type="checkbox"
              checked={!!i.guess}
              disabled={checked}
              onChange={() => send({ ...base, type: 'guess' })}
            />{' '}
            I’m guessing
          </label>
          {i.choice && !checked && mock && (
            <button className="textBtn" onClick={() => send({ ...base, type: 'clear' })}>
              Clear choice
            </button>
          )}
          {checked && <small>{q.concept}</small>}
        </div>
        {checked && (
          <div ref={feedback}>
            <Explanation item={i} q={q} />
          </div>
        )}
        <div className="quizActions">
          <button
            className="outline previous"
            aria-label="Previous question"
            onClick={() => move(pos - 1)}
            disabled={!pos}
          >
            <ArrowLeft />
            <span>Previous</span>
          </button>
          {!checked && !mock && (
            <button
              className="textBtn"
              onClick={() =>
                send({ ...base, type: 'skip' }, () => {
                  if (last) setModal('submit')
                })
              }
            >
              Skip
            </button>
          )}
          <button
            className="primary"
            disabled={busy || (!mock && !checked && !i.choice)}
            onClick={primary}
          >
            {mock || checked ? (last ? 'Finish' : 'Next') : 'Check answer'}
            <ArrowRight />
          </button>
        </div>
      </section>
      <div className="between quizBottom">
        <button className="textBtn" onClick={() => setModal('grid')}>
          <Grid2X2 /> All questions
        </button>
        <span>
          {done} {mock ? 'answered' : 'checked'} · {blank} unanswered
        </span>
      </div>
      <p className="shortcut">
        Use 1–4 to select an answer and Enter to {mock ? 'continue' : 'check or continue'}.
      </p>
      {modal === 'grid' && (
        <Modal title="All questions" close={() => setModal(null)}>
          <p className="hint">
            Ticks mark {mock ? 'answered' : 'checked'} questions. Dashes mark skipped ones.
          </p>
          <div className="questionGrid">
            {items.map((it, n) => (
              <button
                key={it.id}
                aria-label={
                  'Question ' +
                  (n + 1) +
                  (it.flag ? ', flagged' : '') +
                  (it.skipped ? ', skipped' : '') +
                  (it.feedback ? ', checked' : '')
                }
                className={(n === pos ? 'current ' : '') + (it.choice ? 'filled' : '')}
                onClick={() => move(n)}
              >
                {n + 1}
                {it.flag ? (
                  <Flag />
                ) : it.feedback || (mock && it.choice) ? (
                  <Check />
                ) : it.skipped ? (
                  ' –'
                ) : (
                  ''
                )}
              </button>
            ))}
          </div>
          <button className="primary" onClick={() => setModal('submit')}>
            Finish {mock ? 'mock' : 'quiz'}
          </button>
        </Modal>
      )}
      {modal === 'submit' && (
        <Modal title={mock ? 'Submit mock?' : 'Finish quiz?'} close={() => setModal(null)}>
          <p>
            <strong>{blank} unanswered</strong> out of {items.length}
            {mock ? ' · ' + flags + ' flagged' : ''}.
          </p>
          {!mock && unchecked > 0 && (
            <p>
              {unchecked} unchecked selection{unchecked === 1 ? '' : 's'} will be graded.
            </p>
          )}
          <p>Answers will lock. Each correct answer earns 1 point. Wrong and blank answers earn 0.</p>
          <div className="actions">
            <button className="outline" onClick={() => setModal('grid')}>
              Review questions
            </button>
            <button
              className="primary"
              disabled={busy}
              onClick={() => send({ ...base, type: 'submit' })}
            >
              Submit answers
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}
export function Results({ a, model }: { a: Attempt; model: Model }) {
  const [filter, set] = useState('All')
  const s = model.state,
    n = counts(a)
  const needs = a.items.filter((i) => i.guess || status(i) !== 'Correct')
  const rec = recommendations(needs)[0]
  const next = nextSet(s)
  const filters: Record<string, number> = {
    All: a.items.length,
    Incorrect: n.incorrect,
    Guessed: n.guessed,
    Blank: n.blank,
    Correct: n.correct,
  }
  if (a.mode === 'mock') filters.Flagged = a.items.filter((i) => i.flag).length
  const matched = (i: Item) =>
    filter === 'All' ||
    filter === status(i) ||
    (filter === 'Guessed' && i.guess) ||
    (filter === 'Flagged' && i.flag)
  const active = ongoing(s, a.mode)
  return (
    <section className="narrow results">
      <div className="panel padLarge">
        <div className="eyebrow">{a.expired ? 'Time expired · Auto-submitted' : 'Practice results'}</div>
        <h1>{label(a.mode)}</h1>
        <div className="scoreLine">
          <strong>
            {n.correct}
            <span> / {a.items.length}</span>
          </strong>
          <div>
            <Clock3 /> {elapsed(a)}
          </div>
        </div>
        <div className="statistics">
          {Object.entries({
            Correct: n.correct,
            Incorrect: n.incorrect,
            Blank: n.blank,
            Guessed: n.guessed,
          }).map(([k, v]) => (
            <div key={k}>
              <b>{v}</b>
              {k}
            </div>
          ))}
        </div>
        {rec ? (
          <div className="recommend">
            <strong>
              {rec.count === 1 ? 'Try more questions' : 'Practice next'} · {rec.name}
            </strong>
            <p>
              {rec.count} {rec.count === 1 ? 'question was' : 'questions were'} incorrect, blank or
              guessed here.{' '}
              {rec.count === 1
                ? 'One item gives limited evidence.'
                : 'This topic has the most items to revisit, using study order for ties.'}
            </p>
            <a className="link" href={'#topic/' + rec.id}>
              Open topic <ArrowRight />
            </a>
          </div>
        ) : (
          <p>All answers correct with no guesses.</p>
        )}
        <div className="actions">
          {next ? (
            <button className="primary" onClick={() => start(next)}>
              Priority set {next.at(-1)} <ArrowRight />
            </button>
          ) : (
            <a className="primary" href="#mock">
              Mixed mock <ArrowRight />
            </a>
          )}
          {a.mode !== 'mock' && (
            <button className="outline" onClick={() => start(a.mode, undefined, a.id)}>
              {active ? 'Resume retry' : 'Retry quiz'}
            </button>
          )}
          {a.mode === 'mock' && next && (
            <a className="outline" href="#mock">
              New mock
            </a>
          )}
        </div>
        <div className="actions">
          <a className="link" href="#mistakes">
            Retry mistakes
          </a>
          <a className="link" href="#guesses">
            Review guesses
          </a>
        </div>
      </div>
      <h2>Answer review</h2>
      <div className="filters">
        {Object.entries(filters).map(([f, num]) => (
          <button
            key={f}
            aria-pressed={filter === f}
            onClick={() => set(f)}
            className={filter === f ? 'active' : ''}
          >
            {f} {num}
          </button>
        ))}
      </div>
      {!filters[filter] && <p>No questions match this filter.</p>}
      {a.items.map(
        (i, index) =>
          matched(i) && (
            <article className="panel pad reviewItem" key={i.id}>
              <div className="between">
                <small>
                  Question {index + 1} · {i.snapshot!.concept}
                </small>
                <Mark s={s} id={i.id} />
              </div>
              <h3>{i.snapshot!.stem}</h3>
              <Explanation item={i} q={i.snapshot!} />
            </article>
          ),
      )}
    </section>
  )
}
