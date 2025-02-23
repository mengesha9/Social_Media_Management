import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"

const DisabledActionButtons = () => {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2 mt-2">
        <Tooltip>
          <TooltipTrigger asChild>
            <div>
              <Button disabled>Approve</Button>
            </div>
          </TooltipTrigger>
          <TooltipContent>
            <p>Your agent must be running to approve or reject actions</p>
          </TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <div>
              <Button disabled variant="outline">
                Reject
              </Button>
            </div>
          </TooltipTrigger>
          <TooltipContent>
            <p>Your agent must be running to approve or reject actions</p>
          </TooltipContent>
        </Tooltip>
      </div>
    </div>
  )
}

export default DisabledActionButtons
