import { createServer } from 'node:http'
import {
  createReadStream,
  createWriteStream,
  openSync,
  closeSync,
  readSync,
  readFileSync,
  statSync,
  renameSync,
  rmSync,
} from 'node:fs'
import { pipeline } from 'node:stream/promises'
import { join, extname, resolve, isAbsolute } from 'node:path'
import { fileURLToPath } from 'node:url'
import { randomUUID } from 'node:crypto'
import { openStore } from './src/store.js'
import { engine } from './src/engine.js'
import { googleLogin, googleFinish, instagramLogin } from './src/platforms.js'

const root = fileURLToPath(new URL('.', import.meta.url))
const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const types = {
  '.js': 'text/javascript',
  '.html': 'text/html',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.mp4': 'video/mp4',
  '.mov': 'video/quicktime',
  '.md': 'text/plain; charset=utf-8',
}
function sendFile(req, res, file) {
  const size = statSync(file).size
  const range = req.headers.range?.match(/^bytes=(\d+)-(\d*)$/)
  const start = range ? Number(range[1]) : 0
  const end = range?.[2] ? Math.min(Number(range[2]), size - 1) : size - 1
  if (start > end) {
    res.writeHead(416)
    res.end()
    return
  }
  if (range) res.setHeader('Content-Range', 'bytes ' + start + '-' + end + '/' + size)
  res.writeHead(range ? 206 : 200, {
    'Content-Type': types[extname(file)],
    'Content-Length': end - start + 1,
    'Accept-Ranges': 'bytes',
  })
  return pipeline(createReadStream(file, { start, end }), res)
}

async function body(req) {
  let raw = ''
  req.setEncoding('utf8')
  for await (const chunk of req) {
    raw += chunk
    if (raw.length > 65536) throw Error('Request too large.')
  }
  return JSON.parse(raw)
}

async function upload(req, store, app) {
  const data = JSON.parse(Buffer.from(req.headers['x-post'], 'base64').toString('utf8'))
  const id = randomUUID()
  const file = id + (data.ext === 'mov' ? '.mov' : '.mp4')
  const part = store.video(id + '.part')
  try {
    await pipeline(req, createWriteStream(part, { flags: 'wx', mode: 0o600 }))
    const fd = openSync(part, 'r')
    const header = Buffer.alloc(12)
    try {
      readSync(fd, header)
    } finally {
      closeSync(fd)
    }
    if (!['ftyp', 'moov', 'mdat', 'wide', 'free'].includes(header.toString('ascii', 4, 8)))
      throw Error('Choose an MP4 or MOV video.')
    renameSync(part, store.video(file))
    return app.create(data, file)
  } catch (e) {
    rmSync(part, { force: true })
    rmSync(store.video(file), { force: true })
    throw e
  }
}

export function start({ port = 4317, dir = join(root, 'data'), provider } = {}) {
  let store, app
  let login,
    stopping = false,
    uploads = 0
  const server = createServer({ requestTimeout: 1800000 }, async (req, res) => {
    const host = '127.0.0.1:' + server.address().port
    const origin = 'http://' + host
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; media-src 'self' blob:; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'",
    )
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    function json(data, status = 200) {
      res.writeHead(status, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(data))
    }
    try {
      if (stopping) return json({ error: 'Shutting down.' }, 503)
      if (req.headers.host !== host || (req.headers.origin && req.headers.origin !== origin))
        return json({ error: 'Local access only.' }, 403)
      const url = new URL(req.url, origin)
      const path = url.pathname
      if (req.method === 'GET') {
        if (path === '/oauth/google') {
          const pending = login
          if (!pending || pending.until < Date.now() || pending.state !== url.searchParams.get('state'))
            throw Error('Expired login. Please reconnect from Accounts.')
          login = null
          try {
            if (!url.searchParams.has('code')) throw Error('Sign-in cancelled.')
            app.account('youtube', await googleFinish(pending, url.searchParams.get('code')))
            void app.sync()
            res.writeHead(303, { Location: '/#accounts' })
          } catch (e) {
            res.writeHead(303, { Location: '/#accounts?' + encodeURIComponent(e.message) })
          }
          return res.end()
        }
        if (path === '/api/state') return json({ ...app.state(), version })
        if (path === '/CONNECT.md') return await sendFile(req, res, join(root, 'CONNECT.md'))
        if (path.startsWith('/video/')) {
          const post = store.all().find((x) => x.id === path.slice(7))
          if (post?.file) return await sendFile(req, res, store.video(post.file))
        }
        if (
          path === '/' ||
          /^\/(app.js|style.css|wing.svg|video.svg|fonts\/files\/dm-sans-latin-wght-normal.woff2)$/.test(
            path,
          )
        )
          return await sendFile(req, res, join(root, 'public', path === '/' ? 'index.html' : path))
      }
      if (req.method === 'POST') {
        if (req.headers.origin !== origin || req.headers['x-reelpilot'] !== '1')
          return json({ error: 'Invalid origin.' }, 403)
        if (path === '/api/upload') {
          uploads++
          try {
            return json(await upload(req, store, app))
          } finally {
            uploads--
          }
        }
        const data = await body(req)
        if (path === '/api/test-upload') return json(app.scheduleTest(data))
        if (path === '/api/stop') {
          if (uploads || app.isBusy()) throw Error('Wait for the current transfer or sync to finish.')
          stopping = true
          json({ ok: true })
          server.close()
          return
        }
        if (path === '/api/google') {
          login = {
            ...googleLogin(data.installed, origin + '/oauth/google'),
            until: Date.now() + 600000,
          }
          return json({ url: login.url })
        }
        if (path === '/api/instagram') {
          app.account(
            'instagram',
            await instagramLogin(data.token?.trim(), data.id?.trim(), data.method),
          )
          void app.sync()
        } else if (path === '/api/disconnect') app.account(data.key, null)
        else if (path === '/api/change') app.change(data)
        else if (path === '/api/sync') void app.sync(true)
        else return json({ error: 'Not found.' }, 404)
        return json({ ok: true })
      }
      json({ error: 'Not found.' }, 404)
    } catch (e) {
      if (!res.headersSent) json({ error: e.message }, 400)
      else res.destroy()
    }
  })
  const work = () => !stopping && app.tick().catch(console.error)
  const sync = () => !stopping && app.sync().catch(console.error)
  server.listen(port, '127.0.0.1', () => {
    // Never touch the active queue if a second instance cannot bind the port.
    store = openStore(dir)
    app = engine(store, provider)
    const timers = [setInterval(work, 10000), setInterval(sync, 5 * 60000)]
    server.once('close', () => {
      timers.forEach(clearInterval)
      store.db.close()
    })
    console.log('ReelPilot is running at http://127.0.0.1:' + server.address().port)
    console.log('Keep this window open and your PC awake. Press Ctrl+C to stop.')
    work()
    sync()
  })
  return {
    server,
    get app() {
      return app
    },
  }
}
if (resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv[2] === '--desktop') {
    const base = process.env.LOCALAPPDATA
    if (!base || !isAbsolute(base)) throw Error('Windows user data location unavailable.')
    start({ dir: join(base, 'ReelPilot', 'data') })
  } else start()
}
