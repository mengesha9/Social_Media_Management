"use client"

import { Button, buttonVariants } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog"
import { cn } from "@/lib/utils"
import Link from "next/link"
import { ArrowRightIcon, CheckCircleIcon } from "@heroicons/react/24/outline"

interface DialogCreationProps {
  isOpen: boolean
  toggleOpen: () => void
}

const buildSteps = [
  {
    complete: false,
    title: "Initializing agent...",
  },
  {
    complete: false,
    title: "Loading personality metrics",
  },
  {
    complete: false,
    title: "Establishing connections",
  },
  {
    complete: false,
    title: "Ready to engage",
  },
]

const DialogCreation = ({ isOpen, toggleOpen }: DialogCreationProps) => {
  return (
    <Dialog open={isOpen} onOpenChange={toggleOpen}>
      <DialogContent className="flex flex-col items-center justify-center w-fit px-8">
        <DialogTitle className="hidden">Payment successful!</DialogTitle>
        <DialogDescription className="hidden">
          This is the payment successful dialog
        </DialogDescription>
        <div className="flex w-fit h-fit items-center justify-center p-2 bg-green-300/10 rounded-full">
          <div className="flex items-center justify-center w-fit h-fit p-3 bg-green-300/30 rounded-full">
            <CheckCircleIcon className="w-16 h-16 text-green-600" />
          </div>
        </div>
        <div className="flex flex-col gap-4">
          <h3 className="text-lg font-semibold text-center">
            Payment successful!
          </h3>
          <div className="flex flex-col gap-1 w-full">
            {buildSteps.map((step, index) => (
              <div key={index} className="flex items-center gap-2">
                <CheckCircleIcon
                  className={cn(
                    "w-5 h-5",
                    step.complete ? "text-green-500" : "text-gray-500"
                  )}
                />
                <p className="text-sm text-gray-500">{step.title}</p>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-center w-full gap-2 mt-3">
            <Button size="sm" variant="outline">
              Modify Agent
            </Button>
            <Link
              href="/dashboard/ai-agents"
              className={buttonVariants({ variant: "primary", size: "sm" })}
            >
              Go to dashboard <ArrowRightIcon className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default DialogCreation
