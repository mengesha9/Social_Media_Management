import { Button } from "@/components/ui/button"
import { ArrowLeftIcon } from "lucide-react"

export default function AnalyticsHeader() {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <Button variant="link" className="px-0 text-gray-700">
          <ArrowLeftIcon />
          Back
        </Button>
      </div>
      <div className="flex justify-between">
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-semibold">Twitter Agent</h1>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="destructive">Stop</Button>
          <Button variant="outline">Modify Agent</Button>
        </div>
      </div>
    </div>
  )
}
