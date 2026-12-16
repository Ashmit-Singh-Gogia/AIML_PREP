import express from 'express'
import type { service } from './api.ts'
export function createApp(api: ReturnType<typeof service>) {
  const app = express()
  app.disable('x-powered-by')
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'",
    )
    next()
  })
  app.use('/api', express.json({ limit: '8kb' }))
  app.post('/api/:op', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    const origin = process.env.APP_ORIGIN || 'http://' + req.get('host')
    if (!req.is('application/json') || req.get('origin') !== origin || req.get('x-practice') !== '1') {
      res.sendStatus(403)
      return
    }
    try {
      const result = await api(req.params.op, req.get('cookie') || '', req.body, req.ip || 'local')
      if (result.cookie) res.setHeader('Set-Cookie', result.cookie)
      res.status(result.status).json(result.data)
    } catch (e) {
      console.error(e)
      res.status(500).json({ error: 'Could not save. Check the server and retry.' })
    }
  })
  app.use(express.static('dist', { index: 'index.html' }))
  return app
}
