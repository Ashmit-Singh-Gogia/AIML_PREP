import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { readBank } from '../server/bank.ts'
import { draw, empty } from '../shared/game.ts'
import { topics, later } from '../shared/topics.ts'
const questions = readBank()
const bank = Object.fromEntries(questions.map((q) => [q.id, q]))
const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')
const appendix = readFileSync('AIML-Quiz-Prompt.md', 'utf8')
  .split(/\r?\n/)
  .filter((s) => /^[EC]\d\d\|/.test(s))
assert.equal(appendix.length, 50)
assert.equal(questions.length, 250)
assert.equal(Object.keys(bank).length, 250)
assert.equal(new Set(questions.map((q) => norm(q.stem))).size, 250)
assert.equal(new Set(questions.flatMap((q) => q.options.map((o) => o.id))).size, 1000)
for (const q of questions) {
  assert.ok(
    q.stem.length > 12 && q.concept.trim() && ['easy', 'medium', 'hard'].includes(q.difficulty),
    q.id,
  )
  assert.equal(q.options.filter((o) => o.id === q.answer).length, 1)
  assert.equal(new Set(q.options.map((o) => norm(o.text))).size, 4)
  assert.ok(q.options.every((o) => o.text.trim() && !/all of the above/i.test(o.text)))
  assert.ok(q.why.length >= 25 && q.why.split(/\s+/).length <= 40, q.id)
  if ('EC'.includes(q.topic)) {
    const row = [
      q.id,
      Number(q.set > 0),
      q.concept,
      q.stem,
      ...q.options.map((o) => o.text),
      'ABCD'[q.options.findIndex((o) => o.id === q.answer)],
      q.why,
    ].join('|')
    assert.ok(appendix.includes(row), q.id)
  }
}
const s = empty(),
  first = draw(s, bank, 'set1'),
  second = draw(s, bank, 'set2')
assert.equal(new Set([...first, ...second]).size, 50)
for (const t of topics) {
  const list = questions.filter((q) => q.topic === t.id)
  assert.equal(list.length, 25)
  list.forEach((q, i) => assert.equal(q.id, t.id + String(i + 1).padStart(2, '0')))
  assert.equal(list.filter((q) => q.set).length, t.picks)
  assert.equal(first.filter((q) => q.startsWith(t.id)).length, t.first)
  assert.equal(second.filter((q) => q.startsWith(t.id)).length, t.picks - t.first)
}
for (const [ids, n, b] of [
  [first, 25, 7],
  [second, 25, 8],
] as const) {
  assert.equal(ids.length, n)
  assert.equal(ids.filter((id) => later(id[0])).length, b)
}
for (let i = 0; i < 100; i++) {
  const ids = draw(s, bank, 'mock')
  assert.equal(ids.length, 30)
  assert.equal(new Set(ids).size, 30)
  assert.equal(ids.filter((id) => later(id[0])).length, 9)
  assert.equal(new Set(ids.map((id) => id[0])).size, 10)
}
console.log(
  '250 distinct MCQs • 10 × 25 • 1,000 options • appendix matched • priority 18+7 and 17+8 • 100 mocks at 21+9',
)
