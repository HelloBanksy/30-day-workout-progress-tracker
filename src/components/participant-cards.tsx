import { useState } from "react"
import { Check, ChevronDown, Flame, Pencil, Trash2, UserCheck } from "lucide-react"

import { GoalInput } from "@/components/goal-input"
import { RemoveDialog } from "@/components/remove-dialog"
import { RenameDialog } from "@/components/rename-dialog"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { DAYS, currentStreak, dayDate, initials, type Challenge, type Participant } from "@/lib/challenge"
import { cn } from "@/lib/utils"

const dateFmt = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "short", day: "numeric" })
const monthFmt = new Intl.DateTimeFormat(undefined, { month: "short" })
const weekdayFmt = new Intl.DateTimeFormat(undefined, { weekday: "narrow" })
const dayIndexes = Array.from({ length: DAYS }, (_, i) => i)

/** First day of the week for the device's locale: 0 = Sunday … 6 = Saturday. */
function firstWeekday(): number {
  try {
    const locale = new Intl.Locale(navigator.language) as Intl.Locale & {
      getWeekInfo?: () => { firstDay: number }
      weekInfo?: { firstDay: number }
    }
    const info = locale.getWeekInfo?.() ?? locale.weekInfo
    if (info) return info.firstDay % 7
  } catch {
    // Unsupported: fall through to Monday.
  }
  return 1
}

const weekStart = firstWeekday()
// 4 Jan 2026 is a Sunday.
const weekdayLabels = Array.from({ length: 7 }, (_, i) => weekdayFmt.format(new Date(2026, 0, 4 + weekStart + i)))

/** Phone layout: one card per participant, with a one-tap button for today and a month-style calendar. */
export function ParticipantCards(props: {
  challenge: Challenge
  today: number
  me: string | null
  onSetMe: (id: string | null) => void
  onSetDay: (id: string, day: number, done: boolean) => void
  onRename: (id: string, name: string) => void
  onSetGoal: (id: string, goal: string) => void
  onRemove: (id: string) => void
}) {
  const { challenge, me } = props
  const knownMe = challenge.participants.some((p) => p.id === me) ? me : null
  const ordered = [...challenge.participants].sort((a, b) => Number(b.id === knownMe) - Number(a.id === knownMe))

  return (
    <div className="flex flex-col gap-3">
      {!knownMe && (
        <p className="px-1 text-sm text-muted-foreground">
          Open your name and tap “This is me” to keep your card on top.
        </p>
      )}
      {ordered.map((p) => (
        <ParticipantCard
          key={p.id}
          participant={p}
          done={challenge.done[p.id] ?? []}
          startDate={challenge.startDate}
          today={props.today}
          isMe={p.id === knownMe}
          onSetMe={(isMe) => props.onSetMe(isMe ? p.id : null)}
          onSetDay={(day, done) => props.onSetDay(p.id, day, done)}
          onRename={(name) => props.onRename(p.id, name)}
          onSetGoal={(goal) => props.onSetGoal(p.id, goal)}
          onRemove={() => props.onRemove(p.id)}
        />
      ))}
    </div>
  )
}

