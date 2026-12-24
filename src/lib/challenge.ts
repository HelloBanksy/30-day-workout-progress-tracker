import { useEffect, useState } from "react"

export const DAYS = 30

export type Participant = { id: string; name: string; color: string }

export type Challenge = {
  title: string
  /** Local date of day 1, as YYYY-MM-DD. */
  startDate: string
  participants: Participant[]
  /** participant id -> list of completed day indexes (0-based). */
  done: Record<string, number[]>
}

const STORAGE_KEY = "workout-tracker:v1"

const COLORS = [
  "#2563eb", "#db2777", "#16a34a", "#ea580c", "#7c3aed",
  "#0891b2", "#ca8a04", "#dc2626", "#4f46e5", "#0d9488",
]

export function toISODate(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return `${d.getFullYear()}-${m}-${day}`
}

export function parseISODate(s: string): Date {
  const [y, m, d] = s.split("-").map(Number)
  return new Date(y, m - 1, d)
}

export function dayDate(startDate: string, index: number): Date {
  const d = parseISODate(startDate)
  d.setDate(d.getDate() + index)
  return d
}

/** 0-based index of today within the challenge; negative before it starts, >= DAYS after it ends. */
export function todayIndex(startDate: string, now = new Date()): number {
  const start = parseISODate(startDate)
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.round((today.getTime() - start.getTime()) / 86_400_000)
}

/** Consecutive completed days ending at the most recent day that could count. */
export function currentStreak(done: number[], today: number): number {
  const set = new Set(done)
  let i = Math.min(today, DAYS - 1)
  // Today not being logged yet doesn't break a streak.
  if (!set.has(i)) i -= 1
  let streak = 0
  while (i >= 0 && set.has(i)) {
    streak += 1
    i -= 1
  }
  return streak
}

function defaultChallenge(): Challenge {
  return { title: "30-Day Workout Challenge", startDate: toISODate(new Date()), participants: [], done: {} }
}

function load(): Challenge {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return { ...defaultChallenge(), ...JSON.parse(raw) }
  } catch {
    // Corrupt or unavailable storage: start fresh.
  }
  return defaultChallenge()
}

export function useChallenge() {
  const [challenge, setChallenge] = useState<Challenge>(load)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(challenge))
    } catch {
      // Storage full or blocked: keep working in memory.
    }
  }, [challenge])

  return {
    challenge,
    setTitle: (title: string) => setChallenge((c) => ({ ...c, title })),
    setStartDate: (startDate: string) => setChallenge((c) => ({ ...c, startDate })),
    addParticipant: (name: string) =>
      setChallenge((c) => ({
        ...c,
        participants: [
          ...c.participants,
          { id: crypto.randomUUID(), name, color: COLORS[c.participants.length % COLORS.length] },
        ],
      })),
    removeParticipant: (id: string) =>
      setChallenge((c) => {
        const done = { ...c.done }
        delete done[id]
        return { ...c, participants: c.participants.filter((p) => p.id !== id), done }
      }),
    toggleDay: (id: string, day: number) =>
      setChallenge((c) => {
        const days = c.done[id] ?? []
        const next = days.includes(day) ? days.filter((d) => d !== day) : [...days, day]
        return { ...c, done: { ...c.done, [id]: next } }
      }),
    reset: () => setChallenge((c) => ({ ...c, done: {} })),
  }
}
