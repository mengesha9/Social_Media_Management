"use client"

import * as React from "react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { uploadManualCandidatesAction } from "./actions"

type Props = {
  agentId: string
}

export default function ManualUploadModal({ agentId }: Props) {
  const [open, setOpen] = React.useState(false)
  const [handlesText, setHandlesText] = React.useState("")
  const [userIdsText, setUserIdsText] = React.useState("")
  const [label, setLabel] = React.useState("")
  const [loading, setLoading] = React.useState(false)
  const [result, setResult] = React.useState<string | null>(null)
  const [fileInfo, setFileInfo] = React.useState<string | null>(null)
  const fileInputRef = React.useRef<HTMLInputElement | null>(null)

  React.useEffect(() => {
    if (!open) {
      setHandlesText("")
      setUserIdsText("")
      setLabel("")
      setResult(null)
      setFileInfo(null)
    }
  }, [open])

  function parseCsv(text: string): {
    usernames: string[]
    userIds: string[]
    labelFromCsv?: string
  } {
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0)
    if (lines.length === 0) {
      return { usernames: [], userIds: [] }
    }

    // Determine if first line is a header
    const first = lines[0]
    const firstParts = first.split(",").map((p) => p.trim().replace(/^"|"$/g, ""))
    const headerLooksLikeHeader = firstParts.some((p) =>
      ["username", "user_id", "label", "notes"].includes(p.toLowerCase()),
    )

    let startIdx = 0
    let colIndex: Record<string, number> = {}
    if (headerLooksLikeHeader) {
      startIdx = 1
      firstParts.forEach((h, idx) => {
        colIndex[h.toLowerCase()] = idx
      })
    } else {
      // Treat as single-column usernames
      colIndex["username"] = 0
    }

    const usernames: string[] = []
    const userIds: string[] = []
    let candidateLabel: string | undefined

    for (let i = startIdx; i < lines.length; i++) {
      const rowParts = lines[i].split(",").map((p) => p.trim().replace(/^"|"$/g, ""))
      const u =
        typeof colIndex["username"] === "number"
          ? rowParts[colIndex["username"]] || ""
          : ""
      const uid =
        typeof colIndex["user_id"] === "number"
          ? rowParts[colIndex["user_id"]] || ""
          : ""
      const lbl =
        typeof colIndex["label"] === "number"
          ? rowParts[colIndex["label"]] || ""
          : ""

      if (u) {
        usernames.push(u.replace(/^@/, ""))
      }
      if (uid && /^\d+$/.test(uid)) {
        userIds.push(uid)
      }
      if (!candidateLabel && lbl) {
        candidateLabel = lbl
      }
    }

    return {
      usernames: Array.from(new Set(usernames)),
      userIds: Array.from(new Set(userIds)),
      labelFromCsv: candidateLabel,
    }
  }

  function mergeUniqueLines(existing: string, additions: string[]): string {
    const existingItems = existing
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0)
    const combined = Array.from(new Set([...existingItems, ...additions]))
    return combined.join("\n")
  }

  async function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    try {
      const text = await file.text()
      const parsed = parseCsv(text)

      // Merge into existing fields (append)
      if (parsed.usernames.length) {
        setHandlesText((prev) => mergeUniqueLines(prev, parsed.usernames))
      }
      if (parsed.userIds.length) {
        setUserIdsText((prev) => mergeUniqueLines(prev, parsed.userIds))
      }
      if (parsed.labelFromCsv && !label) {
        setLabel(parsed.labelFromCsv)
      }
      setResult(`Parsed from CSV: ${parsed.usernames.length} usernames, ${parsed.userIds.length} user IDs`)
      setFileInfo(`${file.name} • ${parsed.usernames.length} handles${parsed.userIds.length ? `, ${parsed.userIds.length} IDs` : ""}`)
    } catch (err) {
      setResult(`Error parsing CSV`)
      setFileInfo(null)
    } finally {
      // Reset input so same file can be re-selected if needed
      e.target.value = ""
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setResult(null)
    try {
      const res = await uploadManualCandidatesAction({
        agentId,
        handlesText,
        userIdsText,
        label,
      })
      if (res.success) {
        const summary = res.summary as any
        setResult(
          `Stored: ${summary?.stored ?? 0}, Skipped: ${summary?.skippedExisting ?? 0}, Resolved: ${summary?.resolved ?? 0}`,
        )
        setHandlesText("")
        setUserIdsText("")
        setLabel("")
        setFileInfo(null)
        setTimeout(() => setOpen(false), 500)
      } else {
        setResult(`Error: ${res.error || "Upload failed"}`)
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="primary">Manual upload</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Manual follow candidates</DialogTitle>
          <DialogDescription>
            Paste Twitter handles (with or without @, separated by commas or newlines). Optionally add numeric user IDs.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-3">
          <div className="grid gap-1">
            <label className="text-sm">CSV upload (optional)</label>
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
              className="h-9"
            >
              Choose file
            </Button>
            <span className="text-xs text-muted-foreground">
              {fileInfo ?? "No file chosen"}
            </span>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={onFileChange}
            className="hidden"
          />
            <p className="text-xs text-muted-foreground">
              CSV headers supported: username, user_id, label. Without headers, a single username column is assumed.
            </p>
          </div>
          <div className="grid gap-1">
            <label className="text-sm">Handles</label>
            <textarea
              value={handlesText}
              onChange={(e) => setHandlesText(e.target.value)}
              rows={5}
              className="min-h-[120px] rounded-md border border-input bg-background p-2 text-sm"
              placeholder="@handle1, @handle2 or one per line"
            />
          </div>
          <div className="grid gap-1">
            <label className="text-sm">User IDs (optional)</label>
            <textarea
              value={userIdsText}
              onChange={(e) => setUserIdsText(e.target.value)}
              rows={3}
              className="min-h-[80px] rounded-md border border-input bg-background p-2 text-sm"
              placeholder="12345, 67890 or one per line"
            />
          </div>
          <div className="grid gap-1">
            <label className="text-sm">Batch label (optional)</label>
            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-2 text-sm"
              placeholder="e.g. event-list"
            />
          </div>
          {result && <div className="text-sm">{result}</div>}
          <DialogFooter>
            <Button type="submit" variant="primary" loading={loading}>
              Upload
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}


