import {
  ArrowRight,
  ChevronRight,
  Bookmark,
  RotateCcw,
  CircleHelp,
  ChartNoAxesCombined,
  GitFork,
  SlidersHorizontal,
  ChartSpline,
  Blend,
  Network,
  BrainCircuit,
  Workflow,
  Bot,
  Lightbulb,
  Zap,
  Clock3,
  ListChecks,
  Check,
  BookOpen,
  Timer,
  Files,
  History as HistoryIcon,
  Flag,
} from 'lucide-react'
import { useState } from 'react'
import { topics, topic } from '../shared/topics.ts'
import {
  counts,
  label,
  ongoing,
  queue,
  recommendations,
  type State,
  type Attempt,
} from '../shared/game.ts'
import { start, type Model, send } from './store.ts'
import { Artwork } from './Artwork.tsx'

const icons = [
  ChartNoAxesCombined,
  GitFork,
  SlidersHorizontal,
  ChartSpline,
  Blend,
  Network,
  BrainCircuit,
  Workflow,
  Bot,
  Lightbulb,
]
const lists = [
  { mode: 'mistakes', Icon: RotateCcw, empty: 'Incorrect and blank answers will appear here.' },
  {
    mode: 'guesses',
    Icon: CircleHelp,
    empty: 'Mark “I’m guessing” while practising to review uncertain answers here.',
  },
  { mode: 'bookmarks', Icon: Bookmark, empty: 'Use the bookmark icon on any question to save it here.' },
]
export function Meter({ value, total }: { value: number; total: number }) {
  return (
    <div
      className="meter"
      role="progressbar"
      aria-label="Progress"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={total}
    >
      <div style={{ width: (value / total) * 100 + '%' }} />
    </div>
  )
}
export function Mark({ s, id }: { s: State; id: string }) {
  const saved = s.bookmarks.includes(id)
  return (
    <button
      className={'square ' + (saved ? 'active' : '')}
      title={saved ? 'Remove bookmark' : 'Bookmark'}
      aria-label={saved ? 'Remove bookmark' : 'Bookmark'}
      aria-pressed={saved}
      onClick={() => send({ type: 'bookmark', id })}
    >
      <Bookmark fill={saved ? 'currentColor' : 'none'} />
    </button>
  )
}
export const elapsed = (a: Attempt) => {
  const sec = Math.max(0, Math.round(((a.end || Date.now()) - a.start) / 1000))
  return Math.floor(sec / 60) + 'm ' + (sec % 60) + 's'
}
export function nextSet(s: State) {
  return ['set1', 'set2'].find((mode) => !s.attempts.some((a) => a.mode === mode && a.end))
}
export function Home({ model }: { model: Model }) {
  const s = model.state
  const next = nextSet(s)
  const active = s.attempts.find((a) => !a.end)
  const round = next && ongoing(s, next)
  const completed = new Set(
    s.attempts
      .filter((a) => a.mode.startsWith('set'))
      .flatMap((a) => a.items.filter((i) => i.feedback).map((i) => i.id)),
  ).size
  const percent = Math.round((s.seen.length / 250) * 100)
  const weak = recommendations(Object.values(s.review))
    .filter((t) => t.count > 1)
    .slice(0, 2)
  return (
    <>
      <div className="intro">
        <h1>AI/ML exam prep</h1>
        <p className="sub">
          Chitkara University <span>·</span> 24CSE0301 <span>·</span> Jul–Dec 2026
        </p>
      </div>
      {active && active.mode !== next && (
        <a href={'#play/' + active.id} className="resumeBar between">
          <span>
            <Clock3 /> Resume {label(active.mode)} · Q{active.pos + 1}
          </span>
          <ArrowRight />
        </a>
      )}
      <section className="hero">
        <Artwork />
        <div className="heroText">
          <div className="eyebrow">
            <Zap fill="currentColor" /> One-day revision
          </div>
          <h2>Priority round</h2>
          <p>50 key questions across all 10 topics, in two sets of 25.</p>
          <div className="heroActions">
            {next ? (
              <button className="primary big" onClick={() => start(next)}>
                {round
                  ? 'Resume priority round'
                  : next === 'set2'
                    ? 'Start priority set 2'
                    : 'Start priority round'}
                <ArrowRight />
              </button>
            ) : (
              <a className="primary big" href="#mock">
                Try a mixed mock <ArrowRight />
              </a>
            )}
            <div className="roundProgress">
              <div className="between">
                <b>{next ? 'Set ' + next.at(-1) + ' of 2' : 'Complete'}</b>
                <span>{completed} / 50</span>
              </div>
              <Meter value={completed} total={50} />
            </div>
          </div>
        </div>
      </section>
      <div className="columns">
        <section className="panel topics">
          <div className="sectionTitle between">
            <h2>Topic quizzes</h2>
            <span>25 questions each</span>
          </div>
          <div className="topicRow legend">
            <span>Topic</span>
            <span>Progress</span>
            <span>Best</span>
            <span />
          </div>
          {topics.map((t, i) => {
            const Icon = icons[i],
              active = ongoing(s, t.id)
            const scores = s.attempts
              .filter((a) => a.end && a.mode === t.id)
              .map((a) => counts(a).correct)
            const n = s.seen.filter((id) => id.startsWith(t.id)).length
            return (
              <a
                key={t.id}
                className="topicRow rowLink"
                href={'#topic/' + t.id}
                onClick={(event) => {
                  if (active && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
                    event.preventDefault()
                    void start(t.id)
                  }
                }}
              >
                <div className="topicName">
                  <span className="tile">
                    <Icon />
                  </span>
                  <div>
                    <strong>{t.name}</strong>
                    <small>
                      Lectures {t.lectures}
                      <span className="mobileBest">
                        {' '}
                        · Best {scores.length ? Math.max(...scores) + '/25' : '—'}
                      </span>
                    </small>
                  </div>
                </div>
                <div className="topicProgress">
                  <span>{n}/25</span>
                  <Meter value={n} total={25} />
                </div>
                <span className="best">{scores.length ? Math.max(...scores) + '/25' : '—'}</span>
                <span className="mini">
                  {active ? 'Resume' : scores.length ? 'Retry' : 'Start'}
                  <ChevronRight />
                </span>
              </a>
            )
          })}
        </section>
        <aside>
          <section className="panel pad">
            <h2>Your progress</h2>
            <div className="coverage">
              <div
                className="ring"
                style={{
                  background:
                    'conic-gradient(var(--blue) ' + (s.seen.length / 250) * 360 + 'deg, #e9eef6 0deg)',
                }}
              >
                <b>{percent}%</b>
              </div>
              <div>
                <div className="total">
                  {s.seen.length} <span>/ 250</span>
                </div>
                <span>Unique questions</span>
              </div>
            </div>
            <a className="historyLink between" href="#history">
              <span>
                <HistoryIcon />
                Attempt history
              </span>
              <ChevronRight />
            </a>
          </section>
          <section className="panel reviewLinks">
            <h2>Review</h2>
            {lists.map(({ mode, Icon }) => (
              <a key={mode} href={'#' + mode}>
                <Icon />
                {label(mode)}
                <span>{queue(s, mode).length}</span>
                <ChevronRight />
              </a>
            ))}
          </section>
          {weak.length > 0 && (
            <section className="panel pad">
              <h2>Focus next</h2>
              {weak.map((t) => (
                <a className="suggest" href={'#topic/' + t.id} key={t.id}>
                  {t.name}
                  <small>{t.count} missed or uncertain</small>
                </a>
              ))}
            </section>
          )}
          <a className="panel pad mockLink" href="#mock">
            <div className="between">
              <h2>
                <Timer /> Mixed mock
              </h2>
              <ArrowRight />
            </div>
            <p>30 questions · Optional timer</p>
          </a>
        </aside>
      </div>
      <p className="foot">
        Practice questions for Artificial Intelligence and Machine Learning. Priorities, scoring, mock
        size and timing are study settings. They do not specify the exam format.
      </p>
    </>
  )
}
export function TopicPage({ id, s }: { id: string; s: State }) {
  const t = topic(id)
  if (!t) return <HomeLink />
  const Icon = icons[topics.indexOf(t)],
    active = ongoing(s, id)
  return (
    <div className="narrow panel padLarge">
      <span className="tile large">
        <Icon />
      </span>
      <div className="eyebrow">Lectures {t.lectures}</div>
      <h1>{t.name}</h1>
      <p className="sub">25 questions · Unseen first · Feedback after each check</p>
      <details>
        <summary>
          <BookOpen /> One-minute recap <ChevronRight />
        </summary>
        <ul>
          {t.recap.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
        <p>
          <strong>Common trap</strong> — {t.trap}
        </p>
      </details>
      <button className="primary big" onClick={() => start(id)}>
        {active ? 'Resume quiz' : 'Start quiz'}
        <ArrowRight />
      </button>
    </div>
  )
}
export const HomeLink = () => (
  <a className="link" href="#home">
    Back to practice
  </a>
)
export function Mock({ s }: { s: State }) {
  const [timed, toggle] = useState(true),
    [minutes, set] = useState('30')
  const a = ongoing(s, 'mock')
  return (
    <section className="narrow panel padLarge">
      <div className="tile large">
        <Timer />
      </div>
      <div className="eyebrow">Practice settings</div>
      <h1>Mixed mock</h1>
      <p className="sub">
        30 questions across all topics · 21 from lectures 1–21 and 9 from lectures 22–30.
      </p>
      <ul className="rules">
        <li>
          <ListChecks />
          +1 for a correct choice, 0 for wrong or blank.
        </li>
        <li>
          <Flag />
          Change answers and flag questions until submission.
        </li>
        <li>
          <Files />
          Solutions unlock at the end. The formula sheet stays closed.
        </li>
      </ul>
      {a ? (
        <p>
          {a.deadline
            ? 'Timer running. Answers submit automatically at the deadline.'
            : 'Untimed practice in progress.'}
        </p>
      ) : (
        <div className="timerSettings">
          <label>
            <input type="checkbox" checked={timed} onChange={(e) => toggle(e.target.checked)} /> Practice
            timer
          </label>
          {timed && (
            <label>
              <input
                aria-label="Minutes"
                type="number"
                min={1}
                max={180}
                value={minutes}
                onChange={(e) => set(e.target.value)}
              />{' '}
              min
            </label>
          )}
        </div>
      )}
      {!a && timed && (
        <p className="hint">
          1–180 minutes. The timer keeps running if you leave or refresh. Answers submit at expiry.
        </p>
      )}
      <button
        className="primary big"
        disabled={!a && timed && (!Number.isInteger(+minutes) || +minutes < 1 || +minutes > 180)}
        onClick={() => start('mock', timed ? +minutes : undefined)}
      >
        {a ? 'Resume mock' : 'Start mock'}
        <ArrowRight />
      </button>
    </section>
  )
}
export function History({ s }: { s: State }) {
  return (
    <section className="narrow">
      <h1>Attempt history</h1>
      <p className="sub">Each submission keeps its own score and review.</p>
      <div className="panel pad">
        {!s.attempts.length && (
          <>
            <p>Your saved attempts will appear here.</p>
            <HomeLink />
          </>
        )}
        {s.attempts.map((a) => (
          <a href={'#play/' + a.id} className="historyRow" key={a.id}>
            <div>
              <strong>{label(a.mode)}</strong>
              <small>
                {new Date(a.end ?? a.start).toLocaleString()} · {a.end ? elapsed(a) : 'In progress'}
              </small>
            </div>
            <b>{a.end ? counts(a).correct + '/' + a.items.length : 'Resume'}</b>
            <ChevronRight />
          </a>
        ))}
      </div>
    </section>
  )
}
export function Collection({ model, mode }: { model: Model; mode: string }) {
  const s = model.state,
    items = queue(s, mode),
    active = ongoing(s, mode)
  return (
    <section className="narrow">
      <h1>{label(mode)}</h1>
      <p className="sub">
        {mode === 'bookmarks'
          ? 'Saved until you remove them.'
          : 'Answer correctly without guessing in a later attempt to clear an item.'}
      </p>
      {active || items.length ? (
        <button className="primary" onClick={() => start(mode)}>
          {active
            ? 'Resume practice'
            : 'Practice ' + items.length + ' question' + (items.length === 1 ? '' : 's')}
          <ArrowRight />
        </button>
      ) : null}
      {items.map((id) => (
        <article key={id} className="panel pad collection">
          <div className="between">
            <small>{topic(id[0]).name}</small>
            <Mark s={s} id={id} />
          </div>
          {model.questions[id].stem}
        </article>
      ))}
      {!items.length && (
        <div className="panel pad">
          <Check />
          {lists.find((x) => x.mode === mode)?.empty}
          <p>
            <HomeLink />
          </p>
        </div>
      )}
    </section>
  )
}
