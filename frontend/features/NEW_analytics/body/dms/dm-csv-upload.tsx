"use client"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import uploadTargetsCSV from "@/mutations/dm/uploadTargetsCSV"
import { toast } from "@/utils/toast"
import { UploadIcon } from "lucide-react"
import { useRef, useState } from "react"

type DMCSVUploadProps = {
  listId: string
  onSuccess: () => void
}

export default function DMCSVUpload({ listId, onSuccess }: DMCSVUploadProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [fileInfo, setFileInfo] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setFileInfo(file.name)

    try {
      const text = await file.text()
      setIsUploading(true)

      const result = await uploadTargetsCSV(listId, text)

      if (result.success) {
        toast({
          title: "Success",
          description: `Added ${result.added} targets${result.skipped > 0 ? `, skipped ${result.skipped} duplicates` : ""}`,
        })
        setIsOpen(false)
        setFileInfo(null)
        onSuccess()
      } else {
        toast({
          title: "Error",
          description: "Failed to upload CSV",
          variant: "destructive",
        })
      }
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to parse CSV",
        variant: "destructive",
      })
    } finally {
      setIsUploading(false)
      if (fileInputRef.current) {
        fileInputRef.current.value = ""
      }
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <UploadIcon className="mr-2 size-4" />
          Upload CSV
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Upload Targets CSV</DialogTitle>
          <DialogDescription>
            Upload a CSV file with columns: handle, name (optional), profile URL (optional)
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Button
              type="button"
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
            >
              Choose File
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileChange}
              className="hidden"
            />
            {fileInfo && <p className="text-muted-foreground mt-2 text-sm">{fileInfo}</p>}
          </div>
          <div className="text-muted-foreground space-y-1 text-xs">
            <p>CSV format:</p>
            <p className="font-mono">handle,name,profile_url</p>
            <p className="font-mono">username1,Display Name,https://twitter.com/username1</p>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setIsOpen(false)} disabled={isUploading}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
