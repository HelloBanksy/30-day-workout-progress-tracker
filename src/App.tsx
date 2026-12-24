import { useState, type FormEvent } from "react"
import { CalendarDays, Check, Flame, Pencil, Plus, RotateCcw, Settings, Trash2, Trophy, Users } from "lucide-react"

import { GoalInput } from "@/components/goal-input"
import { ParticipantCards } from "@/components/participant-cards"
import { RemoveDialog } from "@/components/remove-dialog"
import { RenameDialog } from "@/components/rename-dialog"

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
import { DAYS, currentStreak, dayDate, initials, todayIndex, useChallenge, useMe, type Participant } from "@/lib/challenge"
import { cn } from "@/lib/utils"

const weekdayFmt = new Intl.DateTimeFormat(undefined, { weekday: "narrow" })
const dateFmt = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "short", day: "numeric" })
const dayIndexes = Array.from({ length: DAYS }, (_, i) => i)

export default function App() {
  const { challenge, error, setTitle, setStartDate, addParticipant, renameParticipant, setGoal, removeParticipant, setDay, reset } = useChallenge()
  const [me, setMe] = useMe()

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
        <header className="flex items-center justify-between gap-2 md:flex-wrap md:items-end md:gap-4">
          <div className="min-w-0 flex-1">
            <TitleInput value={challenge.title} onCommit={setTitle} />
            <p className="text-sm text-muted-foreground">{status}</p>
          </div>
          <div className="hidden flex-wrap items-end gap-2 md:flex">
            <StartDateField id="start-date" value={startDate} onChange={setStartDate} />
            <ResetDialog onReset={reset} disabled={totalDone === 0} />
            <AddParticipantDialog onAdd={addParticipant} />
          </div>
          <div className="flex gap-2 md:hidden">
            <Dialog>
              <DialogTrigger asChild>
                <Button variant="outline" size="icon" className="size-11" aria-label="Challenge settings">
                  <Settings className="size-5" />
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Challenge settings</DialogTitle>
                  <DialogDescription>These apply to everyone in the challenge.</DialogDescription>
                </DialogHeader>
                <StartDateField id="start-date-mobile" value={startDate} onChange={setStartDate} />
                <ResetDialog onReset={reset} disabled={totalDone === 0} />
              </DialogContent>
            </Dialog>
            <AddParticipantDialog onAdd={addParticipant} compact />
          </div>
        </header>

        <section className="grid grid-cols-3 gap-2 md:gap-4">
          <StatCard
            icon={<CalendarDays className="size-4" />}
            label="Progress"
            value={`${elapsed} / ${DAYS}`}
            hint="days"
          >
            <Progress value={(elapsed / DAYS) * 100} className="mt-2 h-1.5 md:mt-3 md:h-2" />
          </StatCard>
          <StatCard
            icon={<Users className="size-4" />}
            label="Team"
            value={`${teamRate}%`}
            hint={`${totalDone} of ${possible} logged`}
          />
          <StatCard
            icon={<Trophy className="size-4" />}
            label="Leader"
            value={leader && leaderCount > 0 ? leader.name : "—"}
            hint={leader && leaderCount > 0 ? `${leaderCount} workouts` : "No workouts logged yet"}
          />
        </section>

        {participants.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed px-4 py-12 text-center">
            <Users className="size-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">No participants yet. Add the first one to get started.</p>
            <AddParticipantDialog onAdd={addParticipant} />
          </div>
        ) : (
          <>
            <div className="md:hidden">
              <ParticipantCards
                challenge={challenge}
                today={today}
                me={me}
                onSetMe={setMe}
                onSetDay={setDay}
                onRename={renameParticipant}
                onSetGoal={setGoal}
                onRemove={removeParticipant}
              />
            </div>
            <Card className="hidden md:flex">
              <CardHeader>
                <CardTitle>Calendar</CardTitle>
                <CardDescription>
                  Click a day to mark a workout done. Changes show up on everyone's device straight away.
                </CardDescription>
              </CardHeader>
              <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full border-separate border-spacing-x-0.5 border-spacing-y-1 text-sm">
                  <thead>
                    <tr>
                      <th className="sticky left-0 z-10 w-px bg-card text-left font-medium text-muted-foreground">
                        Participant
                      </th>
                      <th className="w-40 pr-2 text-left font-medium text-muted-foreground">Goal</th>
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
                        onRename={(name) => renameParticipant(p.id, name)}
                        onSetGoal={(goal) => setGoal(p.id, goal)}
                        onRemove={() => removeParticipant(p.id)}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
              </CardContent>
            </Card>
          </>
        )}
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
      className="h-auto border-transparent px-0 text-xl font-semibold tracking-tight shadow-none hover:border-input focus-visible:px-2 md:text-3xl dark:bg-transparent"
    />
  )
}

function StartDateField(props: { id: string; value: string; onChange: (date: string) => void }) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={props.id} className="text-xs text-muted-foreground">
        Start date
      </Label>
      <Input
        id={props.id}
        type="date"
        value={props.value}
        onChange={(e) => e.target.value && props.onChange(e.target.value)}
        className="md:w-40"
      />
    </div>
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
    <Card className="py-3 md:py-6">
      <CardContent className="px-3 md:px-6">
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground md:gap-2 md:text-sm">
          {props.icon}
          <span className="truncate">{props.label}</span>
        </div>
        <div className="mt-1 truncate text-lg font-semibold md:text-2xl">{props.value}</div>
        {props.hint && <p className="truncate text-xs text-muted-foreground">{props.hint}</p>}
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
  onRename: (name: string) => void
  onSetGoal: (goal: string) => void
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
      <td className="pr-2">
        <GoalInput
          name={p.name}
          value={p.goal}
          onCommit={props.onSetGoal}
          className="h-8 min-w-28 border-transparent px-2 shadow-none hover:border-input dark:bg-transparent"
        />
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
      <td className="whitespace-nowrap">
        <RenameDialog name={p.name} onRename={props.onRename}>
          <Button variant="ghost" size="icon" className="size-8 text-muted-foreground" aria-label={`Rename ${p.name}`}>
            <Pencil className="size-4" />
          </Button>
        </RenameDialog>
        <RemoveDialog name={p.name} onRemove={props.onRemove}>
          <Button variant="ghost" size="icon" className="size-8 text-muted-foreground" aria-label={`Remove ${p.name}`}>
            <Trash2 className="size-4" />
          </Button>
        </RemoveDialog>
      </td>
    </tr>
  )
}

function AddParticipantDialog({ onAdd, compact }: { onAdd: (name: string) => void; compact?: boolean }) {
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
        {compact ? (
          <Button size="icon" className="size-11" aria-label="Add participant">
            <Plus className="size-5" />
          </Button>
        ) : (
          <Button>
            <Plus className="size-4" />
            Add participant
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Add participant</DialogTitle>
            <DialogDescription>They'll get their own 30-day calendar.</DialogDescription>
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
