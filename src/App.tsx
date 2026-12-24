import { useState, type FormEvent } from "react"
import { CalendarDays, Check, Flame, Plus, RotateCcw, Trash2, Trophy, Users } from "lucide-react"

import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { DAYS, currentStreak, dayDate, todayIndex, useChallenge, type Participant } from "@/lib/challenge"
import { cn } from "@/lib/utils"

const weekdayFmt = new Intl.DateTimeFormat(undefined, { weekday: "narrow" })
const dateFmt = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "short", day: "numeric" })
const dayIndexes = Array.from({ length: DAYS }, (_, i) => i)

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("")
}

export default function App() {
  const { challenge, error, setTitle, setStartDate, addParticipant, removeParticipant, setDay, reset } = useChallenge()

  if (!challenge) {
    return (
      <div className="flex min-h-svh items-center justify-center p-8 text-sm text-muted-foreground">
        {error ?? "Loading…"}
      </div>
    )
  }

  const { participants, done, startDate } = challenge

  const today = todayIndex(startDate)
  const elapsed = Math.max(0, Math.min(DAYS, today + 1))
  const totalDone = participants.reduce((sum, p) => sum + (done[p.id]?.length ?? 0), 0)
  const possible = participants.length * elapsed
  const teamRate = possible ? Math.round((totalDone / possible) * 100) : 0
  const leader = [...participants].sort((a, b) => (done[b.id]?.length ?? 0) - (done[a.id]?.length ?? 0))[0]
  const leaderCount = leader ? (done[leader.id]?.length ?? 0) : 0

  const status =
    today < 0
      ? `Starts in ${-today} day${today === -1 ? "" : "s"}`
      : today >= DAYS
        ? "Challenge complete"
        : `Day ${today + 1} of ${DAYS}`

  return (
    <TooltipProvider delayDuration={200}>
      <div className="mx-auto flex min-h-svh max-w-7xl flex-col gap-6 p-4 sm:p-8">
        {error && (
          <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </div>
        )}
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0 flex-1">
            <TitleInput value={challenge.title} onCommit={setTitle} />
            <p className="text-sm text-muted-foreground">{status}</p>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <div className="grid gap-1.5">
              <Label htmlFor="start-date" className="text-xs text-muted-foreground">
                Start date
              </Label>
              <Input
                id="start-date"
                type="date"
                value={startDate}
                onChange={(e) => e.target.value && setStartDate(e.target.value)}
                className="w-40"
              />
            </div>
            <ResetDialog onReset={reset} disabled={totalDone === 0} />
            <AddParticipantDialog onAdd={addParticipant} />
          </div>
        </header>

        <section className="grid gap-4 sm:grid-cols-3">
          <StatCard icon={<CalendarDays className="size-4" />} label="Progress" value={`${elapsed} / ${DAYS} days`}>
            <Progress value={(elapsed / DAYS) * 100} className="mt-3" />
          </StatCard>
          <StatCard
            icon={<Users className="size-4" />}
            label="Team completion"
            value={`${teamRate}%`}
            hint={`${totalDone} of ${possible} workouts logged`}
          />
          <StatCard
            icon={<Trophy className="size-4" />}
            label="Leader"
            value={leader && leaderCount > 0 ? leader.name : "—"}
            hint={leader && leaderCount > 0 ? `${leaderCount} workouts` : "No workouts logged yet"}
          />
        </section>

        <Card>
          <CardHeader>
            <CardTitle>Calendar</CardTitle>
            <CardDescription>Tap a day to mark a workout done. Changes show up on everyone's device straight away.</CardDescription>
          </CardHeader>
          <CardContent>
            {participants.length === 0 ? (
              <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed py-12 text-center">
                <Users className="size-8 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">No participants yet. Add the first one to get started.</p>
                <AddParticipantDialog onAdd={addParticipant} />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-separate border-spacing-x-0.5 border-spacing-y-1 text-sm">
                  <thead>
                    <tr>
                      <th className="sticky left-0 z-10 w-px bg-card text-left font-medium text-muted-foreground">
                        Participant
                      </th>
                      {dayIndexes.map((i) => {
                        const date = dayDate(startDate, i)
                        return (
                          <th key={i} className="min-w-6 px-0 font-normal" title={dateFmt.format(date)}>
                            <div
                              className={cn(
                                "flex flex-col items-center rounded-md py-1 text-[10px] leading-tight text-muted-foreground",
                                i === today && "bg-primary text-primary-foreground",
                              )}
                            >
                              <span>{weekdayFmt.format(date)}</span>
                              <span className="text-xs font-medium tabular-nums">{date.getDate()}</span>
                            </div>
                          </th>
                        )
                      })}
                      <th className="w-px pl-3 text-left font-medium text-muted-foreground">Total</th>
                      <th className="w-px" />
                    </tr>
                  </thead>
                  <tbody>
                    {participants.map((p) => (
                      <ParticipantRow
                        key={p.id}
                        participant={p}
                        done={done[p.id] ?? []}
                        today={today}
                        startDate={startDate}
                        onToggle={(day, isDone) => setDay(p.id, day, isDone)}
                        onRemove={() => removeParticipant(p.id)}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </TooltipProvider>
  )
}

/** Edits a local draft and saves on blur or Enter, so live updates never fight the cursor. */
function TitleInput({ value, onCommit }: { value: string; onCommit: (title: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null)

  function commit() {
    if (draft !== null && draft !== value) onCommit(draft)
    setDraft(null)
  }

  return (
    <Input
      aria-label="Challenge title"
      value={draft ?? value}
      maxLength={80}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      className="h-auto border-transparent px-0 text-2xl font-semibold tracking-tight shadow-none hover:border-input focus-visible:px-2 md:text-3xl dark:bg-transparent"
    />
  )
}

function StatCard(props: {
  icon: React.ReactNode
  label: string
  value: string
  hint?: string
  children?: React.ReactNode
}) {
  return (
    <Card>
      <CardContent>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          {props.icon}
          {props.label}
        </div>
        <div className="mt-1 truncate text-2xl font-semibold">{props.value}</div>
        {props.hint && <p className="text-xs text-muted-foreground">{props.hint}</p>}
        {props.children}
      </CardContent>
    </Card>
  )
}

function ParticipantRow(props: {
  participant: Participant
  done: number[]
  today: number
  startDate: string
  onToggle: (day: number, done: boolean) => void
  onRemove: () => void
}) {
  const { participant: p, done, today, startDate } = props
  const doneSet = new Set(done)
  const streak = currentStreak(done, today)

  return (
    <tr>
      <td className="sticky left-0 z-10 bg-card pr-3">
        <div className="flex items-center gap-2">
          <Avatar className="size-7">
            <AvatarFallback className="text-[11px] font-medium text-white" style={{ backgroundColor: p.color }}>
              {initials(p.name)}
            </AvatarFallback>
          </Avatar>
          <span className="max-w-32 truncate font-medium">{p.name}</span>
        </div>
      </td>
      {dayIndexes.map((i) => {
        const isDone = doneSet.has(i)
        const isFuture = i > today
        const label = `${p.name}, ${dateFmt.format(dayDate(startDate, i))}`
        return (
          <td key={i} className="p-0">
            <button
              type="button"
              disabled={isFuture}
              aria-pressed={isDone}
              aria-label={label}
              title={label}
              onClick={() => props.onToggle(i, !isDone)}
              className={cn(
                "flex h-8 w-full items-center justify-center rounded-md border transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                isDone ? "border-transparent text-white" : "bg-muted/40 hover:bg-accent",
                isFuture && "cursor-not-allowed border-dashed bg-transparent opacity-40 hover:bg-transparent",
                i === today && !isDone && "border-primary",
              )}
              style={isDone ? { backgroundColor: p.color } : undefined}
            >
              {isDone && <Check className="size-3.5" strokeWidth={3} />}
            </button>
          </td>
        )
      })}
      <td className="pl-3">
        <div className="flex items-center gap-2 whitespace-nowrap">
          <span className="w-12 font-medium tabular-nums">
            {done.length}/{DAYS}
          </span>
          {streak > 1 && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Badge variant="secondary" className="gap-1">
                  <Flame className="size-3 text-orange-500" />
                  {streak}
                </Badge>
              </TooltipTrigger>
              <TooltipContent>{streak}-day streak</TooltipContent>
            </Tooltip>
          )}
        </div>
      </td>
      <td>
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="ghost" size="icon" className="size-8 text-muted-foreground" aria-label={`Remove ${p.name}`}>
              <Trash2 className="size-4" />
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Remove {p.name}?</DialogTitle>
              <DialogDescription>Their logged workouts will be deleted. This can't be undone.</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline">Cancel</Button>
              </DialogClose>
              <Button variant="destructive" onClick={props.onRemove}>
                Remove
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </td>
    </tr>
  )
}

function AddParticipantDialog({ onAdd }: { onAdd: (name: string) => void }) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState("")

  function submit(e: FormEvent) {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) return
    onAdd(trimmed)
    setName("")
    setOpen(false)
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="size-4" />
          Add participant
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Add participant</DialogTitle>
            <DialogDescription>They'll get their own row in the 30-day calendar.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <Label htmlFor="participant-name">Name</Label>
            <Input
              id="participant-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Alex"
              maxLength={40}
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={!name.trim()}>
              Add
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function ResetDialog({ onReset, disabled }: { onReset: () => void; disabled: boolean }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" disabled={disabled}>
          <RotateCcw className="size-4" />
          Reset
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Clear all logged workouts?</DialogTitle>
          <DialogDescription>Participants stay, but every checked day is cleared. This can't be undone.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          <DialogClose asChild>
            <Button variant="destructive" onClick={onReset}>
              Clear workouts
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
