import test from 'node:test'
import assert from 'node:assert/strict'
import { tmpdir } from 'node:os'
import { mkdtempSync, rmSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { once } from 'node:events'
import { start } from '../server.js'
import { openStore } from '../src/store.js'
import { engine } from '../src/engine.js'
import { hour, recommend } from '../src/schedule.js'
import { publish, metrics, googleLogin, instagramLogin, googleFinish } from '../src/platforms.js'

function temp(t) {
  const dir = mkdtempSync(join(tmpdir(), 'reelpilot-check-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}
const input = { title: 'First post', destinations: ['youtube', 'instagram', 'trial'], mode: 'smart' }
function setup(t, provider = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'reelpilot-check-'))
  const store = openStore(dir)
  t.after(() => {
    store.db.close()
    rmSync(dir, { recursive: true, force: true })
  })
  let now = Date.now()
  const calls = []
  const app = engine(
    store,
    {
      publish: async (a, p) => {
        calls.push(p.kind)
        return { remote: p.id }
      },
      metrics: async () => ({ views: 123, comments: 5, recent: [{ text: 'Hello' }] }),
      recent: async () => [],
      ...provider,
    },
    () => now,
  )
  for (const key of ['youtube', 'instagram'])
    app.account(key, { id: key, token: 'secret-value', name: key })
  return { dir, store, app, calls, now, set: (t) => (now = t) }
}

test('one file, three scheduled destinations, no duplicate ticks, analytics and secrets', async (t) => {
  const { app, set, now, calls } = setup(t)
  app.create({ ...input, mode: 'manual', at: now + 1000 }, 'one.mp4')
  await app.tick()
  assert.deepEqual(calls, [])
  set(now + 1000)
  await Promise.all([app.tick(), app.tick()])
  await app.tick()
  assert.deepEqual(calls, ['youtube', 'instagram', 'trial'])
  await app.sync()
  const state = app.state()
  assert.ok(
    state.posts.every(
      (p) =>
        p.status === 'published' && p.metrics.comments === 5 && p.metrics.recent[0].text === 'Hello',
    ),
  )
  assert.ok(!JSON.stringify(state).includes('secret-value'))
})

test('missed posts and disconnected accounts never publish silently', async (t) => {
  const { app, now, set, calls } = setup(t)
  app.create({ ...input, mode: 'manual', at: now + 100 }, 'one.mp4')
  app.account('youtube', null)
  set(now + hour)
  await app.tick()
  assert.deepEqual(calls, [])
  assert.deepEqual(
    app
      .state()
      .posts.map((p) => p.status)
      .sort(),
    ['draft', 'missed', 'missed'],
  )
  assert.throws(() => app.create(input, 'two.mp4'), /Connect/)
  assert.equal(app.state().posts.length, 3)
})

test('scheduled video and encrypted credentials survive restart, uncertain uploads require review', (t) => {
  const dir = temp(t)
  const first = openStore(dir)
  const app = engine(first)
  app.account('youtube', { id: 'abc', token: 'long-secret-example' })
  const [post] = app.create({ ...input, destinations: ['youtube'] }, 'x.mp4')
  first.save({ ...post, status: 'uploading' })
  first.db.close()
  assert.ok(!readFileSync(join(dir, 'reelpilot.sqlite')).includes('long-secret-example'))
  const second = openStore(dir)
  assert.equal(second.accounts.youtube.token, 'long-secret-example')
  assert.equal(engine(second).state().posts[0].status, 'review')
  second.db.close()
})

test('one transient failure retries only the affected destination, uncertain commit is held', async (t) => {
  const seen = []
  const { app, now, set } = setup(t, {
    publish: async (a, p, path, commit) => {
      seen.push(p.kind)
      if (p.kind === 'youtube') {
        commit()
        throw Error('timeout')
      }
      if (p.kind === 'trial' && seen.length === 3) throw Error('offline')
      return { remote: 'ok' }
    },
  })
  app.create({ ...input, mode: 'manual', at: now + 1 }, 'x.mp4')
  set(now + 5)
  await app.tick()
  set(now + 61000)
  await app.tick()
  assert.deepEqual(seen, ['youtube', 'instagram', 'trial', 'trial'])
  assert.equal(app.state().posts.find((p) => p.kind === 'youtube').status, 'review')
})

test('best time separates formats, learns median reach and avoids booked days', (t) => {
  const { app, now } = setup(t)
  const posts = [9, 9, 9, 17, 17, 17].map((h, i) => {
    const date = new Date(now)
    date.setDate(date.getDate() - i - 3)
    date.setHours(h)
    return {
      published: +date,
      status: 'published',
      kind: 'instagram',
      metrics: { reach: [10, 10, 9000, 100, 150, 130][i] },
    }
  })
  assert.equal(recommend('instagram', posts, now).time, 17)
  assert.equal(recommend('youtube', posts, now).basis, 'default')
  const a = app.create(input, 'a.mp4')
  const b = app.create(input, 'b.mp4')
  assert.ok(b.every((p, i) => p.at > a[i].at))
})

test('official request flows send binary video and keep trial separate', async (t) => {
  const path = join(temp(t), 'clip.mp4')
  writeFileSync(path, 'example')
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    calls.push({ url: String(url), opts })
    if (String(url).includes('uploadType'))
      return new Response(null, { headers: { location: 'https://www.googleapis.com/session' } })
    if (String(url).includes('status_code')) return Response.json({ status_code: 'FINISHED' })
    if (String(url).includes('rupload')) return Response.json({ success: true })
    return Response.json({ id: '123' })
  })
  for (const kind of input.destinations) {
    const value = await publish(
      { id: '456', token: 'fake' },
      { ...input, kind, file: 'clip.mp4' },
      path,
      () => {},
    )
    assert.equal(value.remote, '123')
  }
  const forms = calls.filter((c) => c.url.endsWith('/media')).map((c) => c.opts.body)
  assert.equal(forms[0].get('trial_params'), null)
  assert.equal(forms[1].get('trial_params'), '{"graduation_strategy":"MANUAL"}')
  assert.equal(calls.filter((c) => c.opts.body instanceof Blob && c.opts.body.size === 7).length, 3)
  assert.equal(calls.filter((c) => c.url.endsWith('/media_publish')).length, 2)
})

