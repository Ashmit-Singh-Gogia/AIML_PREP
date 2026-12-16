import { randomBytes, randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync, linkSync, unlinkSync } from 'node:fs'
import jwt from 'jsonwebtoken'

export const age = 7 * 24 * 3600
function secret() {
  if (process.env.SESSION_SECRET) {
    if (process.env.SESSION_SECRET.length < 32)
      throw Error('SESSION_SECRET must contain at least 32 characters.')
    return process.env.SESSION_SECRET
  }
  mkdirSync('.local', { recursive: true, mode: 0o700 })
  const temp = '.local/' + randomUUID() + '.tmp'
  writeFileSync(temp, randomBytes(48), { flag: 'wx', mode: 0o600 })
  try {
    linkSync(temp, '.local/session.key')
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e
  } finally {
    unlinkSync(temp)
  }
  const key = readFileSync('.local/session.key')
  if (key.length !== 48) throw Error('Invalid local session signing key')
  return key
}
const key = secret()
const issuer = 'preplab'
export const issue = () =>
  jwt.sign({ jti: randomUUID() }, key, { algorithm: 'HS256', issuer, expiresIn: age })
export function valid(token: string) {
  try {
    jwt.verify(token, key, { algorithms: ['HS256'], issuer, maxAge: age })
    return true
  } catch {
    return false
  }
}
