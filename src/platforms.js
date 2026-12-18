import { openAsBlob } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'
import { randomBytes, createHash } from 'node:crypto'

const graph = 'https://graph.facebook.com/v27.0/'
const google = 'https://www.googleapis.com/youtube/v3/'
const tokenEndpoint = 'https://oauth2.googleapis.com/token'
const googleScopes = ['youtube.upload', 'youtube.readonly', 'yt-analytics.readonly'].map(
  (s) => 'https://www.googleapis.com/auth/' + s,
)
const params = (obj) => new URLSearchParams(obj)
const bearer = (token) => ({ Authorization: 'Bearer ' + token })
const query = (url, data, token) => request(url + '?' + params(data), { headers: bearer(token) })
const form = (url, data, token) =>
  request(url, { method: 'POST', body: params(data), headers: token ? bearer(token) : {} })
const day = (t) => new Date(t).toISOString().slice(0, 10)

async function request(url, options = {}, raw = false) {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(raw || options.body instanceof Blob ? 1800000 : 30000),
    redirect: 'error',
    ...options,
  })
  if (raw && res.ok) return res
  const result = await res.json().catch(() => ({}))
  if (!res.ok || result.error) {
    const reason = result.error?.message || result.error_description || result.error || res.statusText
    const error = new Error(
      ('API ' + res.status + ': ' + reason).replace(/[a-zA-Z0-9_-]{40,}/g, '[hidden]').slice(0, 280),
    )
    error.status = res.status
    throw error
  }
  return result
}

export function desktopClient(client) {
  const id = client?.client_id?.trim()
  if (!/^[\w-]+\.apps\.googleusercontent\.com$/.test(id))
    throw Error('Choose the JSON downloaded from Google Auth Platform → Clients → Desktop app.')
  return { client_id: id, ...(client.client_secret ? { client_secret: client.client_secret } : {}) }
}

export function googleLogin(config, redirect, analytics = false) {
  const client = desktopClient(config)
  const state = randomBytes(24).toString('hex')
  const verifier = randomBytes(40).toString('base64url')
  const url =
    'https://accounts.google.com/o/oauth2/v2/auth?' +
    params({
      client_id: client.client_id,
      redirect_uri: redirect,
      state,
      response_type: 'code',
      access_type: 'offline',
      prompt: 'consent',
      code_challenge_method: 'S256',
      code_challenge: createHash('sha256').update(verifier).digest('base64url'),
      scope: googleScopes.slice(0, analytics ? 3 : 2).join(' '),
    })
  return {
    url,
    state,
    verifier,
    redirect,
    analytics,
    ...client,
  }
}

export async function googleFinish({ client_id, client_secret, verifier, redirect, analytics }, code) {
  const t = await form(tokenEndpoint, {
    code,
    client_id,
    ...(client_secret ? { client_secret } : {}),
    redirect_uri: redirect,
    code_verifier: verifier,
    grant_type: 'authorization_code',
  })
  if (!t.refresh_token) throw Error('Google did not grant offline access. Reconnect the channel.')
  const granted = t.scope?.split(' ')
  if (granted && !googleScopes.slice(0, 2).every((scope) => granted.includes(scope)))
    throw Error('Allow YouTube uploads and permission to view your channel, then sign in again.')
  const data = await query(
    google + 'channels',
    { mine: true, part: 'snippet,contentDetails' },
    t.access_token,
  )
  const channel = data.items?.[0]
  if (!channel) throw Error('No channel found. Create a YouTube channel or choose its owner’s Google account.')
  return {
    id: channel.id,
    name: channel.snippet.title,
    playlist: channel.contentDetails.relatedPlaylists.uploads,
    client_id,
    client_secret,
    refresh_token: t.refresh_token,
    analytics: Boolean(analytics && (!granted || granted.includes(googleScopes[2]))),
  }
}

