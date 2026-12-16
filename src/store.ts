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

const questions: Question[] = JSON.parse(document.getElementById('questions')!.textContent!)
const bank: Bank = Object.fromEntries(questions.map((q) => [q.id, q]))
// Keep progress saved by earlier standalone releases on the same origin.
const key = 'preplab.guest.v1'
export const route = () => location.hash.slice(1) || 'home'
export function go(page: string) {
  location.hash = page
}
export type Model = { state: State; questions: Record<string, Content> }

let tabOnly = false
function read(): State | undefined {
  if (tabOnly) return
  try {
    const data = localStorage.getItem(key)
    if (!data) return
    const state: State = JSON.parse(data)
    if (
      state.version &&
      Array.isArray(state.attempts) &&
      state.review &&
      Array.isArray(state.bookmarks) &&
      Array.isArray(state.seen)
    )
      return state
  } catch {
    // Blocked storage or an unreadable save should not prevent practice.
  }
  tabOnly = true
}

function save(state: State) {
  if (tabOnly) return
  try {
    localStorage.setItem(key, JSON.stringify(state))
  } catch {
    tabOnly = true
  }
}

const previous = read()
const initial = previous ?? empty()
if (expire(initial, bank) || !previous) save(initial)
let snapshot = { current: { state: initial, questions: bank } as Model, error: '', tabOnly }
const listeners = new Set<() => void>()
function publish(state: State, error = '') {
  snapshot = { current: { state, questions: bank }, error, tabOnly }
  listeners.forEach((fn) => fn())
}
function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
export const useStore = () => useSyncExternalStore(subscribe, () => snapshot)
export const dismiss = () => publish(snapshot.current.state)

function latest() {
  const stored = read()
  if (stored) return stored
  if (tabOnly) return structuredClone(snapshot.current.state)
  // Another tab cleared this origin. Give the new session a stable version.
  const fresh = empty()
  save(fresh)
  return fresh
}
export function sync() {
  const state = latest()
  if (expire(state, bank)) save(state)
  if (snapshot.current.state.version !== state.version || tabOnly !== snapshot.tabOnly) publish(state)
}
export function send(action: Action, after?: (state: State) => void) {
  const state = latest()
  if (state.version !== snapshot.current.state.version) {
    publish(state, 'Progress changed in another tab. Please try again.')
    return
  }
  try {
    apply(state, bank, action)
  } catch (e) {
    publish(snapshot.current.state, e instanceof Error ? e.message : 'Could not update progress.')
    return
  }
  if (action.type === 'reset') tabOnly = false
  save(state)
  publish(state)
  after?.(state)
}
export const start = (mode: string, minutes?: number, retry?: string) =>
  send({ type: 'start', mode, minutes, retry }, (s) => {
    if (s.last) go('play/' + s.last)
  })
window.addEventListener('focus', sync)
window.addEventListener('storage', (event) => {
  if (!tabOnly && (event.key === key || event.key === null)) sync()
})
