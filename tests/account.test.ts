import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fixture } from './http.ts'
import { counts, type State, type Action } from '../shared/game.ts'
test('two separate sessions, concurrent saves, immutable history, retry, reset, sign-out and guest isolation', async (t) => {
  const { post, db, bank } = await fixture()
  t.after(() => db.close())
  const alice = { username: 'alice', password: crypto.randomUUID() }
  const bob = { username: 'bob', password: crypto.randomUUID() }
  const authA = await post('register', '', alice)
  assert.equal(authA.status, 200)
  const authB = await post('register', '', bob)
  assert.equal(authB.status, 200)
  assert.match(authA.cookie, /HttpOnly/i)
  assert.match(authA.cookie, /SameSite=Strict/i)
  const A = authA.cookie.split(';')[0],
    B = authB.cookie.split(';')[0]
  assert.notEqual(A, B)
  const students = await db.query('SELECT * FROM students')
  assert.equal(students.length, 2)
  assert.ok(students.every((r) => r.password_hash.startsWith('$argon2id$')))
  assert.equal((await post('action', '', { userId: students[0].id })).status, 401)
  assert.equal((await post('session', A, {}, 'https://unrelated.invalid')).status, 403)
  const attempt = async (cookie: string) => (await post('sync', cookie)).body.state as State
  const change = async (cookie: string, action: Action) => {
    const version = (await attempt(cookie)).version
    const response = await post('action', cookie, { action, version, userId: students[1].id })
    assert.equal(response.status, 200, JSON.stringify(response.body.error))
    return response.body.state as State
  }
  const initialB = await change(B, { type: 'bookmark', id: 'G13' })
  const s = await change(A, { type: 'start', mode: 'E' })
  const id = s.last!,
    q = s.attempts[0].items[0],
    base = { attempt: id, pos: 0 }
  const spoof = await post('action', B, {
    version: initialB.version,
    action: { ...base, type: 'submit' },
    userId: students[0].id,
  })
  assert.equal(spoof.status, 400)
  await change(A, { type: 'bookmark', id: q.id })
  await change(A, { type: 'select', ...base, choice: bank[q.id].answer })
  const checked = await change(A, { type: 'check', ...base })
  assert.equal(checked.attempts[0].items[0].feedback?.why, bank[q.id].why)
  const twice = await Promise.all(
    [1, 2].map(() =>
      post('action', A, { version: checked.version, action: { type: 'submit', ...base } }),
    ),
  )
  assert.deepEqual(twice.map((r) => r.status).sort(), [200, 409])
  const completed = await attempt(A)
  assert.equal(completed.attempts.length, 1)
  assert.equal(counts(completed.attempts[0]).correct, 1)
  const retry = await change(A, { type: 'start', mode: 'E', retry: id })
  assert.deepEqual(retry.attempts[1], completed.attempts[0])
  assert.equal(retry.attempts.length, 2)
  await change(A, { type: 'move', attempt: retry.last!, pos: 0, to: 9 })
  assert.deepEqual(await attempt(B), initialB)
  await post('logout', A)
  assert.equal((await post('sync', A)).status, 401)
  const guest = await post('session', A)
  assert.equal(guest.body.username, null)
  assert.equal(guest.body.state, undefined)
  assert.equal(guest.body.questions.length, 250)
  assert.equal((await post('login', '', { ...alice, password: bob.password })).status, 401)
  const relogin = await post('login', '', alice)
  const A2 = relogin.cookie.split(';')[0]
  const restored = await attempt(A2)
  assert.equal(restored.attempts[0].pos, 9)
  assert.deepEqual(restored.bookmarks, [q.id])
  const reset = await change(A2, { type: 'reset' })
  assert.equal(reset.attempts.length, 0)
  assert.deepEqual(reset.bookmarks, [])
  assert.deepEqual(await attempt(B), initialB)
})
test('signed-in mock keys withheld until server submission, including reload and expiry', async (t) => {
  const { post, bank, db } = await fixture()
  t.after(() => db.close())
  const login = await post('register', '', { username: 'student', password: crypto.randomUUID() })
  const cookie = login.cookie.split(';')[0]
  const session = async () => (await post('session', cookie)).body
  let state: State = (await session()).state
  const act = async (action: Action) => {
    const r = await post('action', cookie, { action, version: state.version })
    if (r.status === 200) state = r.body.state
    return r
  }
  await act({ type: 'start', mode: 'mock', minutes: 1 })
  const a = state.attempts[0],
    base = { attempt: a.id, pos: 0 }
  await act({ ...base, type: 'select', choice: bank[a.items[0].id].answer })
  assert.equal((await act({ ...base, type: 'check' })).status, 400)
  const resumed = await session()
  assert.deepEqual(resumed.state, state)
  assert.doesNotMatch(JSON.stringify(resumed), /"(answer|why|feedback|snapshot)":/)
  const clock = t.mock.method(Date, 'now', () => a.deadline! + 1)
  const expired = (await session()).state as State
  assert.equal(expired.attempts[0].expired, true)
  assert.equal(counts(expired.attempts[0]).correct, 1)
  assert.ok(expired.attempts[0].items.every((i) => i.feedback && i.snapshot))
  assert.deepEqual((await session()).state, expired)
  clock.mock.restore()
})
