import { topics, topic, later, type Topic } from './topics.ts'
export type Content = {
  id: string
  topic: Topic
  stem: string
  options: { id: string; text: string }[]
  concept: string
  difficulty: string
  set: number
}
export type Key = { answer: string; why: string }
export type Question = Content & Key
export type Bank = Record<string, Question>
export type Item = {
  id: string
  order: string[]
  choice?: string
  guess?: boolean
  flag?: boolean
  skipped?: boolean
  feedback?: Key
  snapshot?: Content
}
export type Attempt = {
  id: string
  mode: string
  items: Item[]
  pos: number
  start: number
  deadline?: number
  end?: number
  expired?: boolean
}
export type Review = { id: string; miss?: boolean; guess?: boolean; time: number; source: string }
export type State = {
  attempts: Attempt[]
  bookmarks: string[]
  review: Record<string, Review>
  seen: string[]
  last?: string
  version: string
}
export type Action =
  | { type: 'start'; mode: string; minutes?: number; retry?: string }
  | { type: 'bookmark'; id: string }
  | { type: 'reset' }
  | { type: 'select'; attempt: string; pos: number; choice: string }
  | { type: 'move'; attempt: string; pos: number; to: number }
  | { type: 'clear' | 'skip' | 'check' | 'guess' | 'flag' | 'submit'; attempt: string; pos: number }
// Web Crypto only exposes randomUUID on secure origins. Local file previews
// and LAN guests can still generate a random v4 identifier.
function guid() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 15) | 64
  bytes[8] = (bytes[8] & 63) | 128
  return Array.from(
    bytes,
    (b, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + b.toString(16).padStart(2, '0'),
  ).join('')
}
export const empty = (): State => ({
  attempts: [],
  bookmarks: [],
  review: {},
  seen: [],
  version: guid(),
})
export function publicQuestion({ answer, why, ...rest }: Question) {
  return rest
}
export const label = (mode: string) =>
  topic(mode)?.name ??
  (
    {
      set1: 'Priority round · Set 1',
      set2: 'Priority round · Set 2',
      mock: 'Mixed mock',
      mistakes: 'Retry mistakes',
      guesses: 'Review guesses',
      bookmarks: 'Bookmarks',
    } as Record<string, string>
  )[mode]
export const ongoing = (state: State, mode: string) =>
  state.attempts.find((a) => !a.end && a.mode === mode)
