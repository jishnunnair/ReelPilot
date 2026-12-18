const $ = (id) => document.getElementById(id)
const paths = {
  pen: 'M12 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-7 M16 5l3 3 M10 11l8-8q1-1 2 0l1 1q1 1 0 2l-8 8-4 1z',
  layers: 'm12 3 10 5-10 5L2 8z M2 12l10 5 10-5 M2 16l10 5 10-5',
  chart: 'M4 4v16h17 M9 15v-4m5 4V5m5 10V9',
  users:
    'M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2 M8.5 3a4 4 0 1 1 0 8 4 4 0 1 1 0-8 M16 4a4 4 0 0 1 0 7 M17 14q5 1 5 7',
  clock: 'M12 2a10 10 0 1 1 0 20 10 10 0 1 1 0-20 M12 6v6l4 2',
  close: 'M6 6l12 12M6 18 18 6',
  calendar: 'M4 5h16q1 0 1 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 1-2M7 3v4m10-4v4M3 10h18',
  stars: 'M10 4Q9 12 2 13q7 1 8 9 1-8 8-9-7-1-8-9M18 2v6m-3-3h6',
  trial: 'M9 3h6m-5 0v7L4 19q-1 2 1 2h14q2 0 1-2l-6-9V3M8 14h8',
  instagram:
    'M8 3h8q5 0 5 5v8q0 5-5 5H8q-5 0-5-5V8q0-5 5-5M12 8a4 4 0 1 1 0 8 4 4 0 1 1 0-8M17.2 6.8h.1',
  info: 'M12 2a10 10 0 1 1 0 20 10 10 0 1 1 0-20M12 11v5m0-9v.2',
  plus: 'M12 4v16M4 12h16',
  save: 'M5 4q0-1 2-1h10q2 0 2 1v17l-7-5-7 5z',
  sync: 'M21 4v6h-6M3 20v-6h6M20 10a8.5 8.5 0 0 0-16-2m0 6a8.5 8.5 0 0 0 16 2',
  eye: 'M2 12q10-16 20 0-10 16-20 0M9 12a3 3 0 1 1 6 0 3 3 0 1 1-6 0',
  chat: 'M21 11a9 9 0 0 1-13 8l-5 2 1-5a9 9 0 1 1 17-5',
  right: 'm9 6 6 6-6 6',
}
function icon(key, size = 18) {
  return (
    '<svg aria-hidden="true" width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    paths[key] +
    '"/></svg>'
  )
}
function logo(key) {
  return (
    '<span class="logo ' +
    key +
    '">' +
    (key === 'youtube'
      ? '<svg width="23" height="17" viewBox="0 0 24 18"><rect x="0" y="1" width="24" height="16" fill="#ff0033" rx="5"/><path fill="white" d="M10 5.5v7L16 9Z"/></svg>'
      : icon(key, 22)) +
    '</span>'
  )
}
const names = { youtube: 'YouTube Shorts', instagram: 'Instagram Reel', trial: 'Trial Reel' }
const network = (k) => (k === 'trial' ? 'instagram' : k)
const esc = (v) =>
  String(v ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const num = (v) => (v == null ? '—' : v.toLocaleString('en-US', { maximumFractionDigits: 1 }))
const time = (t) => new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
const stamp = (t) =>
  new Date(t).toLocaleDateString('en-US', { day: 'numeric', month: 'short' }) + ' · ' + time(t)
function when(t) {
  const today = new Date(),
    d = new Date(t).toDateString()
  if (d === today.toDateString()) return 'Today, ' + time(t)
  today.setDate(today.getDate() + 1)
  return d === today.toDateString() ? 'Tomorrow, ' + time(t) : stamp(t)
}
const localInput = (t) => {
  const d = new Date(t)
  return new Date(t - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}
let state = { accounts: {}, posts: [], slots: {} },
  mode = 'smart',
  page = 'create',
  video,
  objectURL,
  timer,
  submitting = false,
  loading = 0
function toast(msg) {
  $('toast').textContent = msg
  $('toast').hidden = false
  clearTimeout(timer)
  timer = setTimeout(() => ($('toast').hidden = true), 5500)
}
async function api(path, data) {
  const res = await fetch(
    '/api/' + path,
    data
      ? {
          method: 'POST',
          headers: { 'X-ReelPilot': '1', 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        }
      : {},
  )
  const value = await res.json()
  if (!res.ok) throw Error(value.error)
  return value
}
const selected = () => Object.keys(names).filter((k) => $(k).checked)
const connected = () => selected().length > 0 && selected().every((k) => state.accounts[network(k)])
let customTargets = false
function confirmLive(keys, title, now = false) {
  const lines = keys.map(k => names[k] + ' · ' + state.accounts[network(k)].name +
    (k === 'trial' ? ' · visible to real non-followers' : ' · public'))
  return confirm((now ? 'Publish now' : 'Schedule for publication') + ' — ' + title +
    '\n\n' + lines.join('\n') + '\n\nThis is a real post. Continue?')
}
document.querySelectorAll('[data-icon]').forEach((i) => (i.outerHTML = icon(i.dataset.icon)))
$('targets').innerHTML = Object.entries(names)
  .map(
    ([key, label]) =>
      '<label class="target">' +
      logo(key) +
      label +
      (key === 'trial'
        ? '<span class="info" title="A separate Instagram test for non-followers. Automatic sharing to followers is off.">' +
          icon('info', 15) +
          '</span>'
        : '') +
      '<input type="checkbox" role="switch" id="' +
      key +
      '"></label>',
  )
  .join('')
$('targets').onchange = () => { customTargets = true; renderSchedule() }
$('date').value = localInput(Date.now() + 86400000).slice(0, 10)
$('time').value = '18:00'
for (const key of ['manual', 'smart', 'now'])
  $(key).onclick = () => {
    mode = key
    renderSchedule()
  }

function renderSchedule() {
  const smart = mode === 'smart',
    targets = selected(),
    ready = connected()
  document.querySelector('.kids').hidden = !$('youtube').checked
  $('smart').setAttribute('aria-pressed', smart)
  $('manual').setAttribute('aria-pressed', mode === 'manual')
  $('now').setAttribute('aria-pressed', mode === 'now')
  $('manual-fields').hidden = mode !== 'manual'
  $('date').min = localInput(Date.now()).slice(0, 10)
  $('date').required = $('time').required = mode === 'manual'
  const groups = new Map()
  if (smart)
    for (const k of targets) {
      const slot = state.slots[k]
      if (!slot) continue
      const list = groups.get(slot.at) || []
      list.push({ youtube: 'Shorts', instagram: 'Reel', trial: 'Trial' }[k])
      groups.set(slot.at, list)
    }
  const slots = Array.from(
    groups,
    ([t, labels]) =>
      '<div class="split slot"><span>' +
      labels.join(' + ') +
      '</span><span>' +
      when(t) +
      '</span></div>',
  ).join('')
  const fallback = targets.filter((k) => !state.slots[k]?.count)
  const testing = targets.some((k) => state.slots[k]?.basis === 'testing')
  const missing = [...new Set(targets.map(network))].filter(key => !state.accounts[key])
  $('schedule-info').innerHTML =
    smart && targets.length
      ? slots +
        '<p class="description">' +
        (fallback.length === targets.length
          ? testing
            ? 'Testing another hour to compare performance.'
            : 'Using default times until there’s enough post history.'
          : fallback.length
            ? 'Learning times for ' +
              fallback.map((k) => names[k]).join(', ') +
              '. Other times use post history.'
            : 'Based on your recent performance by hour.') +
        '</p>'
      : ''
  if (submitting) return
  $('submit').innerHTML = ready
    ? icon('calendar', 20) + (mode === 'now' ? 'Publish now' : 'Schedule post')
    : icon('save', 20) + 'Save draft'
  $('hint').innerHTML = ready
    ? (mode === 'now' ? 'Publishes on the next queue check.' : 'Keep your PC awake and online.') +
      '<br>' + targets.map(k => esc(state.accounts[network(k)].name) + (k === 'trial' ? ' · Trial' : ' · Public')).join(' / ')
    : !targets.length ? 'Choose a destination.' :
      missing.length === 1 && (missing[0] === 'youtube' ? state.googleReady : state.metaHost)
        ? signInButton(missing[0], missing[0] === 'youtube' ? 'Connect YouTube' : 'Connect Instagram', 'text-link') +
          (missing[0] === 'instagram' ? metaNotice() : '')
        : '<button type="button" data-accounts>Connect accounts</button> to enable auto-publishing.'
}
function setFile(file) {
  if (file && !/\.(mp4|mov)$/i.test(file.name)) {
    $('file').value = ''
    return toast('Choose an MP4 or MOV file.')
  }
  video = file
  if (objectURL) URL.revokeObjectURL(objectURL)
  $('drop').hidden = !!file
  $('preview').hidden = !file
  if (file) $('player').src = objectURL = URL.createObjectURL(file)
  else {
    $('player').removeAttribute('src')
    $('player').load()
    $('file').value = ''
  }
}
$('file').onchange = (e) => {
  if (e.target.files[0]) setFile(e.target.files[0])
}
$('remove').onclick = () => setFile()
$('drop').ondragover = (e) => {
  e.preventDefault()
  $('drop').classList.add('drag')
}
$('drop').ondragleave = () => $('drop').classList.remove('drag')
$('drop').ondrop = (e) => {
  e.preventDefault()
  $('drop').ondragleave()
  setFile(e.dataTransfer.files[0])
}
for (const k of ['title', 'caption']) {
  $(k).oninput = () =>
    ($(k + '-count').textContent = num($(k).value.length) + ' / ' + num($(k).maxLength))
}
function upload(data, file) {
  return new Promise((resolve, reject) => {
    const req = new XMLHttpRequest()
    req.open('POST', '/api/upload')
    req.setRequestHeader('X-ReelPilot', '1')
    req.setRequestHeader(
      'X-Post',
      btoa(
        Array.from(new TextEncoder().encode(JSON.stringify(data)), (n) => String.fromCharCode(n)).join(
          '',
        ),
      ),
    )
    req.upload.onprogress = (e) => {
      $('submit').textContent = 'Saving locally · ' + Math.round((e.loaded / file.size) * 100) + '%'
    }
    req.onload = () =>
      req.status === 200 ? resolve() : reject(Error(req.response?.error || 'Could not save the video.'))
    req.responseType = 'json'
    req.onerror = () => reject(Error('Local server disconnected. Check Queue before retrying.'))
    req.send(file)
  })
}
$('form').onsubmit = async (e) => {
  e.preventDefault()
  if (submitting) return
  if (!video) return toast('Choose a video first.')
  if (!selected().length) return toast('Select at least one destination.')
  const at = new Date($('date').value + 'T' + $('time').value).getTime()
  if (mode === 'manual' && !(at > Date.now())) return toast('Choose a future time.')
  const data = {
    title: $('title').value,
    caption: $('caption').value,
    ext: video.name.split('.').pop().toLowerCase(),
    profileIds: Object.fromEntries(Object.entries(state.accounts).map(([key, a]) => [key, a.id])),
    kids: $('kids').checked,
    destinations: selected(),
    mode: !connected() && mode === 'now' ? 'smart' : mode,
    at,
    draft: !connected(),
  }
  if (!data.draft && !confirmLive(data.destinations, data.title, mode === 'now')) return
  submitting = true
  $('submit').disabled = true
  try {
    await upload(data, video)
    setFile()
    $('title').value = $('caption').value = ''
    $('kids').checked = false
    $('trial').checked = false
    mode = 'smart'
    $('title').oninput()
    $('caption').oninput()
    toast(
      data.draft
        ? 'Saved on this computer. Drafts won’t publish automatically.'
        : data.mode === 'now' ? 'Queued to publish now.' : 'Added to the schedule.',
    )
    await refresh()
    location.hash = 'queue'
  } catch (e) {
    toast(e.message)
  } finally {
    submitting = false
    $('submit').disabled = false
    renderSchedule()
  }
}

function empty(key, title, detail) {
  return (
    '<div class="card empty">' +
    icon(key, 40) +
    '<h2>' +
    title +
    '</h2><p>' +
    detail +
    '</p>' +
    (key === 'layers'
      ? '<a href="#create" class="primary">Create post</a>'
      : '<button class="primary" data-accounts>Manage accounts</button>') +
    '</div>'
  )
}
function row(p, analytics = false) {
  const status = {
    tested: 'Test passed',
    draft: 'Draft',
    scheduled: 'Scheduled',
    published: 'Published',
    failed: 'Failed',
    review: 'Check upload',
    missed: 'Missed',
    uploading: 'Uploading',
  }
  const subtitle =
    (p.test
      ? p.kind === 'youtube'
        ? 'Private YouTube test'
        : 'Unpublished Instagram test'
      : names[p.kind]) +
    ' · ' +
    (p.status === 'tested'
      ? stamp(p.published)
      : analytics
        ? stamp(p.published)
        : p.status === 'draft'
          ? 'Saved ' + stamp(p.created)
          : when(p.retryAt || p.at))
  return (
    '<div class="row">' +
    logo(p.kind) +
    '<div><h3>' +
    esc(p.title) +
    '</h3><small>' +
    subtitle +
    '</small></div>' +
    (analytics
      ? '<div class="statline"><span>' +
        icon('eye', 16) +
        num(p.metrics?.views) +
        '</span><span>' +
        icon('chat', 15) +
        num(p.metrics?.comments) +
        '</span></div>'
      : '<span class="tag ' + p.status + '">' + status[p.status] + '</span>') +
    '<button class="small" data-post="' +
    p.id +
    '">' +
    (analytics ? 'Insights' : 'Manage') +
    '</button></div>'
  )
}
function renderList() {
  const pending = state.posts.filter((p) => !['tested', 'published'].includes(p.status))
  const tested = state.posts.filter((p) => p.status === 'tested')
  $('badge').hidden = !pending.length
  $('badge').textContent = pending.length
  if (page === 'queue') {
    const sorted = pending.sort((a, b) => a.at - b.at)
    $('queue').innerHTML =
      '<div class="heading"><h1>Queue</h1><a class="primary" href="#create">' +
      icon('plus') +
      'New post</a></div>' +
      (!pending.length && !tested.length
        ? empty('layers', 'Your queue is empty', 'Scheduled posts and drafts will appear here.')
        : !pending.length
          ? ''
          : '<div class="card"><h2>Upcoming & drafts</h2><p class="description">Manage each destination separately. Published posts move to Analytics.</p>' +
            sorted.map((p) => row(p)).join('') +
            '</div>') +
      (tested.length
        ? '<div class="card block"><h2>Upload tests</h2>' + tested.map((p) => row(p)).join('') + '</div>'
        : '')
  }
  if (page === 'analytics') {
    const published = state.posts
      .filter((p) => p.status === 'published')
      .sort((a, b) => b.published - a.published)
    const sum = (k) => {
      const values = published.map((p) => p.metrics?.[k]).filter(Number.isFinite)
      return values.length ? num(values.reduce((s, x) => s + x, 0)) : '—'
    }
    const errors = Object.values(state.syncErrors)
      .map((t) => '<p class="error block">' + esc(t) + '</p>')
      .join('')
    const totals = ['views', 'likes', 'comments', 'shares']
      .map(
        (k) =>
          '<div class="card"><small>' +
          k[0].toUpperCase() +
          k.slice(1) +
          '</small><b>' +
          sum(k) +
          '</b></div>',
      )
      .join('')
    const hours = Object.entries(state.slots)
      .map(
        ([k, v]) =>
          '<div class="split slot"><span>' +
          names[k] +
          '</span><span>' +
          time(v.at) +
          ' · ' +
          (v.count ? v.count + ' posts, ' + v.basis : v.basis) +
          '</span></div>',
      )
      .join('')
    $('analytics').innerHTML =
      '<div class="heading"><h1>Analytics</h1><button class="secondary" data-sync ' +
      (state.syncing ? 'disabled' : '') +
      '>' +
      icon('sync') +
      (state.syncing ? 'Syncing…' : 'Refresh') +
      '</button></div>' +
      errors +
      (!published.length
        ? empty(
            'chart',
            'No performance data yet',
            'Connect an account to import recent posts and start learning your best times.',
          )
        : '<div class="tiles">' +
          totals +
          '</div><div class="card"><h2>Recommended times</h2><div class="block">' +
          hours +
          '</div><p class="description">Median Instagram reach or YouTube views by local posting hour. Defaults apply until two hours have at least two posts each. Imported short videos and Reels may include other formats.</p></div><div class="card block"><h2>Published posts</h2><p class="description">Totals include available metrics across the posts below. Views and reach are different measures.</p>' +
          published.map((p) => row(p, true)).join('') +
          '</div>')
  }
}
function cancelChoice() {
  const nonce = document.querySelector('[data-choice]')?.dataset.choice
  if (nonce) api('instagram/cancel', { nonce }).catch(() => {})
}
function modal(title, content) {
  cancelChoice()
  $('modal').innerHTML =
    '<div class="split"><h2 id="modal-title">' +
    esc(title) +
    '</h2><button class="icon" aria-label="Close" data-close>' +
    icon('close') +
    '</button></div>' +
    content +
    '<p class="error" id="issue" role="alert"></p>'
  if (!$('dialog').open) $('dialog').showModal()
  $('dialog').scrollTop = 0
}
function signInButton(key, label, style = 'secondary') {
  const available = key === 'instagram' ? state.metaHost : state.googleReady
  const action = available ? 'data-login' : 'data-guide'
  return '<button type="button" class="' + style + '" ' + action + '="' + key + '">' +
    label + icon('right', 15) + '</button>'
}

function accounts() {
  function line(key, label) {
    const account = state.accounts[key]
    const ig = key === 'instagram'
    const available = ig ? state.metaHost : state.googleReady
    const hint = available ? (ig ? 'Creator or Business' : 'Sign in with Google') : 'Setup required'
    const action = account
      ? '<button class="small" data-test="' + key + '">Test upload</button>'
      : signInButton(key, 'Connect ' + label)
    return '<div class="account-line"><div class="row">' + logo(key) +
      '<div><h3>' + label + '</h3><small class="' + (account ? 'connected' : '') + '">' +
      esc(account?.name || hint) + '</small></div>' + action + '</div>' +
      (account ? '<div class="split"><button class="text-link" data-guide="' + key +
        '">Manage</button><button class="text-link" data-disconnect="' + key +
        '">Disconnect</button></div>' : '') +
      (ig && !account && available ? metaNotice() : '') +
      (state.syncErrors[key] ? '<p class="error">' + esc(state.syncErrors[key]) + '</p>' : '') +
      '</div>'
  }
  modal('Accounts',
    '<p class="description">Sign in to your own account. Nothing gets posted when you connect.</p>' +
    line('youtube', 'YouTube') + line('instagram', 'Instagram') +
    '<details><summary>Help and settings</summary><div class="account-help">' +
    '<button class="text-link" data-guide="youtube">YouTube settings</button>' +
    '<button class="text-link" data-guide="instagram">Instagram settings</button>' +
    '<button class="text-link" data-guide="test">How to test uploads</button></div>' +
    '<p class="description">ReelPilot saves access on this PC and syncs recent posts and available comments. Disconnect pauses scheduled uploads. Revoke access in Google or Meta settings.</p>' +
    '<div class="end"><small>ReelPilot v' + esc(state.version) +
    '</small><button class="small" id="stop">Stop local server</button></div></details>')
}

function metaNotice() {
  return '<small class="provider-note">Sign-in goes through ' + esc(state.metaHost) +
    '. Continue only if you trust this service.</small>'
}

// Render the same narrowly formatted steps that ship in the GitHub guide.
const chapters = {
  youtube: 'YouTube',
  unified: 'Instagram without a Page',
  page: 'Instagram with a Page',
  test: 'Test the scheduler',
}
let guideText
function formatLine(text) {
  return esc(text)
    .replace(
      /\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g,
      '<a class="text-link" href="$2" target="_blank" rel="noreferrer">$1 ↗</a>',
    )
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\x60([^\x60]+)\x60/g, '<code>$1</code>')
}
async function guide(method, step = -1) {
  if (method === 'instagram') method = state.accounts.instagram?.method || 'unified'
  if (!Object.hasOwn(chapters, method)) return accounts()
  if (!guideText) {
    const response = await fetch('/CONNECT.md')
    if (!response.ok) throw Error('Setup guide unavailable. Restart the latest local server.')
    guideText = (await response.text()).replaceAll('\r', '')
  }
  const chapter = guideText.split('\n## ').find(section => section.startsWith(chapters[method] + '\n'))
  const steps = chapter.split('\n### ').slice(1)
  const last = steps.length - 1
  if (step === 'last') step = last
  const ig = method === 'unified' || method === 'page'
  const test = method === 'test'
  const key = ig ? 'instagram' : method
  const ready = ig ? state.metaHost : state.googleReady
  const title = test ? 'Test the scheduler' : ig ? 'Connect Instagram' : 'Connect YouTube'
  const nav = (label, n, style = 'text-link') =>
    '<button class="' + style + '" data-guide="' + method + '" data-step="' + n + '">' + label + '</button>'
  let html = '<button class="text-link block" data-accounts>← Accounts</button>'
  const reports = '<label class="permission"><input type="checkbox" id="reports"' +
    (state.accounts.youtube?.analytics ? ' checked' : '') +
    '>Include optional YouTube Analytics reports</label>'
  const google = reports + '<button class="primary block" data-login="youtube">Sign in with Google</button>'
  if (test && step < 0) step = 0
  if (step < 0) {
    const account = state.accounts[key]
    if (account) html += '<p>Connected to <strong>' + esc(account.name) +
      '</strong>. Switching accounts moves pending posts to drafts.</p>'
    if (ready) {
      html += ig ? '<p>Approve the Creator or Business profile you want to connect. Share only that profile.</p>' +
        signInButton('instagram', 'Continue with Instagram', 'primary block') + metaNotice() :
        '<p>Choose your channel on Google and approve uploads and read access.</p>' + google
    } else {
      html += '<p>This build needs a one-time ' + (ig ? 'Instagram' : 'YouTube') +
        ' setup for automatic uploads.</p>' +
        '<p class="description">If you run your own copy, use the setup guide. Otherwise ask the publisher for a sign-in enabled release.</p>' +
        nav('Start guided setup', 0, 'primary block')
    }
    html += '<details class="advanced"><summary>Advanced settings</summary><div class="account-help">' +
      (ready ? nav('View setup guide', 0) : '') +
      (ig ? '<button class="text-link" data-guide="unified" data-step="last">Use a Unified Login token</button>' +
        '<button class="text-link" data-guide="page" data-step="0">Use a linked Facebook Page</button>' +
        '<button class="text-link" data-guide="page" data-step="last">Use a Facebook user token</button>' :
        nav('Use a Google JSON file', last) +
        (state.googleSaved && !account ? '<button class="text-link" id="forget-google">Forget saved Google setup</button>' : '')) +
      '</div></details>' +
      '<div class="manual-link"><a class="text-link" target="_blank" rel="noreferrer" href="' +
      (ig ? 'https://www.instagram.com/">Post manually on Instagram' : 'https://studio.youtube.com/">Post manually in YouTube Studio') + ' ↗</a></div>'
  } else {
    if (ig) html += '<div class="modes"><button data-guide="unified" data-step="0" aria-pressed="' +
      (method === 'unified') + '">Without a Page</button><button data-guide="page" data-step="0" aria-pressed="' +
      (method === 'page') + '">With a Page</button></div>'
    const [name, ...lines] = steps[step].trim().split('\n')
    html += '<div class="guide walk"><small>Step ' + (step + 1) + ' of ' + steps.length +
      '</small><h3>' + esc(name) + '</h3>' + lines.filter(Boolean).map(line =>
        line.startsWith('- ') ? '<div class="scope">' + formatLine(line.slice(2)) + '</div>' :
        '<p>' + formatLine(line) + '</p>').join('') + '</div>'
    if (step === last && !test) html += ig ?
      '<label class="field" for="meta-token">' + (method === 'page' ? 'Facebook user token' : 'Unified Login token') +
      '</label><input type="password" id="meta-token" autocomplete="off" spellcheck="false">' +
      '<button class="primary block" id="meta" data-method="' + method + '">Find my profile</button>' :
      '<label class="field" for="google-file">Desktop client JSON</label><input id="google-file" type="file" accept=".json">' + google
    html += '<div class="split block">' + (step || !test ? nav('← Back', step-1) : '<span></span>') +
      (step < last ? nav('Next →', step+1, 'secondary') : '<button class="text-link" data-accounts>Accounts</button>') + '</div>'
  }
  modal(title, html)
}

function chooseInstagram({ nonce, profiles }) {
  modal('Choose your Instagram profile',
    '<p>Confirm the account for uploads. Your selection expires in two minutes. No post will be created.</p>' +
    profiles.map(p => '<button class="secondary block" data-choice="' + esc(nonce) + '" data-id="' +
      esc(p.id) + '">Connect ' + esc(p.name) + '</button>').join('') +
    '<button class="text-link block" data-accounts>Cancel</button>')
}

function connectedModal(key) {
  if (!state.accounts[key]) return accounts()
  modal((key === 'youtube' ? 'YouTube' : 'Instagram') + ' connected',
    '<div class="row">' + logo(key) + '<div><h3>' + esc(state.accounts[key].name) +
    '</h3><small class="connected">Ready to post</small></div></div>' +
    '<button class="primary block" data-create>Choose a video</button>' +
    '<div class="split block"><button class="text-link" data-test="' + key +
    '">Test upload</button><button class="text-link" data-accounts>Manage accounts</button></div>')
}
function testModal(key) {
  const profile = state.accounts[key]
  if (!profile) return accounts()
  const yt = key === 'youtube'
  modal(
    'Test automatic upload',
    '<div class="row">' +
      logo(key) +
      '<div><h3>' +
      esc(profile.name) +
      '</h3><small>' +
      (yt ? 'YouTube · Private' : 'Instagram · Unpublished') +
      '</small></div></div>' +
      '<p>In two minutes, ReelPilot will send a six-second color-bar clip to ' +
      (yt ? 'YouTube' : 'Meta') +
      '. No personal files will be sent.</p>' +
      '<p>' +
      (yt
        ? 'The video will remain private in YouTube Studio until you delete it there.'
        : 'Instagram will process the clip in a temporary container. The test stops before publication and cannot confirm Trial Reel eligibility.') +
      '</p>' +
      '<p class="description">Leave this computer awake and online. Check Queue for the result.</p>' +
      '<div class="end"><button class="small" data-accounts>Cancel</button><button class="primary" data-run="' +
      key +
      '" data-profile="' +
      esc(profile.id) +
      '">Schedule test</button></div>',
  )
}
function insights(p) {
  const m = p.metrics || {}
  const labels = {
    views: 'Views',
    reach: 'Reach',
    likes: 'Likes',
    comments: 'Comments',
    shares: 'Shares',
    saves: 'Saves',
    watch: 'Average watch time (s)',
    gained: 'Subscribers gained',
  }
  const link =
    p.kind === 'youtube'
      ? 'https://www.youtube.com/watch?v=' + encodeURIComponent(p.remote)
      : /^https:\/\/(www\.)?instagram\.com\//.test(m.link)
        ? m.link
        : null
  return (
    '<div class="stats">' +
    Object.entries(labels)
      .filter(([k]) => m[k] != null)
      .map(([k, label]) => '<div class="split"><span>' + label + '</span><b>' + num(m[k]) + '</b></div>')
      .join('') +
    '<small>' +
    (p.checked ? 'Updated ' + stamp(p.checked) : 'Waiting for the next sync') +
    '</small>' +
    (m.visibility
      ? '<p class="description">Visibility · ' + esc(m.visibility) + ' · ' + esc(m.processing) + '</p>'
      : '') +
    '<p class="description">' +
    esc(m.notes?.join(' · ')) +
    '</p></div><h3>Recent comments</h3>' +
    (m.recent?.map((c) => '<p><b>' + esc(c.author) + '</b> ' + esc(c.text) + '</p>').join('') ||
      '<p class="description">No comments available.</p>') +
    (link
      ? '<p><a class="text-link" target="_blank" rel="noreferrer" href="' +
        esc(link) +
        '">View on platform ↗</a></p>'
      : '')
  )
}
function manage(p) {
  if (p.status === 'tested') {
    return modal(
      'Test passed',
      '<div data-current="' +
        p.id +
        '"><p>' +
        esc(p.notice) +
        '</p>' +
        (p.kind === 'youtube'
          ? '<p><a class="text-link" href="https://studio.youtube.com/video/' +
            encodeURIComponent(p.remote) +
            '/edit" target="_blank" rel="noreferrer">Open YouTube Studio ↗</a></p>'
          : '') +
        '<div class="end"><button class="small" data-change="delete">Remove locally</button></div></div>',
    )
  }
  const account = state.accounts[network(p.kind)]
  const slot = state.slots[p.kind]
  const published = p.status === 'published'
  const at = p.at > Date.now() ? p.at : slot.at
  const controls = account
    ? '<label for="new-time" class="field">Post to ' +
      esc(account.name) +
      '</label><input type="datetime-local" id="new-time" value="' +
      localInput(at) +
      '"><p><button class="text-link" data-time="' +
      slot.at +
      '">Use ' +
      (slot.count ? 'recommended' : 'default') +
      ' time · ' +
      when(slot.at) +
      '</button></p>'
    : '<p><button class="text-link" data-accounts>Connect an account to schedule</button></p>'
  modal(
    p.test
      ? p.kind === 'youtube'
        ? 'Private YouTube test'
        : 'Unpublished Instagram test'
      : names[p.kind],
    '<div data-current="' +
      p.id +
      '" data-account="' +
      esc(account?.id) +
      '"><p><b>' +
      esc(p.title) +
      '</b></p>' +
      (p.caption ? '<p>' + esc(p.caption) + '</p>' : '') +
      (p.file ? '<video src="/video/' + p.id + '" controls playsinline></video>' : '') +
      (p.error || p.notice || p.syncError
        ? '<p class="error">' + esc(p.error || p.syncError || p.notice) + '</p>'
        : '') +
      (p.status === 'uploading'
        ? '<p>Upload in progress. Keep the server running.</p>'
        : (published ? insights(p) : controls) +
          '<div class="end">' +
          (!p.imported
            ? '<button class="small error" data-change="delete">Remove locally</button>'
            : '') +
          (p.status === 'scheduled' ? '<button class="small" data-change="pause">Pause</button>' : '') +
          (!published && account
            ? '<button class="primary" data-change="schedule">' +
              (p.status === 'scheduled' ? 'Reschedule' : 'Schedule') +
              '</button>'
            : '') +
          '</div>') +
      '</div>',
  )
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest('button')
  if (!b) return
  const d = b.dataset
  try {
    if (b.id === 'accounts' || d.accounts != null) return accounts()
    if (d.guide) return await guide(d.guide, d.step === 'last' ? 'last' : Number(d.step ?? -1))
    if (d.create != null) {
      $('dialog').close()
      location.hash = 'create'
      if (!video) $('file').click()
      return
    }
    if (d.test) return testModal(d.test)
    if (d.run) {
      b.disabled = true
      const result = await api('test-upload', { key: d.run, accountId: d.profile })
      $('dialog').close()
      await refresh()
      location.hash = 'queue'
      return toast('Test scheduled for ' + new Date(result.at).toLocaleTimeString() + '.')
    }
    if (d.close != null) return $('dialog').close()
    if (d.post) return manage(state.posts.find((p) => p.id === d.post))
    if (d.time) return ($('new-time').value = localInput(+d.time))
    if (b.id === 'stop') {
      if (!confirm('Stop scheduling and syncing until ReelPilot starts again?')) return
      await api('stop', {})
      $('dialog').close()
      $('online').textContent = 'Offline'
      $('online').classList.add('off')
      return toast('Server stopped. Run Start ReelPilot to resume.')
    }
    if (d.sync != null) {
      if (!Object.keys(state.accounts).length) return accounts()
      await api('sync', {})
    } else if (d.disconnect) {
      if (
        !confirm(
          'Disconnect this account? Scheduled uploads will become drafts. Local analytics will remain.',
        )
      )
        return
      await api('disconnect', { key: d.disconnect })
      await refresh()
      return accounts()
    } else if (b.id === 'forget-google') {
      await api('forget-google', {})
      await refresh()
      return await guide('youtube')
    } else if (d.login) {
      const data = { analytics: $('reports')?.checked ?? state.accounts.youtube?.analytics === true }
      if ($('google-file')) {
        const file = $('google-file').files[0]
        if (!file || file.size > 65536) throw Error('Select the Desktop client JSON first.')
        try { data.installed = JSON.parse(await file.text()).installed } catch {}
        if (!data.installed) throw Error('Choose a Google Desktop app JSON file.')
      }
      b.disabled = true
      const result = await api(d.login === 'youtube' ? 'google' : 'meta', data)
      b.disabled = false
      if (!video && !$('title').value && !$('caption').value) return location.assign(result.url)
      const fallback = document.createElement('a')
      fallback.href = result.url
      fallback.target = '_blank'
      fallback.rel = 'noreferrer'
      fallback.className = 'text-link'
      fallback.textContent = 'Continue sign-in in a new tab ↗'
      if (!$('dialog').open) accounts()
      $('issue').replaceChildren(fallback)
      return window.open(result.url, '_blank', 'noopener')
    } else if (b.id === 'meta') {
      const token = $('meta-token').value.trim()
      if (!token) throw Error('Enter your Meta token first.')
      $('meta-token').value = ''
      b.disabled = true
      const options = await api('instagram/profiles', { method: d.method, token })
      if (b.isConnected) chooseInstagram(options)
      else await api('instagram/cancel', { nonce: options.nonce })
      return
    } else if (d.choice) {
      b.disabled = true
      await api('instagram', { nonce: d.choice, id: d.id })
      await refresh()
      return connectedModal('instagram')
    } else if (d.change) {
      if (
        d.change === 'delete' &&
        !confirm('Remove this local record and its video if unused? Published posts stay online.')
      )
        return
      const current = document.querySelector('[data-current]').dataset
      const post = state.posts.find(p => p.id === current.current)
      if (d.change === 'schedule' && post && !post.test && !confirmLive([post.kind], post.title)) return
      await api('change', {
        id: current.current,
        action: d.change,
        accountId: current.account,
        at: new Date($('new-time')?.value).getTime(),
      })
      $('dialog').close()
      toast(
        d.change === 'schedule'
          ? 'Post scheduled.'
          : d.change === 'pause'
            ? 'Post moved to drafts.'
            : 'Removed locally.',
      )
    } else return
    await refresh()
  } catch (err) {
    b.disabled = false
    if ($('dialog').open) {
      $('issue').textContent = err.message
      $('issue').scrollIntoView({ block: 'nearest' })
    } else toast(err.message)
  }
})
$('dialog').onclose = () => {
  cancelChoice()
  $('modal').innerHTML = ''
}
async function refresh() {
  const seq = ++loading
  try {
    const next = await api('state')
    if (seq !== loading) return
    const changed = JSON.stringify(next.accounts) !== JSON.stringify(state.accounts)
    const first = !state.version
    state = next
    if ((first || changed) && !customTargets && !video) {
      $('youtube').checked = Boolean(state.accounts.youtube || !state.accounts.instagram)
      $('instagram').checked = Boolean(state.accounts.instagram)
    }
    $('online').classList.remove('off')
    $('online').textContent = 'Local'
    $('zone').textContent = state.zone.replaceAll('_', ' ')
    if (changed && $('dialog').open && document.querySelector('#modal [data-login]')) accounts()
    renderSchedule()
    renderList()
  } catch (err) {
    $('online').classList.add('off')
    $('online').textContent = 'Offline'
  }
}
function route() {
  const hash = location.hash.slice(1)
  page = ['queue', 'analytics'].includes(hash) ? hash : 'create'
  for (const a of document.querySelectorAll('nav a')) {
    a.classList.toggle('active', a.dataset.page === page)
    $(a.dataset.page).hidden = a.dataset.page !== page
  }
  renderList()
  if (hash === 'youtube-connected' || hash === 'instagram-connected') {
    connectedModal(hash.split('-')[0])
    history.replaceState(null, '', '/')
  }
  if (hash.startsWith('choose-instagram?')) {
    api('instagram/profiles', { nonce: hash.split('?')[1] }).then(chooseInstagram).catch(e => toast(e.message))
    history.replaceState(null, '', '/')
  }
  if (hash.startsWith('setup-')) {
    const [method, error] = hash.slice(6).split('?')
    guide(method).then(() => {
      if (error) $('issue').textContent = decodeURIComponent(error)
    }).catch((e) => toast(e.message))
    history.replaceState(null, '', '/')
  }
  if (hash.startsWith('accounts')) {
    accounts()
    if (hash.includes('?')) $('issue').textContent = decodeURIComponent(hash.split('?')[1])
    history.replaceState(null, '', '/')
  }
}
window.addEventListener('hashchange', route)
await refresh()
route()
setInterval(refresh, 10000)
