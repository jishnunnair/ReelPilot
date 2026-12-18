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
import { randomUUID, randomBytes, createHash } from 'node:crypto'
import { openStore } from './src/store.js'
import { engine } from './src/engine.js'
import { desktopClient, googleLogin, googleFinish, instagramProfiles } from './src/platforms.js'

const root = fileURLToPath(new URL('.', import.meta.url))
const { version, googleDesktopClientId, metaOrigin } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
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

function signInMessage(error) {
  const message = error.message
  if (/invalid_client|client_secret|client secret/i.test(message))
    return 'Google could not verify this client. Choose a new Desktop app JSON file and sign in again.'
  if (/accessNotConfigured|has not been used|disabled/i.test(message))
    return 'Enable YouTube Data API v3 in the same Google project. Wait a few minutes, then sign in again.'
  if (/invalid_grant/i.test(message)) return 'This sign-in expired. Start again from ReelPilot.'
  if (/fetch failed|timed out/i.test(message)) return 'Could not reach Google. Check your internet connection and retry.'
  if (/^Allow YouTube|^No channel found|^Google did not grant|^No access granted|^Sign-in canceled/.test(message))
    return message
  return 'Google could not complete sign-in. Check the selected project, channel and permissions.'
}

export function instagramDestination(profiles, currentId, connect, choose) {
  const [only] = profiles
  if (profiles.length === 1 && only.id && only.name && (!currentId || only.id === currentId)) {
    connect(only)
    return '/#instagram-connected'
  }
  return '/#choose-instagram?' + choose(profiles).nonce
}

export function start({ port = 4317, dir = join(root, 'data'), provider,
  relay = process.env.REELPILOT_META_ORIGIN || metaOrigin,
  googleId = process.env.REELPILOT_GOOGLE_CLIENT_ID || googleDesktopClientId } = {}) {
  let store, app
  const metaHost = port === 4317 && /^https:\/\/[a-z0-9.-]+$/.test(relay) ? relay : null
  let metaLogin, choices, expire
  function clearChoices() {
    clearTimeout(expire)
    choices = null
  }
  function connectInstagram(profile) {
    app.account('instagram', profile)
    metaLogin = null
    clearChoices()
    void app.sync()
  }
  function stageProfiles(profiles) {
    clearChoices()
    if (!profiles.length) throw Error('No professional profile found. Check which Instagram account you shared with the app.')
    choices = { nonce: randomUUID(), profiles }
    expire = setTimeout(clearChoices, 120000).unref()
    return { nonce: choices.nonce, profiles: profiles.map(({ id, name }) => ({ id, name })) }
  }
  function googleClient() {
    return store.googleConfig.client || store.accounts.youtube || (googleId && { client_id: googleId })
  }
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
        if (path === '/oauth/meta' && metaHost) {
          const pending = metaLogin
          try {
            const ticket = url.searchParams.get('ticket')
            if (!pending || pending.until < Date.now() || !ticket || ticket.length > 8192) throw Error()
            const response = await fetch(metaHost + '/api/meta', {
              method: 'POST', headers: { 'Content-Type': 'application/json' }, redirect: 'error',
              signal: AbortSignal.timeout(25000), body: JSON.stringify({ ticket, verifier: pending.verifier }),
            })
            if (!response.ok) throw Error()
            const profiles = await instagramProfiles((await response.json()).token, 'unified')
            if (pending !== metaLogin || stopping) throw Error()
            metaLogin = null
            const location = instagramDestination(profiles, store.accounts.instagram?.id, connectInstagram, stageProfiles)
            res.writeHead(303, { Location: location })
          } catch {
            res.writeHead(303, { Location: '/#setup-instagram?Check%20the%20shared%20professional%20profile%20and%20try%20again.' })
          }
          return res.end()
        }
        if (path === '/oauth/google') {
          const pending = login
          if (!pending || pending.until < Date.now() || pending.state !== url.searchParams.get('state')) {
            res.writeHead(303, { Location: '/#setup-youtube?Sign-in%20expired.%20Start%20again.' })
            return res.end()
          }
          if (pending.used) return json({ error: 'This sign-in is already in progress.' }, 400)
          pending.used = true
          try {
            if (!url.searchParams.has('code')) throw Error('No access granted. If Google blocked you, add your email in Google Auth Platform → Audience → Test users.')
            const channel = await googleFinish(pending, url.searchParams.get('code'))
            if (login !== pending || stopping) throw Error('Sign-in canceled. Start again.')
            app.account('youtube', channel)
            void app.sync()
            res.writeHead(303, { Location: '/#youtube-connected' })
          } catch (e) {
            res.writeHead(303, { Location: '/#setup-youtube?' + encodeURIComponent(signInMessage(e)) })
          } finally {
            if (login === pending) login = null
          }
          return res.end()
        }
        if (path === '/api/state') return json({ ...app.state(), version, metaHost,
          googleReady: Boolean(googleClient()), googleSaved: Boolean(store.googleConfig.client) })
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
          const config = data.installed || googleClient()
          if (!config) throw Error('Complete the one-time Google setup first.')
          login = {
            ...googleLogin(config, origin + '/oauth/google', data.analytics === true),
            until: Date.now() + 600000,
          }
          if (data.installed) {
            store.googleConfig.client = desktopClient(config)
            store.saveAccounts()
          }
          return json({ url: login.url })
        }
        if (path === '/api/forget-google') {
          if (store.accounts.youtube) throw Error('Disconnect YouTube before removing this setup.')
          login = null
          delete store.googleConfig.client
          store.saveAccounts()
          return json({ ok: true })
        }
        if (path === '/api/meta') {
          if (!metaHost) throw Error('The publisher hasn’t enabled Instagram sign-in yet.')
          clearChoices()
          const verifier = randomBytes(32).toString('base64url')
          metaLogin = { verifier, until: Date.now() + 600000 }
          return json({ url: metaHost + '/api/meta?start=' + createHash('sha256').update(verifier).digest('base64url') })
        }
        if (path === '/api/instagram/profiles') {
          if (data.nonce && choices?.nonce === data.nonce)
            return json({ nonce: data.nonce, profiles: choices.profiles.map(({ id, name }) => ({ id, name })) })
          if (data.nonce) throw Error('This choice expired. Connect again.')
          try {
            return json(stageProfiles(await instagramProfiles(data.token?.trim(), data.method)))
          } catch (error) {
            if (error.status) throw Error('Meta could not verify this token. Check its type, expiry and shared profile.')
            throw error
          }
        }
        if (path === '/api/instagram/cancel') {
          if (data.nonce && choices?.nonce === data.nonce) clearChoices()
          return json({ ok: true })
        }
        if (path === '/api/instagram') {
          const selected = choices && choices.nonce === data.nonce && choices.profiles.find(p => p.id === data.id)
          if (!selected) throw Error('This choice expired. Connect again.')
          connectInstagram(selected)
        } else if (path === '/api/disconnect') {
          if (data.key === 'youtube') login = null
          if (data.key === 'instagram') { metaLogin = null; clearChoices() }
          app.account(data.key, null)
        }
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
      clearChoices()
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