export function shuffle<T>(list: T[]) {
  const a = list.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
export function queue(state: State, mode: string) {
  if (mode === 'bookmarks') return state.bookmarks
  return Object.values(state.review)
    .filter((x) => (mode === 'guesses' ? x.guess : x.miss))
    .sort((a, b) => b.time - a.time)
    .map((x) => x.id)
}
export function draw(state: State, bank: Bank, mode: string) {
  const all = Object.values(bank)
  const recent = new Map<string, number>()
  for (const r of Object.values(state.review))
    if (r.miss) {
      const q = bank[r.id],
        k = q.topic + q.concept
      recent.set(k, Math.max(r.time, recent.get(k) ?? 0))
    }
  function score(q: Question) {
    if (!state.seen.includes(q.id)) return Infinity
    return Math.max(recent.get(q.topic + q.concept) ?? 0, state.review[q.id]?.time ?? 0)
  }
  const ranked = shuffle(all).sort((a, b) => score(b) - score(a))
  if (mode === 'mock') {
    const picked = topics.map((t) => ranked.find((q) => q.topic === t.id)!)
    for (const block of [false, true]) {
      const inBlock = (q: Question) => later(q.topic) === block
      const left = (block ? 9 : 21) - picked.filter(inBlock).length
      picked.push(...ranked.filter((q) => inBlock(q) && !picked.includes(q)).slice(0, left))
    }
    return shuffle(picked).map((q) => q.id)
  }
  if (mode === 'set1' || mode === 'set2')
    return shuffle(all.filter((q) => q.set === Number(mode.at(-1)))).map((q) => q.id)
  if (topic(mode)) return ranked.filter((q) => q.topic === mode).map((q) => q.id)
  if (['bookmarks', 'mistakes', 'guesses'].includes(mode)) return queue(state, mode)
  throw Error('Unknown practice mode')
}
export const status = (i: Item) =>
  !i.choice ? 'Blank' : i.choice === i.feedback?.answer ? 'Correct' : 'Incorrect'
export function counts(a: Attempt) {
  const correct = a.items.filter((i) => status(i) === 'Correct').length
  const blank = a.items.filter((i) => !i.choice).length
  return {
    correct,
    blank,
    incorrect: a.items.length - correct - blank,
    guessed: a.items.filter((i) => i.guess).length,
  }
}
export function recommendations(list: { id: string }[]) {
  return topics
    .map((t) => ({ ...t, count: list.filter((i) => i.id[0] === t.id).length }))
    .filter((t) => t.count > 0)
    .sort((a, b) => b.count - a.count)
}
function grade(s: State, a: Attempt, item: Item, bank: Bank, time: number) {
  const { answer, why } = bank[item.id]
  item.feedback = { answer, why }
  if (item.choice && !s.seen.includes(item.id)) s.seen.push(item.id)
  const old = s.review[item.id]
  if (old && old.time > time) return
  if (item.choice === answer && !item.guess) {
    if (old?.source !== a.id) delete s.review[item.id]
  } else {
    s.review[item.id] = {
      id: item.id,
      miss: !!old?.miss || item.choice !== answer,
      guess: !!old?.guess || !!item.guess,
      time,
      source: a.id,
    }
  }
}
function finish(s: State, a: Attempt, bank: Bank, time: number, expired = false) {
  if (a.end) return
  for (const item of a.items) {
    if (!item.feedback) grade(s, a, item, bank, time)
    item.snapshot = publicQuestion(bank[item.id])
  }
  a.end = time
  a.expired = expired
}
export function expire(s: State, bank: Bank, now = Date.now()) {
  let changed = false
  for (const a of s.attempts)
    if (!a.end && a.deadline && a.deadline <= now) {
      finish(s, a, bank, a.deadline, true)
      changed = true
    }
  if (changed) s.version = guid()
  return changed
}
// Run on the server for accounts, locally for guests. Only feedback and submitted
// snapshots ever carry solutions in an account's state.
export function apply(s: State, bank: Bank, action: Action, now = Date.now()) {
  expire(s, bank, now)
  if (action.type === 'reset') {
    Object.assign(s, empty(), { last: undefined })
    return
  }
  if (action.type === 'bookmark') {
    if (!Object.hasOwn(bank, action.id)) throw Error('Invalid question')
    s.bookmarks = s.bookmarks.includes(action.id)
      ? s.bookmarks.filter((x) => x !== action.id)
      : [...s.bookmarks, action.id]
  } else if (action.type === 'start') {
    const { mode, retry, minutes } = action
    const previous = s.attempts.find((a) => a.id === retry)
    if (retry && (!previous?.end || previous.mode !== mode)) throw Error('Invalid retry')
    let a = ongoing(s, mode)
    if (!a) {
      const ids =
        previous && mode !== 'mock'
          ? shuffle(previous.items.map((i) => i.id)).sort(
              (x, y) => Number(s.seen.includes(x)) - Number(s.seen.includes(y)),
            )
          : draw(s, bank, mode)
      if (ids.length === 0) throw Error('No questions in this list')
      const items = ids.map((id) => ({ id, order: shuffle(bank[id].options.map((o) => o.id)) }))
      a = { id: guid(), mode, start: now, pos: 0, items }
      if (mode === 'mock' && minutes) a.deadline = now + minutes * 60000
      s.attempts.unshift(a)
    }
    s.last = a.id
  } else {
    const a = s.attempts.find((x) => x.id === action.attempt)
    if (!a) throw Error('Attempt unavailable')
    if (a.end) return
    if (action.pos !== a.pos) throw Error('Question changed')
    const item = a.items[a.pos]
    s.last = a.id
    if (action.type === 'submit') finish(s, a, bank, now)
    else if (action.type === 'move') {
      if (!a.items[action.to]) throw Error('Invalid position')
      a.pos = action.to
    } else if (!item.feedback) {
      switch (action.type) {
        case 'select':
          if (!item.order.includes(action.choice)) throw Error('Invalid option')
          item.choice = action.choice
          item.skipped = false
          break
        case 'guess':
          item.guess = !item.guess
          break
        case 'flag':
          item.flag = !item.flag
          break
        case 'check':
          if (a.mode === 'mock' || !item.choice) throw Error('Cannot check now')
          grade(s, a, item, bank, now)
          break
        case 'clear':
          delete item.choice
          break
        case 'skip':
          delete item.choice
          item.skipped = true
          if (a.pos < a.items.length - 1) a.pos++
          break
      }
    }
  }
  s.version = guid()
}
