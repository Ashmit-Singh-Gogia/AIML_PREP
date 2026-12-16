import { useSyncExternalStore } from 'react'
import {
  apply,
  expire,
  empty,
  type Action,
  type Bank,
  type Content,
  type Question,
  type State,
} from '../shared/game.ts'

declare global {
  interface Window {
    practiceBank?: Question[]
  }
}
export const offline = Boolean(window.practiceBank)
const key = 'preplab.guest.v1'
const authEvent = 'preplab.session-change'
export const route = () => location.hash.slice(1) || 'home'
export function go(page: string) {
  location.hash = page
}
export type Model = {
  state: State
  questions: Record<string, Content>
  username: string | null
  offset: number
}
let current: Model | undefined, keys: Bank | undefined
let error = '',
  busy = false
let snapshot = { current, busy, error } as { current?: Model; busy: boolean; error: string }
const listeners = new Set<() => void>()
function notify() {
  snapshot = { current, busy, error }
  listeners.forEach((fn) => fn())
}
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
export const useStore = () => useSyncExternalStore(subscribe, () => snapshot)
export const dismiss = () => {
  error = ''
  notify()
}
async function call(path: string, body: unknown = {}) {
  const res = await fetch('/api/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Practice': '1' },
    body: JSON.stringify(body),
  })
  const data = await res.json()
  if (!res.ok) {
    if ((res.status === 401 || res.status === 409) && ['action', 'sync'].includes(path)) {
      await load()
      go('home')
    }
    throw new Error(data.error || 'Request failed.')
  }
  return data
}
let memory: State | undefined
let volatile = false
function localState() {
  if (volatile) return memory ?? empty()
  try {
    const data = localStorage.getItem(key)
    return data ? (JSON.parse(data) as State) : empty()
  } catch {
    volatile = true
    return memory ?? empty()
  }
}
function persist(state: State) {
  memory = state
  try {
    localStorage.setItem(key, JSON.stringify(state))
  } catch {
    volatile = true
    error = 'Browser storage is unavailable. Progress will last only in this tab.'
  }
}
async function load() {
  const data = offline ? { questions: window.practiceBank, username: null } : await call('session')
  const questions = Object.fromEntries(data.questions.map((q: Content) => [q.id, q]))
  keys = data.username ? undefined : questions
  const state: State = data.username ? data.state : localState()
  if (keys) {
    expire(state, keys)
    persist(state)
  }
  current = { state, questions, username: data.username, offset: data.now ? data.now - Date.now() : 0 }
}
// Serialize saves so a fast second tap cannot overwrite an in-flight response.
let pending = Promise.resolve(),
  count = 0
function work(fn: () => Promise<void>) {
  busy = true
  count++
  notify()
  pending = pending
    .then(fn)
    .catch((e: unknown) => {
      error = e instanceof Error ? e.message : 'Could not save progress. Please try again.'
    })
    .finally(() => {
      busy = --count > 0
      notify()
    })
  return pending
}
export const init = () => work(load)
export function auth(path: 'login' | 'register' | 'logout', body?: unknown) {
  return work(async () => {
    error = ''
    await call(path, body)
    try {
      localStorage.setItem(authEvent, String(Date.now()))
    } catch {
      /* Cookie sessions still work without localStorage. */
    }
    current = undefined
    await load()
    const s = (current as Model | undefined)?.state
    const last = s?.attempts.find((a) => a.id === s.last && !a.end)
    go(path !== 'logout' && last ? 'play/' + last.id : 'home')
  })
}
export function send(action: Action | 'sync', after?: (state: State) => void) {
  const owner = current?.username
  return work(async () => {
    if (!current || owner !== current.username) return
    const before = current.state
    let state: State
    if (keys) {
      state = localState()
      const changed = state.version !== before.version
      expire(state, keys)
      if (action !== 'sync' && !changed) apply(state, keys, action)
      if (changed && action !== 'sync')
        error = 'Guest progress changed in another tab. Please try again.'
      persist(state)
      if (changed) after = undefined
    } else {
      const response = await call(action === 'sync' ? 'sync' : 'action', {
        version: before.version,
        action,
      })
      if (response.username !== current.username) {
        await load()
        go('home')
        return
      }
      current = { ...current, offset: response.now - Date.now() }
      state = response.state
    }
    current = { ...current, state }
    after?.(state)
  })
}
export const start = (mode: string, minutes?: number, retry?: string) =>
  send({ type: 'start', mode, minutes, retry }, (s) => {
    if (s.last) go('play/' + s.last)
  })
export function sync() {
  if (current && !busy) void send('sync')
}
window.addEventListener('focus', sync)
window.addEventListener('storage', (e) => {
  if (e.key === key && keys) sync()
  if (e.key === authEvent && !offline) {
    current = undefined
    keys = undefined
    go('home')
    void init()
  }
})
