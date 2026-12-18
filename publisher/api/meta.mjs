// Optional server-only Vercel function. Deploy publisher/ separately from the desktop app.
import { randomBytes, createHash, createCipheriv, createDecipheriv, createHmac, timingSafeEqual } from 'node:crypto'

const cookie = '__Host-reelpilot'
const attributes = '; Secure; HttpOnly; SameSite=Lax; Path=/'
const valid = (value) => typeof value === 'string' && /^[\w-]{43}$/.test(value)
const digest = value => createHash('sha256').update(value).digest('base64url')

function seal(key, data, ttl) {
  const nonce = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key, nonce)
  const body = Buffer.concat([cipher.update(JSON.stringify({ ...data, until: Date.now() + ttl })), cipher.final()])
  return Buffer.concat([nonce, cipher.getAuthTag(), body]).toString('base64url')
}

function open(key, value) {
  if (typeof value !== 'string' || value.length > 8192) throw Error()
  const data = Buffer.from(value, 'base64url')
  const cipher = createDecipheriv('aes-256-gcm', key, data.subarray(0, 12))
  cipher.setAuthTag(data.subarray(12, 28))
  const result = JSON.parse(Buffer.concat([cipher.update(data.subarray(28)), cipher.final()]))
  if (!(result.until > Date.now())) throw Error()
  return result
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Content-Security-Policy',"default-src 'none'; frame-ancestors 'none'")
  res.setHeader('Content-Type','text/plain; charset=utf-8')
  const redirect = url => { res.writeHead(303, { Location: url }); res.end() }
  try {
    const { META_APP_ID: client_id, META_CONFIG_ID: config_id, META_APP_SECRET: secret,
      REELPILOT_META_ORIGIN: origin, META_VERIFY_TOKEN: verify } = process.env
    if (!client_id || !config_id || !secret || !/^https:\/\/[a-z0-9.-]+$/.test(origin)) throw Error()
    const key = createHmac('sha256', secret).update('ReelPilot login tickets v1').digest()
    const url = new URL(req.url, origin)
    const q = url.searchParams
    if (req.method === 'GET' && q.get('hub.mode') === 'subscribe' && verify && q.get('hub.verify_token') === verify)
      return res.end(q.get('hub.challenge'))
    if (req.method === 'GET' && valid(q.get('start'))) {
      const state = randomBytes(32).toString('base64url')
      const session = seal(key, { challenge: q.get('start'), state }, 600000)
      res.setHeader('Set-Cookie', cookie + '=' + session + attributes + '; Max-Age=600')
      return redirect('https://www.facebook.com/dialog/oauth?' + new URLSearchParams({
        client_id, config_id, redirect_uri: origin + '/api/meta', response_type:'code', display:'popup', prompt:'login', state,
      }))
    }
    if (req.method === 'GET') {
      const entry = req.headers.cookie?.split(/;\s*/).find(s => s.startsWith(cookie + '='))
      const session = open(key, entry?.slice(cookie.length + 1))
      if (!session.state || session.state !== q.get('state') || !q.get('code')) throw Error()
      res.setHeader('Set-Cookie', cookie + '=' + attributes + '; Max-Age=0')
      const ticket = seal(key, { code:q.get('code'), challenge:session.challenge }, 90000)
      return redirect('http://127.0.0.1:4317/oauth/meta?ticket=' + ticket)
    }
    if (req.method === 'POST' && !req.headers.origin && req.headers['content-type'] === 'application/json') {
      const { ticket, verifier } = req.body
      const grant = open(key, ticket)
      if (!grant.code || !valid(verifier) || !timingSafeEqual(Buffer.from(grant.challenge), Buffer.from(digest(verifier)))) throw Error()
      // The single-use code is redeemed only after the initiating desktop proves possession.
      const result = await fetch('https://graph.facebook.com/v27.0/oauth/access_token?' +
        new URLSearchParams({ client_id, client_secret: secret, code:grant.code }),
        { redirect:'error', signal:AbortSignal.timeout(15000) })
      const token = (await result.json()).access_token
      if (!result.ok || !token) throw Error()
      res.setHeader('Content-Type','application/json')
      return res.end(JSON.stringify({ token }))
    }
    throw Error()
  } catch {
    res.statusCode = 400
    res.end('Sign-in could not finish. Return to ReelPilot and try again.')
  }
}
