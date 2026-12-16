// Exercise Express's actual HTTP parser and middleware without binding a TCP port.
import { createServer } from 'node:http'
import { Duplex } from 'node:stream'
import { connect, load } from '../server/db.ts'
import { service } from '../server/api.ts'
import { createApp } from '../server/app.ts'
export async function fixture() {
  const db = connect('', ':memory:')
  const bank = await load(db)
  const server = createServer(createApp(service(db, bank)))
  function post(
    op: string,
    cookie = '',
    data: unknown = {},
    origin = process.env.APP_ORIGIN || 'http://localhost',
  ) {
    return new Promise<{ status: number; body: any; cookie: string }>((resolve, reject) => {
      let response = ''
      const stream = new Duplex({
        read() {},
        write(chunk, _enc, cb) {
          response += chunk.toString()
          cb()
        },
        final(cb) {
          try {
            const [headers, ...parts] = response.split('\r\n\r\n')
            const body = parts.join('\r\n\r\n')
            resolve({
              status: Number(headers.split(' ')[1]),
              cookie: headers.match(/set-cookie: (.+)/i)?.[1] || '',
              body: body.startsWith('{') ? JSON.parse(body) : body,
            })
          } catch (e) {
            reject(e)
          }
          cb()
        },
      })
      stream.on('error', reject)
      server.emit('connection', stream)
      const payload = JSON.stringify(data)
      stream.push(
        [
          'POST /api/' + op + ' HTTP/1.1',
          'Host: localhost',
          'Connection: close',
          'Origin: ' + origin,
          'Cookie: ' + cookie,
          'X-Practice: 1',
          'Content-Type: application/json',
          'Content-Length: ' + Buffer.byteLength(payload),
          '',
          payload,
        ].join('\r\n'),
      )
    })
  }
  return { post, db, bank }
}