export async function instagramProfiles(token, method) {
  if (!token || /\s/.test(token)) throw Error('Enter the access token from Meta.')
  if (method === 'unified') {
    const assigned = await query(
      graph + 'me/assigned_instagram_accounts',
      { fields: 'id,username', limit: 100 },
      token,
    )
    if (!Array.isArray(assigned.data) || assigned.data.some(p => !p.id || !p.username))
      throw Error('Meta could not identify the shared profile. Review your Instagram permissions.')
    return assigned.data.map(p => ({ token, id: p.id, name:'@'+p.username, method }))
  }
  if (method !== 'page') throw Error('Choose an Instagram connection method.')
  const grants = await query(graph + 'me/permissions', { limit: 100 }, token)
  const granted = new Set(grants.data.filter((p) => p.status === 'granted').map((p) => p.permission))
  const missing = [
    'pages_show_list',
    'pages_read_engagement',
    'instagram_basic',
    'instagram_content_publish',
  ].filter((p) => !granted.has(p))
  if (missing.length)
    throw Error('Generate a new Facebook user token with the missing permissions: ' + missing.join(', '))
  const list = await query(
    graph + 'me/accounts',
    { fields: 'access_token,instagram_business_account{id,username}', limit: 100 },
    token,
  )
  const options = list.data
    .filter((p) => p.instagram_business_account)
    .map((p) => ({ ...p.instagram_business_account, pageToken: p.access_token }))
  if (options.some(p => !p.pageToken))
    throw Error(
      'No Page access token returned. Check your Page role and grant access to the linked Page.',
    )
  return options.map(p => ({token:p.pageToken, id:p.id,name:'@'+p.username,method,
    analytics:granted.has('instagram_manage_insights'),comments:granted.has('instagram_manage_comments')}))
}

export async function instagramLogin(token, id, method = 'page') {
  const options = await instagramProfiles(token,method)
  if (!id && options.length > 1)
    throw Error(
      'Multiple profiles. Enter the Instagram ID for ' +
        options.map((p) => p.name + ' (' + p.id + ')').join(', '),
    )
  const account = options.find((p) => !id || p.id === id)
  if (!account)
    throw Error(
      'No matching professional account. Check the shared Instagram profile, ID and permissions.',
    )
  return account
}

async function access(account) {
  if (account.token) return account.token
  if (account.expires > Date.now()) return account.access
  const { client_id, client_secret, refresh_token } = account
  const t = await form(tokenEndpoint, {
    client_id,
    ...(client_secret ? { client_secret } : {}),
    refresh_token,
    grant_type: 'refresh_token',
  })
  account.expires = Date.now() + (t.expires_in - 120) * 1000
  return (account.access = t.access_token)
}

async function uploadShort(token, post, blob, committing) {
  const url =
    'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status'
  const session = await request(
    url,
    {
      method: 'POST',
      headers: {
        ...bearer(token),
        'Content-Type': 'application/json',
        'X-Upload-Content-Length': String(blob.size),
        'X-Upload-Content-Type': blob.type,
      },
      body: JSON.stringify({
        snippet: { title: post.title, description: post.caption, categoryId: '22' },
        status: { privacyStatus: post.test ? 'private' : 'public', selfDeclaredMadeForKids: post.kids },
      }),
    },
    true,
  )
  const target = new URL(session.headers.get('location'))
  if (target.protocol !== 'https:' || !target.hostname.endsWith('.googleapis.com'))
    throw Error('Unexpected upload destination.')
  committing()
  const video = await request(target, {
    method: 'PUT',
    body: blob,
    headers: { ...bearer(token), 'Content-Type': blob.type },
  })
  if (post.test) {
    if (video.status?.privacyStatus !== 'private')
      throw Error('YouTube did not confirm private visibility. Check YouTube Studio immediately.')
    return {
      remote: video.id,
      notice: 'YouTube confirmed a private upload. Check processing in YouTube Studio.',
    }
  }
  if (video.status?.privacyStatus && video.status.privacyStatus !== 'public')
    return {
      remote: video.id,
      notice: 'YouTube accepted this video as ' + video.status.privacyStatus + '. Check YouTube Studio.',
    }
  return { remote: video.id }
}

async function uploadReel(account, token, post, blob, committing) {
  const data = { media_type: 'REELS', upload_type: 'resumable', caption: post.caption || post.title }
  if (post.kind === 'trial') data.trial_params = JSON.stringify({ graduation_strategy: 'MANUAL' })
  else data.share_to_feed = 'true'
  const { id } = await form(graph + account.id + '/media', data, token)
  if (!id) throw Error('Instagram did not create an upload session.')
  await request('https://rupload.facebook.com/ig-api-upload/v27.0/' + id, {
    method: 'POST',
    body: blob,
    headers: {
      Authorization: 'OAuth ' + token,
      offset: '0',
      file_size: String(blob.size),
      'Content-Type': 'application/octet-stream',
    },
  })
  for (let i = 0; i < 60; i++) {
    const status = await query(graph + id, { fields: 'status_code,status' }, token)
    if (status.status_code === 'FINISHED') {
      if (post.test)
        return {
          remote: id,
          notice: 'Instagram processed the sample. The container will expire without publication.',
        }
      committing()
      const result = await form(graph + account.id + '/media_publish', { creation_id: id }, token)
      return { remote: result.id }
    }
    if (['ERROR', 'EXPIRED'].includes(status.status_code))
      throw Error(status.status || 'Instagram processing failed.')
    await sleep(10000)
  }
  throw Error('Instagram is still processing after 10 minutes. Check the file format.')
}

