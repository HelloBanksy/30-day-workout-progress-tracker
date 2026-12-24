import { useState } from "react"

import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

/** Edits a local draft and saves on blur or Enter, so live updates never fight the cursor. */
export function GoalInput(props: { name: string; value: string; onCommit: (goal: string) => void; className?: string }) {
  const [draft, setDraft] = useState<string | null>(null)

  function commit() {
    const next = draft?.trim()
    if (next !== undefined && next !== props.value) props.onCommit(next)
    setDraft(null)
  }

  return (
    <Input
      aria-label={`Goal for ${props.name}`}
      placeholder="Add a goal…"
      title={props.value || undefined}
      value={draft ?? props.value}
      maxLength={80}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      className={cn(props.className)}
    />
  )
}
