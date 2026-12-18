export const hour = 3600000
export const network = (kind) => (kind === 'youtube' ? 'youtube' : 'instagram')
export const kinds = ['youtube', 'instagram', 'trial']

// Compare medians within one format, prioritizing comparable first-day samples.
export function recommend(kind, posts, now = Date.now()) {
  const samples = posts.filter(
    (p) =>
      p.kind === kind && p.status === 'published' && now - p.published < 90 * 24 * hour && p.metrics,
  )
  const mature = samples.filter((p) => p.firstDay != null)
  const firstDayHours = mature.map((p) => new Date(p.published).getHours())
  const useDay =
    mature.length >= 6 &&
    new Set(firstDayHours.filter((h) => firstDayHours.filter((n) => n === h).length >= 2)).size >= 2
  const buckets = new Map()
  for (const p of useDay ? mature : samples) {
    const age = (now - p.published) / hour
    if (!useDay && age < 24) continue
    const score = useDay ? p.firstDay : (p.metrics.reach ?? p.metrics.views)
    if (score == null) continue
    const h = new Date(p.published).getHours()
    if (!buckets.has(h)) buckets.set(h, [])
    buckets.get(h).push(score)
  }
  const ranks = []
  for (const [h, scores] of buckets) {
    if (scores.length < 2) continue
    scores.sort((a, b) => a - b)
    const i = Math.floor(scores.length / 2)
    ranks.push({ h, score: (scores[i] + scores[scores.length - 1 - i]) / 2, count: scores.length })
  }
  ranks.sort((a, b) => b.score - a.score || b.count - a.count)
  const learned = ranks.length >= 2 && ranks[0].score > 0
  const baseline = kind === 'trial' ? 9 : 18
  const explore = !learned && ranks.length === 1 && ranks[0].h === baseline
  return {
    time: learned ? ranks[0].h : explore ? (baseline === 18 ? 9 : 18) : baseline,
    basis: learned ? (useDay ? 'first day' : 'history') : explore ? 'testing' : 'default',
    count: learned ? ranks.reduce((n, r) => n + r.count, 0) : 0,
  }
}

export function suggestions(posts, accounts, now = Date.now()) {
  return Object.fromEntries(
    kinds.map((kind) => {
      const relevant = posts.filter((p) => p.account === accounts[network(kind)]?.id)
      const rec = recommend(kind, relevant, now)
      const date = new Date(now)
      date.setHours(rec.time, 0, 0, 0)
      const taken = new Set(
        posts
          .filter((p) => !p.test && p.kind === kind && ['scheduled', 'uploading'].includes(p.status))
          .map((p) => new Date(p.at).toDateString()),
      )
      while (date.getTime() <= now + 60000 || taken.has(date.toDateString())) {
        date.setDate(date.getDate() + 1)
      }
      return [kind, { ...rec, at: date.getTime() }]
    }),
  )
}

export function capture(post, metrics, now) {
  post.metrics = metrics
  post.checked = now
  const age = (now - post.published) / hour
  if (age >= 24 && age < 36) post.firstDay ??= metrics.reach ?? metrics.views
}
