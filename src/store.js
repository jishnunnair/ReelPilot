import { DatabaseSync } from 'node:sqlite'
import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { randomBytes, createCipheriv, createDecipheriv } from 'node:crypto'

export function openStore(dir) {
  const files = join(dir, 'videos')
  mkdirSync(files, { recursive: true, mode: 0o700 })
  // Existing installations keep using their original database in place.
  const legacy = join(dir, 'postwing.sqlite')
  const db = new DatabaseSync(existsSync(legacy) ? legacy : join(dir, 'reelpilot.sqlite'))
  db.exec('CREATE TABLE IF NOT EXISTS records (id TEXT PRIMARY KEY, value TEXT NOT NULL)')
  const put = db.prepare('INSERT OR REPLACE INTO records VALUES (?,?)')
  const read = db.prepare('SELECT value FROM records WHERE id=?')
  const keyPath = join(dir, 'local.key')
  if (!read.get('accounts')) {
    try {
      writeFileSync(keyPath, randomBytes(32), { flag: 'wx', mode: 0o600 })
    } catch (e) {
      if (e.code !== 'EEXIST') throw e
    }
  }
  const key = readFileSync(keyPath)
  function decode() {
    const entry = read.get('accounts')
    if (!entry) return {}
    const bytes = Buffer.from(entry.value, 'base64')
    const cipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(0, 12))
    cipher.setAuthTag(bytes.subarray(12, 28))
    return JSON.parse(Buffer.concat([cipher.update(bytes.subarray(28)), cipher.final()]))
  }
  // Keep app configuration separate from users' access grants, including on disconnect.
  const { googleConfig = {}, ...accounts } = decode()
  function saveAccounts() {
    const iv = randomBytes(12)
    const cipher = createCipheriv('aes-256-gcm', key, iv)
    const body = Buffer.concat([cipher.update(JSON.stringify({ ...accounts, googleConfig })), cipher.final()])
    put.run('accounts', Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64'))
  }
  const all = () =>
    db
      .prepare("SELECT value FROM records WHERE id!='accounts'")
      .all()
      .map((r) => JSON.parse(r.value))
  const save = (p) => put.run(p.id, JSON.stringify(p))
  function saveBatch(posts) {
    db.exec('BEGIN')
    try {
      posts.forEach(save)
      db.exec('COMMIT')
    } catch (e) {
      db.exec('ROLLBACK')
      throw e
    }
  }
  const video = (file) => join(files, file)
  function remove(id) {
    const post = all().find((p) => p.id === id)
    db.prepare('DELETE FROM records WHERE id=?').run(id)
    if (post?.file && !all().some((p) => p.file === post.file)) rmSync(video(post.file), { force: true })
  }
  for (const name of readdirSync(files)) {
    if (/^[0-9a-f-]{36}\.part$/.test(name)) rmSync(video(name))
  }
  return { accounts, googleConfig, saveAccounts, db, all, save, saveBatch, video, remove }
}
