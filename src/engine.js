import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { network, kinds, hour, suggestions, capture } from './schedule.js'
import * as api from './platforms.js'
const samplePath = fileURLToPath(new URL('../sample.mp4', import.meta.url))

export function engine(store, provider = api, clock = Date.now) {
  const { accounts, save, all, video } = store
  let busy = false,
    syncing = false
  const syncErrors = {}
  for (const p of all()) {
    if (p.status === 'uploading')
      save({
        ...p,
        status: 'review',
        error: 'The app stopped during upload. Check the platform before trying again.',
      })
  }

  function state() {
    const posts = all().sort((a, b) => b.created - a.created)
    const profiles = {}
    for (const [key, a] of Object.entries(accounts))
      profiles[key] = { id: a.id, name: a.name, method: a.method, analytics: a.analytics }
    return {
      posts,
      accounts: profiles,
      slots: suggestions(posts, profiles, clock()),
      syncing,
      syncErrors,
      zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    }
  }

  function create(input, file) {
    const { title, caption = '', destinations, mode, at, draft, kids, profileIds } = input
    if (typeof title !== 'string' || !title.trim() || title.length > 100 || /[<>]/.test(title))
      throw Error('Use a title of 1–100 characters without angle brackets.')
    if (typeof caption !== 'string' || caption.length > 2200 || /[<>]/.test(caption))
      throw Error('Invalid caption.')
    if (
      !Array.isArray(destinations) ||
      !destinations.length ||
      destinations.some((x) => !kinds.includes(x))
    )
      throw Error('Choose a destination.')
    if (
      !['smart', 'manual', 'now'].includes(mode) ||
      (mode === 'now' && draft === true) ||
      (mode === 'manual' && (!Number.isSafeInteger(at) || at <= clock() || at > 8640000000000000))
    )
      throw Error('Choose a future date and time.')
    const slots = state().slots
    const rows = [...new Set(destinations)].map((kind) => {
      const account = accounts[network(kind)]
      if (draft !== true && !account) throw Error('Connect the selected accounts or save a draft.')
      if (draft !== true && profileIds && profileIds[network(kind)] !== account.id)
        throw Error('Account changed during upload. Review the destination and try again.')
      return {
        id: randomUUID(),
        kind,
        title: title.trim(),
        caption: caption.trim(),
        kids: kids === true,
        created: clock(),
        file,
        status: draft === true ? 'draft' : 'scheduled',
        account: account?.id,
        at: mode === 'smart' ? slots[kind].at : mode === 'now' ? clock() : at,
        mode,
      }
    })
    store.saveBatch(rows)
    return rows
  }

  function scheduleTest({ key, accountId }) {
    if (!['youtube', 'instagram'].includes(key) || !accountId || accounts[key]?.id !== accountId)
      throw Error('Connect the intended account first.')
    if (all().some((p) => p.test && p.kind === key && ['scheduled', 'uploading'].includes(p.status)))
      throw Error('A test is already in the queue for this account.')
    const created = clock()
    const p = {
      id: randomUUID(),
      test: true,
      kind: key,
      account: accountId,
      title: 'ReelPilot upload test',
      caption: 'Scheduled upload check with a six-second test pattern.',
      kids: false,
      created,
      at: created + 120000,
      status: 'scheduled',
    }
    save(p)
    return p
  }

  function change({ id, action, at, accountId }) {
    const p = all().find((x) => x.id === id)
    if (!p || p.status === 'uploading') throw Error('This post is missing or uploading.')
    if (action === 'delete') return store.remove(id)
    if (p.status === 'tested') throw Error('Already tested.')
    if (p.status === 'published') throw Error('Already published.')
    if (action === 'pause' && p.status === 'scheduled') {
      p.status = 'draft'
    } else if (action === 'schedule') {
      const a = accounts[network(p.kind)]
      if (!a || a.id !== accountId) throw Error('Check the connected account first.')
      if (!Number.isSafeInteger(at) || at <= clock() || at > 8640000000000000)
        throw Error('Choose a future time.')
      Object.assign(p, {
        status: 'scheduled',
        account: a.id,
        at,
        error: null,
        attempts: 0,
        retryAt: null,
      })
    } else throw Error('Unknown change.')
    save(p)
  }

  async function tick() {
    if (busy) return
    busy = true
    try {
      const due = all()
        .filter((p) => p.status === 'scheduled' && (p.retryAt || p.at) <= clock())
        .sort((a, b) => a.at - b.at)
      for (const entry of due) {
        const p = all().find((x) => x.id === entry.id)
        if (p?.status !== 'scheduled' || p.at > clock()) continue
        const a = accounts[network(p.kind)]
        if (!a || a.id !== p.account) {
          save({ ...p, status: 'draft', error: 'Account changed. Review before scheduling.' })
          continue
        }
        if (clock() - p.at > 30 * 60000) {
          save({ ...p, status: 'missed', error: 'More than 30 minutes late. Pick a new time.' })
          continue
        }
        let committing = false
        save({ ...p, status: 'uploading' })
        try {
          const result = await provider.publish(a, p, p.test ? samplePath : video(p.file), () => {
            committing = true
          })
          if (!result.remote) {
            committing = true
            throw Error('Missing confirmation.')
          }
          save({
            ...p,
            ...result,
            status: p.test ? 'tested' : 'published',
            published: clock(),
            error: null,
            retryAt: null,
          })
        } catch (e) {
          const attempts = (p.attempts || 0) + 1
          const uncertain = committing && (!e.status || e.status >= 500)
          const retry = !committing && attempts < 4 && (!e.status || e.status === 429 || e.status >= 500)
          save({
            ...p,
            attempts,
            status: uncertain ? 'review' : retry ? 'scheduled' : 'failed',
            error: (uncertain ? 'Check your channel before retrying. ' : '') + e.message,
            retryAt: retry ? clock() + attempts * 60000 : null,
          })
        }
      }
    } finally {
      busy = false
    }
  }

  async function sync(manual = false) {
    if (syncing) return
    syncing = true
    try {
      for (const [key, a] of Object.entries(accounts)) {
        delete syncErrors[key]
        if (manual || !a.imported || clock() - a.imported >= 24 * hour) {
          try {
            const list = await provider.recent(key, a)
            if (accounts[key] !== a) continue
            for (const item of list) {
              if (all().some((x) => !x.test && x.remote === item.remote && network(x.kind) === key))
                continue
              save({
                ...item,
                id: randomUUID(),
                created: item.published,
                status: 'published',
                imported: true,
                account: a.id,
              })
            }
            a.imported = clock()
            store.saveAccounts()
          } catch (e) {
            syncErrors[key] = e.message
          }
        }
        for (const post of all()) {
          if (accounts[key] !== a) break
          if (post.status !== 'published' || post.account !== a.id || network(post.kind) !== key)
            continue
          const age = clock() - post.published
          const interval = age < 72 * hour ? 4 * hour : age < 30 * 24 * hour ? 24 * hour : 7 * 24 * hour
          if (!manual && clock() - (post.attempted || 0) < interval) continue
          post.attempted = clock()
          try {
            capture(post, await provider.metrics(a, post), clock())
            delete post.syncError
          } catch (e) {
            post.syncError = e.message
            syncErrors[key] = e.message
          }
          if (accounts[key] === a && all().some((x) => x.id === post.id)) save(post)
          if (post.syncError && /API (401|429):/.test(post.syncError)) break
        }
      }
    } finally {
      syncing = false
    }
  }

  function account(key, value) {
    if (!['youtube', 'instagram'].includes(key)) throw Error('Unknown account.')
    if (all().some((p) => network(p.kind) === key && p.status === 'uploading'))
      throw Error('Wait for the current upload to finish.')
    if (value) accounts[key] = value
    else delete accounts[key]
    store.saveAccounts()
    delete syncErrors[key]
    for (const p of all()) {
      if (network(p.kind) === key && p.status === 'scheduled' && value?.id !== p.account) {
        save({ ...p, status: 'draft', error: 'Account changed. Review before scheduling.' })
      }
    }
  }
  return { tick, create, change, sync, state, account, scheduleTest, isBusy: () => busy || syncing }
}
