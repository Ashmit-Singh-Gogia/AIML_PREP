import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readBank } from '../scripts/bank.ts'
import {
  apply,
  counts,
  draw,
  empty,
  expire,
  queue,
  recommendations,
  type Attempt,
  type State,
} from '../shared/game.ts'

const bank = Object.fromEntries(readBank().map((q) => [q.id, q]))
function begin(s: State, mode: string, retry?: string) {
  apply(s, bank, { type: 'start', mode, retry })
  return s.attempts[0]
}
function answer(s: State, a: Attempt, right = true, guess = false) {
  const i = a.items[a.pos],
    ans = bank[i.id].answer
  const base = { attempt: a.id, pos: a.pos }
  const choice = i.order.find((o) => (o === ans) === right)!
  apply(s, bank, { type: 'select', ...base, choice })
  if (guess) apply(s, bank, { type: 'guess', ...base })
  apply(s, bank, { type: 'check', ...base })
}
function submit(s: State, a: Attempt) {
  apply(s, bank, { type: 'submit', attempt: a.id, pos: a.pos })
}

test('perfect, wrong and blank • immutable snapshots, duplicate submit, retry, and coverage', () => {
  const s = empty()
  for (const kind of ['perfect', 'wrong', 'blank']) {
    const a = begin(s, 'E', s.attempts[0]?.id)
    if (kind !== 'blank')
      for (let p = 0; p < 25; p++) {
        apply(s, bank, { type: 'move', attempt: a.id, pos: a.pos, to: p })
        const i = a.items[p]
        assert.deepEqual([...i.order].sort(), bank[i.id].options.map((o) => o.id).sort())
        answer(s, a, kind === 'perfect')
        const saved = i.choice
        apply(s, bank, {
          type: 'select',
          attempt: a.id,
          pos: p,
          choice: i.order.find((o) => o !== saved)!,
        })
        assert.equal(i.choice, saved)
        assert.equal(i.feedback?.answer, bank[i.id].answer)
      }
    submit(s, a)
    assert.ok(a.items.every((i) => i.feedback?.why && i.snapshot?.stem))
    const snapshot = structuredClone(s)
    submit(s, a)
    assert.deepEqual(s, snapshot)
    assert.deepEqual(counts(a), {
      correct: kind === 'perfect' ? 25 : 0,
      incorrect: kind === 'wrong' ? 25 : 0,
      blank: kind === 'blank' ? 25 : 0,
      guessed: 0,
    })
  }
  assert.equal(s.seen.length, 25)
  assert.equal(counts(s.attempts[2]).correct, 25)
  assert.equal(new Set(s.attempts.map((a) => a.id)).size, 3)
})
test('skips, guesses and mistakes persist until a later confident correct response, bookmarks stay', () => {
  const s = empty(),
    a = begin(s, 'set1'),
    q = a.items[0].id
  apply(s, bank, { type: 'bookmark', id: q })
  apply(s, bank, { type: 'skip', attempt: a.id, pos: 0 })
  assert.equal(a.pos, 1)
  answer(s, a, false)
  apply(s, bank, { type: 'move', attempt: a.id, pos: 1, to: 0 })
  answer(s, a, true, true)
  submit(s, a)
  assert.deepEqual(queue(s, 'guesses'), [q])
  assert.equal(queue(s, 'mistakes').length, 24)
  const b = begin(s, 'guesses')
  answer(s, b, false, true)
  submit(s, b)
  assert.equal(queue(s, 'mistakes').length, 25)
  const c = begin(s, 'guesses')
  answer(s, c)
  submit(s, c)
  assert.equal(queue(s, 'guesses').length, 0)
  assert.equal(queue(s, 'mistakes').length, 24)
  assert.deepEqual(s.bookmarks, [q])
  assert.equal(recommendations([{ id: 'C01' }, { id: 'P01' }, { id: 'E01' }])[0].id, 'E')
  assert.equal(counts(a).guessed, 1)
})
test('topic and mock favour fresh questions, then recent misses', () => {
  const s = empty()
  s.seen = Object.keys(bank).filter((id) => !id.endsWith('25'))
  assert.equal(draw(s, bank, 'R')[0], 'R25')
  const m = draw(s, bank, 'mock')
  assert.equal(m.filter((id) => id.endsWith('25')).length, 10)
  s.seen = Object.keys(bank)
  s.review = {
    K03: { id: 'K03', time: 100, source: 'a', miss: true },
    K04: { id: 'K04', time: 1, source: 'a', miss: true },
  }
  assert.equal(draw(s, bank, 'K')[0], 'K03')
  assert.ok(draw(s, bank, 'mock').includes('K03'))
})
test('deadline survives refresh and expires once even with changed selections and flags', () => {
  let s = empty()
  apply(s, bank, { type: 'start', mode: 'mock', minutes: 30 }, 1000)
  const a = s.attempts[0],
    base = { attempt: a.id, pos: 0 }
  const correct = bank[a.items[0].id].answer
  apply(s, bank, { type: 'select', ...base, choice: a.items[0].order.find((x) => x !== correct)! }, 2000)
  apply(s, bank, { type: 'select', ...base, choice: correct }, 3000)
  apply(s, bank, { type: 'flag', ...base }, 4000)
  assert.throws(() => apply(s, bank, { type: 'check', ...base }, 4500))
  apply(s, bank, { type: 'move', ...base, to: 4 }, 5000)
  s = JSON.parse(JSON.stringify(s))
  assert.equal(s.attempts[0].items[0].flag, true)
  assert.equal(s.attempts[0].pos, 4)
  assert.ok(!s.attempts[0].items.some((i) => i.feedback))
  assert.equal(expire(s, bank, 1800999), false)
  assert.equal(expire(s, bank, 1801000), true)
  assert.equal(expire(s, bank, 2000000), false)
  assert.equal(s.attempts[0].end, 1801000)
  assert.equal(counts(s.attempts[0]).correct, 1)
  assert.equal(counts(s.attempts[0]).blank, 29)
})
test('independent arithmetic on numerical answer keys', () => {
  const chosen = (id: string) => bank[id].options.find((o) => o.id === bank[id].answer)!.text
  const checks: Record<string, number> = {
    E01: (40 / 50) * 100,
    E02: (72 / 90) * 100,
    E03: 42 + 48,
    E04: 2 / (1 / 0.75 + 1 / 0.5),
    E22: 3,
    E23: 60 / 0.75 - 60,
    C03: 1 / (1 + Math.exp(0)),
    C13: 2 * 0.8 * 0.2,
    C20: (0.25 * 0.6) / (0.25 * 0.6 + 0.75 * 0.2),
    P01: (9 + 10) / 2,
    P07: (40 - 20) / 80,
    P08: 30 / 20,
    P09: (60 - 70) / 5,
    P12: 18 + 1.5 * 8,
    R04: 48 - 52,
    R05: 100 + 5 * 4 - 2 * 3,
    R07: 2 + 3 * 3 + 9,
    R09: (2 + 4) / 3,
    R11: Math.sqrt(36),
    R13: 1 - 50 / 40,
    R14: 1 - 1,
    R20: [2, 3, 16][1],
    R21: (1 + 2 + 9) / 3,
    R25: (1 - 0.75) * 100,
    K04: 2 ** 2 + 2 ** 2,
    K13: Math.min(2, 6, 7, 9),
    K15: 8 - 3,
    K21: 1 - 2 / 8,
    K25: Math.min(6, 10),
    A01: (30 / 200) * 100,
    A02: (20 / 40) * 100,
    A03: 0.6 / 0.3,
    A07: Math.ceil(0.25 * 18),
    A19: (9 / 10) * 100,
    A25: 0.6 * 4 + 0.8 * 3,
    L04: -1,
    L08: 8 - 1 - 1,
    L09: 2 + 0.5 * 6,
    L14: (0.2 / 2) * 100,
    W15: [50, 60, 70].filter((x) => x >= 60).length,
    W21: 12,
  }
  for (const [id, n] of Object.entries(checks))
    assert.ok(
      Math.abs(
        parseFloat(chosen(id).replace('It becomes ', '').replace(/[₹,]/g, '').replace('−', '-')) - n,
      ) < 1e-8,
      id,
    )
  assert.equal(chosen('R10'), [1, 2, 3].reduce((a, v) => a + v * v, 0) + '/3')
  assert.equal(
    chosen('K02'),
    '(' +
      [
        [1, 3, 5],
        [2, 4, 9],
      ]
        .map((xs) => xs.reduce((a, b) => a + b) / xs.length)
        .join(', ') +
      ')',
  )
  assert.equal(chosen('W12'), '[' + [(1 + 5) / 2, (3 + 7) / 2].join(', ') + ']')
})