export async function publish(account, post, path, committing) {
  const token = await access(account)
  const blob = await openAsBlob(path, {
    type: path.endsWith('.mov') ? 'video/quicktime' : 'video/mp4',
  })
  return post.kind === 'youtube'
    ? uploadShort(token, post, blob, committing)
    : uploadReel(account, token, post, blob, committing)
}

export async function recent(network, account) {
  const token = await access(account)
  if (network === 'instagram') {
    const r = await query(
      graph + account.id + '/media',
      { fields: 'id,caption,media_product_type,timestamp', limit: 25 },
      token,
    )
    return r.data
      .filter((x) => x.media_product_type === 'REELS')
      .map((x) => ({
        kind: 'instagram',
        remote: x.id,
        title: x.caption?.slice(0, 100) || 'Untitled Reel',
        published: Date.parse(x.timestamp),
      }))
  }
  const r = await query(
    google + 'playlistItems',
    { part: 'contentDetails', playlistId: account.playlist, maxResults: 25 },
    token,
  )
  if (!r.items.length) return []
  const videos = await query(
    google + 'videos',
    {
      part: 'snippet,contentDetails,status',
      id: r.items.map((x) => x.contentDetails.videoId).join(','),
    },
    token,
  )
  return videos.items
    .filter((v) => {
      const m = /^PT(?:(\d+)M)?(?:(\d+)S)?$/.exec(v.contentDetails.duration)
      return (
        v.status.privacyStatus === 'public' && m && Number(m[1] || 0) * 60 + Number(m[2] || 0) <= 180
      )
    })
    .map((x) => ({
      kind: 'youtube',
      remote: x.id,
      title: x.snippet.title,
      published: Date.parse(x.snippet.publishedAt),
    }))
}

export async function metrics(account, post) {
  const token = await access(account)
  const id = post.remote
  const notes = []
  const optional = async (name, promise) => {
    try {
      return await promise
    } catch (e) {
      notes.push(name + ' unavailable (' + (e.status || 'network') + ')')
    }
  }
  if (post.kind === 'youtube') {
    const data = await query(google + 'videos', { part: 'statistics,status', id }, token)
    const v = data.items?.[0]
    if (!v) throw Error('YouTube video unavailable.')
    const s = v.statistics
    const [stats, threads] = await Promise.all([
      account.analytics === false ? null : optional(
        'Watch data',
        query(
          'https://youtubeanalytics.googleapis.com/v2/reports',
          {
            ids: 'channel==MINE',
            startDate: day(post.published - 86400000),
            endDate: day(Date.now()),
            metrics: 'averageViewDuration,shares,subscribersGained',
            filters: 'video==' + id,
          },
          token,
        ),
      ),
      optional(
        'Comments',
        query(
          google + 'commentThreads',
          { part: 'snippet', videoId: id, order: 'time', textFormat: 'plainText', maxResults: 10 },
          token,
        ),
      ),
    ])
    const [watch, shares, gained] = stats?.rows?.[0] || []
    return {
      views: +s.viewCount,
      likes: s.likeCount == null ? null : +s.likeCount,
      comments: s.commentCount == null ? null : +s.commentCount,
      watch,
      shares,
      gained,
      visibility: v.status?.privacyStatus,
      processing: v.status?.uploadStatus,
      notes,
      recent: threads?.items?.map((x) => {
        const c = x.snippet.topLevelComment.snippet
        return { author: c.authorDisplayName, text: c.textDisplay }
      }),
    }
  }
  const v = await query(graph + id, { fields: 'like_count,comments_count,permalink' }, token)
  const [stats, threads] = await Promise.all([
    account.analytics === false ? null : optional(
      'Insights',
      query(
        graph + id + '/insights',
        { metric: 'views,reach,saved,shares,ig_reels_avg_watch_time' },
        token,
      ),
    ),
    account.comments === false ? null : optional(
      'Comments',
      query(graph + id + '/comments', { fields: 'username,text,timestamp', limit: 10 }, token),
    ),
  ])
  const values = Object.fromEntries(
    (stats?.data || []).map((x) => [x.name, x.values?.[0]?.value ?? x.total_value?.value]),
  )
  return {
    views: values.views,
    reach: values.reach,
    likes: v.like_count,
    comments: v.comments_count,
    saves: values.saved,
    shares: values.shares,
    link: v.permalink,
    notes,
    watch: values.ig_reels_avg_watch_time == null ? undefined : values.ig_reels_avg_watch_time / 1000,
    recent: threads?.data?.map((c) => ({ author: c.username, text: c.text })),
  }
}
