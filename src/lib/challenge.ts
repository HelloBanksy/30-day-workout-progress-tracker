import { useCallback, useEffect, useRef, useState } from "react"

export const DAYS = 30

export type Participant = { id: string; name: string; goal: string; color: string }

export type Challenge = {
  title: string
  /** Local date of day 1, as YYYY-MM-DD. */
  startDate: string
  participants: Participant[]
  /** participant id -> list of completed day indexes (0-based). */
  done: Record<string, number[]>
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

async function api(path: string, method = "GET", body?: unknown): Promise<Challenge> {
  const res = await fetch(`/api${path}`, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!res.ok) {
    const message = await res.json().then((j) => j.error, () => null)
    throw new Error(message ?? `Request failed (${res.status})`)
  }
  return res.json()
}

/**
 * The shared challenge, kept on the server. Changes are applied locally straight away,
 * sent to the server, and pushed to every other open device over an event stream.
 */
export function useChallenge() {
  const [challenge, setChallenge] = useState<Challenge | null>(null)
  const [error, setError] = useState<string | null>(null)
  // Responses can arrive out of order; only the newest request may set state.
  const latest = useRef(0)

  const run = useCallback((request: () => Promise<Challenge>, optimistic?: (c: Challenge) => Challenge) => {
    const id = ++latest.current
    if (optimistic) setChallenge((c) => c && optimistic(c))
    request().then(
      (next) => {
        if (id !== latest.current) return
        setChallenge(next)
        setError(null)
      },
      (e: Error) => {
        if (id !== latest.current) return
        setError(e.message === "Failed to fetch" ? "Can't reach the server. Retrying…" : e.message)
        // Drop the optimistic change by reloading what the server really has.
        if (optimistic) api("/challenge").then((c) => id === latest.current && setChallenge(c), () => {})
      },
    )
  }, [])

  useEffect(() => {
    const refresh = () => run(() => api("/challenge"))
    refresh()
    const events = new EventSource("/api/events")
    events.onmessage = refresh
    // Fires on every (re)connect, so changes missed while offline are picked up.
    events.onopen = refresh
    events.onerror = () => setError("Can't reach the server. Retrying…")
    const onVisible = () => document.visibilityState === "visible" && refresh()
    document.addEventListener("visibilitychange", onVisible)
    return () => {
      events.close()
      document.removeEventListener("visibilitychange", onVisible)
    }
  }, [run])

  return {
    challenge,
    error,
    setTitle: (title: string) => run(() => api("/challenge", "PATCH", { title }), (c) => ({ ...c, title })),
    setStartDate: (startDate: string) =>
      run(() => api("/challenge", "PATCH", { startDate }), (c) => ({ ...c, startDate })),
    addParticipant: (name: string) => run(() => api("/participants", "POST", { name })),
    renameParticipant: (id: string, name: string) =>
      run(
        () => api(`/participants/${id}`, "PATCH", { name }),
        (c) => ({ ...c, participants: c.participants.map((p) => (p.id === id ? { ...p, name } : p)) }),
      ),
    setGoal: (id: string, goal: string) =>
      run(
        () => api(`/participants/${id}`, "PATCH", { goal }),
        (c) => ({ ...c, participants: c.participants.map((p) => (p.id === id ? { ...p, goal } : p)) }),
      ),
    removeParticipant: (id: string) =>
      run(
        () => api(`/participants/${id}`, "DELETE"),
        (c) => ({ ...c, participants: c.participants.filter((p) => p.id !== id) }),
      ),
    setDay: (id: string, day: number, done: boolean) =>
      run(
        () => api(`/participants/${id}/days/${day}`, "PUT", { done }),
        (c) => {
          const days = (c.done[id] ?? []).filter((d) => d !== day)
          return { ...c, done: { ...c.done, [id]: done ? [...days, day] : days } }
        },
      ),
    reset: () => run(() => api("/reset", "POST"), (c) => ({ ...c, done: {} })),
  }
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("")
}

const ME_KEY = "workout-tracker:me"

/** Which participant this device belongs to. Kept on the device only. */
export function useMe() {
  const [me, setMeState] = useState<string | null>(() => {
    try {
      return localStorage.getItem(ME_KEY)
    } catch {
      return null
    }
  })
  const setMe = useCallback((id: string | null) => {
    setMeState(id)
    try {
      if (id) localStorage.setItem(ME_KEY, id)
      else localStorage.removeItem(ME_KEY)
    } catch {
      // Storage blocked: remember for this visit only.
    }
  }, [])
  return [me, setMe] as const
}
