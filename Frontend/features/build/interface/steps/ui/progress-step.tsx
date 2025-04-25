import { Clipboard } from "lucide-react"

export const ProgressStep = ({
  title,
  progress,
}: {
  title: string
  progress: number
}) => {
  return (
    <div className="rounded-md border border-gray-200 p-3">
      <div className="flex flex-row items-center justify-between">
        <div className="flex flex-row items-center gap-3">
          <div className="rounded-md border border-gray-200 p-2">
            <Clipboard className="text-muted-foreground h-4 w-4" />
          </div>
          <h4 className="text-sm font-medium">{title}</h4>
        </div>
        <div className="w-fit">
          <p className="text-muted-foreground text-sm">{progress}%</p>
        </div>
      </div>
    </div>
  )
}
