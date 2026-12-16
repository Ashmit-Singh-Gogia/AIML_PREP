import { issue, valid, age } from './sessions.ts'
import { createHash, randomUUID } from 'node:crypto'
import argon2 from 'argon2'
import { parseCookie, stringifySetCookie } from 'cookie'
import { z } from 'zod'
import { apply, empty, expire, publicQuestion, type Bank, type State } from '../shared/game.ts'
import type { DB } from './db.ts'

const pos = z.number().int().nonnegative()
const base = { attempt: z.uuid(), pos }
const action = z.union([
  z.object({
    type: z.literal('start'),
    mode: z.string().regex(/^(set[12]|mock|mistakes|guesses|bookmarks|[ECPRKALWGF])$/),
    minutes: z.number().int().min(1).max(180).optional(),
    retry: z.uuid().optional(),
  }),
  z.object({ type: z.literal('bookmark'), id: z.string().length(3) }),
  z.object({ type: z.literal('reset') }),
  z.object({ ...base, type: z.literal('select'), choice: z.string() }),
  z.object({ ...base, type: z.literal('move'), to: pos }),
  z.object({ ...base, type: z.enum(['guess', 'check', 'submit', 'skip', 'flag', 'clear']) }),
])
const credentials = z.object({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_-]{3,40}$/),
  password: z.string().min(10).max(128),
})
const update = z.object({ version: z.uuid(), action })
const hash = (s: string) => createHash('sha256').update(s).digest('hex')
const secure =
  process.env.SECURE_COOKIES === 'true' || process.env.APP_ORIGIN?.startsWith('https://') === true
const name = secure ? '__Host-preplab' : 'preplab'
const cookie = (token: string) =>
  stringifySetCookie({
    name,
    value: token,
    httpOnly: true,
    sameSite: 'strict',
    secure,
    maxAge: token ? age : 0,
    path: '/',
  })
type Result = { status: number; data: unknown; cookie?: string }
const fail = (status: number, error: string): Result => ({ status, data: { error } })
export function service(db: DB, bank: Bank) {
  const catalog = Object.values(bank).map(publicQuestion)
  const requests = new Map<string, { until: number; count: number }>()
  return async (path: string, rawCookie: string, body: unknown, ip: string): Promise<Result> => {
    const token = parseCookie(rawCookie)[name] || ''
    const digest = hash(token)
    if (path === 'logout') {
      await db.query('DELETE FROM sessions WHERE digest=$1', digest)
      return { status: 200, data: {}, cookie: cookie('') }
    }
    if (path === 'register' || path === 'login') {
      const auth = credentials.safeParse(body)
      if (!auth.success)
        return fail(
          400,
          'Use 3–40 letters, digits, underscores or hyphens for the username and 10–128 characters for the password.',
        )
      const { username, password } = auth.data
      const now = Date.now()
      for (const [key, entry] of requests) if (entry.until <= now) requests.delete(key)
      const limit = requests.get(ip) ?? { until: now + 60000, count: 0 }
      requests.set(ip, limit)
      if (++limit.count > 24) return fail(429, 'Too many sign-in attempts. Please wait a minute.')
      let id: string
      if (path === 'register') {
        id = randomUUID()
        const state = empty()
        const saved = await db.query(
          'INSERT INTO students (id,username,password_hash,progress,version) VALUES ($1,$2,$3,$4,$5) ON CONFLICT(username) DO NOTHING RETURNING id',
          id,
          username,
          await argon2.hash(password, { type: argon2.argon2id }),
          JSON.stringify(state),
          state.version,
        )
        if (!saved.length) return fail(409, 'That username is taken.')
      } else {
        const [student] = await db.query(
          'SELECT id,password_hash FROM students WHERE username=$1',
          username,
        )
        if (!student || !(await argon2.verify(student.password_hash, password)))
          return fail(401, 'Check your username and password.')
        id = student.id
      }
      const next = issue()
      await db.query('DELETE FROM sessions WHERE digest=$1 OR expires<=$2', digest, now)
      await db.query(
        'INSERT INTO sessions (digest,student_id,expires) VALUES ($1,$2,$3)',
        hash(next),
        id,
        now + age * 1000,
      )
      return { status: 200, cookie: cookie(next), data: { username } }
    }
    const [student] =
      token && valid(token)
        ? await db.query(
            'SELECT s.id,s.username,s.progress FROM students s JOIN sessions t ON t.student_id=s.id WHERE t.digest=$1 AND t.expires>$2',
            digest,
            Date.now(),
          )
        : []
    if (!student) {
      if (path === 'session')
        return { status: 200, data: { username: null, questions: Object.values(bank) } }
      return fail(401, 'Session ended. Sign in again.')
    }
    if (!['session', 'action', 'sync'].includes(path)) return fail(404, 'Unknown endpoint')
    const state: State = JSON.parse(student.progress)
    const version = state.version
    expire(state, bank)
    if (path === 'action') {
      const req = update.safeParse(body)
      if (!req.success) return fail(400, 'Invalid action')
      if (req.data.version !== version)
        return fail(409, 'Progress changed in another tab. Reloading progress.')
      try {
        apply(state, bank, req.data.action)
      } catch {
        return fail(400, 'That action is unavailable.')
      }
    }
    if (version !== state.version) {
      const saved = await db.query(
        'UPDATE students SET progress=$1,version=$2 WHERE id=$3 AND version=$4 RETURNING id',
        JSON.stringify(state),
        state.version,
        student.id,
        version,
      )
      if (!saved.length) return fail(409, 'Progress changed in another tab. Reloading progress.')
    }
    return {
      status: 200,
      data: {
        username: student.username,
        state,
        now: Date.now(),
        questions: path === 'session' ? catalog : undefined,
      },
    }
  }
}
