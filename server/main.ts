import { createApp } from './app.ts'
import { connect, load } from './db.ts'
import { service } from './api.ts'
const db = connect()
const api = service(db, await load(db))
const app = createApp(api)
if (process.argv.includes('--dev')) {
  const { build } = await import('vite')
  const watcher = await build({ build: { watch: {}, minify: false } })
  if ('on' in watcher)
    watcher.on('event', (e) => {
      if (e.code === 'END') console.log('Ready. Refresh to see changes.')
    })
}
const host = process.env.HOST || '127.0.0.1',
  port = Number(process.env.PORT || 4173)
app.listen(port, host, (error) => {
  if (error) throw error
  console.log('PrepLab running on http://' + host + ':' + port)
})
