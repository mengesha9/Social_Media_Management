import React from "react"
// import { Button } from "@/components/ui/button"
// import { ListIcon, ListTree } from "lucide-react"
// import CharacterFileList from "./character-file-list"
import FileGraph from "./graph/file-graph"

export default function CharacterFileHistory() {
  // const [currentView, setCurrentView] = useState<"graph" | "list">("graph")
  return (
    <div className="rounded-lg border h-[700px] flex flex-col">
      <div className="border-b p-4">
        <div className="flex items-center justify-between">
          <div className="flex flex-col">
            <h3 className="text-lg leading-tight font-semibold">Persona Evolution</h3>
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
