import { mkdirSync, readFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import pg from 'pg'
import { readBank } from './bank.ts'
import type { Bank } from '../shared/game.ts'
type Value = string | number
type Row = Record<string, string>
export type DB = {
  query: (sql: string, ...values: Value[]) => Promise<Row[]>
  close: () => Promise<void>
}
export function connect(
  url = process.env.DATABASE_URL,
  path = process.env.SQLITE_PATH || '.local/practice.db',
): DB {
  if (url) {
    const pool = new pg.Pool({ connectionString: url })
    return {
      query: async (sql, ...values) => (await pool.query<Row>(sql, values)).rows,
      close: () => pool.end(),
    }
  }
  mkdirSync(dirname(path), { recursive: true })
  const sqlite = new DatabaseSync(path)
  sqlite.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;')
  return {
    async query(sql, ...values) {
      const args: Value[] = []
      const statement = sql.replace(/\$(\d+)/g, (_, i) => {
        args.push(values[Number(i) - 1])
        return '?'
      })
      return sqlite.prepare(statement).all(...args) as Row[]
    },
    async close() {
      sqlite.close()
    },
  }
}
export async function migrate(db: DB) {
  const sql = readFileSync(new URL('../migrations/001.sql', import.meta.url), 'utf8')
  for (const part of sql.split(';')) if (part.trim()) await db.query(part)
}
export async function seed(db: DB) {
  const questions = readBank()
  if (questions.length !== 250) throw Error('Incomplete question bank')
  for (const q of questions)
    await db.query(
      'INSERT INTO questions (id,payload) VALUES ($1,$2) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload',
      q.id,
      JSON.stringify(q),
    )
}
export async function load(db: DB): Promise<Bank> {
  await migrate(db)
  let rows = await db.query('SELECT * FROM questions ORDER BY id')
  if (rows.length !== 250) {
    await seed(db)
    rows = await db.query('SELECT * FROM questions ORDER BY id')
  }
  if (rows.length !== 250) throw Error('Check the seeded questions')
  return Object.fromEntries(rows.map((row) => [row.id, JSON.parse(row.payload)]))
}
