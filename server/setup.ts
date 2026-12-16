import { connect, migrate, seed } from './db.ts'
const db = connect()
try {
  await migrate(db)
  console.log('Schema ready')
  if (process.argv.includes('--seed')) {
    await seed(db)
    console.log('Seeded 250 questions')
  }
} finally {
  await db.close()
}
