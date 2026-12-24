import { useState, type FormEvent, type ReactNode } from "react"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export function RenameDialog(props: { name: string; onRename: (name: string) => void; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(props.name)
  const trimmed = draft.trim()

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!trimmed) return
    if (trimmed !== props.name) props.onRename(trimmed)
    setOpen(false)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) setDraft(props.name)
        setOpen(next)
      }}
    >
      <DialogTrigger asChild>{props.children}</DialogTrigger>
      <DialogContent>
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Rename participant</DialogTitle>
          </DialogHeader>
          <div className="grid gap-2">
            <Label htmlFor="rename-participant">Name</Label>
            <Input
              id="rename-participant"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onFocus={(e) => e.target.select()}
              maxLength={40}
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={!trimmed}>
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
