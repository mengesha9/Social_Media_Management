"use client"

import { Button } from "@/components/ui/button"
import { MinusIcon, PlusIcon, UserPlusIcon } from "@heroicons/react/24/outline"
import { useState } from "react"
import SectionWrapper from "../ui/section-wrapper"

export default function SectionAgents({
  extraAgents = 0,
  onConfirm,
}: {
  extraAgents?: number
  onConfirm: (extraAgents: number) => void
}) {
  const [displayExtraAgents, setDisplayExtraAgents] = useState(extraAgents)

  const isChanged = displayExtraAgents !== extraAgents
  const difference = displayExtraAgents - extraAgents

  const onAddExtraAgents = () => {
    if (difference < 1) {
      setDisplayExtraAgents(displayExtraAgents + 1)
    }
  }

  const onRemoveExtraAgents = () => {
    if (displayExtraAgents > 0) {
      setDisplayExtraAgents(displayExtraAgents - 1)
    }
  }

  return (
    <SectionWrapper className="p-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-medium">Agent Management</h2>
        <p className="text-sm text-gray-500">
          Here you can manage how many agents will auto-renew at the end of
          their billing period.
        </p>
      </div>
      <div className="flex flex-row justify-between items-center gap-4 border border-gray-200 rounded-md p-4 bg-gray-50">
        <div className="flex flex-col gap-2">
          <div className="flex flex-row items-center gap-2">
            <UserPlusIcon className="h-5 w-5 text-gray-500" />
            <p className="text-mg font-medium">Extra Agents</p>
          </div>
          <p className="text-sm text-gray-500">
            Adjust how many extra agents will auto-renew next billing cycle
          </p>
        </div>
        <div className="flex flex-row items-center gap-2">
          <Button variant="outline" size="icon" onClick={onRemoveExtraAgents}>
            <MinusIcon className="h-6 w-6 text-gray-500" />
          </Button>
          <div className="flex flex-row gap-2 px-2 min-w-10 items-center justify-center">
            <p className="text-lg font-medium">{displayExtraAgents}</p>
            {(difference > 0 || difference < 0) && (
              <p className="text-lg text-purple-500">
                {difference > 0 ? `(+${difference})` : `(${difference})`}
              </p>
            )}
          </div>
          <Button variant="outline" size="icon" onClick={onAddExtraAgents}>
            <PlusIcon className="h-6 w-6 text-gray-500" />
          </Button>
        </div>
      </div>
      {isChanged && (
        <div className="flex flex-row justify-end">
          <Button
            variant="primary"
            onClick={() => onConfirm(displayExtraAgents)}
            className="w-fit"
            disabled={!isChanged}
          >
            Confirm
          </Button>
        </div>
      )}
    </SectionWrapper>
  )
}
