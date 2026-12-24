// API + static file server. One deployment holds one shared challenge.
import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync } from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import express from 'express'

const DAYS = 30
const MAX_PARTICIPANTS = 200
const COLORS = [
  '#2563eb', '#db2777', '#16a34a', '#ea580c', '#7c3aed',
  '#0891b2', '#ca8a04', '#dc2626', '#4f46e5', '#0d9488',
  '#65a30d', '#c026d3', '#0284c7', '#b45309', '#475569', '#e11d48',
]

const root = path.resolve(import.meta.dirname, '..')
const dataDir = process.env.DATA_DIR ?? path.join(root, 'data')
mkdirSync(dataDir, { recursive: true })

const db = new DatabaseSync(path.join(dataDir, 'tracker.db'))
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS participants (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    color TEXT NOT NULL,
    position INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS checks (
    participant_id TEXT NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
    day INTEGER NOT NULL,
    PRIMARY KEY (participant_id, day)
  );
`)

// Databases created before goals existed need the column added.
if (!db.prepare('PRAGMA table_info(participants)').all().some((c) => c.name === 'goal')) {
  db.exec("ALTER TABLE participants ADD COLUMN goal TEXT NOT NULL DEFAULT ''")
}

function todayISO() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const setMeta = db.prepare('INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
const initMeta = db.prepare('INSERT OR IGNORE INTO meta (key, value) VALUES (?, ?)')
initMeta.run('title', '30-Day Workout Challenge')
initMeta.run('startDate', todayISO())

function readChallenge() {
  const meta = Object.fromEntries(db.prepare('SELECT key, value FROM meta').all().map((r) => [r.key, r.value]))
  const participants = db.prepare('SELECT id, name, goal, color FROM participants ORDER BY position').all()
  const done = Object.fromEntries(participants.map((p) => [p.id, []]))
  for (const row of db.prepare('SELECT participant_id, day FROM checks ORDER BY day').all()) {
    done[row.participant_id]?.push(row.day)
  }
  return { title: meta.title, startDate: meta.startDate, participants, done }
}

// Live updates: every open page holds an event stream and refetches when told something changed.
const streams = new Set()
function broadcast() {
  for (const res of streams) res.write('data: changed\n\n')
}
setInterval(() => {
  for (const res of streams) res.write(': ping\n\n')
}, 25_000).unref()

function isValidDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const d = new Date(`${s}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s
}

const app = express()
app.use(express.json({ limit: '10kb' }))

app.get('/api/health', (_req, res) => {
  res.json({ ok: true })
})

app.get('/api/challenge', (_req, res) => {
  res.json(readChallenge())
})

app.get('/api/events', (req, res) => {
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'X-Accel-Buffering': 'no' })
  res.flushHeaders()
  res.write(': connected\n\n')
  streams.add(res)
  req.on('close', () => streams.delete(res))
})

app.patch('/api/challenge', (req, res) => {
  const { title, startDate } = req.body ?? {}
  if (title !== undefined) {
    if (typeof title !== 'string' || title.length > 80) return res.status(400).json({ error: 'Invalid title' })
    setMeta.run('title', title)
  }
  if (startDate !== undefined) {
    if (!isValidDate(startDate)) return res.status(400).json({ error: 'Invalid start date' })
    setMeta.run('startDate', startDate)
  }
  broadcast()
  res.json(readChallenge())
})

app.post('/api/participants', (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : ''
  if (!name || name.length > 40) return res.status(400).json({ error: 'Name must be 1–40 characters' })
  const { count, next } = db.prepare('SELECT COUNT(*) AS count, COALESCE(MAX(position), -1) + 1 AS next FROM participants').get()
  if (count >= MAX_PARTICIPANTS) return res.status(400).json({ error: 'Participant limit reached' })
  db.prepare('INSERT INTO participants (id, name, color, position) VALUES (?, ?, ?, ?)')
    .run(randomUUID(), name, COLORS[next % COLORS.length], next)
  broadcast()
  res.status(201).json(readChallenge())
})

app.patch('/api/participants/:id', (req, res) => {
  const { name, goal } = req.body ?? {}
  if (name !== undefined && (typeof name !== 'string' || !name.trim() || name.trim().length > 40)) {
    return res.status(400).json({ error: 'Name must be 1–40 characters' })
  }
  if (goal !== undefined && (typeof goal !== 'string' || goal.trim().length > 80)) {
    return res.status(400).json({ error: 'Goal must be at most 80 characters' })
  }
  if (!db.prepare('SELECT 1 FROM participants WHERE id = ?').get(req.params.id)) {
    return res.status(404).json({ error: 'Participant not found' })
  }
  if (name !== undefined) db.prepare('UPDATE participants SET name = ? WHERE id = ?').run(name.trim(), req.params.id)
  if (goal !== undefined) db.prepare('UPDATE participants SET goal = ? WHERE id = ?').run(goal.trim(), req.params.id)
  broadcast()
  res.json(readChallenge())
})

app.delete('/api/participants/:id', (req, res) => {
  db.prepare('DELETE FROM participants WHERE id = ?').run(req.params.id)
  broadcast()
  res.json(readChallenge())
})

app.put('/api/participants/:id/days/:day', (req, res) => {
  const day = Number(req.params.day)
  const done = req.body?.done
  if (!Number.isInteger(day) || day < 0 || day >= DAYS || typeof done !== 'boolean') {
    return res.status(400).json({ error: 'Invalid day' })
  }
  if (!db.prepare('SELECT 1 FROM participants WHERE id = ?').get(req.params.id)) {
    return res.status(404).json({ error: 'Participant not found' })
  }
  if (done) db.prepare('INSERT OR IGNORE INTO checks (participant_id, day) VALUES (?, ?)').run(req.params.id, day)
  else db.prepare('DELETE FROM checks WHERE participant_id = ? AND day = ?').run(req.params.id, day)
  broadcast()
  res.json(readChallenge())
})

app.post('/api/reset', (_req, res) => {
  db.exec('DELETE FROM checks')
  broadcast()
  res.json(readChallenge())
})

app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }))

// In production the same server also serves the built frontend.
const dist = path.join(root, 'dist')
if (existsSync(dist)) {
  app.use(express.static(dist))
  app.get('/{*path}', (_req, res) => res.sendFile(path.join(dist, 'index.html')))
}

const port = Number(process.env.PORT ?? 3001)
const server = app.listen(port, () => console.log(`Workout tracker listening on http://localhost:${port}`))

// Stop promptly when the container is told to, so redeploys don't wait for a kill timeout.
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    for (const res of streams) res.end()
    server.close(() => {
      db.close()
      process.exit(0)
    })
    server.closeIdleConnections()
  })
}