test('API metrics preserve counts when comments are disabled', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (url.includes('commentThreads'))
      return Response.json({ error: { message: 'disabled' } }, { status: 403 })
    if (url.includes('reports')) return Response.json({ rows: [[12, 3, 2]] })
    return Response.json({ items: [{ statistics: { viewCount: '40', likeCount: '6' } }] })
  })
  const result = await metrics(
    { token: 'test' },
    { kind: 'youtube', remote: 'x', published: Date.now() },
  )
  assert.equal(result.views, 40)
  assert.equal(result.watch, 12)
  assert.match(result.notes[0], /403/)
  const login = googleLogin(
    { client_id: 'test.apps.googleusercontent.com', client_secret: 'secret' },
    'http://127.0.0.1:4317/oauth/google',
  )
  assert.ok(login.url.includes('code_challenge=') && !login.url.includes('secret'))
})

test('local HTTP upload, draft persistence, byte ranges, deletion and origin checks', async (t) => {
  const dir = temp(t)
  const { server } = start({ port: 0, dir })
  await once(server, 'listening')
  const base = 'http://127.0.0.1:' + server.address().port
  const headers = {
    origin: base,
    'x-reelpilot': '1',
    'x-post': Buffer.from(JSON.stringify({ ...input, draft: true })).toString('base64'),
  }
  try {
    const current = await (await fetch(base + '/api/state')).json()
    assert.equal(current.version, JSON.parse(readFileSync('package.json','utf8')).version)
    assert.equal((await fetch(base + '/data/local.key')).status,404)
    assert.equal((await fetch(base + '/api/stop', {method:'POST',body:'{}'})).status,403)
    assert.equal(
      (await fetch(base + '/api/state', { headers: { origin: 'https://example.org' } })).status,
      403,
    )
    assert.equal(
      (await fetch(base + '/api/upload', { method: 'POST', headers, body: 'not a video' })).status,
      400,
    )
    const body = readFileSync('sample.mp4')
    const res = await fetch(base + '/api/upload', { method: 'POST', headers, body })
    const posts = await res.json()
    assert.equal(posts.length, 3)
    assert.ok(posts.every((p) => p.file === posts[0].file && p.status === 'draft'))
    const range = await fetch(base + '/video/' + posts[1].id, { headers: { range: 'bytes=4-7' } })
    assert.equal(range.status, 206)
    assert.equal(await range.text(), 'ftyp')
    for (const [i, p] of posts.entries()) {
      const removed = await fetch(base + '/api/change', {
        method: 'POST',
        headers,
        body: JSON.stringify({ action: 'delete', id: p.id }),
      })
      assert.equal(removed.status, 200)
      assert.equal(existsSync(join(dir, 'videos', p.file)), i < 2)
    }
  } finally {
    server.close()
    await once(server, 'close')
  }
  const copy = openStore(dir)
  assert.deepEqual(copy.all(), [])
  copy.db.close()
})

test('restart keeps drafts private, rescheduling selects only one destination', async (t) => {
  const dir = temp(t)
  const first = openStore(dir)
  const app = engine(first)
  const rows = app.create({ ...input, draft: true }, 'single.mp4')
  first.db.close()
  const second = openStore(dir)
  const sent = []
  let now = Date.now()
  const restored = engine(
    second,
    {
      publish: async (a, p) => {
        sent.push(p.kind)
        return { remote: '456' }
      },
    },
    () => now,
  )
  try {
    assert.equal(restored.state().posts.length, 3)
    restored.account('instagram', { id: 'a' })
    assert.throws(
      () => restored.change({ id: rows[1].id, action: 'schedule', at: now + 1000, accountId: 'b' }),
      /account/,
    )
    restored.change({ id: rows[1].id, action: 'schedule', at: now + 1000, accountId: 'a' })
    now += 1000
    await restored.tick()
    assert.deepEqual(sent, ['instagram'])
    assert.equal(restored.state().posts.filter((p) => p.status === 'draft').length, 2)
  } finally {
    second.db.close()
  }
})

