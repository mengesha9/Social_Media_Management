import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useState, useEffect } from "react"

// Format date as MM/DD/YYYY
const formatDate = (date: Date): string => {
  return `${date.getMonth() + 1}/${date.getDate()}/${date.getFullYear()}`;
};

// Calculate days until a date
const daysUntil = (date: Date): number => {
  const today = new Date();
  const diffTime = date.getTime() - today.getTime();
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
};

export default function DialogReduce({
  open,
  setOpen,
  totalAgents,
  agents,
  renewDate,
  recommendedSelection,
  onConfirm,
}: {
  open: boolean
  setOpen: (open: boolean) => void
  totalAgents: number
  agents: {
    id: string
    name: string
    renewalDate: Date
  }[]
  renewDate: Date[]
  recommendedSelection?: {
    primaryAgent: string | null
    extraAgents: string[]
  }
  onConfirm: (selectedAgents: string[], renewalDates?: Record<string, Date>) => void
}) {
  const [selectedPrimary, setSelectedPrimary] = useState<string | null>(null)
  const [selectedExtras, setSelectedExtras] = useState<string[]>([])
  const [currentStep, setCurrentStep] = useState<number>(1)
  const [renewDates, setRenewDates] = useState<Record<string, Date>>({})

  // Reset state when dialog opens and apply recommended selection if provided
  useEffect(() => {
    if (open) {
      // Clear previous selections
      setSelectedPrimary(null);
      setSelectedExtras([]);
      setCurrentStep(1);
      setRenewDates({});
      
      // Apply recommended selection if available
      if (recommendedSelection) {
        setSelectedPrimary(recommendedSelection.primaryAgent);
        setSelectedExtras(recommendedSelection.extraAgents);
      }
    }
  }, [open, recommendedSelection]);

  const handleAgentSelection = (agentId: string) => {
    if (selectedPrimary === agentId) {
      setSelectedPrimary(null)
    } else if (selectedExtras.includes(agentId)) {
      setSelectedExtras((prevSelected) =>
        prevSelected.filter((id) => id !== agentId)
      )
    } else if (!selectedPrimary) {
      setSelectedPrimary(agentId)
    } else {
      setSelectedExtras((prevSelected) => {
        if (prevSelected.length < totalAgents - 1) {
          return [...prevSelected, agentId]
        } else {
          setSelectedPrimary(agentId)
          return prevSelected.filter((id) => id !== agentId)
        }
      })
    }
  }

  const handleConfirmStepOne = () => {
    if (selectedPrimary && selectedExtras.length + 1 === totalAgents) {
      setCurrentStep(2)
    } else {
      alert("Please select the correct number of agents.")
    }
  }

  const handleConfirmStepTwo = () => {
    const allSelectedAgents = selectedPrimary ? [selectedPrimary, ...selectedExtras] : [];
    onConfirm(allSelectedAgents, renewDates);
    setOpen(false);
    
    // Reset state for next time
    setSelectedPrimary(null);
    setSelectedExtras([]);
    setCurrentStep(1);
    setRenewDates({});
  }

  const handleCloseDialog = () => {
    setOpen(false);
    
    // Reset state for next time
    setSelectedPrimary(null);
    setSelectedExtras([]);
    setCurrentStep(1);
    setRenewDates({});
  }

  // Sort agents by renewal date (furthest first)
  const sortedAgents = [...agents].sort((a, b) => 
    b.renewalDate.getTime() - a.renewalDate.getTime()
  );

  return (
    <>
      <Dialog open={open} onOpenChange={handleCloseDialog}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Update Subscription</DialogTitle>
            <DialogDescription>
              {currentStep === 1
                ? `Your plan allows ${totalAgents} agents. Select which ones to keep (agents with later expiration dates are recommended):`
                : "Select the renewal date for each extra agent:"}
            </DialogDescription>
          </DialogHeader>
          {currentStep === 1 ? (
            <div className="flex flex-col gap-2 mt-4">
              <div className="grid grid-cols-[1fr_auto_auto] gap-2 font-medium text-sm mb-2 px-2">
                <div>Agent</div>
                <div>Expires In</div>
                <div>Status</div>
              </div>
              {sortedAgents.map((agent) => (
                <div
                  key={agent.id}
                  className={`grid grid-cols-[1fr_auto_auto] items-center p-2 border rounded-md cursor-pointer ${
                    selectedPrimary === agent.id
                      ? "bg-green-50 border-green-300"
                      : selectedExtras.includes(agent.id)
                        ? "bg-blue-50 border-blue-300"
                        : ""
                  }`}
                  onClick={() => handleAgentSelection(agent.id)}
                >
                  <div>{agent.name}</div>
                  <div className="text-sm px-2">
                    <span className={`${daysUntil(agent.renewalDate) <= 7 ? 'text-red-500 font-medium' : ''}`}>
                      {daysUntil(agent.renewalDate)} days
                    </span>
                  </div>
                  <div className="text-xs px-2 py-1 rounded-full font-medium w-fit ml-auto">
                    {selectedPrimary === agent.id ? (
                      <span className="bg-green-100 text-green-800 px-2 py-1 rounded-full">Primary</span>
                    ) : selectedExtras.includes(agent.id) ? (
                      <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded-full">Extra</span>
                    ) : (
                      <span className="bg-gray-100 text-gray-500 px-2 py-1 rounded-full">Unselected</span>
                    )}
                  </div>
                </div>
              ))}
              <div className="text-xs text-gray-500 mt-2">
                <p>Recommendation: Select agents with the latest expiration dates to maximize value.</p>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-2 mt-4">
              {selectedExtras.map((agentId) => {
                const agent = agents.find((a) => a.id === agentId);
                return (
                  <div key={agentId} className="flex items-center justify-between p-2 border rounded-md">
                    <span className="font-medium">
                      {agent?.name}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-gray-500">
                        Current: {formatDate(agent?.renewalDate || new Date())} 
                        ({daysUntil(agent?.renewalDate || new Date())} days)
                      </span>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="outline" size="sm">
                            {renewDates[agentId]?.toDateString() || "New Date"}
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent>
                          {renewDate
                            .map((date, index) => (
                              <DropdownMenuItem
                                key={index}
                                onClick={() =>
                                  setRenewDates((prev) => ({
                                    ...prev,
                                    [agentId]: new Date(date),
                                  }))
                                }
                              >
                                {formatDate(date)} ({daysUntil(date)} days)
                              </DropdownMenuItem>
                            ))}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <div className="flex justify-end mt-4">
            <Button variant="outline" onClick={handleCloseDialog} size="sm">
              Cancel
            </Button>
            <Button
              onClick={
                currentStep === 1 ? handleConfirmStepOne : handleConfirmStepTwo
              }
              className="ml-2"
              disabled={
                currentStep === 1
                  ? !selectedPrimary ||
                    selectedExtras.length + 1 !== totalAgents
                  : selectedExtras.some((agentId) => !renewDates[agentId])
              }
              size="sm"
            >
              {currentStep === 1 ? "Next" : "Confirm"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
