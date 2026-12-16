import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowLeft,
  BookOpen,
  ChevronDown,
  CircleUserRound,
  LayoutGrid,
  LogOut,
  RefreshCw,
  Sigma,
  Timer,
  X,
} from 'lucide-react'
import { useStore, auth, dismiss, init, route, go, send, offline, sync, type Model } from './store.ts'
import { Home, TopicPage, Mock, Collection, History, HomeLink } from './Dashboard.tsx'
import { Formulas } from './formulas.tsx'
import { Practice, Results, Modal } from './Practice.tsx'
import { ongoing } from '../shared/game.ts'
import './style.css'

function Account({ model, close, initial }: { model: Model; close: () => void; initial: string }) {
  const [view, set] = useState(initial)
  const { error, busy } = useStore()
  const user = model.username
  const signIn = view === 'login'
  const title =
    view === 'profile'
      ? user || 'Guest session'
      : view === 'reset'
        ? user
          ? 'Reset progress?'
          : 'New guest session?'
        : signIn
          ? 'Sign in'
          : 'Create account'
  return (
    <Modal title={title} close={close}>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {view === 'profile' ? (
        <>
          <p>
            {user
              ? 'Your practice is saved to this account. Sign out before sharing this browser.'
              : 'Guest progress is saved locally in this browser. Start a new guest session before sharing this device.'}
          </p>
          {user ? (
            <button className="outline full" disabled={busy} onClick={() => auth('logout')}>
              <LogOut />
              Sign out
            </button>
          ) : offline ? (
            <p className="hint">
              This standalone copy is for local practice. Run the full site to use accounts.
            </p>
          ) : (
            <button className="primary full" onClick={() => set('login')}>
              Sign in
            </button>
          )}
          <button className="outline full" onClick={() => set('reset')}>
            <RefreshCw />
            {user ? 'Reset progress' : 'New guest session'}
          </button>
        </>
      ) : view === 'reset' ? (
        <>
          <p>
            This permanently clears all {user ? 'your account’s' : 'local guest'} attempts, reviews and
            bookmarks. Other students’ progress stays separate.
          </p>
          <div className="actions">
            <button className="outline" onClick={() => set('profile')}>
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
        <form
          onSubmit={(e) => {
            e.preventDefault()
            dismiss()
            void auth(signIn ? 'login' : 'register', Object.fromEntries(new FormData(e.currentTarget)))
          }}
        >
          <p>Save progress across devices. Guest answers stay separate in this browser.</p>
          <label>
            Username
            <input
              name="username"
              required
              autoComplete="username"
              minLength={3}
              maxLength={40}
              placeholder="Your username"
            />
          </label>
          <label>
            Password
            <input
              type="password"
              name="password"
              minLength={10}
              maxLength={128}
              autoComplete={signIn ? 'current-password' : 'new-password'}
              placeholder="At least 10 characters"
              required
            />
          </label>
          <button className="primary full" disabled={busy}>
            {busy ? 'Please wait…' : title}
          </button>
          <button
            type="button"
            className="textBtn full"
            onClick={() => {
              dismiss()
              set(signIn ? 'register' : 'login')
            }}
          >
            {signIn ? 'Create an account' : 'Already registered? Sign in'}
          </button>
        </form>
      )}
    </Modal>
  )
}
function App() {
  const { current: model, busy, error } = useStore()
  const [page, setPage] = useState(route)
  const [account, show] = useState('')
  const [section, id] = page.split('/')
  const user = model?.username,
    s = model?.state
  const a = s?.attempts.find((x) => x.id === id)
  const mock = s && ongoing(s, 'mock')
  const deadline = mock?.deadline
  useEffect(() => {
    const change = () => {
      setPage(route())
      window.scrollTo(0, 0)
      show('')
    }
    window.addEventListener('hashchange', change)
    void init()
    return () => window.removeEventListener('hashchange', change)
  }, [])
  useEffect(() => {
    show('')
  }, [user])
  useEffect(() => {
    if (a?.end) window.scrollTo(0, 0)
  }, [a?.end])
  useEffect(() => {
    if (!deadline) return
    let timer: number
    const check = () => {
      const diff = deadline - Date.now() - (model?.offset ?? 0)
      if (diff <= 0) sync()
      timer = window.setTimeout(check, diff > 0 ? diff : 1500)
    }
    check()
    return () => clearTimeout(timer)
  }, [deadline, model?.offset])
  if (!s || !model)
    return (
      <main className="loading">
        {error ? (
          <>
            <p>{error}</p>
            <button
              className="primary"
              onClick={() => {
                dismiss()
                void init()
              }}
            >
              Retry
            </button>
          </>
        ) : (
          'Loading practice…'
        )}
      </main>
    )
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
            <button className="profile" onClick={() => show('profile')}>
              <CircleUserRound />
              <span>
                {user || 'Guest'}
                <small>{user ? 'Account' : 'Local only'}</small>
              </span>
              <ChevronDown />
            </button>
            {!user && !offline && (
              <button className="outline signIn" onClick={() => show('login')}>
                Sign in
              </button>
            )}
          </div>
        </div>
      </header>
      <main className="wrap" aria-busy={busy}>
        {section !== 'home' && (
          <div className="back">
            <a href="#home">
              <ArrowLeft />
              Practice home
            </a>
          </div>
        )}
        {error && !account && (
          <div className="error between" role="alert">
            {error}
            <button className="square" aria-label="Dismiss" onClick={dismiss}>
              <X />
            </button>
          </div>
        )}
        {content()}
      </main>
      {account && (
        <Account
          model={model}
          initial={account}
          close={() => {
            dismiss()
            show('')
          }}
        />
      )}
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