function ParticipantCard(props: {
  participant: Participant
  done: number[]
  startDate: string
  today: number
  isMe: boolean
  onSetMe: (isMe: boolean) => void
  onSetDay: (day: number, done: boolean) => void
  onRename: (name: string) => void
  onSetGoal: (goal: string) => void
  onRemove: () => void
}) {
  const { participant: p, done, startDate, today, isMe } = props
  const [open, setOpen] = useState(isMe)
  const doneSet = new Set(done)
  const streak = currentStreak(done, today)
  const isActive = today >= 0 && today < DAYS
  const doneToday = doneSet.has(today)
  const leadingBlanks = (dayDate(startDate, 0).getDay() - weekStart + 7) % 7

  return (
    <div className={cn("overflow-hidden rounded-xl border bg-card text-card-foreground shadow-sm", isMe && "border-primary/40")}>
      <div className="flex items-center gap-2 p-3">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="flex min-w-0 flex-1 items-center gap-3 rounded-md text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <Avatar className="size-10">
            <AvatarFallback className="text-sm font-medium text-white" style={{ backgroundColor: p.color }}>
              {initials(p.name)}
            </AvatarFallback>
          </Avatar>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2">
              <span className="truncate font-medium">{p.name}</span>
              {isMe && <Badge variant="secondary">You</Badge>}
            </span>
            {p.goal && <span className="block truncate text-xs text-muted-foreground">Goal: {p.goal}</span>}
            <span className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
              <span className="tabular-nums">
                {done.length}/{DAYS}
              </span>
              {streak > 1 && (
                <span className="flex items-center gap-0.5">
                  <Flame className="size-3 text-orange-500" />
                  {streak}-day streak
                </span>
              )}
            </span>
            <Progress value={(done.length / DAYS) * 100} className="mt-1.5 h-1" />
          </span>
          <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
        </button>
        {isActive && (
          <button
            type="button"
            aria-pressed={doneToday}
            aria-label={`${p.name}, today`}
            onClick={() => props.onSetDay(today, !doneToday)}
            className={cn(
              "flex h-11 w-24 shrink-0 items-center justify-center gap-1.5 rounded-full border text-sm font-medium transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-95",
              doneToday ? "border-transparent text-white" : "border-primary bg-background",
            )}
            style={doneToday ? { backgroundColor: p.color } : undefined}
          >
            {doneToday ? (
              <>
                <Check className="size-4" strokeWidth={3} />
                Done
              </>
            ) : (
              "Today"
            )}
          </button>
        )}
      </div>

      {open && (
        <div className="border-t p-3">
          <GoalInput name={p.name} value={p.goal} onCommit={props.onSetGoal} className="mb-3" />
          <div className="grid grid-cols-7 gap-1">
            {weekdayLabels.map((label, i) => (
              <div key={i} className="pb-1 text-center text-xs text-muted-foreground">
                {label}
              </div>
            ))}
            {Array.from({ length: leadingBlanks }, (_, i) => (
              <div key={`blank-${i}`} />
            ))}
            {dayIndexes.map((i) => {
              const date = dayDate(startDate, i)
              const isDone = doneSet.has(i)
              const isFuture = i > today
              return (
                <button
                  key={i}
                  type="button"
                  disabled={isFuture}
                  aria-pressed={isDone}
                  aria-label={`${p.name}, ${dateFmt.format(date)}`}
                  onClick={() => props.onSetDay(i, !isDone)}
                  className={cn(
                    "relative flex aspect-square flex-col items-center justify-center rounded-lg border text-sm tabular-nums transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                    isDone ? "border-transparent font-medium text-white" : "bg-muted/40",
                    isFuture && "border-dashed bg-transparent text-muted-foreground opacity-50",
                    i === today && "ring-2 ring-primary ring-offset-1 ring-offset-card",
                  )}
                  style={isDone ? { backgroundColor: p.color } : undefined}
                >
                  {(i === 0 || date.getDate() === 1) && (
                    <span className="absolute top-0.5 text-[9px] leading-none opacity-80">{monthFmt.format(date)}</span>
                  )}
                  {date.getDate()}
                </button>
              )
            })}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button variant={isMe ? "secondary" : "outline"} size="sm" onClick={() => props.onSetMe(!isMe)}>
              <UserCheck className="size-4" />
              {isMe ? "Not me" : "This is me"}
            </Button>
            <RenameDialog name={p.name} onRename={props.onRename}>
              <Button variant="outline" size="sm">
                <Pencil className="size-4" />
                Rename
              </Button>
            </RenameDialog>
            <RemoveDialog name={p.name} onRemove={props.onRemove}>
              <Button variant="ghost" size="sm" className="ml-auto text-muted-foreground">
                <Trash2 className="size-4" />
                Remove
              </Button>
            </RemoveDialog>
          </div>
        </div>
      )}
    </div>
  )
}