test('Instagram reach, saves, comments and watch time are decoded', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (url.includes('/insights'))
      return Response.json({
        data: [
          { name: 'reach', values: [{ value: 150 }] },
          { name: 'saved', values: [{ value: 7 }] },
          { name: 'ig_reels_avg_watch_time', values: [{ value: 3200 }] },
        ],
      })
    if (url.includes('/comments')) return Response.json({ data: [{ username: 'user', text: 'Great' }] })
    return Response.json({ like_count: 12, comments_count: 3 })
  })
  const m = await metrics({ token: 'test' }, { kind: 'trial', remote: '234' })
  assert.equal(m.reach, 150)
  assert.equal(m.saves, 7)
  assert.equal(m.watch, 3.2)
  assert.equal(m.recent[0].text, 'Great')
})

test('Unified Login resolves the Instagram username without a Page and requires an explicit choice for two accounts', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.ok(url.includes('/me/assigned_instagram_accounts?'))
    assert.equal(options.headers.Authorization, 'Bearer fake')
    return Response.json({
      data: [
        { id: '1', username: 'one' },
        { id: '2', username: 'two' },
      ],
    })
  })
  await assert.rejects(instagramLogin('fake', '', 'unified'), /Multiple profiles/)
  const a = await instagramLogin('fake', '2', 'unified')
  assert.equal(a.name, '@two')
  assert.equal(a.token, 'fake')
})

test('Page setup checks permissions and stores only the matching Page token', async (t) => {
  let grants = [
    'pages_show_list',
    'pages_read_engagement',
    'instagram_basic',
    'instagram_content_publish',
    'instagram_manage_insights',
  ]
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (url.includes('me/permissions'))
      return Response.json({ data: grants.map((permission) => ({ permission, status: 'granted' })) })
    return Response.json({
      data: [{ access_token: 'page-test', instagram_business_account: { id: '1', username: 'one' } }],
    })
  })
  await assert.rejects(instagramLogin('fake', '', 'page'), /instagram_manage_comments/)
  grants.push('instagram_manage_comments')
  const a = await instagramLogin('fake', '', 'page')
  assert.equal(a.token, 'page-test')
  assert.equal(a.id, '1')
})

test('Google rejects incomplete permission grants and accepts an authorized channel', async (t) => {
  const login = googleLogin(
    { client_id: 'test.apps.googleusercontent.com', client_secret: 'secret' },
    'http://127.0.0.1:4317/oauth/google',
  )
  let scope = 'https://www.googleapis.com/auth/youtube.readonly'
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (url.includes('oauth2.googleapis.com'))
      return Response.json({ scope, refresh_token: 'rt', access_token: 'at' })
    return Response.json({
      items: [
        {
          id: 'yt',
          snippet: { title: 'Studio' },
          contentDetails: { relatedPlaylists: { uploads: 'abc' } },
        },
      ],
    })
  })
  await assert.rejects(googleFinish(login, 'fake'), /three YouTube permissions/)
  scope = new URL(login.url).searchParams.get('scope')
  assert.equal((await googleFinish(login, 'fake')).name, 'Studio')
})

test('scheduled tests send only the bundled sample, request private YouTube visibility, never publish on Instagram and stay out of analytics', async (t) => {
  const calls = []
  const { app, now, set } = setup(t, { publish })
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push(String(url))
    if (options.body instanceof Blob)
      assert.deepEqual(Buffer.from(await options.body.arrayBuffer()), readFileSync('sample.mp4'))
    if (String(url).includes('uploadType')) {
      assert.equal(JSON.parse(options.body).status.privacyStatus, 'private')
      return new Response(null, { headers: { location: 'https://www.googleapis.com/session' } })
    }
    if (String(url).includes('session'))
      return Response.json({ id: 'yt', status: { privacyStatus: 'private' } })
    if (String(url).includes('status_code')) return Response.json({ status_code: 'FINISHED' })
    return Response.json({ id: '123' })
  })
  const before = app.state().slots
  assert.throws(() => app.scheduleTest({ key: 'youtube', accountId: 'wrong' }))
  for (const key of ['youtube', 'instagram']) {
    app.scheduleTest({ key, accountId: key })
    assert.throws(() => app.scheduleTest({ key, accountId: key }), /already/)
  }
  assert.deepEqual(app.state().slots, before)
  set(now + 119999)
  await app.tick()
  assert.equal(calls.length, 0)
  set(now + 120000)
  await app.tick()
  assert.equal(calls.filter((c) => c.includes('media_publish')).length, 0)
  assert.equal(calls.length, 5)
  assert.ok(app.state().posts.every((p) => p.status === 'tested' && p.test && !p.file))
  await app.sync(true)
  assert.ok(app.state().posts.every((p) => !p.metrics))
  assert.throws(() => app.change({ id: app.state().posts[0].id, action: 'schedule' }), /Already tested/)
})
