import React from "react"
// import { Button } from "@/components/ui/button"
// import { ListIcon, ListTree } from "lucide-react"
// import CharacterFileList from "./character-file-list"
import FileGraph from "./graph/file-graph"
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from "@/components/ui/tooltip"

export default function CharacterFileHistory() {
  // const [currentView, setCurrentView] = useState<"graph" | "list">("graph")
  return (
    <div className="rounded-lg border h-[700px] flex flex-col">
      <div className="border-b p-4">
        <div className="flex items-center justify-between">
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <h3 className="text-lg leading-tight font-semibold">Persona Evolution</h3>
              <TooltipProvider>
                <Tooltip delayDuration={0}>
                  <TooltipTrigger asChild>
                    <span className="inline-flex cursor-help select-none items-center justify-center rounded-full border border-current px-0 py-0 h-5 w-5 text-xs">
                      ?
                    </span>
                  </TooltipTrigger>
                  <TooltipContent 
                    side="right"
                    className="bg-background/95 border-border text-muted-foreground max-w-xs backdrop-blur-sm"
                  >
                    <div className="space-y-2">
                      <p>Monitor how your persona adapts and evolves over time.</p>
                      <p>View detailed changes in behavior and responses, track the timeline of evolution, and revert to any previous version to control learning.</p>
                      <p className="text-xs italic">Note: Version control features coming soon.</p>
                    </div>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
            <p className="text-muted-foreground mt-1 text-sm leading-tight">
              Track the evolution of your Persona.
            </p>
          </div>
          {/* <div className="flex items-center gap-2">
            <Button
              size="sm"
              onClick={() => setCurrentView("graph")}
              variant={currentView === "graph" ? "primary" : "outline"}
            >
              <ListTree className="h-4 w-4" /> Tree view
            </Button>
            <Button
              size="sm"
              onClick={() => setCurrentView("list")}
              variant={currentView === "list" ? "primary" : "outline"}
            >
              <ListIcon className="h-4 w-4" /> List view
            </Button>
          </div> */}
        </div>
      </div>
      <div className="flex-1 overflow-hidden">
        <FileGraph />
      </div>
    </div>
  )
}
