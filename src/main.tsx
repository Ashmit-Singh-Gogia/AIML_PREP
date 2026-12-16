import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowLeft,
  BookOpen,
  ChevronDown,
  CircleUserRound,
  LayoutGrid,
  RefreshCw,
  Sigma,
  Timer,
  X,
} from 'lucide-react'
import { useStore, dismiss, route, go, send, sync } from './store.ts'
import { Home, TopicPage, Mock, Collection, History, HomeLink } from './Dashboard.tsx'
import { Formulas } from './formulas.tsx'
import { Practice, Results, Modal } from './Practice.tsx'
import { ongoing } from '../shared/game.ts'
import './style.css'

function Session({ close }: { close: () => void }) {
  const [reset, setReset] = useState(false)
  const { tabOnly } = useStore()
  return (
    <Modal title={reset ? 'New guest session?' : 'Guest session'} close={close}>
      {reset ? (
        <>
          <p>This will permanently clear your attempts, reviews and bookmarks in this browser.</p>
          <div className="actions">
            <button className="outline" onClick={() => setReset(false)}>
              Cancel
            </button>
            <button
              className="primary"
              onClick={() =>
                send({ type: 'reset' }, () => {
                  go('home')
                  close()
                })
              }
            >
              Clear progress
            </button>
          </div>
        </>
      ) : (
        <>
          <p>
            {tabOnly
              ? 'Progress lasts only in this tab because browser storage is unavailable.'
              : 'Your progress is saved in this browser. It stays here when you open the quiz on another device.'}
          </p>
          <p>On a shared device, start a new session before handing it over.</p>
          <button className="outline full" onClick={() => setReset(true)}>
            <RefreshCw /> New guest session
          </button>
        </>
      )}
    </Modal>
  )
}
function App() {
  const { current: model, error, tabOnly } = useStore()
  const [page, setPage] = useState(route)
  const [sessionOpen, show] = useState(false)
  const [section, id] = page.split('/')
  const s = model.state
  const a = s.attempts.find((x) => x.id === id)
  const mock = ongoing(s, 'mock')
  const deadline = mock?.deadline
  useEffect(() => {
    const change = () => {
      setPage(route())
      window.scrollTo(0, 0)
      show(false)
    }
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [])
  useEffect(() => {
    if (a?.end) window.scrollTo(0, 0)
  }, [a?.end])
  useEffect(() => {
    if (!deadline) return
    const timer = window.setTimeout(sync, Math.max(0, deadline - Date.now()))
    return () => clearTimeout(timer)
  }, [deadline])
  const nav = [
    ['home', 'Practice', LayoutGrid],
    ['mock', 'Mixed mock', Timer],
    ['formulas', 'Formula sheet', Sigma],
  ] as const
  const inMock = section === 'play' && a?.mode === 'mock' && !a.end
  const content = () => {
    switch (section) {
      case 'home':
        return <Home model={model} />
      case 'mock':
        return <Mock s={s} />
      case 'formulas':
        return mock ? (
          <div className="narrow panel pad">
            <h2>Formula sheet closed</h2>
            <p>Finish your mixed mock to reopen the sheet.</p>
            <a className="primary" href={'#play/' + mock.id}>
              Resume mock
            </a>
          </div>
        ) : (
          <Formulas />
        )
      case 'topic':
        return <TopicPage id={id} s={s} />
      case 'play':
        return a ? (
          a.end ? (
            <Results key={a.id} a={a} model={model} />
          ) : (
            <Practice key={a.id} a={a} model={model} />
          )
        ) : (
          <div className="panel pad">
            <p>This attempt is unavailable in this session.</p>
            <HomeLink />
          </div>
        )
      case 'history':
        return <History s={s} />
      case 'bookmarks':
      case 'mistakes':
      case 'guesses':
        return <Collection mode={section} model={model} />
      default:
        return <HomeLink />
    }
  }
  return (
    <>
      <header>
        <div className="wrap top">
          <a href="#home" className="brand">
            <span>
              <BookOpen />
              <i />
            </span>
            PrepLab
          </a>
          {!inMock && (
            <nav>
              {nav.map(([key, title, Icon]) => (
                <a key={key} href={'#' + key} className={section === key ? 'here' : ''}>
                  <Icon />
                  {title}
                </a>
              ))}
            </nav>
          )}
          <div className="user">
            <button className="profile" onClick={() => show(true)}>
              <CircleUserRound />
              <span>
                Guest
                <small>{tabOnly ? 'This tab' : 'Local only'}</small>
              </span>
              <ChevronDown />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        {section !== 'home' && (
          <div className="back">
            <a href="#home">
              <ArrowLeft />
              Practice home
            </a>
          </div>
        )}
        {tabOnly && (
          <p className="error" role="status">
            Browser storage is unavailable. Progress lasts only in this tab.
          </p>
        )}
        {error && !sessionOpen && (
          <div className="error between" role="alert">
            {error}
            <button className="square" aria-label="Dismiss" onClick={dismiss}>
              <X />
            </button>
          </div>
        )}
        {content()}
      </main>
      {sessionOpen && <Session close={() => show(false)} />}
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
